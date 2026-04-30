import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useApp } from "../context/AppContext";

function ProfilePage() {
  const navigate = useNavigate();
  const { user, logout } = useApp();
  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    Promise.all([
      api.get("/orders/history").then((res) => setOrders(res.data)),
      api.get("/returns/history").then((res) => setReturns(res.data)),
    ]).finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return <div className="card p-4 rounded-2xl">Please login to view your profile.</div>;
  }

  if (loading) {
    return <div className="card p-4 rounded-2xl">Loading profile...</div>;
  }

  const trustScore = Number(user.trustScore ?? 100);
  const totalAmount = orders.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);
  const approvedReturns = returns.filter((r) => r.status === "approved").length;
  const pendingReturns = returns.filter((r) => r.status === "flagged").length;
  const rejectedReturns = returns.filter((r) => r.status === "rejected").length;
  const trustColor = trustScore >= 80 ? "text-emerald-600" : trustScore >= 50 ? "text-amber-600" : "text-rose-600";

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="space-y-4">
      {/* User Info with AI Trust Display */}
      <div className="card p-6 rounded-2xl bg-gradient-to-r from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-900/30">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-2xl font-semibold">{user.name}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{user.email}</p>
            <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              Verified Member
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-[0.2em] font-semibold text-slate-500 dark:text-slate-400 mb-2">AI Trust Score</p>
            <p className={`text-4xl font-bold ${
              trustColor
            }`}>{trustScore}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {trustScore >= 80 ? '✓ Low Risk' :
               trustScore >= 50 ? '⚠ Medium Risk' :
               '✗ High Risk'}
            </p>
          </div>
        </div>
        <div className="p-3 bg-white/50 dark:bg-slate-800/50 rounded-lg text-sm text-slate-700 dark:text-slate-300 border-l-4 border-blue-500">
          <p className="font-semibold mb-1">🔒 Security & Privacy</p>
          <p className="text-xs leading-relaxed">Your trust score is computed using AI-driven fraud detection (CONFIDENTIALITY: data is hashed & encrypted). It affects return approvals (INTEGRITY: verified inputs). Service is always available (AVAILABILITY: CIA security model).</p>
        </div>
        <button onClick={handleLogout} className="mt-4 w-full bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg transition">
          Logout
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4 rounded-2xl">
          <p className="text-sm text-slate-500">Total Orders</p>
          <p className="text-2xl font-bold">{orders.length}</p>
        </div>
        <div className="card p-4 rounded-2xl">
          <p className="text-sm text-slate-500">Total Spent</p>
          <p className="text-2xl font-bold">INR {totalAmount.toLocaleString()}</p>
        </div>
        <div className="card p-4 rounded-2xl">
          <p className="text-sm text-slate-500">Return Requests</p>
          <p className="text-2xl font-bold">{returns.length}</p>
        </div>
        <div className="card p-4 rounded-2xl">
          <p className="text-sm text-slate-500">Member Since</p>
          <p className="text-2xl font-bold">2026</p>
        </div>
      </div>

      {/* Return Status Summary */}
      <div className="card p-4 rounded-2xl">
        <h3 className="font-semibold mb-3">Return Status Summary</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between p-2 rounded bg-emerald-50 dark:bg-emerald-900/20">
            <span className="text-sm">Approved</span>
            <span className="font-semibold text-emerald-600">{approvedReturns}</span>
          </div>
          <div className="flex items-center justify-between p-2 rounded bg-amber-50 dark:bg-amber-900/20">
            <span className="text-sm">Under Review</span>
            <span className="font-semibold text-amber-600">{pendingReturns}</span>
          </div>
          <div className="flex items-center justify-between p-2 rounded bg-rose-50 dark:bg-rose-900/20">
            <span className="text-sm">Rejected</span>
            <span className="font-semibold text-rose-600">{rejectedReturns}</span>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="card p-4 rounded-2xl">
        <h3 className="font-semibold mb-3">Recent Orders</h3>
        <div className="space-y-2">
          {orders.slice(0, 5).map((order) => (
            <div key={order._id} className="p-3 rounded bg-slate-50 dark:bg-slate-800 text-sm">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-medium">{order.orderId}</p>
                  <p className="text-xs text-slate-500">{new Date(order.placedAt).toLocaleDateString()}</p>
                </div>
                <p className="font-semibold">INR {order.totalAmount}</p>
              </div>
            </div>
          ))}
          {orders.length === 0 && <p className="text-sm text-slate-500">No orders yet.</p>}
        </div>
      </div>

      {/* Recent Returns */}
      {returns.length > 0 && (
        <div className="card p-4 rounded-2xl">
          <h3 className="font-semibold mb-3">Recent Returns</h3>
          <div className="space-y-2">
            {returns.slice(0, 5).map((ret) => {
              const statusColor =
                ret.status === "approved" ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700" :
                ret.status === "flagged" ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700" :
                "bg-rose-50 dark:bg-rose-900/20 text-rose-700";

              return (
                <div key={ret._id} className="p-3 rounded bg-slate-50 dark:bg-slate-800 text-sm">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-slate-700 dark:text-slate-300">Return Request</p>
                      <p className="text-xs text-slate-500">{new Date(ret.created_at).toLocaleDateString()}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${statusColor}`}>
                      {ret.status === "approved" ? "Approved" : ret.status === "flagged" ? "Reviewing" : "Rejected"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfilePage;
