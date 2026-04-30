import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { requestAadhaarOtp, verifyAadhaarOtp } from "../utils/aadhaarOtp";

export default function Login() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [form, setForm] = useState({});
  const [otpStep, setOtpStep] = useState(null); // null | "request" | "verify"
  const [otpMessage, setOtpMessage] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const navigate = useNavigate();
  const { setUser, user } = useApp();
  const aadhaarVerified = !isAdmin && /^\d{12}$/.test(form.aadhaar || "");

  const handleLogin = async () => {
    if (loginLoading) return; // Prevent double-click
    setLoginLoading(true);
    
    try {
      if (isAdmin) {
        const adminIdentifier = String(form.username || "").trim().toLowerCase();
        const adminPassword = String(form.password || "").trim();
        const isSeededAdmin = (adminIdentifier === "admin" || adminIdentifier === "admin@trustchain.com") && adminPassword === "password123";

        if (isSeededAdmin) {
          const nextUser = { id: "admin", role: "admin" };
          localStorage.setItem("user", JSON.stringify(nextUser));
          setUser(nextUser);
          // Wait a moment for state to update, then navigate
          setTimeout(() => {
            navigate("/admin", { replace: true });
          }, 100);
        } else {
          alert("Invalid admin credentials");
          setLoginLoading(false);
        }
      } else {
        if (!form.name || !form.email || !form.mobile || !form.aadhaar) {
          alert("Fill all fields");
          setLoginLoading(false);
          return;
        }

        if (otpStep !== "done") {
          alert("Verify OTP before login");
          setLoginLoading(false);
          return;
        }

        if (form.aadhaar.length !== 12) {
          alert("Invalid Aadhaar");
          setLoginLoading(false);
          return;
        }

        const nextUser = {
          id: crypto.randomUUID(),
          role: "user",
          name: form.name,
          email: form.email,
          trustScore: 100,
        };

        localStorage.setItem("user", JSON.stringify(nextUser));
        setUser(nextUser);
        // Wait a moment for state to update, then navigate
        setTimeout(() => {
          navigate("/shop", { replace: true });
        }, 100);
      }
    } catch (err) {
      console.error("Login error:", err);
      alert("Login failed. Please try again.");
      setLoginLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!form.aadhaar || form.aadhaar.length !== 12) {
      setOtpMessage("Please enter a valid 12-digit Aadhaar");
      return;
    }
    if (!form.mobile || !/^\d{10}$/.test(form.mobile)) {
      setOtpMessage("Please enter a valid 10-digit mobile number");
      return;
    }
    setOtpLoading(true);
    const result = await requestAadhaarOtp(form.aadhaar, form.mobile);
    setOtpMessage(result.success ? "✓ " + result.message : "✗ " + result.error);
    if (result.success) setOtpStep("verify");
    setOtpLoading(false);
  };

  const handleVerifyOtp = async () => {
    if (!form.otp || form.otp.length !== 6) {
      setOtpMessage("Please enter a valid 6-digit OTP");
      return;
    }
    setOtpLoading(true);
    const result = await verifyAadhaarOtp(form.aadhaar, form.otp, form.mobile);
    setOtpMessage(result.verified ? "✓ Aadhaar verified securely!" : "✗ " + result.error);
    if (result.verified) setOtpStep("done");
    setOtpLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-stretch">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-violet-700 via-indigo-600 to-sky-500 px-12 py-14">
        <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.26),_transparent_32%),radial-gradient(circle_at_bottom_left,_rgba(255,255,255,0.18),_transparent_28%)]" />
        <div className="absolute -top-10 -right-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-16 -left-16 h-80 w-80 rounded-full bg-sky-200/10 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between max-w-xl">
          <div>
            <p className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-1 text-xs font-medium tracking-[0.24em] uppercase text-white/85 backdrop-blur">
              Powered by TrustChain
            </p>
            <h1 className="mt-8 text-5xl font-semibold leading-tight text-white sm:text-6xl">
              Welcome to Nemo
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-white/85">
              Shop smarter. Shop secure.
            </p>
          </div>

          <div className="relative mt-16 rounded-[2rem] border border-white/15 bg-white/10 p-6 backdrop-blur-xl shadow-2xl shadow-slate-950/30">
            <div className="absolute -top-4 right-8 h-10 w-10 rounded-full bg-white/20" />
            <div className="absolute bottom-6 left-6 h-4 w-4 rounded-full bg-sky-200/70" />
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-white/70">Trusted commerce</p>
                <p className="mt-2 text-2xl font-semibold text-white">Secure checkout, verified users</p>
              </div>
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                <div className="h-10 w-10 rounded-xl border border-white/50 bg-gradient-to-br from-white/80 to-white/20" />
              </div>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="h-2 rounded-full bg-white/35" />
              <div className="h-2 rounded-full bg-white/55" />
              <div className="h-2 rounded-full bg-white/25" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex w-full lg:w-1/2 items-center justify-center px-4 py-10 sm:px-8 bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-white">
        <div className="w-full max-w-md rounded-[2rem] border border-white/60 bg-white/85 p-8 shadow-[0_20px_70px_rgba(15,23,42,0.18)] backdrop-blur-xl ring-1 ring-slate-200/60 dark:border-slate-800/80 dark:bg-slate-900/85 dark:ring-slate-800/60">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-600 dark:text-violet-300">Nemo access</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              {isAdmin ? "Admin Login" : "User Login"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Sign in to continue into your secure Nemo workspace.
            </p>
          </div>

          <div className="mb-7 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              onClick={() => setIsAdmin(false)}
              className={`rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-300 ${
                !isAdmin
                  ? "bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-500/25"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              User Login
            </button>
            <button
              onClick={() => setIsAdmin(true)}
              className={`rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-300 ${
                isAdmin
                  ? "bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-lg shadow-violet-500/25"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              Admin Login
            </button>
          </div>

          <div className="space-y-4">
            {!isAdmin && (
              <>
                <input
                  placeholder="Name"
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                />
                <input
                  placeholder="Email"
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                />
                <input
                  placeholder="Mobile"
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                />
                <div>
                  <input
                    placeholder="Aadhaar"
                    onChange={(e) => setForm({ ...form, aadhaar: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                  />
                  {aadhaarVerified && !otpStep && (
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={handleRequestOtp}
                        disabled={otpLoading}
                        className="flex-1 text-xs font-medium bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600 disabled:opacity-60 transition"
                      >
                        {otpLoading ? "Requesting..." : "Verify with OTP"}
                      </button>
                    </div>
                  )}
                  {otpStep === "verify" && (
                    <div className="mt-2 space-y-2">
                      <input
                        placeholder="6-digit OTP"
                        type="text"
                        maxLength="6"
                        onChange={(e) => setForm({ ...form, otp: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                      />
                      <button
                        onClick={handleVerifyOtp}
                        disabled={otpLoading || !form.otp}
                        className="w-full text-xs font-medium bg-emerald-500 text-white px-2 py-1 rounded hover:bg-emerald-600 disabled:opacity-60 transition"
                      >
                        {otpLoading ? "Verifying..." : "Verify OTP"}
                      </button>
                    </div>
                  )}
                  {otpMessage && (
                    <p className={`mt-2 text-xs font-medium ${otpMessage.startsWith("✓") ? "text-emerald-600" : "text-rose-600"}`}>
                      {otpMessage}
                    </p>
                  )}
                  {otpStep === "done" && (
                    <p className="mt-2 text-xs font-medium text-emerald-600">✓ Aadhaar verified securely</p>
                  )}
                </div>
              </>
            )}

            {isAdmin && (
              <>
                <input
                  placeholder="Username"
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                />
                <input
                  placeholder="Password"
                  type="password"
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-500/15 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                />
              </>
            )}

            <button
              onClick={handleLogin}
              disabled={loginLoading}
              className="group mt-2 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-sky-500 px-4 py-3.5 font-semibold text-white shadow-lg shadow-violet-500/25 transition-transform duration-200 hover:scale-[1.02] hover:shadow-xl hover:shadow-violet-500/30 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <span className="transition-transform duration-200 group-hover:translate-x-0.5">{loginLoading ? "Logging in..." : "Login"}</span>
            </button>

            <button
              onClick={() => setIsAdmin(!isAdmin)}
              className="w-full text-sm font-medium text-slate-500 transition hover:text-violet-600 dark:text-slate-400 dark:hover:text-violet-300"
            >
              Switch to {isAdmin ? "User" : "Admin"} Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


