import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useApp } from "../context/AppContext";

function AuthPage() {
  const [isSignup, setIsSignup] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", aadhaarId: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { setUser, user, showToast } = useApp();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isSignup ? "/auth/signup" : "/auth/login";
      const payload = isSignup ? form : { email: form.email, password: form.password };
      const { data } = await api.post(endpoint, payload);
      localStorage.setItem("trustchain_token", data.token);
      setUser(data.user);
      showToast(isSignup ? "Account created successfully." : "Logged in successfully.");
      // Safe redirect with slight delay to ensure state is updated
      setTimeout(() => {
        navigate(data.user?.role === "admin" ? "/admin" : "/shop", { replace: true });
      }, 100);
    } catch (err) {
      setError(err.response?.data?.message || "Auth failed");
      showToast("Authentication failed.", "error");
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="max-w-md mx-auto card p-6 mt-8">
        <h2 className="text-xl font-semibold">Account</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{user.name}</p>
        <p className="text-sm text-slate-500">{user.email}</p>
        <p className="text-sm text-slate-500 uppercase mt-1">Role: {user.role || "user"}</p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto card p-6 mt-8">
      <h2 className="text-xl font-semibold mb-4">{isSignup ? "Create Nemo Account" : "Login to Nemo"}</h2>
      <p className="text-sm text-slate-500 mb-4">Aadhaar-based identity lock is enabled.</p>
      <p className="text-xs text-slate-500 mb-4">Shop smarter. Shop secure.</p>
      <form onSubmit={submit} className="space-y-3">
        {isSignup && <input className="w-full p-2 rounded border" placeholder="Full Name" onChange={(e) => setForm({ ...form, name: e.target.value })} />}
        <input className="w-full p-2 rounded border" placeholder="Email" type="email" onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="w-full p-2 rounded border" placeholder="Password" type="password" onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {isSignup && <input className="w-full p-2 rounded border" placeholder="Aadhaar ID (mock)" onChange={(e) => setForm({ ...form, aadhaarId: e.target.value })} />}
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button disabled={loading} className="w-full bg-brand-500 text-white py-2 rounded hover:bg-brand-700 transition disabled:opacity-60 disabled:cursor-not-allowed">{loading ? (isSignup ? "Signing up..." : "Logging in...") : (isSignup ? "Signup" : "Login")}</button>
      </form>
      <button className="text-sm mt-3 text-brand-500" onClick={() => setIsSignup((p) => !p)}>
        {isSignup ? "Already have an account? Login" : "Need an account? Signup"}
      </button>
      <div className="mt-4 text-xs text-slate-500">
        Demo users: `genuine@trustchain.com`, `fraud@trustchain.com`, `admin@trustchain.com` (password: `password123`)
      </div>
    </div>
  );
}

export default AuthPage;
