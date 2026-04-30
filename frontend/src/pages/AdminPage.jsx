import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import api from "../api/client";

function AdminPage() {
  // Main dashboard state
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Module states
  const [activeTab, setActiveTab] = useState("overview");
  const [activity, setActivity] = useState([]);
  const [trustScores, setTrustScores] = useState([]);
  const [otpLogs, setOtpLogs] = useState([]);
  const [fraudDecisions, setFraudDecisions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [health, setHealth] = useState(null);
  const [systemCheck, setSystemCheck] = useState(null);
  const [stats, setStats] = useState({ activeUsers: 0, fraudAttempts: 0, otpRequests: 0 });
  const [returnRequests, setReturnRequests] = useState([]);

  const [selectedUser, setSelectedUser] = useState(null);
  const [blockReason, setBlockReason] = useState("");

  // Load all data on mount
  useEffect(() => {
    console.log("AdminPage mounted, loading dashboard...");
    loadDashboard();
  }, []);

  // Auto-refresh polling
  useEffect(() => {
    if (!autoRefresh) {
      console.log("Auto-refresh disabled");
      return;
    }
    
    console.log("Setting up auto-refresh interval (10s)");
    const interval = setInterval(() => {
      console.log("Auto-refresh triggered");
      loadDashboard();
    }, 10000);
    
    return () => {
      console.log("Clearing auto-refresh interval");
      clearInterval(interval);
    };
  }, [autoRefresh]);

  // Health poller (every 5s)
  useEffect(() => {
    let mounted = true;
    const fetchHealth = async () => {
      try {
        const res = await api.get('/system/health');
        if (!mounted) return;
        setHealth(res.data);
      } catch (err) {
        if (!mounted) return;
        setHealth({ server: 'Error', database: 'Unknown', twilio: 'Unknown', uptime: 0, errors: [{ message: err.message }] });
      }
    };

    fetchHealth();
    const id = setInterval(fetchHealth, 5000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  useEffect(() => {
    let mounted = true;
    const fetchSystemCheck = async () => {
      try {
        const res = await api.get('/system/check');
        if (!mounted) return;
        setSystemCheck(res.data);
      } catch (err) {
        if (!mounted) return;
        setSystemCheck({ checkout: 'ERROR', returns: 'ERROR', trustScore: 'ERROR', admin: 'ERROR' });
      }
    };

    fetchSystemCheck();
    const id = setInterval(fetchSystemCheck, 10000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  // SSE: connect to backend real-time fraud feed
  useEffect(() => {
    console.log("Setting up SSE connection");
    let es;
    try {
      es = new EventSource("http://localhost:5001/api/fraud/stream");
      console.log("EventSource created");
    } catch (e) {
      console.warn("SSE init failed", e.message);
      return;
    }

    const pushActivity = (evtType, payload) => {
      console.log("Activity event:", evtType, payload);
      const item = {
        type: evtType,
        severity: payload.severity || 'info',
        message: payload.message || payload.reason || JSON.stringify(payload),
        timestamp: payload.created_at || payload.timestamp || Date.now(),
        raw: payload,
      };

      setActivity((cur) => [item, ...cur].slice(0, 200));

      // also update module lists where appropriate
      if (evtType === 'otp') {
        setOtpLogs((cur) => [payload, ...cur].slice(0, 200));
        setStats((s) => ({ ...s, otpRequests: (s.otpRequests || 0) + 1 }));
      }
      if (evtType === 'fraud_decision') {
        setFraudDecisions((cur) => [payload, ...cur].slice(0, 200));
        setStats((s) => ({ ...s, fraudAttempts: (s.fraudAttempts || 0) + 1 }));
      }
      if (evtType === 'admin_action') setAdminLogs((cur) => [payload, ...cur].slice(0, 200));
      if (evtType === 'system_alert') setAlerts((cur) => [payload, ...cur].slice(0, 200));
    };

    es.onopen = () => {
      console.log("SSE connection opened");
      setSseConnected(true);
    };
    es.onerror = (err) => {
      console.error("SSE error:", err);
      setSseConnected(false);
    };

    es.addEventListener('otp', (e) => {
      try { pushActivity('otp', JSON.parse(e.data)); } catch (err) { console.warn("OTP parse error:", err); }
    });
    es.addEventListener('fraud_decision', (e) => {
      try { pushActivity('fraud_decision', JSON.parse(e.data)); } catch (err) { console.warn("Fraud decision parse error:", err); }
    });
    es.addEventListener('admin_action', (e) => {
      try { pushActivity('admin_action', JSON.parse(e.data)); } catch (err) { console.warn("Admin action parse error:", err); }
    });
    es.addEventListener('system_alert', (e) => {
      try { pushActivity('system_alert', JSON.parse(e.data)); } catch (err) { console.warn("System alert parse error:", err); }
    });

    // fallback: generic message
    es.onmessage = (e) => {
      try { pushActivity('message', JSON.parse(e.data)); } catch (err) { pushActivity('message', { message: e.data }); }
    };

    return () => {
      console.log("Closing SSE connection");
      try { es.close(); } catch (e) {}
    };
  }, []);

  const loadDashboard = async () => {
    console.log("loadDashboard called");
    setError("");
    try {
      const [dashRes, actRes, trustRes, otpRes, fraudRes, alertRes, logsRes, analyticsRes, statsRes] = await Promise.all([
        api.get("/admin/dashboard").catch((err) => {
          console.error("Dashboard API error:", err.response?.status, err.message);
          throw err;
        }),
        api.get("/fraud/monitoring").catch((err) => {
          console.warn("Monitoring API error:", err.message);
          return { data: { activity: [] } };
        }),
        api.get("/fraud/trust-scores").catch((err) => {
          console.warn("Trust scores API error:", err.message);
          return { data: { trustScores: [] } };
        }),
        api.get("/fraud/otp-logs").catch((err) => {
          console.warn("OTP logs API error:", err.message);
          return { data: { logs: [] } };
        }),
        api.get("/fraud/decisions").catch((err) => {
          console.warn("Decisions API error:", err.message);
          return { data: { decisions: [] } };
        }),
        api.get("/fraud/alerts").catch((err) => {
          console.warn("Alerts API error:", err.message);
          return { data: { alerts: [] } };
        }),
        api.get("/fraud/admin-logs").catch((err) => {
          console.warn("Admin logs API error:", err.message);
          return { data: { logs: [] } };
        }),
        api.get("/fraud/analytics").catch((err) => {
          console.warn("Analytics API error:", err.message);
          return { data: {} };
        }),
        api.get('/system/stats').catch((err) => {
          console.warn("Stats API error:", err.message);
          return { data: { activeUsers: 0, fraudAttempts: 0, otpRequests: 0 } };
        }),
      ]);

      console.log("Dashboard data received:", {
        dashboard: dashRes.data,
        stats: statsRes.data,
        alerts: alertRes.data?.alerts?.length || 0,
      });

      setDashboard(dashRes.data);
      setReturnRequests(dashRes.data?.returns || []);
      setActivity(actRes.data?.activity || []);
      setTrustScores(trustRes.data?.trustScores || []);
      setOtpLogs(otpRes.data?.logs || []);
      setFraudDecisions(fraudRes.data?.decisions || []);
      setAlerts(alertRes.data?.alerts || []);
      setAdminLogs(logsRes.data?.logs || []);
      setAnalytics(analyticsRes.data);
      setStats(statsRes.data || { activeUsers: 0, fraudAttempts: 0, otpRequests: 0 });
      setLoading(false);
      console.log("Dashboard state updated successfully");
    } catch (err) {
      console.error("Dashboard load error:", err);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || err.message;
      setError("Failed to load dashboard: " + errorMsg);
      setLoading(false);
    }
  };

  const blockUser = async (userId) => {
    try {
      await api.post(`/fraud/user/${userId}/block`, { reason: blockReason });
      setBlockReason("");
      setSelectedUser(null);
      loadDashboard();
    } catch (err) {
      alert("Failed to block user: " + (err.response?.data?.error || err.message));
    }
  };

  const resolveAlert = async (alertId) => {
    try {
      await api.put(`/fraud/alerts/${alertId}/resolve`);
      loadDashboard();
    } catch (err) {
      alert("Failed to resolve alert: " + (err.response?.data?.error || err.message));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card p-4 animate-pulse">
              <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="mt-3 h-8 w-16 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="mt-4 h-2 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
        <div className="card p-6 text-center text-slate-600 dark:text-slate-300">
          Loading fraud intelligence dashboard...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card p-4 bg-red-100 text-red-700 border border-red-300 rounded-lg">
        <p className="font-semibold">Dashboard Error</p>
        <p className="text-sm mt-1">{error}</p>
        <button onClick={loadDashboard} className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700">
          Try Again
        </button>
      </div>
    );
  }

  const severityColors = {
    critical: "bg-red-100 text-red-700 border-red-300",
    warning: "bg-amber-100 text-amber-700 border-amber-300",
    info: "bg-blue-100 text-blue-700 border-blue-300",
  };

  const riskDistribution = [
    { name: "Low Risk", value: trustScores.filter((u) => u.score >= 80).length },
    { name: "Medium Risk", value: trustScores.filter((u) => u.score >= 40 && u.score < 80).length },
    { name: "High Risk", value: trustScores.filter((u) => u.score < 40).length },
  ];

  const decisionSummary = [
    { name: "Allowed", count: fraudDecisions.filter((d) => d.decision === "allowed").length },
    { name: "Flagged", count: fraudDecisions.filter((d) => d.decision === "flagged").length },
    { name: "Blocked", count: fraudDecisions.filter((d) => d.decision === "blocked").length },
  ];

  const fraudTrendData = Object.entries(analytics?.fraudByDay || {}).map(([date, count]) => ({ date, count }));
  const otpStatusData = Object.entries(analytics?.otpByStatus || {}).map(([status, count]) => ({ name: status, value: count }));
  const alertSeverityData = Object.entries(analytics?.alertBySeverity || {}).map(([severity, count]) => ({ severity, count }));

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold">Fraud Intelligence Console</h2>
        <div className="flex gap-2">
          <button onClick={loadDashboard} className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600">
            Refresh
          </button>
          <label className="flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg cursor-pointer">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
            Auto-refresh
          </label>
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200">
            <span className={`w-3 h-3 rounded-full ${sseConnected ? 'bg-emerald-400' : 'bg-red-300'}`}></span>
            <span className="text-sm text-slate-700">{sseConnected ? 'Live' : 'Offline'}</span>
          </div>
        </div>
      </div>

      {error && <div className="card p-4 bg-red-100 text-red-700 border border-red-300">{error}</div>}

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="card p-4 bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-xl shadow-blue-500/20">
          <p className="text-sm opacity-90">📦 Orders</p>
          <p className="text-3xl font-bold">{dashboard?.totalOrders || 0}</p>
          <p className="mt-2 text-xs opacity-90">↑ Live commerce flow</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-xl shadow-emerald-500/20">
          <p className="text-sm opacity-90">🟢 Returns</p>
          <p className="text-3xl font-bold">{dashboard?.totalReturns || 0}</p>
          <p className="mt-2 text-xs opacity-90">↑ Managed return activity</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-sky-500 to-sky-600 text-white shadow-xl shadow-sky-500/20">
          <p className="text-sm opacity-90">👥 Active Users</p>
          <p className="text-3xl font-bold">{stats?.activeUsers || 0}</p>
          <p className="mt-2 text-xs opacity-90">↑ Engagement monitored</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-xl shadow-rose-500/20">
          <p className="text-sm opacity-90">🔐 OTP Requests</p>
          <p className="text-3xl font-bold">{stats?.otpRequests || 0}</p>
          <p className="mt-2 text-xs opacity-90">↑ Verification activity</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-yellow-500 to-yellow-600 text-white shadow-xl shadow-yellow-500/20">
          <p className="text-sm opacity-90">⚠️ Fraud Attempts</p>
          <p className="text-3xl font-bold">{stats?.fraudAttempts || 0}</p>
          <p className="mt-2 text-xs opacity-90">↓ Under watch</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-xl shadow-amber-500/20">
          <p className="text-sm opacity-90">🚩 Flagged</p>
          <p className="text-3xl font-bold">{fraudDecisions.filter(d => d.decision === 'flagged').length}</p>
          <p className="mt-2 text-xs opacity-90">↑ Review queue</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-red-500 to-red-600 text-white shadow-xl shadow-red-500/20">
          <p className="text-sm opacity-90">⛔ Blocked</p>
          <p className="text-3xl font-bold">{fraudDecisions.filter(d => d.decision === 'blocked').length}</p>
          <p className="mt-2 text-xs opacity-90">↓ Contained</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-purple-500 to-purple-600 text-white shadow-xl shadow-purple-500/20">
          <p className="text-sm opacity-90">🚨 Active Alerts</p>
          <p className="text-3xl font-bold">{alerts.filter(a => !a.is_resolved).length}</p>
          <p className="mt-2 text-xs opacity-90">↑ Needs attention</p>
        </div>
        <div className="card p-4 bg-gradient-to-br from-slate-200 to-slate-300 text-slate-800 col-span-1 lg:col-span-1">
          <p className="text-sm opacity-90">System Status</p>
          <p className="text-2xl font-bold">{health ? (health.server === 'OK' && health.database === 'Connected' ? '🟢 System Active' : '🔴 Issues') : '—'}</p>
          <p className="text-xs mt-2">DB: {health?.database || '—'} · OTP: {health?.twilio || '—'}</p>
          {systemCheck && (
            <p className="text-xs mt-2">Check: {systemCheck.checkout}/{systemCheck.returns}/{systemCheck.trustScore}/{systemCheck.admin}</p>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-300 pb-3 overflow-x-auto">
        {[
          { id: "overview", label: "Overview" },
          { id: "monitoring", label: "Live Monitoring" },
          { id: "returns", label: "Returns" },
          { id: "trust-scores", label: "Trust Scores" },
          { id: "decisions", label: "Decisions" },
          { id: "otp", label: "OTP Control" },
          { id: "alerts", label: "Alerts" },
          { id: "analytics", label: "Analytics" },
          { id: "admin-logs", label: "Admin Logs" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg font-semibold transition ${
              activeTab === tab.id
                ? "bg-blue-600 text-white"
                : "bg-slate-200 text-slate-700 hover:bg-slate-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-4">
              <p className="font-bold mb-4">User Risk Distribution</p>
              {riskDistribution.every((item) => item.value === 0) ? (
                <div className="flex h-[300px] items-center justify-center rounded-2xl border border-dashed border-slate-300 text-slate-500 dark:border-slate-700">
                  No data available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie data={riskDistribution} dataKey="value" nameKey="name">
                      <Cell fill="#10b981" />
                      <Cell fill="#f59e0b" />
                      <Cell fill="#ef4444" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="card p-4">
              <p className="font-bold mb-4">Decision Summary</p>
              {decisionSummary.every((item) => item.count === 0) ? (
                <div className="flex h-[300px] items-center justify-center rounded-2xl border border-dashed border-slate-300 text-slate-500 dark:border-slate-700">
                  No data available
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={decisionSummary}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#4f46e5" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="card p-4">
            <p className="font-bold mb-4">High-Risk Users</p>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {trustScores.filter(u => u.score < 40).slice(0, 10).map((user) => (
                <div key={user.id} className="p-3 bg-red-50 border border-red-200 rounded-lg flex justify-between items-center">
                  <div>
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-sm text-slate-600">{user.email}</p>
                  </div>
                  <div className={`px-3 py-1 rounded-full font-bold text-white bg-red-600`}>
                    {user.score}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LIVE MONITORING */}
      {activeTab === "monitoring" && (
        <div className="card p-4">
          <p className="font-bold mb-4">Real-Time Activity Feed</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {activity.length === 0 ? (
              <p className="text-slate-500">No activity detected</p>
            ) : (
              activity.map((item, idx) => (
                <div key={idx} className={`p-3 border rounded-lg ${severityColors[item.severity] || 'bg-slate-50'}`}>
                  <p className="font-semibold">{item.message}</p>
                  <p className="text-xs text-slate-600">{new Date(item.timestamp).toLocaleTimeString()}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "returns" && (
        <div className="card p-4">
          <p className="font-bold mb-4">Return Requests</p>
          <div className="space-y-3 max-h-[520px] overflow-y-auto">
            {returnRequests.length === 0 ? (
              <p className="text-slate-500">No return requests available.</p>
            ) : (
              returnRequests.map((ret) => (
                <div key={ret._id || ret.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                  <div className="flex flex-col gap-2 md:flex-row md:justify-between md:items-center">
                    <div>
                      <p className="font-semibold">Order: {ret.order?.orderId || ret.order_id || "Unknown"}</p>
                      <p className="text-sm text-slate-600 dark:text-slate-400">User: {ret.user?.email || ret.user?.name || "Unknown"}</p>
                    </div>
                    <div className="space-y-1 text-right">
                      <p className="text-sm">Status: <span className="font-semibold">{ret.decision || ret.status || "unknown"}</span></p>
                      <p className="text-sm">Trust Impact: {ret.trustScore || ret.trust_score_after || "N/A"}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Reason: {ret.reason || ret.reason_type || "Not provided"}</p>
                  {ret.image_urls && ret.image_urls.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-medium">Evidence Images:</p>
                      <div className="flex gap-2 mt-1">
                        {ret.image_urls.slice(0, 3).map((url, idx) => (
                          <img key={idx} src={url} alt={`Evidence ${idx + 1}`} className="w-12 h-12 object-cover rounded border" />
                        ))}
                      </div>
                    </div>
                  )}
                  {ret.fraud_score !== undefined && (
                    <div className="mt-2 p-2 bg-gray-50 rounded text-xs">
                      <p>Fraud Score: {(ret.fraud_score * 100).toFixed(1)}% | Decision: {ret.image_decision || 'N/A'}</p>
                      {ret.image_analysis?.reasons && ret.image_analysis.reasons.length > 0 && (
                        <p>Reasons: {ret.image_analysis.reasons.join(', ')}</p>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TRUST SCORES */}
      {activeTab === "trust-scores" && (
        <div className="card p-4">
          <p className="font-bold mb-4">User Trust Scores</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {trustScores.length === 0 ? (
              <p className="text-slate-500">No users with scores calculated</p>
            ) : (
              trustScores.map((user) => (
                <div key={user.id} className="p-3 bg-slate-50 border rounded-lg flex justify-between items-center">
                  <div>
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-sm text-slate-600">{user.email}</p>
                  </div>
                  <div className={`px-4 py-2 rounded-full font-bold text-white ${
                    user.score >= 80 ? 'bg-emerald-600' :
                    user.score >= 60 ? 'bg-blue-600' :
                    user.score >= 40 ? 'bg-amber-600' :
                    'bg-red-600'
                  }`}>
                    {user.score}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* DECISIONS */}
      {activeTab === "decisions" && (
        <div className="card p-4">
          <p className="font-bold mb-4">Fraud Decisions</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {fraudDecisions.length === 0 ? (
              <p className="text-slate-500">No decisions recorded</p>
            ) : (
              fraudDecisions.slice(0, 50).map((decision) => (
                <div
                  key={decision.id}
                  className={`p-3 rounded-lg border-l-4 ${
                    decision.decision === 'blocked'
                      ? 'bg-red-50 border-red-500'
                      : decision.decision === 'flagged'
                      ? 'bg-amber-50 border-amber-500'
                      : 'bg-emerald-50 border-emerald-500'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold">{decision.users?.name || 'Unknown'}</p>
                      <p className="text-sm text-slate-700">{decision.reason}</p>
                    </div>
                    <span className={`px-3 py-1 rounded text-xs font-bold text-white ${
                      decision.decision === 'blocked' ? 'bg-red-600' :
                      decision.decision === 'flagged' ? 'bg-amber-600' :
                      'bg-emerald-600'
                    }`}>
                      {decision.decision.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ALERTS */}
      {activeTab === "alerts" && (
        <div className="card p-4">
          <p className="font-bold mb-4">System Alerts</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="text-slate-500">No alerts</p>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 rounded-lg border ${severityColors[alert.severity] || 'bg-slate-50'}`}
                >
                  <p className="font-semibold">{alert.message}</p>
                  <div className="flex justify-between items-center mt-2">
                    <p className="text-xs">{new Date(alert.created_at).toLocaleString()}</p>
                    {!alert.is_resolved && (
                      <button
                        onClick={() => resolveAlert(alert.id)}
                        className="px-2 py-1 bg-slate-600 text-white text-xs rounded"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ANALYTICS */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          {analytics && (
            <>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="card p-4 bg-blue-50 border">
                  <p className="text-sm">Total Fraud Attempts</p>
                  <p className="text-3xl font-bold text-blue-600">{analytics.totalFraudAttempts || 0}</p>
                </div>
                <div className="card p-4 bg-amber-50 border">
                  <p className="text-sm">OTP Attempts</p>
                  <p className="text-3xl font-bold text-amber-600">{analytics.totalOtpAttempts || 0}</p>
                </div>
                <div className="card p-4 bg-red-50 border">
                  <p className="text-sm">Active Alerts</p>
                  <p className="text-3xl font-bold text-red-600">{analytics.totalAlerts || 0}</p>
                </div>
              </div>

              <div className="card p-4">
                <p className="font-bold mb-4">Fraud Attempts</p>
                  {fraudTrendData.length === 0 ? (
                    <div className="flex h-[300px] items-center justify-center rounded-2xl border border-dashed border-slate-300 text-slate-500 dark:border-slate-700">
                      No data available
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={fraudTrendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="count" stroke="#ef4444" />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="card p-4">
                  <p className="font-bold mb-4">OTP Status</p>
                    {otpStatusData.length === 0 ? (
                      <div className="flex h-[250px] items-center justify-center rounded-2xl border border-dashed border-slate-300 text-slate-500 dark:border-slate-700">
                        No data available
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={250}>
                        <PieChart>
                          <Pie data={otpStatusData} dataKey="value" nameKey="name">
                            <Cell fill="#4f46e5" />
                            <Cell fill="#10b981" />
                            <Cell fill="#ef4444" />
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                </div>

                <div className="card p-4">
                  <p className="font-bold mb-4">Alert Severity</p>
                    {alertSeverityData.length === 0 ? (
                      <div className="flex h-[250px] items-center justify-center rounded-2xl border border-dashed border-slate-300 text-slate-500 dark:border-slate-700">
                        No data available
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={alertSeverityData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="severity" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="count" fill="#4f46e5" />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ADMIN LOGS */}
      {activeTab === "admin-logs" && (
        <div className="card p-4">
          <p className="font-bold mb-4">Admin Logs</p>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {adminLogs.length === 0 ? (
              <p className="text-slate-500">No logs</p>
            ) : (
              adminLogs.map((log) => (
                <div key={log.id} className="p-2 bg-slate-50 rounded border text-sm">
                  <p className="font-semibold">{log.users?.name || 'Admin'}</p>
                  <p className="text-xs text-slate-600">{new Date(log.created_at).toLocaleString()}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPage;
