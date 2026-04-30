import { useEffect, useState } from "react";
import api from "../api/client";

export default function LiveMonitoringPage() {
  const [activity, setActivity] = useState([]);
  const [auto, setAuto] = useState(true);

  const fetchActivity = async () => {
    try {
      const res = await api.get('/fraud/monitoring');
      setActivity(res.data.activity || []);
    } catch (err) {
      console.error('fetchActivity', err);
    }
  };

  useEffect(() => {
    fetchActivity();
    if (!auto) return;
    const id = setInterval(fetchActivity, 3000);
    return () => clearInterval(id);
  }, [auto]);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Live Monitoring</h2>
      <label className="flex items-center gap-2 mb-3">
        <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Auto-refresh
      </label>
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {activity.map((a, i) => (
          <div key={i} className="p-3 bg-slate-800 rounded">
            <p className="font-semibold">{a.message}</p>
            <p className="text-xs text-slate-400">{new Date(a.timestamp).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
