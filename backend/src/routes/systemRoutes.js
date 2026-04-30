const express = require('express');
const router = express.Router();
const supabase = require('../utils/supabase');
const trustEngine = require('../utils/trustEngine');

// GET /api/system/health
router.get('/health', async (req, res) => {
  const result = {
    server: 'OK',
    database: 'Unknown',
    twilio: 'Unknown',
    uptime: Math.round(process.uptime()),
    errors: [],
  };

  // DB check (use products as a lightweight probe)
  try {
    const { error } = await supabase.from('products').select('id', { head: true, count: 'exact' });
    if (error) {
      result.database = 'Disconnected';
      result.errors.push({ source: 'database', message: error.message || String(error) });
      // create a system alert where available
      try { await trustEngine.createSystemAlert('db_probe', 'critical', null, null, `DB probe failed: ${error.message || error}`, supabase); } catch (e) {}
    } else {
      result.database = 'Connected';
    }
  } catch (err) {
    result.database = 'Disconnected';
    result.errors.push({ source: 'database', message: err.message || String(err) });
  }

  // Twilio / OTP probe — check configuration
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID || process.env.TWILIO_SID;
    const token = process.env.TWILIO_AUTH_TOKEN || process.env.TWILIO_TOKEN;
    if (sid && token) {
      result.twilio = 'Working';
    } else {
      result.twilio = 'Not Configured';
      result.errors.push({ source: 'twilio', message: 'TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not set' });
    }
  } catch (err) {
    result.twilio = 'Error';
    result.errors.push({ source: 'twilio', message: err.message || String(err) });
  }

  return res.json(result);
});

// GET /api/system/stats - lightweight counters for admin dashboard
router.get('/stats', async (req, res) => {
  const out = { activeUsers: 0, fraudAttempts: 0, otpRequests: 0 };
  try {
    const u = await supabase.from('users').select('id', { head: true, count: 'exact' });
    if (!u.error) out.activeUsers = u.count || 0;
  } catch (e) {
    // ignore
  }

  try {
    const f = await supabase.from('fraud_decisions').select('id', { head: true, count: 'exact' });
    if (!f.error) out.fraudAttempts = f.count || 0;
  } catch (e) {}

  try {
    const o = await supabase.from('otp_logs').select('id', { head: true, count: 'exact' });
    if (!o.error) out.otpRequests = o.count || 0;
  } catch (e) {}

  return res.json(out);
});

// GET /api/system/check
router.get('/check', async (req, res) => {
  const result = {
    checkout: 'OK',
    returns: 'OK',
    trustScore: 'OK',
    admin: 'OK',
    details: [],
  };

  try {
    const productsProbe = await supabase.from('products').select('id', { head: true, count: 'exact' });
    if (productsProbe.error) {
      result.checkout = 'FAIL';
      result.details.push({ source: 'products', message: productsProbe.error.message || String(productsProbe.error) });
    }
  } catch (err) {
    result.checkout = 'FAIL';
    result.details.push({ source: 'products', message: err.message || String(err) });
  }

  try {
    const returnsProbe = await supabase.from('returns').select('id', { head: true, count: 'exact' });
    if (returnsProbe.error) {
      result.returns = 'FAIL';
      result.details.push({ source: 'returns', message: returnsProbe.error.message || String(returnsProbe.error) });
    }
  } catch (err) {
    result.returns = 'FAIL';
    result.details.push({ source: 'returns', message: err.message || String(err) });
  }

  try {
    const { data: firstUser, error: userErr } = await supabase.from('users').select('id').limit(1).maybeSingle();
    if (userErr || !firstUser?.id) {
      result.trustScore = 'FAIL';
      result.details.push({ source: 'users', message: userErr?.message || 'No users available' });
    } else {
      const score = await trustEngine.calculateDynamicTrustScore(firstUser.id, supabase);
      if (typeof score !== 'number' || Number.isNaN(score)) {
        result.trustScore = 'FAIL';
        result.details.push({ source: 'trustEngine', message: 'Trust score calculation failed' });
      } else {
        result.details.push({ source: 'trustEngine', score });
      }
    }
  } catch (err) {
    result.trustScore = 'FAIL';
    result.details.push({ source: 'trustEngine', message: err.message || String(err) });
  }

  try {
    const adminProbe = await supabase.from('users').select('id', { head: true, count: 'exact' });
    if (adminProbe.error) {
      result.admin = 'FAIL';
      result.details.push({ source: 'adminProbe', message: adminProbe.error.message || String(adminProbe.error) });
    }
  } catch (err) {
    result.admin = 'FAIL';
    result.details.push({ source: 'adminProbe', message: err.message || String(err) });
  }

  return res.json(result);
});

module.exports = router;
