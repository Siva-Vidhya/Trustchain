import { Outlet, NavLink, Link, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function UserLayout() {
  const navigate = useNavigate();
  const { user, cart = [], searchQuery, setSearchQuery, darkMode, setDarkMode, logout } = useApp();
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300">
        <header className="sticky top-0 z-20 backdrop-blur bg-white/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4 flex-wrap">
              <Link to="/shop" className="text-2xl font-bold text-brand-700 dark:text-brand-500">TrustChain</Link>
              <nav className="flex flex-wrap items-center gap-2 text-sm">
                <NavLink to="/" className={({ isActive }) => isActive ? "px-3 py-2 rounded-2xl bg-slate-900 text-white" : "px-3 py-2 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}>
                  Home
                </NavLink>
                <NavLink to="/shop" className={({ isActive }) => isActive ? "px-3 py-2 rounded-2xl bg-slate-900 text-white" : "px-3 py-2 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}>
                  Shop
                </NavLink>
                <NavLink to="/cart" className={({ isActive }) => isActive ? "px-3 py-2 rounded-2xl bg-slate-900 text-white" : "px-3 py-2 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}>
                  Cart{cartCount > 0 ? ` (${cartCount})` : ""}
                </NavLink>
                <NavLink to="/wishlist" className={({ isActive }) => isActive ? "px-3 py-2 rounded-2xl bg-slate-900 text-white" : "px-3 py-2 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}>
                  Wishlist
                </NavLink>
                <NavLink to="/profile" className={({ isActive }) => isActive ? "px-3 py-2 rounded-2xl bg-slate-900 text-white" : "px-3 py-2 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}>
                  Profile
                </NavLink>
              </nav>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
              <div className="relative w-full sm:w-72">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <button onClick={() => setDarkMode((prev) => !prev)} className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 transition dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200">
                {darkMode ? "Light" : "Dark"}
              </button>
              {user ? (
                <button
                  onClick={() => {
                    logout();
                    navigate("/login", { replace: true });
                  }}
                  className="rounded-2xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 transition"
                >
                  Logout
                </button>
              ) : (
                <Link to="/login" className="rounded-2xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 transition">
                  Login
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
