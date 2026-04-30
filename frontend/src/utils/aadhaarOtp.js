import api from "../api/client";

// Aadhaar OTP utility functions for privacy-preserving authentication

const formatMobile = (m) => m.startsWith("+") ? m : "+91" + m.trim();

export async function requestAadhaarOtp(aadhaar, mobile) {
  const trimmedMobile = String(mobile).trim();
  if (!/^[6-9]\d{9}$/.test(trimmedMobile)) {
    return { success: false, error: "Enter valid mobile number" };
  }
  try {
    const response = await api.post("/auth/send-otp", {
      mobile: formatMobile(trimmedMobile),
      aadhaar: String(aadhaar).trim(),
    });
    return { success: true, message: response.data?.note || "OTP generated successfully" };
  } catch (error) {
    const errorMsg = error.response?.data?.message || error.message || "OTP request failed";
    return { success: false, error: errorMsg };
  }
}

export async function verifyAadhaarOtp(_aadhaar, otp, mobile) {
  const trimmedMobile = String(mobile).trim();
  if (!/^[6-9]\d{9}$/.test(trimmedMobile)) {
    return { success: false, verified: false, error: "Enter valid mobile number" };
  }
  try {
    const response = await api.post("/auth/verify-otp", {
      mobile: formatMobile(trimmedMobile),
      otp: String(otp).trim(),
    });
    if (!response.data?.success) {
      throw new Error(response.data?.message || "OTP verification failed");
    }
    return { success: true, verified: true, user: response.data?.user };
  } catch (error) {
    const errorMsg = error.response?.data?.message || error.message || "OTP verification failed";
    return { success: false, verified: false, error: errorMsg };
  }
}

// Mask Aadhaar display (show only last 4 digits)
export function maskAadhaar(aadhaar) {
  if (!aadhaar || aadhaar.length < 4) return "****";
  return "**** **** " + aadhaar.slice(-4);
}
