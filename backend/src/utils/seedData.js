const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const crypto = require("crypto");
const supabase = require("./supabase");
const { generateReceiptHash } = require("./trustEngine");
const { mapSupabaseError } = require("./errors");

async function seedCoreData() {
  async function safeDelete(table) {
    const { error } = await supabase.from(table).delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (error && error.code !== "PGRST205") {
      throw new Error(mapSupabaseError(error));
    }
  }

  await safeDelete("returns");
  await safeDelete("order_items");
  await safeDelete("orders");
  await safeDelete("products");
  await safeDelete("users");

  const productsSeed = [
    { name: "Smartphone X", category: "Electronics", price: 45000, image_url: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9", risk_level: "high" },
    { name: "Noise Cancelling Headphones", category: "Electronics", price: 12000, image_url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e", risk_level: "medium" },
    { name: "Casual Hoodie", category: "Clothing", price: 2200, image_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab", risk_level: "low" },
    { name: "Running Shoes", category: "Footwear", price: 3800, image_url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff", risk_level: "medium" },
    { name: "UltraFit Sneakers", category: "Shoes", price: 5200, image_url: "https://images.unsplash.com/photo-1460353581641-37baddab0fa2", risk_level: "low" },
    { name: "Classic White Tee", category: "T-shirts", price: 999, image_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab", risk_level: "low" },
    { name: "Denim Jacket", category: "Fashion", price: 2899, image_url: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246", risk_level: "low" },
    { name: "Bluetooth Earbuds Pro", category: "Headphones", price: 6999, image_url: "https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46", risk_level: "medium" },
    { name: "Pro Camera Phone", category: "Phones", price: 58999, image_url: "https://images.unsplash.com/photo-1598327105666-5b89351aff97", risk_level: "high" },
    { name: "Smartwatch Z", category: "Accessories", price: 7999, image_url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30", risk_level: "medium" },
    { name: "Matte Lipstick Set", category: "Makeup", price: 1499, image_url: "https://images.unsplash.com/photo-1583241800698-1f65f97da2f5", risk_level: "low" },
    { name: "Glow Foundation", category: "Beauty", price: 1899, image_url: "https://images.unsplash.com/photo-1522338242992-e1a54906a8da", risk_level: "low" },
    { name: "Hydrating Serum", category: "Beauty", price: 1299, image_url: "https://images.unsplash.com/photo-1556228578-8c89e6adf883", risk_level: "low" },
    { name: "Leather Crossbody Bag", category: "Accessories", price: 3499, image_url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff", risk_level: "low" },
    { name: "Gaming Laptop 15", category: "Electronics", price: 89999, image_url: "https://images.unsplash.com/photo-1517336714739-489689fd1ca8", risk_level: "high" },
    { name: "Mechanical Keyboard", category: "Electronics", price: 4599, image_url: "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae", risk_level: "medium" },
    { name: "Designer Sunglasses", category: "Accessories", price: 2599, image_url: "https://images.unsplash.com/photo-1511499767150-a48a237f0083", risk_level: "low" },
    { name: "Athleisure Joggers", category: "Fashion", price: 1999, image_url: "https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb", risk_level: "low" },
    { name: "Canvas Backpack", category: "Accessories", price: 2199, image_url: "https://images.unsplash.com/photo-1491637639811-60e2756cc1c7", risk_level: "low" },
    { name: "Wireless Charger Pad", category: "Electronics", price: 1699, image_url: "https://images.unsplash.com/photo-1587033411391-5d9e51cce126", risk_level: "medium" },
    { name: "Premium Hair Dryer", category: "Beauty", price: 3999, image_url: "https://images.unsplash.com/photo-1522338140262-f46f5913618a", risk_level: "medium" },
    { name: "Skincare Gift Box", category: "Beauty", price: 2999, image_url: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b", risk_level: "low" },
    { name: "Sports Cap", category: "Accessories", price: 799, image_url: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b", risk_level: "low" },
    { name: "Minimalist Analog Watch", category: "Accessories", price: 4999, image_url: "https://images.unsplash.com/photo-1524592094714-0f0654e20314", risk_level: "medium" },
    { name: "Streetwear Oversized Tee", category: "T-shirts", price: 1299, image_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab", risk_level: "low" },
    { name: "Portable Bluetooth Speaker", category: "Electronics", price: 3499, image_url: "https://images.unsplash.com/photo-1589003077984-894e133dabab", risk_level: "medium" },
  ];

  const { data: products, error: productErr } = await supabase.from("products").insert(productsSeed).select("*");
  if (productErr) throw new Error(mapSupabaseError(productErr));

  const usersSeed = [
    {
      name: "Genuine User",
      email: "genuine@trustchain.com",
      password: await bcrypt.hash("password123", 10),
      aadhaar_id: "AADHAAR-GEN-001",
      role: "user",
      trust_score: 96,
      fraud_history: 0,
    },
    {
      name: "Fraud User",
      email: "fraud@trustchain.com",
      password: await bcrypt.hash("password123", 10),
      aadhaar_id: "AADHAAR-FRAUD-001",
      role: "user",
      trust_score: 58,
      fraud_history: 4,
    },
    {
      name: "Admin User",
      email: "admin@trustchain.com",
      password: await bcrypt.hash("password123", 10),
      aadhaar_id: "AADHAAR-ADMIN-001",
      role: "admin",
      trust_score: 100,
      fraud_history: 0,
    },
  ];

  // Hash Aadhaar IDs before storing for privacy
  usersSeed.forEach((u) => {
    if (u.aadhaar_id) {
      u.aadhaar_id = crypto.createHash("sha256").update(String(u.aadhaar_id)).digest("hex");
    }
  });

  const { data: users, error: userErr } = await supabase.from("users").insert(usersSeed).select("*");
  if (userErr) throw new Error(mapSupabaseError(userErr));

  const genuine = users.find((u) => u.email === "genuine@trustchain.com");
  const fraud = users.find((u) => u.email === "fraud@trustchain.com");
  const admin = users.find((u) => u.email === "admin@trustchain.com");
  const hoodie = products.find((p) => p.name === "Casual Hoodie");
  const phone = products.find((p) => p.name === "Smartphone X");

  const now = new Date();
  const genuineDate = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
  const fraudDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  function extractMissingColumns(message = "") {
    const columns = new Set();
    const bracketMatch = message.match(/Could not find the '([a-zA-Z0-9_]+)' column/);
    if (bracketMatch) columns.add(bracketMatch[1]);
    const quoteMatches = [...message.matchAll(/column "([a-zA-Z0-9_]+)" does not exist/gi)];
    quoteMatches.forEach((m) => columns.add(m[1]));
    return Array.from(columns);
  }

  async function insertOrder(orderData) {
    let payload = { ...orderData };
    while (true) {
      const { data, error } = await supabase.from("orders").insert([payload]).select("id").maybeSingle();
      if (!error) return data;

      const missing = extractMissingColumns(error.message);
      if (missing.length > 0) {
        missing.forEach((field) => delete payload[field]);
        continue;
      }

      throw new Error(mapSupabaseError(error));
    }
  }

  async function safeInsertReturns(returnsData) {
    let payload = returnsData.map((item) => ({ ...item }));
    while (true) {
      const { error } = await supabase.from("returns").insert(payload);
      if (!error) return;
      const missing = extractMissingColumns(error.message);
      if (missing.length > 0) {
        payload.forEach((item) => missing.forEach((field) => delete item[field]));
        continue;
      }
      throw new Error(mapSupabaseError(error));
    }
  }

  async function safeInsertUserReturnPatterns(patterns) {
    let payload = patterns.map((item) => ({ ...item }));
    while (true) {
      const { error } = await supabase.from("user_return_patterns").insert(payload);
      if (!error) return;
      const missing = extractMissingColumns(error.message);
      if (missing.length > 0) {
        payload.forEach((item) => missing.forEach((field) => delete item[field]));
        continue;
      }
      if (error.code === "PGRST205") {
        console.warn("user_return_patterns table missing in remote schema, skipping return pattern seed");
        return;
      }
      throw new Error(mapSupabaseError(error));
    }
  }

  const genuineOrderId = uuidv4();
  const genuineReceipt = generateReceiptHash({ orderId: genuineOrderId, user: genuine.id, totalAmount: hoodie.price, placedAt: genuineDate });
  const genuineOrder = await insertOrder({
    id: genuineOrderId,
    order_code: genuineOrderId.slice(0, 8).toUpperCase(),
    user_id: genuine.id,
    total_amount: hoodie.price,
    receipt_hash: genuineReceipt,
    created_at: genuineDate.toISOString(),
  });

  const fraudOrderId = uuidv4();
  const fraudReceipt = generateReceiptHash({ orderId: fraudOrderId, user: fraud.id, totalAmount: phone.price, placedAt: fraudDate });
  const fraudOrder = await insertOrder({
    id: fraudOrderId,
    order_code: fraudOrderId.slice(0, 8).toUpperCase(),
    user_id: fraud.id,
    total_amount: phone.price,
    receipt_hash: fraudReceipt,
    created_at: fraudDate.toISOString(),
  });

  const orderItemsSeed = [
    { order_id: genuineOrder.id, product_id: hoodie.id, quantity: 1, unit_price: hoodie.price },
    { order_id: fraudOrder.id, product_id: phone.id, quantity: 1, unit_price: phone.price },
  ];
  const { error: itemErr } = await supabase.from("order_items").insert(orderItemsSeed);
  if (itemErr) {
    if (itemErr.code === "PGRST205") {
      console.warn("order_items table missing in remote schema, skipping order item seed");
    } else {
      throw new Error(mapSupabaseError(itemErr));
    }
  }

  const returnsSeed = [
    {
      order_id: fraudOrder.id,
      user_id: fraud.id,
      reason: "Fraudulent delivery claim",
      reason_type: "defective",
      narrative_score: 32,
      trust_score_after: 45,
      status: "flagged",
      risk_signals: ["high value", "recent account"],
      receipt_valid: true,
      otp_required: true,
      otp_verified: false,
      evidence_required: true,
      proof_url: null,
      created_at: new Date(fraudDate.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      product_id: phone.id,
    },
    {
      order_id: genuineOrder.id,
      user_id: genuine.id,
      reason: "Changed mind",
      reason_type: "not_received",
      narrative_score: 78,
      trust_score_after: 92,
      status: "approved",
      risk_signals: ["low risk"],
      receipt_valid: true,
      otp_required: false,
      otp_verified: true,
      evidence_required: false,
      proof_url: null,
      created_at: new Date(genuineDate.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      product_id: hoodie.id,
    },
  ];

  await safeInsertReturns(returnsSeed);

  const { error: otpErr } = await supabase.from("otp_logs").insert([
    {
      user_id: fraud.id,
      mobile: "+911234567890",
      status: "failed",
      reason: "Incorrect OTP",
      attempt_number: 1,
      created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    },
    {
      user_id: fraud.id,
      mobile: "+911234567890",
      status: "sent",
      reason: null,
      attempt_number: 2,
      created_at: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    },
    {
      user_id: genuine.id,
      mobile: "+919876543210",
      status: "verified",
      reason: null,
      attempt_number: 1,
      created_at: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    },
  ]);
  if (otpErr) {
    if (otpErr.code === "PGRST205") {
      console.warn("otp_logs table missing in remote schema, skipping OTP log seed");
    } else {
      throw new Error(mapSupabaseError(otpErr));
    }
  }

  const { error: decisionErr } = await supabase.from("fraud_decisions").insert([
    {
      user_id: fraud.id,
      order_id: fraudOrder.id,
      decision: "flagged",
      reason: "High-value return + OTP failure",
      triggered_rules: ["Multiple OTP failures", "Suspicious return pattern"],
    },
  ]);
  if (decisionErr) {
    if (decisionErr.code === "PGRST205") {
      console.warn("fraud_decisions table missing in remote schema, skipping fraud decision seed");
    } else {
      throw new Error(mapSupabaseError(decisionErr));
    }
  }

  const fraudRulesSeed = [
    {
      rule_name: "Multiple OTP failures",
      rule_type: "otp_failures",
      condition_value: 2,
      condition_text: "2 failed OTP attempts in 1 hour",
      action: "flag",
      priority: 1,
      created_by: admin?.id || genuine.id,
    },
    {
      rule_name: "High velocity order placement",
      rule_type: "velocity",
      condition_value: 2,
      condition_text: "2 orders in 1 minute",
      action: "flag",
      priority: 2,
      created_by: admin?.id || genuine.id,
    },
    {
      rule_name: "Manual review required",
      rule_type: "manual",
      condition_value: 0,
      condition_text: "Manual inspection for suspicious accounts",
      action: "require_verification",
      priority: 3,
      created_by: admin?.id || genuine.id,
    },
  ];

  const { error: rulesErr } = await supabase.from("fraud_rules").insert(fraudRulesSeed);
  if (rulesErr) {
    if (rulesErr.code === "PGRST205") {
      console.warn("fraud_rules table missing in remote schema, skipping fraud rules seed");
    } else {
      throw new Error(mapSupabaseError(rulesErr));
    }
  }

  const { error: alertErr } = await supabase.from("system_alerts").insert([
    {
      alert_type: "otp_failures",
      severity: "warning",
      user_id: fraud.id,
      order_id: fraudOrder.id,
      message: "Multiple OTP failures detected for user",
      is_resolved: false,
    },
    {
      alert_type: "high_fraud",
      severity: "critical",
      user_id: fraud.id,
      order_id: fraudOrder.id,
      message: "High fraud risk detected for pending return",
      is_resolved: false,
    },
  ]);
  if (alertErr) {
    if (alertErr.code === "PGRST205") {
      console.warn("system_alerts table missing in remote schema, skipping alerts seed");
    } else {
      throw new Error(mapSupabaseError(alertErr));
    }
  }

  const { error: logErr } = await supabase.from("admin_action_logs").insert([
    {
      admin_id: admin?.id || genuine.id,
      action_type: "create_rule",
      target_user_id: fraud.id,
      target_order_id: fraudOrder.id,
      details: { rule: "Multiple OTP failures" },
    },
  ]);
  if (logErr) {
    if (logErr.code === "PGRST205") {
      console.warn("admin_action_logs table missing in remote schema, skipping admin action log seed");
    } else {
      throw new Error(mapSupabaseError(logErr));
    }
  }

  const { error: timelineErr } = await supabase.from("user_risk_timeline").insert([
    {
      user_id: fraud.id,
      previous_score: 68,
      new_score: 55,
      reason: "Multiple OTP failures",
      risk_event: "otp_issue",
    },
    {
      user_id: genuine.id,
      previous_score: 92,
      new_score: 96,
      reason: "No recent fraud signals",
      risk_event: "account_health",
    },
  ]);
  if (timelineErr) {
    if (timelineErr.code === "PGRST205") {
      console.warn("user_risk_timeline table missing in remote schema, skipping risk timeline seed");
    } else {
      throw new Error(mapSupabaseError(timelineErr));
    }
  }

  const { error: feedbackErr } = await supabase.from("vendor_feedback").insert([
    { user_id: fraud.id, rating: -1 },
    { user_id: genuine.id, rating: 1 },
  ]);
  if (feedbackErr) {
    if (feedbackErr.code === "PGRST205") {
      console.warn("vendor_feedback table missing in remote schema, skipping vendor feedback seed");
    } else {
      throw new Error(mapSupabaseError(feedbackErr));
    }
  }

  await safeInsertUserReturnPatterns([
    { user_id: fraud.id, reason_type: "defective", decision: "flagged" },
    { user_id: fraud.id, reason_type: "defective", decision: "rejected" },
    { user_id: fraud.id, reason_type: "not_received", decision: "flagged" },
  ]);
}

async function ensureAdminUser() {
  const { data: adminUser, error } = await supabase.from("users").select("id").eq("role", "admin").maybeSingle();
  if (error) throw new Error(mapSupabaseError(error));
  if (!adminUser) {
    const password = await bcrypt.hash("password123", 10);
    const { error: createErr } = await supabase.from("users").insert({
      name: "Admin User",
      email: "admin@trustchain.com",
      password,
      aadhaar_id: "AADHAAR-ADMIN-001",
      role: "admin",
      trust_score: 100,
      fraud_history: 0,
    });
    if (createErr) throw new Error(mapSupabaseError(createErr));
    console.log("Created missing admin user admin@trustchain.com");
  }
}

module.exports = { seedCoreData, ensureAdminUser };
