import { useEffect, useState } from "react";
import api from "../api/client";

export default function OrdersPageAdmin() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/orders');
      setOrders(res.data.orders || []);
    } catch (err) {
      console.error('fetchOrders error', err);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchOrders(); }, []);

  if (loading) return <div>Loading orders...</div>;

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Orders</h2>
      <div className="overflow-auto">
        <table className="w-full table-auto">
          <thead>
            <tr className="text-left">
              <th className="p-2">Order ID</th>
              <th>User</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o, i) => (
              <tr key={o._id || o.id || i} className="border-t">
                <td className="p-2">{o.orderId || o.id}</td>
                <td>{o.user?.email || 'Unknown'}</td>
                <td>{o.total_amount || o.totalAmount || 0}</td>
                <td>{o.status || 'completed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
