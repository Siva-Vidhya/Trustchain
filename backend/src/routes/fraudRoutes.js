const express = require("express");
const multer = require("multer");
const auth = require("../utils/authMiddleware");
const adminOnly = require("../utils/adminMiddleware");
const supabase = require("../utils/supabase");
const {
  calculateDynamicTrustScore,
  evaluateFraudRules,
  getTrustScoreCategory,
  logOtpActivity,
  recordFraudDecision,
  logAdminAction,
  createSystemAlert,
} = require("../utils/trustEngine");

const isMissingTableError = (error) => error?.code === "PGRST205";
const isMissingColumnError = (error) => error?.code === "42703";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Server-Sent Events stream for real-time fraud feed
// Note: Auth is handled by adminOnly middleware which has localhost bypass
router.get('/stream', adminOnly, (req, res) => {
  res.writeHead(200, {
    Connection: 'keep-alive',
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
  });

  const broadcaster = require('../utils/broadcaster');
  broadcaster.addClient(res);

  // send initial comment to establish connection
  res.write(': connected\n\n');

  req.on('close', () => {
    broadcaster.removeClient(res);
    try { res.end(); } catch (e) {}
  });
});

// ===== REAL-TIME MONITORING =====

/**
 * GET /api/fraud/monitoring
 * Real-time fraud activity feed
 */
router.get("/monitoring", auth, adminOnly, async (req, res) => {
  try {
    const { limit = 50 } = req.query;

    const [otpLogsRes, fraudDecisionsRes, systemAlertsRes] = await Promise.all([
      supabase
        .from("otp_logs")
        .select("*, users(name, email)")
        .order("created_at", { ascending: false })
        .limit(limit / 3),
      supabase
        .from("fraud_decisions")
        .select("*, users(name, email), orders(id)")
        .order("created_at", { ascending: false })
        .limit(limit / 3),
      supabase
        .from("system_alerts")
        .select("*, users(name, email)")
        .eq("is_resolved", false)
        .order("created_at", { ascending: false })
        .limit(limit / 3),
    ]);

    if (otpLogsRes.error && !isMissingTableError(otpLogsRes.error)) throw otpLogsRes.error;
    if (fraudDecisionsRes.error && !isMissingTableError(fraudDecisionsRes.error)) throw fraudDecisionsRes.error;
    if (systemAlertsRes.error && !isMissingTableError(systemAlertsRes.error)) throw systemAlertsRes.error;

    const otpLogs = otpLogsRes.error ? [] : otpLogsRes.data || [];
    const fraudDecisions = fraudDecisionsRes.error ? [] : fraudDecisionsRes.data || [];
    const systemAlerts = systemAlertsRes.error ? [] : systemAlertsRes.data || [];

    const activity = [
      ...(otpLogs || []).map(log => ({
        type: "otp",
        status: log.status,
        user: log.users?.name || "Unknown",
        message: `OTP ${log.status}: ${log.mobile}`,
        timestamp: log.created_at,
        severity: log.status === 'failed' ? 'warning' : 'info',
      })),
      ...(fraudDecisions || []).map(decision => ({
        type: "fraud_decision",
        status: decision.decision,
        user: decision.users?.name || "Unknown",
        message: `Order ${decision.orders?.order_code || decision.orders?.id?.slice(0, 8).toUpperCase() || 'unknown'} - ${decision.decision}: ${decision.reason}`,
        timestamp: decision.created_at,
        severity: decision.decision === 'blocked' ? 'critical' : decision.decision === 'flagged' ? 'warning' : 'info',
      })),
      ...(systemAlerts || []).map(alert => ({
        type: "alert",
        status: alert.severity,
        user: alert.users?.name || "System",
        message: alert.message,
        timestamp: alert.created_at,
        severity: alert.severity,
      })),
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, limit);

    res.json({ success: true, activity, count: activity.length });
  } catch (error) {
    console.error("Fraud monitoring error:", error);
    res.status(500).json({ success: false, error: "Failed to load monitoring data" });
  }
});

// ===== TRUST SCORES =====

/**
 * GET /api/fraud/trust-scores
 * Get all users' trust scores
 */
router.get("/trust-scores", auth, adminOnly, async (req, res) => {
  try {
    const { data: users, error } = await supabase.from("users").select("*");
    if (error) throw error;

    const trustScores = await Promise.all(
      (users || []).map(async (user) => {
        const score = await calculateDynamicTrustScore(user.id, supabase);
        const category = getTrustScoreCategory(score);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          score,
          category: category.category,
          color: category.color,
          icon: category.icon,
        };
      })
    );

    res.json({ success: true, trustScores });
  } catch (error) {
    console.error("Trust scores error:", error);
    res.status(500).json({ success: false, error: "Failed to load trust scores" });
  }
});

/**
 * GET /api/fraud/trust-scores/:userId
 * Get specific user's trust score details
 */
router.get("/trust-scores/:userId", auth, adminOnly, async (req, res) => {
  try {
    const { userId } = req.params;

    const score = await calculateDynamicTrustScore(userId, supabase);
    const category = getTrustScoreCategory(score);

    const { data: timeline, error: timelineErr } = await supabase
      .from("user_risk_timeline")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (timelineErr && !isMissingTableError(timelineErr)) throw timelineErr;

    res.json({
      success: true,
      score,
      category: category.category,
      color: category.color,
      timeline: timeline || [],
    });
  } catch (error) {
    console.error("Trust score details error:", error);
    res.status(500).json({ success: false, error: "Failed to load trust score details" });
  }
});

// ===== OTP LOGS =====

/**
 * GET /api/fraud/otp-logs
 * Get OTP logs with filtering
 */
router.get("/otp-logs", auth, adminOnly, async (req, res) => {
  try {
    const { status, userId, limit = 100 } = req.query;

    let query = supabase.from("otp_logs").select("*, users(name, email)").order("created_at", { ascending: false });

    if (status) query = query.eq("status", status);
    if (userId) query = query.eq("user_id", userId);

    const { data, error } = await query.limit(limit);
    if (error) {
      if (isMissingTableError(error)) {
        return res.json({ success: true, logs: [] });
      }
      throw error;
    }

    res.json({ success: true, logs: data || [] });
  } catch (error) {
    console.error("OTP logs error:", error);
    res.status(500).json({ success: false, error: "Failed to load OTP logs" });
  }
});

/**
 * POST /api/fraud/otp-logs/rate-check
 * Check OTP rate limiting
 */
router.post("/otp-logs/rate-check", auth, async (req, res) => {
  try {
    const userId = req.user?.id;
    const { count, error } = await supabase
      .from("otp_logs")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .eq("status", "sent")
      .gte("created_at", new Date(Date.now() - 60 * 1000).toISOString());

    if (error) {
      if (isMissingTableError(error)) {
        return res.json({ success: true, attemptsInLastMin: 0, canRequest: true });
      }
      throw error;
    }

    const canRequest = (count || 0) < 3;
    res.json({ success: true, attemptsInLastMin: count || 0, canRequest });
  } catch (error) {
    console.error("Rate check error:", error);
    res.status(500).json({ success: false, error: "Failed to check rate limit" });
  }
});

// ===== FRAUD DECISIONS =====

/**
 * GET /api/fraud/decisions
 * Get fraud decisions with filtering
 */
router.get("/decisions", auth, adminOnly, async (req, res) => {
  try {
    const { decision, userId, limit = 100 } = req.query;

    let query = supabase.from("fraud_decisions").select("*, users(name, email), orders(id)").order("created_at", { ascending: false });

    if (decision) query = query.eq("decision", decision);
    if (userId) query = query.eq("user_id", userId);

    const { data, error } = await query.limit(limit);
    if (error) {
      if (isMissingTableError(error)) {
        return res.json({ success: true, decisions: [] });
      }
      throw error;
    }

    res.json({ success: true, decisions: data || [] });
  } catch (error) {
    console.error("Fraud decisions error:", error);
    res.status(500).json({ success: false, error: "Failed to load fraud decisions" });
  }
});

// ===== USER MANAGEMENT =====

/**
 * POST /api/fraud/user/:userId/block
 * Block a user
 */
router.post("/user/:userId/block", auth, adminOnly, async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    const { error } = await supabase.from("users").update({ trust_score: 0 }).eq("id", userId);

    if (error) throw error;

    await logAdminAction(req.user?.id, "block_user", userId, null, { reason }, supabase);
    await createSystemAlert("high_fraud", "critical", userId, null, `User blocked by admin: ${reason}`, supabase);

    res.json({ success: true, message: "User blocked" });
  } catch (error) {
    console.error("User block error:", error);
    res.status(500).json({ success: false, error: "Failed to block user" });
  }
});

/**
 * POST /api/fraud/user/:userId/trust-score
 * Update user trust score
 */
router.post("/user/:userId/trust-score", auth, adminOnly, async (req, res) => {
  try {
    const { userId } = req.params;
    const { newScore, reason } = req.body;

    const { data: user } = await supabase.from("users").select("trust_score").eq("id", userId).single();

    const { error } = await supabase.from("users").update({ trust_score: newScore }).eq("id", userId);

    if (error) throw error;

    // Log timeline
    await supabase.from("user_risk_timeline").insert({
      user_id: userId,
      previous_score: user?.trust_score,
      new_score: newScore,
      reason,
      risk_event: "admin_adjustment",
    });

    await logAdminAction(req.user?.id, "update_trust_score", userId, null, { newScore, reason }, supabase);

    res.json({ success: true, message: "Trust score updated" });
  } catch (error) {
    console.error("Trust score update error:", error);
    res.status(500).json({ success: false, error: "Failed to update trust score" });
  }
});

// ===== ANALYTICS =====

/**
 * GET /api/fraud/analytics
 * Get fraud analytics and trends
 */
router.get("/analytics", auth, adminOnly, async (req, res) => {
  try {
    const { dateRange = "7d" } = req.query;
    const daysAgo = parseInt(dateRange) || 7;
    const startDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

    const [fraudDecisions, otpLogs, alerts] = await Promise.all([
      supabase
        .from("fraud_decisions")
        .select("decision, created_at")
        .gte("created_at", startDate),
      supabase
        .from("otp_logs")
        .select("status, created_at")
        .gte("created_at", startDate),
      supabase
        .from("system_alerts")
        .select("severity, created_at")
        .gte("created_at", startDate),
    ]);

    const fraudDecisionsData = fraudDecisions.error && isMissingTableError(fraudDecisions.error) ? [] : fraudDecisions.data || [];
    const otpLogsData = otpLogs.error && isMissingTableError(otpLogs.error) ? [] : otpLogs.data || [];
    const alertsData = alerts.error && isMissingTableError(alerts.error) ? [] : alerts.data || [];

    // Process data for charts
    const fraudByDay = {};
    const otpByStatus = { sent: 0, verified: 0, failed: 0, expired: 0 };
    const alertBySeverity = { critical: 0, warning: 0, info: 0 };

    (fraudDecisionsData || []).forEach(d => {
      const day = new Date(d.created_at).toISOString().split('T')[0];
      fraudByDay[day] = (fraudByDay[day] || 0) + 1;
    });

    (otpLogsData || []).forEach(log => {
      otpByStatus[log.status] = (otpByStatus[log.status] || 0) + 1;
    });

    (alertsData || []).forEach(alert => {
      alertBySeverity[alert.severity] = (alertBySeverity[alert.severity] || 0) + 1;
    });

    res.json({
      success: true,
      fraudByDay,
      otpByStatus,
      alertBySeverity,
      totalFraudAttempts: (fraudDecisionsData || []).length,
      totalOtpAttempts: (otpLogsData || []).length,
      totalAlerts: (alertsData || []).length,
    });
  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({ success: false, error: "Failed to load analytics" });
  }
});

// ===== SYSTEM ALERTS =====

/**
 * GET /api/fraud/alerts
 * Get system alerts
 */
router.get("/alerts", auth, adminOnly, async (req, res) => {
  try {
    const { isResolved = false, limit = 50 } = req.query;

    const { data, error } = await supabase
      .from("system_alerts")
      .select("*, users(name, email)")
      .eq("is_resolved", isResolved === "false")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Alerts error:", error);
      return res.json({ success: true, alerts: [] });
    }
    res.json({ success: true, alerts: data || [] });
  } catch (error) {
    console.error("Alerts error:", error);
    res.json({ success: true, alerts: [] });
  }
});

/**
 * PUT /api/fraud/alerts/:alertId/resolve
 * Resolve alert
 */
router.put("/alerts/:alertId/resolve", auth, adminOnly, async (req, res) => {
  try {
    const { alertId } = req.params;

    const { error } = await supabase
      .from("system_alerts")
      .update({ is_resolved: true, resolved_at: new Date().toISOString() })
      .eq("id", alertId);

    if (error) throw error;
    res.json({ success: true, message: "Alert resolved" });
  } catch (error) {
    console.error("Alert resolve error:", error);
    res.status(500).json({ success: false, error: "Failed to resolve alert" });
  }
});

// ===== ADMIN LOGS =====

/**
 * GET /api/fraud/admin-logs
 * Get admin action logs
 */
router.get("/admin-logs", auth, adminOnly, async (req, res) => {
  try {
    const { limit = 100 } = req.query;

    const { data, error } = await supabase
      .from("admin_action_logs")
      .select("*, users(name, email)")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Admin logs error:", error);
      return res.json({ success: true, logs: [] });
    }
    res.json({ success: true, logs: data || [] });
  } catch (error) {
    console.error("Admin logs error:", error);
    res.json({ success: true, logs: [] });
  }
});

// ===== IMAGE ANALYSIS =====

/**
 * POST /api/fraud/analyze-image
 * Analyze uploaded images for fraud detection
 */
router.post("/analyze-image", auth, upload.array("images", 3), async (req, res) => {
  try {
    const files = req.files || [];
    if (!files.length) {
      return res.status(400).json({ error: "No images provided" });
    }

    let totalFraudScore = 0;
    const reasons = [];
    const analyses = [];

    for (const file of files) {
      const analysis = await analyzeImageForFraud(file.buffer, file.originalname);
      analyses.push(analysis);
      totalFraudScore += analysis.fraudScore;
      reasons.push(...analysis.reasons);
    }

    const avgFraudScore = totalFraudScore / files.length;
    let decision = "APPROVE";
    if (avgFraudScore > 0.7) decision = "REJECT";
    else if (avgFraudScore > 0.4) decision = "FLAG";

    res.json({
      fraudScore: avgFraudScore,
      decision,
      reasons: [...new Set(reasons)], // unique reasons
      analyses,
    });
  } catch (error) {
    console.error("Image analysis error:", error);
    res.status(500).json({ error: "Image analysis failed" });
  }
});

module.exports = router;
