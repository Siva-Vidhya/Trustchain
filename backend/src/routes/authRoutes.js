const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const twilio = require("twilio");
const supabase = require("../utils/supabase");
const { mapSupabaseError } = require("../utils/errors");

const router = express.Router();
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

// Stores only hashed Aadhaar keyed by mobile while OTP is in-flight.
const pendingOtpSessions = new Map();
// Demo OTP store for development
const aadhaarOtpStore = new Map();

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password, aadhaarId } = req.body;
    const aadhaarHash = crypto.createHash("sha256").update(String(aadhaarId || "")).digest("hex");

    const { data: existingEmail } = await supabase.from("users").select("*").eq("email", email).maybeSingle();
    if (existingEmail) return res.status(400).json({ message: "Email already exists" });

    const { data: existingAadhaar } = await supabase.from("users").select("*").eq("aadhaar_id", aadhaarHash).maybeSingle();
    if (existingAadhaar) return res.status(400).json({ message: "Aadhaar ID already linked to another account" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const { data: user, error } = await supabase
      .from("users")
      .insert({ name, email, password: hashedPassword, aadhaar_id: aadhaarHash, role: "user", trust_score: 100 })
      .select("*")
      .single();

    if (error) return res.status(500).json({ message: "Signup failed", error: mapSupabaseError(error) });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({
      token,
      user: {
        _id: user.id,
        name: user.name,
        email: user.email,
        aadhaarId: "***masked***",
        trustScore: user.trust_score || 100,
        trust_score: user.trust_score || 100,
        fraudHistory: user.fraud_history || 0,
        role: user.role || "user",
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Signup failed", error: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (error || !user) return res.status(400).json({ message: "Invalid credentials" });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({
      token,
      user: {
        _id: user.id,
        name: user.name,
        email: user.email,
        aadhaarId: "***masked***",
        trustScore: user.trust_score || 100,
        trust_score: user.trust_score || 100,
        fraudHistory: user.fraud_history || 0,
        role: user.role || "user",
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed", error: error.message });
  }
});

const requestOtpHandler = async (req, res) => {
  try {
    const { mobile, aadhaar } = req.body;
    if (!mobile || !/^(\+91)?[6-9]\d{9}$/.test(String(mobile))) {
      return res.status(400).json({ success: false, message: "Invalid mobile number", status: "invalid_mobile" });
    }
    if (!aadhaar || !/^[0-9]{12}$/.test(String(aadhaar))) {
      return res.status(400).json({ success: false, message: "Invalid Aadhaar", status: "invalid_aadhaar" });
    }

    const mobileString = String(mobile);
    const formattedMobile = mobileString.startsWith("+") ? mobileString : "+91" + mobileString;
    const aadhaarHash = crypto.createHash("sha256").update(String(aadhaar)).digest("hex");

    pendingOtpSessions.set(formattedMobile, {
      aadhaarHash,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    console.log("OTP request", { mobile: formattedMobile, aadhaarHash });

    try {
      await twilioClient.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verifications.create({
          to: formattedMobile,
          channel: "sms",
        });

      return res.json({ success: true, message: "OTP sent successfully", status: "sent" });
    } catch (twilioError) {
      if (twilioError.code === 21608) {
        console.log("Twilio trial account: Number not verified", formattedMobile);
        if (process.env.NODE_ENV === 'production') {
          pendingOtpSessions.delete(formattedMobile);
          return res.status(400).json({ success: false, message: "Number not verified in Twilio trial", status: "trial_unverified" });
        } else {
          // Demo fallback for development
          const otp = '123456'; // Fixed for testing
          aadhaarOtpStore.set(aadhaarHash, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });
          console.log(`AADHAAR OTP generated (demo fallback): ${aadhaarHash} ${otp}`);
          return res.json({ success: true, message: "OTP generated (demo fallback)", status: "demo_sent" });
        }
      }
      console.error("Twilio send error:", twilioError.message);
      if (process.env.NODE_ENV === 'production') {
        pendingOtpSessions.delete(formattedMobile);
        return res.status(500).json({ success: false, message: "Failed to send OTP", status: "send_failed" });
      } else {
        // Demo fallback for other errors in development
        const otp = '123456'; // Fixed for testing
        aadhaarOtpStore.set(aadhaarHash, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });
        console.log(`AADHAAR OTP generated (demo fallback): ${aadhaarHash} ${otp}`);
        return res.json({ success: true, message: "OTP generated (demo fallback)", status: "demo_sent" });
      }
    }
  } catch (error) {
    console.error("request-otp error:", error.message || error);
    return res.status(500).json({ success: false, message: "Internal server error", status: "server_error" });
  }
};

const verifyOtpHandler = async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    if (!mobile || !/^(\+91)?[6-9]\d{9}$/.test(String(mobile))) {
      return res.status(400).json({ success: false, message: "Invalid mobile number", status: "invalid_mobile" });
    }
    if (!otp || !/^[0-9]{6}$/.test(String(otp))) {
      return res.status(400).json({ success: false, message: "Invalid OTP", status: "invalid_otp" });
    }

    const mobileString = String(mobile);
    const formattedMobile = mobileString.startsWith("+") ? mobileString : "+91" + mobileString;
    const pending = pendingOtpSessions.get(formattedMobile);
    if (!pending) {
      return res.status(400).json({ success: false, message: "OTP session not found. Request OTP again.", status: "session_not_found" });
    }
    if (Date.now() > pending.expiresAt) {
      pendingOtpSessions.delete(formattedMobile);
      return res.status(400).json({ success: false, message: "OTP session expired. Request OTP again.", status: "session_expired" });
    }

    // Check demo OTP first if in development
    if (process.env.NODE_ENV !== 'production') {
      console.log('Checking demo OTP for', pending.aadhaarHash);
      const stored = aadhaarOtpStore.get(pending.aadhaarHash);
      console.log('Stored:', stored);
      if (stored && Date.now() <= stored.expiresAt && stored.otp === String(otp)) {
        console.log('Demo OTP verified');
        aadhaarOtpStore.delete(pending.aadhaarHash);
        pendingOtpSessions.delete(formattedMobile);
        return res.json({
          success: true,
          message: "OTP verified (demo)",
          status: "verified",
          user: {
            id: crypto.randomUUID(),
            mobile: mobileString,
            aadhaarHash: pending.aadhaarHash,
          },
        });
      }
    }

    const verificationCheck = await twilioClient.verify.v2
      .services(process.env.TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks.create({
        to: formattedMobile,
        code: String(otp),
      });

    if (verificationCheck.status !== "approved") {
      return res.status(400).json({ success: false, message: "Invalid OTP", status: "invalid_otp" });
    }

    pendingOtpSessions.delete(formattedMobile);

    return res.json({
      success: true,
      message: "OTP verified",
      status: "verified",
      user: {
        id: crypto.randomUUID(),
        mobile: mobileString,
        aadhaarHash: pending.aadhaarHash,
      },
    });
  } catch (error) {
    console.error("verify-otp error:", error);
    return res.status(500).json({ success: false, message: "OTP verification failed", status: "verification_failed" });
  }
};

router.post("/send-otp", requestOtpHandler);
router.post("/verify-otp", verifyOtpHandler);

module.exports = router;
