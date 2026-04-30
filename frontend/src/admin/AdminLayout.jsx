import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function AdminLayout() {
  const { logout, darkMode, setDarkMode } = useApp();
  const navigate = useNavigate();
  const tabs = [
    { to: "/admin", label: "Dashboard", end: true },
    { to: "/admin/users", label: "Users" },
    { to: "/admin/orders", label: "Orders" },
    { to: "/admin/fraud-logs", label: "Fraud Logs" },
    { to: "/admin/live", label: "Live Monitoring" },
    { to: "/admin/otp", label: "OTP Control" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2 overflow-x-auto rounded-[2rem] border border-slate-200/80 bg-white/85 p-3 shadow-[0_20px_70px_rgba(15,23,42,0.10)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/85">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-300 ${
                  isActive
                    ? "bg-violet-600 text-white shadow-lg shadow-violet-500/25"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 justify-end">
          <button
            onClick={() => setDarkMode((prev) => !prev)}
            className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            {darkMode ? "Light" : "Dark"}
          </button>
          <button
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
            className="rounded-2xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 transition"
          >
            Logout
          </button>
        </div>
      </div>

      <section className="rounded-[2rem] border border-slate-200/80 bg-white/85 p-5 shadow-[0_20px_70px_rgba(15,23,42,0.10)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/85">
        <Outlet />
      </section>
    </div>
  );
}
