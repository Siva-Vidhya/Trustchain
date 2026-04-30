const express = require("express");
const auth = require("../utils/authMiddleware");
const adminOnly = require("../utils/adminMiddleware");
const supabase = require("../utils/supabase");
const { mapSupabaseError } = require("../utils/errors");

function isMissingTableError(error) {
  return error?.code === "PGRST205";
}

async function safeCount(table, filter = null) {
  let query = supabase.from(table).select("id", { count: "exact", head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return 0;
    throw error;
  }
  return count || 0;
}

const router = express.Router();

router.get("/dashboard", auth, adminOnly, async (req, res) => {
  console.log("Admin dashboard request received", req.user?.email, req.user?.role);
  try {
    const [totalOrders, totalReturns, fraudAttempts] = await Promise.all([
      safeCount("orders"),
      safeCount("returns"),
      safeCount("returns", (query) => query.in("status", ["flagged", "rejected"])),
    ]);

    const { data: users, error: userErr } = await supabase.from("users").select("*");
    if (userErr) {
      console.error("Admin users fetch error:", userErr.message || userErr);
      return res.json({
        totalOrders: totalOrders || 0,
        totalReturns: totalReturns || 0,
        fraudAttempts: fraudAttempts || 0,
        moneySaved: 0,
        users: [],
        productsByRisk: [],
        trustRiskDistribution: { low: 0, medium: 0, high: 0 },
        suspiciousUsers: [],
        repeatReturners: [],
        orders: [],
        returns: [],
      });
    }

    const { data: patternsData, error: patternErr } = await supabase.from("user_return_patterns").select("*");
    if (patternErr && !isMissingTableError(patternErr)) {
      console.error("Admin patterns fetch error:", patternErr.message || patternErr);
    }
    const patterns = patternsData || [];

    const { data: ordersData, error: orderErr } = await supabase.from("orders").select("*");
    if (orderErr && !isMissingTableError(orderErr)) {
      console.error("Admin orders fetch error:", orderErr.message || orderErr);
    }
    const orders = ordersData || [];

    const { data: returnsData, error: returnErr } = await supabase.from("returns").select("*");
    if (returnErr && !isMissingTableError(returnErr)) {
      console.error("Admin returns fetch error:", returnErr.message || returnErr);
    }
    const returns = returnsData || [];

    const { data: itemsData, error: itemErr } = await supabase.from("order_items").select("*");
    if (itemErr && !isMissingTableError(itemErr)) {
      console.error("Admin order items fetch error:", itemErr.message || itemErr);
    }
    const items = itemsData || [];

    const { data: productsData, error: productErr } = await supabase.from("products").select("*");
    if (productErr) {
      console.error("Admin products fetch error:", productErr.message || productErr);
    }
    const products = productsData || [];

    const userMap = new Map(users.map((u) => [u.id, u]));
    const productMap = new Map(products.map((p) => [p.id, p]));

    const rejectedOrderIds = new Set(returns.filter((r) => (r.status || "") === "rejected").map((r) => r.order_id));
    const moneySaved = orders
      .filter((o) => rejectedOrderIds.has(o.id))
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);

    const trustRiskDistribution = users.reduce(
      (acc, u) => {
        const trustScore = u.trust_score ?? 100;
        if (trustScore < 50) acc.high += 1;
        else if (trustScore < 80) acc.medium += 1;
        else acc.low += 1;
        return acc;
      },
      { low: 0, medium: 0, high: 0 }
    );

    const patternByUser = patterns.reduce((acc, p) => {
      if (!acc[p.user_id]) acc[p.user_id] = [];
      acc[p.user_id].push(p);
      return acc;
    }, {});

    const suspiciousUsers = users
      .filter((u) => (u.fraud_history || 0) >= 2 || (u.trust_score ?? 100) < 60)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        trustScore: u.trust_score ?? 100,
        fraudHistory: u.fraud_history || 0,
        defectiveClaims: (patternByUser[u.id] || []).filter((p) => (p.reason_type || "unknown") === "defective").length,
      }));

    const repeatReturners = users
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        returnsCount: (patternByUser[u.id] || []).length,
        defectiveClaims: (patternByUser[u.id] || []).filter((p) => (p.reason_type || "unknown") === "defective").length,
      }))
      .filter((u) => u.returnsCount > 1)
      .sort((a, b) => b.returnsCount - a.returnsCount);

    const productsByRisk = items.reduce((acc, i) => {
      const risk = productMap.get(i.product_id)?.risk_level || "low";
      const existing = acc.find((x) => x._id === risk);
      if (existing) existing.count += 1;
      else acc.push({ _id: risk, count: 1 });
      return acc;
    }, []);

    const uiOrders = orders.map((o) => ({
      _id: o.id,
      orderId: o.id.slice(0, 8).toUpperCase(),
      user: userMap.get(o.user_id) ? { email: userMap.get(o.user_id).email, name: userMap.get(o.user_id).name } : null,
      totalAmount: Number(o.total_amount || 0),
      products: items
        .filter((i) => i.order_id === o.id)
        .map((i) => ({
          quantity: i.quantity || 1,
          unitPrice: Number(i.unit_price || 0),
          product: {
            title: productMap.get(i.product_id)?.name || productMap.get(i.product_id)?.title || "Unknown",
            category: productMap.get(i.product_id)?.category || "unknown",
            riskLevel: productMap.get(i.product_id)?.risk_level || "low",
          },
        })),
    }));

    const uiReturns = returns.map((r) => ({
      _id: r.id,
      order: uiOrders.find((o) => o._id === r.order_id),
      user: userMap.get(r.user_id) ? { email: userMap.get(r.user_id).email, name: userMap.get(r.user_id).name } : null,
      decision: r.status || "unknown",
      narrativeScore: r.narrative_score || 0,
      riskSignals: r.risk_signals || [],
      createdAt: null,
    }));

    res.json({
      totalOrders: totalOrders || 0,
      totalReturns: totalReturns || 0,
      fraudAttempts: fraudAttempts || 0,
      moneySaved,
      users: users.map((u) => ({
        _id: u.id,
        name: u.name,
        email: u.email,
        trustScore: u.trust_score ?? 100,
        fraudHistory: u.fraud_history || 0,
        role: u.role,
      })),
      productsByRisk,
      trustRiskDistribution,
      suspiciousUsers,
      repeatReturners,
      orders: uiOrders,
      returns: uiReturns,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/orders", auth, adminOnly, async (req, res) => {
  console.log("Admin orders request received", req.user?.email, req.user?.role);
  try {
    const { data: orders, error } = await supabase.from("orders").select("*");
    if (error) {
      console.error("Admin orders list error:", error.message || error);
      return res.json({ orders: [] });
    }
    res.json({
      orders: (orders || []).map((order) => ({
        ...order,
        total_amount: order.total_amount || 0,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/fraud", auth, adminOnly, async (req, res) => {
  console.log("Admin fraud request received", req.user?.email, req.user?.role);
  try {
    const { data: fraud, error } = await supabase.from("returns").select("*").in("status", ["flagged", "rejected"]);
    if (error) {
      console.error("Admin fraud fetch error:", error.message || error);
      return res.json({ fraud: [] });
    }
    res.json({
      fraud: (fraud || []).map((item) => ({
        ...item,
        reason_type: item.reason_type || "unknown",
        risk_signals: item.risk_signals || [],
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Required API: GET /admin/fraud-data
router.get("/fraud-data", auth, adminOnly, async (_req, res) => {
  try {
    const { data: usersData, error: userErr } = await supabase.from("users").select("*");
    if (userErr) return res.json({ fraudData: [] });
    const users = usersData || [];

    const { data: returnsData, error: returnErr } = await supabase.from("returns").select("*");
    if (returnErr) return res.json({ fraudData: [] });
    const returns = returnsData || [];

    const { data: patternsData, error: patErr } = await supabase.from("user_return_patterns").select("*");
    if (patErr && !isMissingTableError(patErr)) {
      console.error("Fraud-data pattern fetch error:", patErr.message || patErr);
      return res.json({ fraudData: [] });
    }
    const patterns = patternsData || [];

    const { data: feedbackRows, error: feedbackErr } = await supabase.from("vendor_feedback").select("user_id,rating");
    if (feedbackErr && !isMissingTableError(feedbackErr)) {
      console.error("Fraud-data feedback fetch error:", feedbackErr.message || feedbackErr);
      return res.json({ fraudData: [] });
    }

    const patternCounts = patterns.reduce((acc, p) => {
      acc[p.user_id] = (acc[p.user_id] || 0) + 1;
      return acc;
    }, {});

    const userMap = new Map(users.map((u) => [u.id, u]));
    const vendorRatingByUser = (feedbackRows || []).reduce((acc, row) => {
      if (!acc[row.user_id]) acc[row.user_id] = [];
      acc[row.user_id].push(Number(row.rating || 0));
      return acc;
    }, {});

    const fraudData = returns.map((r) => {
      const user = userMap.get(r.user_id);
      const trustScore = r.trust_score_after ?? user?.trust_score ?? 100;
      const riskLevel = trustScore < 50 ? "high" : trustScore < 80 ? "medium" : "low";
      const flags = [];
      if ((patternCounts[r.user_id] || 0) >= 3) flags.push("frequent returns");
      if ((r.risk_signals || []).length > 0) flags.push("suspicious pattern");
      const ratings = vendorRatingByUser[r.user_id] || [];
      const vendorRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

      return {
        returnId: r.id,
        orderId: r.order_id,
        userId: r.user_id,
        userEmail: user?.email || "unknown",
        status: r.status,
        trustScore,
        riskLevel,
        flags,
        vendorRating,
        image_flag: (r.risk_signals || []).includes("image_suspicious") ? "suspicious" : "real",
        fraudProbability: Math.max(0, Math.min(100, Math.round(100 - trustScore))),
      };
    });

    res.json({ fraudData });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/rate-user", auth, adminOnly, async (req, res) => {
  try {
    const { user_id, rating } = req.body;
    if (!user_id || ![-1, 1].includes(Number(rating))) {
      return res.status(400).json({ error: "Invalid payload. user_id and rating (+1/-1) required." });
    }

    const { error: insertErr } = await supabase.from("vendor_feedback").insert({
      id: require("uuid").v4(),
      user_id,
      rating: Number(rating),
      rated_by: req.user.id,
    });

    if (insertErr) {
      if (insertErr.code === "PGRST205") {
        console.error("Vendor feedback table missing:", insertErr.message || insertErr);
        return res.status(500).json({ error: "Vendor feedback storage is not available on this schema." });
      }
      console.error("Vendor feedback insert error:", insertErr);
      return res.status(500).json({ error: mapSupabaseError(insertErr) });
    }

    const { data: user, error: userErr } = await supabase.from("users").select("*").eq("id", user_id).single();
    if (userErr) return res.status(500).json({ error: mapSupabaseError(userErr) });

    const { data: feedbackRows, error: feedbackSelectErr } = await supabase.from("vendor_feedback").select("rating").eq("user_id", user_id);
    if (feedbackSelectErr && !isMissingTableError(feedbackSelectErr)) {
      console.error("Vendor feedback fetch error:", feedbackSelectErr.message || feedbackSelectErr);
      return res.status(500).json({ error: mapSupabaseError(feedbackSelectErr) });
    }
    const vendorRating = (feedbackRows || []).length
      ? feedbackRows.reduce((acc, row) => acc + Number(row.rating || 0), 0) / feedbackRows.length
      : 0;

    let returnsCount = 0;
    const { count, error: returnsCountErr } = await supabase.from("returns").select("id", { count: "exact", head: true }).eq("user_id", user_id);
    if (returnsCountErr && !isMissingTableError(returnsCountErr)) {
      console.error("Returns count fetch error:", returnsCountErr.message || returnsCountErr);
      return res.status(500).json({ error: mapSupabaseError(returnsCountErr) });
    }
    returnsCount = count || 0;

    let orders = [];
    const { data: ordersData, error: ordersErr } = await supabase.from("orders").select("total_amount").eq("user_id", user_id);
    if (ordersErr && ordersErr.code !== "42703") {
      console.error("Orders fetch error:", ordersErr.message || ordersErr);
      return res.status(500).json({ error: mapSupabaseError(ordersErr) });
    }
    orders = ordersData || [];
    const accountAgeDays = 30; // Default to 30 days for account age calculation
    const avgOrderValue = orders?.length ? orders.reduce((a, o) => a + Number(o.total_amount || 0), 0) / orders.length : 0;
    const returnFrequency = (returnsCount || 0) / Math.max(1, accountAgeDays / 30);

    const { calculateTrustScore } = require("../utils/trustEngine");
    const score = Math.round(
      calculateTrustScore({
        return_frequency: returnFrequency,
        avg_order_value: avgOrderValue,
        vendor_rating: vendorRating,
        account_age_days: accountAgeDays,
      })
    );

    await supabase.from("users").update({ trust_score: score }).eq("id", user_id);
    return res.json({ success: true, trustScore: score, vendorRating });
  } catch (error) {
    console.error("rate-user error:", error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;

// Additional admin convenience endpoints used by new admin UI
// GET /api/admin/users
router.get("/users", auth, adminOnly, async (_req, res) => {
  try {
    const { data, error } = await supabase.from("users").select("id,name,email,trust_score,role");
    if (error) {
      if (error.code === "PGRST205") return res.json({ users: [] });
      console.error("Admin users list error:", error);
      return res.status(500).json({ message: mapSupabaseError(error) });
    }
    res.json({ users: (data || []).map(u => ({ id: u.id, name: u.name, email: u.email, trustScore: u.trust_score || 100, role: u.role })) });
  } catch (err) {
    console.error("Admin users endpoint error:", err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/fraud-logs
router.get("/fraud-logs", auth, adminOnly, async (_req, res) => {
  try {
    const { data, error } = await supabase.from("fraud_decisions").select("id,user_id,decision,reason,created_at,users(name,email)").order('created_at', { ascending: false }).limit(200);
    if (error) {
      if (error.code === "PGRST205") return res.json({ logs: [] });
      console.error("Admin fraud-logs error:", error);
      return res.status(500).json({ message: mapSupabaseError(error) });
    }
    res.json({ logs: data || [] });
  } catch (err) {
    console.error("Admin fraud-logs error:", err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/otp-logs
router.get("/otp-logs", auth, adminOnly, async (_req, res) => {
  try {
    const { data, error } = await supabase.from("otp_logs").select("id,user_id,mobile,status,created_at,users(name,email)").order('created_at', { ascending: false }).limit(200);
    if (error) {
      if (error.code === "PGRST205") return res.json({ logs: [] });
      console.error("Admin otp-logs error:", error);
      return res.status(500).json({ message: mapSupabaseError(error) });
    }
    res.json({ logs: data || [] });
  } catch (err) {
    console.error("Admin otp-logs error:", err);
    res.status(500).json({ message: err.message });
  }
});

// POST /api/admin/user/:userId/block -> wrapper to block user
router.post("/user/:userId/block", auth, adminOnly, async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;
    const { error } = await supabase.from("users").update({ trust_score: 0 }).eq("id", userId);
    if (error) throw error;
    // mirror admin action logging
    const { logAdminAction } = require("../utils/trustEngine");
    await logAdminAction(req.user?.id, "block_user", userId, null, { reason }, supabase);
    res.json({ success: true, message: "User blocked" });
  } catch (err) {
    console.error("Admin block user error:", err);
    res.status(500).json({ message: err.message });
  }
});
