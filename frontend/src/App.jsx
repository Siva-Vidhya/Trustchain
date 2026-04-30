import { Navigate, Route, Routes } from "react-router-dom";
import { useApp } from "./context/AppContext";
import HomePage from "./pages/HomePage";
import AuthPage from "./pages/AuthPage";
import Login from "./pages/Login";
import OrdersPage from "./pages/OrdersPage";
import OrderSuccess from "./pages/OrderSuccess";
import AdminPage from "./pages/AdminPage";
import Toast from "./components/Toast";
import CartPage from "./pages/CartPage";
import WishlistPage from "./pages/WishlistPage";
import ProfilePage from "./pages/ProfilePage";
import AdminLayout from "./admin/AdminLayout";
import UserLayout from "./layouts/UserLayout";
import UsersPage from "./admin/UsersPage";
import OrdersPageAdmin from "./admin/OrdersPageAdmin";
import FraudLogsPage from "./admin/FraudLogsPage";
import LiveMonitoringPage from "./admin/LiveMonitoringPage";
import OTPControlPage from "./admin/OTPControlPage";

function App() {
  const app = useApp() || {};
  const { user, darkMode } = app;
  const isAdmin = user?.role === "admin";
  const isUser = user?.role === "user";
  const redirectAdmin = isAdmin ? <Navigate to="/admin" replace /> : null;

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300">
        <Toast />
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/admin" element={isAdmin ? <AdminLayout /> : <Navigate to="/login" replace />}>
            <Route index element={<AdminPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="orders" element={<OrdersPageAdmin />} />
            <Route path="fraud-logs" element={<FraudLogsPage />} />
            <Route path="live" element={<LiveMonitoringPage />} />
            <Route path="otp" element={<OTPControlPage />} />
          </Route>

          <Route path="/" element={<UserLayout />}>
            <Route index element={isAdmin ? redirectAdmin : <HomePage />} />
            <Route path="shop" element={isAdmin ? redirectAdmin : <HomePage />} />
            <Route path="cart" element={isAdmin ? redirectAdmin : isUser ? <CartPage /> : <Navigate to="/login" replace />} />
            <Route path="orders" element={isAdmin ? redirectAdmin : isUser ? <OrdersPage /> : <Navigate to="/login" replace />} />
            <Route path="wishlist" element={isAdmin ? redirectAdmin : <WishlistPage />} />
            <Route path="profile" element={isAdmin ? redirectAdmin : isUser ? <ProfilePage /> : <Navigate to="/login" replace />} />
            <Route path="order-success" element={isAdmin ? redirectAdmin : isUser ? <OrderSuccess /> : <Navigate to="/login" replace />} />
            <Route path="account" element={<AuthPage />} />
          </Route>
        </Routes>
      </div>
    </div>
  );
}

export default App;
