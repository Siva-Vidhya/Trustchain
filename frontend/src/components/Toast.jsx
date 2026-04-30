import { useApp } from "../context/AppContext";

function Toast() {
  const app = useApp() || {};
  const { toast } = app;
  if (!toast) return null;

  const palette = toast.type === "error" ? "bg-rose-600" : "bg-emerald-600";

  return (
    <div className="fixed right-4 top-20 z-50">
      <div className={`${palette} text-white px-4 py-3 rounded-xl shadow-lg`}>{toast.message}</div>
    </div>
  );
}

export default Toast;
