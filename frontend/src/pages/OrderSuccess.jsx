import { useLocation, useNavigate } from "react-router-dom";

function OrderSuccess() {
  const location = useLocation();
  const navigate = useNavigate();
  const { orderId, totalAmount } = location.state || {};

  if (!orderId) {
    return (
      <div className="space-y-6">
        <div className="card p-6 rounded-3xl bg-amber-50 border border-amber-200">
          <h1 className="text-3xl font-bold text-amber-800">Order Confirmation</h1>
          <p className="mt-3 text-slate-700">Your order has been processed. Check your orders page for details.</p>
          <p className="mt-4 text-sm text-slate-600">No order ID provided.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <button
            onClick={() => navigate("/orders")}
            className="w-full px-6 py-4 rounded-3xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
          >
            View My Orders
          </button>
          <button
            onClick={() => navigate("/")}
            className="w-full px-6 py-4 rounded-3xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-100 transition"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card p-6 rounded-3xl bg-emerald-50 border border-emerald-200">
        <h1 className="text-3xl font-bold text-emerald-800">Order Confirmed</h1>
        <p className="mt-3 text-slate-700">Your checkout completed successfully.</p>
        {orderId && <p className="mt-4 text-sm text-slate-600">Order reference: <span className="font-semibold">{orderId}</span></p>}
        <p className="mt-2 text-sm text-slate-600">Amount charged: INR {Number(totalAmount || 0).toLocaleString()}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <button
          onClick={() => navigate("/orders")}
          className="w-full px-6 py-4 rounded-3xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition"
        >
          View My Orders
        </button>
        <button
          onClick={() => navigate("/")}
          className="w-full px-6 py-4 rounded-3xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-100 transition"
        >
          Continue Shopping
        </button>
      </div>
    </div>
  );
}

export default OrderSuccess;
