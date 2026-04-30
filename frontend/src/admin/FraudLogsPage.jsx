import { useEffect, useState } from "react";
import api from "../api/client";

export default function FraudLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/fraud-logs');
      setLogs(res.data.logs || []);
    } catch (err) {
      console.error('fetchLogs error', err);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchLogs(); }, []);

  if (loading) return <div>Loading fraud logs...</div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Fraud Logs</h2>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {logs.map((l, i) => (
          <div key={l.id} className="p-3 bg-slate-800 rounded">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold">{l.users?.name || l.user_id}</p>
                <p className="text-sm text-slate-300">Order: {l.order_id || l.orderId || "N/A"}</p>
                <p className="text-xs text-slate-400">{new Date(l.created_at).toLocaleString()}</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-semibold uppercase tracking-[0.08em] text-slate-300">
                  {String(l.status || "pending").toUpperCase()}
                </p>
                {typeof l.fraud_score !== "undefined" && (
                  <p className="text-slate-400">Fraud: {Math.round(l.fraud_score * 100) / 100}</p>
                )}
              </div>
            </div>
            {l.proof_url && (
              <div className="mt-3">
                <img src={l.proof_url} alt="Return evidence" className="w-full max-w-[200px] h-auto rounded border" />
              </div>
            )}
            <p className="mt-3 text-sm text-slate-300">{l.reason || l.description || "No reason provided."}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
