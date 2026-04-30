const express = require("express");
const multer = require("multer");
const { v4: uuidv4, validate: isUUID } = require("uuid");
const crypto = require("crypto");
const auth = require("../utils/authMiddleware");
const supabase = require("../utils/supabase");
const {
  evaluateNarrative,
  generateReceiptHash,
  calculateTrustScore,
  computeAiDecision,
  computeFraudProbability,
  analyzeImageForFraud,
} = require("../utils/trustEngine");
const { mapSupabaseError } = require("../utils/errors");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });
const otpStore = new Map();

async function getUserWithPatterns(userId) {
  const { data: userRows, error: userErr } = await supabase.from("users").select("*").eq("id", userId);
  if (userErr) throw new Error(mapSupabaseError(userErr));
  const user = Array.isArray(userRows) ? userRows[0] : userRows;
  if (!user) throw new Error("User not found");

  let patterns = [];
  const { data: patternsData, error: patternsErr } = await supabase.from("user_return_patterns").select("*").eq("user_id", userId);
  if (patternsErr && patternsErr.code !== "PGRST205") {
    throw new Error(mapSupabaseError(patternsErr));
  }
  if (patternsData) patterns = patternsData;

  return {
    ...user,
    trustScore: user.trust_score || 100,
    fraudHistory: user.fraud_history || 0,
    returnPatterns: (patterns || []).map((p) => ({
      reasonType: p.reason_type || "unknown",
      decision: p.decision || "unknown",
      createdAt: p.created_at || null,
    })),
  };
}

async function getOrderWithItems(orderId, userId) {
  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (orderErr) throw new Error(mapSupabaseError(orderErr));
  if (!order) return null;

  const { data: items, error: itemsErr } = await supabase.from("order_items").select("*").eq("order_id", order.id);
  const itemsList = itemsErr && itemsErr.code === "PGRST205" ? [] : items || [];
  if (itemsErr && itemsErr.code !== "PGRST205") throw new Error(mapSupabaseError(itemsErr));

  const ids = itemsList.map((i) => i.product_id);
  let products = [];
  if (ids.length > 0) {
    const { data: prodData } = await supabase.from("products").select("*").in("id", ids);
    if (prodData) products = prodData;
  }

  const map = new Map(products.map((p) => [p.id, p]));
  return {
    ...order,
    products: itemsList.map((i) => ({ ...i, product: map.get(i.product_id) })),
  };
}

async function getAiTrustContext(userId) {
  let returnsCount = 0;
  const { count, error: returnsCountErr } = await supabase.from("returns").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (!returnsCountErr) {
    returnsCount = count || 0;
  } else if (returnsCountErr.code !== "PGRST205") {
    throw new Error(mapSupabaseError(returnsCountErr));
  }

  let orders = [];
  const { data: ordersData, error: ordersErr } = await supabase.from("orders").select("total_amount").eq("user_id", userId);
  if (ordersErr) {
    if (ordersErr.code === "42703") {
      const { data: fallbackOrders, error: fallbackErr } = await supabase.from("orders").select("id").eq("user_id", userId);
      if (fallbackErr) throw new Error(mapSupabaseError(fallbackErr));
      orders = fallbackOrders || [];
    } else {
      throw new Error(mapSupabaseError(ordersErr));
    }
  } else {
    orders = ordersData || [];
  }
  const { data: feedbackRows, error: feedbackErr } = await supabase.from("vendor_feedback").select("rating").eq("user_id", userId);
  if (feedbackErr && feedbackErr.code !== "PGRST205") {
    throw new Error(mapSupabaseError(feedbackErr));
  }

  const user = await getUserWithPatterns(userId);
  const accountAgeDays = Math.max(1, Math.floor((Date.now() - new Date(user.created_at || Date.now()).getTime()) / (1000 * 60 * 60 * 24)));
  const avgOrderValue = orders?.length
    ? orders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0) / orders.length
    : 0;
  const vendorRating = feedbackRows?.length
    ? feedbackRows.reduce((acc, r) => acc + Number(r.rating || 0), 0) / feedbackRows.length
    : 0;
  const returnFrequency = (returnsCount || 0) / Math.max(1, accountAgeDays / 30);

  return {
    return_frequency: returnFrequency,
    avg_order_value: avgOrderValue,
    vendor_rating: vendorRating,
    account_age_days: accountAgeDays,
    user,
  };
}

async function analyzeImage(fileBuffer) {
  if (!fileBuffer) return { imageFlag: "real", signals: [] };

  const signals = [];
  if (fileBuffer.length < 30 * 1024 || fileBuffer.length > 15 * 1024 * 1024) signals.push("image_size_anomaly");

  const hasExif = fileBuffer.includes(Buffer.from("Exif"));
  if (!hasExif) signals.push("missing_exif");

  const imageHash = crypto.createHash("sha256").update(fileBuffer).digest("hex");
  let suspicious = signals.length > 0;

  // Optional external vision check (if configured)
  try {
    const visionUrl = process.env.VISION_API_URL;
    const visionKey = process.env.VISION_API_KEY;
    if (visionUrl && visionKey) {
      const b64 = fileBuffer.toString('base64');
      const resp = await fetch(visionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${visionKey}` },
        body: JSON.stringify({ image_base64: b64 }),
      });
      if (resp.ok) {
        const json = await resp.json();
        // Expecting a response like { ai_generated: true/false, score: 0-1 }
        if (json.ai_generated === true || (typeof json.score === 'number' && json.score > 0.6)) {
          signals.push('ai_image_suspected');
          suspicious = true;
        }
      }
    }
  } catch (err) {
    console.warn('Vision API check failed (continuing):', err.message || err);
  }

  return { imageFlag: suspicious ? "suspicious" : "real", signals, imageHash };
}


router.get("/history", auth, async (req, res) => {
  try {
    const { data: returns, error } = await supabase.from("returns").select("*").eq("user_id", req.user.id);
    if (error) {
      console.error("Returns history fetch error:", error.message || error);
      return res.json([]);
    }

    return res.json((returns || []).map((item) => ({
      ...item,
      reason_type: item.reason_type || "unknown",
      risk_signals: item.risk_signals || [],
      trust_score_after: item.trust_score_after || 100,
    })));
  } catch (error) {
    console.error("Returns history error:", error);
    return res.status(500).json({ error: error.message || "Failed to fetch returns" });
  }
});

router.get("/", auth, async (req, res) => {
  try {
    let query = supabase.from("returns").select("*");
    if (req.user.role !== "admin") query = query.eq("user_id", req.user.id);

    const { data, error } = await query;
    if (error) {
      console.error("Returns fetch error:", error.message || error);
      return res.json([]);
    }

    return res.json((data || []).map((item) => ({
      ...item,
      reason_type: item.reason_type || "unknown",
      risk_signals: item.risk_signals || [],
      trust_score_after: item.trust_score_after || 100,
    })));
  } catch (error) {
    console.error("Returns error:", error);
    return res.status(500).json({ error: error.message || "Failed to fetch returns" });
  }
});

router.post("/preview-score", auth, async (req, res) => {
  try {
    const { orderId, reason, reasonType } = req.body;
    const user = await getUserWithPatterns(req.user.id);
    const order = await getOrderWithItems(orderId, req.user.id);
    if (!order) return res.status(404).json({ error: "Order not found" });

    const ageMs = Date.now() - new Date(order.created_at).getTime();
    const orderAgeDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
    const result = evaluateNarrative({ reason, reasonType, orderAgeDays, user });
    return res.json({ narrativeScore: result.score, riskSignals: result.signals });
  } catch (error) {
    console.error("Preview score error:", error);
    return res.status(500).json({ error: error.message || "Failed to compute score" });
  }
});

router.post("/request-otp", auth, async (req, res) => {
  try {
    const { orderId } = req.body;
    if (!orderId) return res.status(400).json({ error: "Order ID is required" });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(`${req.user.id}_${orderId}`, { otp, expiresAt: Date.now() + 2 * 60 * 1000 });
    console.log("OTP generated for order:", orderId);
    return res.json({ otp, note: "Mock OTP generated for demo" });
  } catch (error) {
    console.error("OTP generation error:", error);
    return res.status(500).json({ error: error.message || "Failed to generate OTP" });
  }
});

async function processReturnSubmission(req, res) {
  try {
    const { orderId, order_id, reason, reasonType, otpInput } = req.body;
    const finalOrderId = orderId || order_id;
    if (!finalOrderId) return res.status(400).json({ error: "Order ID is required" });

    const order = await getOrderWithItems(finalOrderId, req.user.id);
    if (!order) return res.status(404).json({ error: "Order not found" });

    const trustContext = await getAiTrustContext(req.user.id);
    const user = trustContext.user;
    const highRisk = order.products.some((p) => p.product?.risk_level === "high");

    const receiptValid =
      generateReceiptHash({
        orderId: order.id.slice(0, 8).toUpperCase(),
        user: req.user.id,
        totalAmount: Number(order.total_amount || 0),
        placedAt: order.created_at,
      }) === order.receipt_hash;

    const ageMs = Date.now() - new Date(order.created_at).getTime();
    const orderAgeDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
    const { score: narrativeScore, signals } = evaluateNarrative({ reason, reasonType, orderAgeDays, user });

    const otpRequired = reasonType === "not_received";
    let otpVerified = true;
    if (otpRequired) {
      const record = otpStore.get(`${req.user.id}_${finalOrderId}`);
      otpVerified = !!record && Date.now() <= record.expiresAt && record.otp === otpInput;
      if (record && Date.now() > record.expiresAt) otpStore.delete(`${req.user.id}_${finalOrderId}`);
    }

    const files = req.files || (req.file ? [req.file] : []);
    const evidenceRequired = highRisk;
    let imageUrls = [];
    let imageAnalysis = null;

    if (files.length > 0) {
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || "return-proofs";
      for (const file of files) {
        const path = `${req.user.id}/${Date.now()}-${file.originalname.replace(/\s+/g, "_")}`;
        const { error: uploadErr } = await supabase.storage.from(bucket).upload(path, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });
        if (!uploadErr) {
          const { data } = supabase.storage.from(bucket).getPublicUrl(path);
          if (data?.publicUrl) imageUrls.push(data.publicUrl);
        }
      }

      // Analyze images
      try {
        const analyses = [];
        for (const file of files) {
          const analysis = await analyzeImageForFraud(file.buffer, file.originalname);
          analyses.push(analysis);
        }
        const totalFraudScore = analyses.reduce((sum, a) => sum + a.fraudScore, 0);
        const avgFraudScore = totalFraudScore / analyses.length;
        let decision = "APPROVE";
        if (avgFraudScore > 0.7) decision = "REJECT";
        else if (avgFraudScore > 0.4) decision = "FLAG";

        imageAnalysis = {
          fraudScore: avgFraudScore,
          decision,
          reasons: analyses.flatMap(a => a.reasons),
          analyses,
        };
      } catch (err) {
        console.warn('Image analysis failed, continuing:', err.message);
        imageAnalysis = { fraudScore: 0, decision: 'PENDING', reasons: ['Analysis failed'] };
      }
    }

    const evidenceProvided = !evidenceRequired || imageUrls.length > 0;
    const finalScore = calculateTrustScore(trustContext);

    // Adjust trust score based on image analysis
    let adjustedScore = finalScore;
    if (imageAnalysis) {
      if (imageAnalysis.decision === "REJECT") adjustedScore -= 40;
      else if (imageAnalysis.decision === "FLAG") adjustedScore -= 15;
      adjustedScore = Math.max(0, adjustedScore);
    }

    const aiDecision = computeAiDecision(adjustedScore);

    const mergedSignals = [...signals];
    if (!receiptValid) mergedSignals.push("receipt_mismatch");
    if (!otpVerified && otpRequired) mergedSignals.push("otp_failed");
    if (imageAnalysis && imageAnalysis.reasons) mergedSignals.push(...imageAnalysis.reasons);
    if (!evidenceProvided && evidenceRequired) mergedSignals.push("missing_required_evidence");

    const { data: createdReturnRows, error: returnErr } = await supabase
      .from("returns")
      .insert({
        id: uuidv4(),
        order_id: order.id,
        product_id: order.products[0]?.product_id || null,
        user_id: user.id,
        reason,
        reason_type: reasonType || "other",
        status: aiDecision,
        trust_score_after: Math.round(adjustedScore),
        narrative_score: narrativeScore,
        risk_signals: mergedSignals,
        receipt_valid: receiptValid,
        otp_required: otpRequired,
        otp_verified: otpVerified,
        evidence_required: evidenceRequired,
        proof_url: imageUrls.length > 0 ? imageUrls[0] : null, // backward compatibility
        image_urls: imageUrls,
        fraud_score: imageAnalysis?.fraudScore || 0,
        image_decision: imageAnalysis?.decision || 'PENDING',
        image_analysis: imageAnalysis,
      })
      .select("id");

    if (returnErr) {
      console.error("Return insert error:", returnErr);
      return res.status(500).json({ error: mapSupabaseError(returnErr) });
    }

    const createdReturn = Array.isArray(createdReturnRows) ? createdReturnRows[0] : createdReturnRows;
    const createdReturnId = createdReturn?.id || uuidv4();

    const updatedFraudHistory = aiDecision !== "approved" ? (user.fraudHistory || 0) + 1 : user.fraudHistory || 0;
    const { error: userUpdateErr } = await supabase
      .from("users")
      .update({ trust_score: Math.round(adjustedScore), fraud_history: updatedFraudHistory })
      .eq("id", user.id);

    if (userUpdateErr) {
      console.error("User update error:", userUpdateErr);
      return res.status(500).json({ error: mapSupabaseError(userUpdateErr) });
    }

    const { error: patternInsertErr } = await supabase.from("user_return_patterns").insert({
      id: uuidv4(),
      user_id: user.id,
      reason_type: reasonType || "other",
      decision: aiDecision,
    });
    if (patternInsertErr && patternInsertErr.code !== "PGRST205") {
      console.error("Pattern insert error:", patternInsertErr);
    }

    const statusLabel = { approved: "Return Approved", flagged: "Under Review", rejected: "Return Rejected" }[aiDecision];
    return res.status(201).json({
      returnId: createdReturnId,
      status: aiDecision,
      statusLabel,
      trustScore: Math.round(adjustedScore),
      fraudProbability: computeFraudProbability(adjustedScore),
      image_flag: imageAnalysis?.decision === 'REJECT' ? 'suspicious' : 'real',
      imageAnalysis,
      message: imageUrls.length > 0 ? "Return submitted with image analysis." : "Return submitted successfully.",
    });
  } catch (error) {
    console.error("Return submission error:", error);
    return res.status(500).json({ error: error.message || "Return submission failed" });
  }
}

router.post("/submit", auth, upload.array("images", 3), processReturnSubmission);
router.post("/request", auth, upload.array("images", 3), processReturnSubmission);

module.exports = router;
