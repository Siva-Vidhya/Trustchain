import { useEffect, useState } from "react";
import api from "../api/client";
import ReturnModal from "../components/ReturnModal";
import { useApp } from "../context/AppContext";

function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useApp();

  const load = () => {
    Promise.all([
      api.get("/orders/history").then((res) => setOrders(res.data || [])).catch((err) => {
        console.error("Failed to load orders:", err);
        setOrders([]);
      }),
      api.get("/returns/history").then((res) => setReturns(res.data || [])).catch((err) => {
        console.error("Failed to load returns:", err);
        setReturns([]);
      }),
    ]).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const getReturnStatus = (orderId) => {
    const ret = returns.find((r) => r.order_id === orderId);
    if (!ret) return null;
    const status = String(ret.status || "").toLowerCase();
    const statusLabels = {
      approved: "Approved",
      flagged: "Under Review",
      rejected: "Rejected",
      pending: "Return Requested",
    };
    return { status, label: statusLabels[status] || status };
  };

  return (
    <div className="space-y-4">
      <div className="card p-4 rounded-2xl">
        <h2 className="text-xl font-semibold">Order History</h2>
        <p className="text-sm text-slate-500">Track deliveries and request returns for eligible orders.</p>
      </div>

      {loading && <div className="card p-4 rounded-2xl">Loading orders...</div>}

      {!loading && orders.length === 0 && <div className="card p-4 rounded-2xl text-slate-500">No orders yet. Start shopping!</div>}

      {!loading && orders.map((order) => {
        const returnStatus = getReturnStatus(order._id);
        return (
          <div key={order._id} className="card p-4 rounded-2xl space-y-3">
            <div className="flex justify-between items-start flex-wrap gap-2">
              <div>
                <p className="font-semibold text-lg">{order.orderId}</p>
                <p className="text-sm text-slate-500">{new Date(order.placedAt).toLocaleString()}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">Status: {order.status || "Unknown"}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-lg">INR {order.totalAmount}</p>
                {returnStatus ? (
                  <span
                    className={`inline-block mt-1 px-2 py-1 rounded text-xs font-semibold ${
                      returnStatus.status === "approved"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                        : returnStatus.status === "flagged"
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                        : "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
                    }`}
                  >
                    Return: {returnStatus.label}
                  </span>
                ) : (["delivered", "completed"].includes(String(order.status || "").toLowerCase())) ? (
                  <button
                    onClick={() => setSelectedOrder(order)}
                    className="mt-1 px-3 py-1 rounded text-sm bg-brand-500 text-white hover:bg-brand-700 transition block ml-auto"
                  >
                    Request Return
                  </button>
                ) : null}
              </div>
            </div>

            {/* Order Items */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Items:</p>
              {(Array.isArray(order.products) ? order.products : []).map((item) => (
                <div key={item._id || item.product_id} className="p-2 rounded bg-slate-50 dark:bg-slate-800 text-sm">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium">{item.product?.title || item.product?.name || item.product_id || "Unknown Product"}</p>
                      <p className="text-xs text-slate-500">Qty: {item.quantity || 1}</p>
                    </div>
                    <p className="font-semibold">INR {item.unitPrice || item.price || 0}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {selectedOrder && (
        <ReturnModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          refresh={() => {
            load();
            showToast("Return request submitted.");
          }}
        />
      )}
    </div>
  );
}

export default OrdersPage;
