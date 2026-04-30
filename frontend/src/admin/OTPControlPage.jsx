import { useEffect, useState } from "react";
import api from "../api/client";

export default function OTPControlPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/otp-logs');
      setLogs(res.data.logs || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchLogs(); }, []);

  if (loading) return <div>Loading OTP logs...</div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">OTP Control</h2>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {logs.map((l, i) => (
          <div key={l.id} className="p-3 bg-slate-800 rounded">
            <p className="font-semibold">{l.phone || l.user_id}</p>
            <p className="text-sm text-slate-300">{l.event} · {l.success ? 'success' : 'failure'}</p>
            <p className="text-xs text-slate-400">{new Date(l.created_at).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
