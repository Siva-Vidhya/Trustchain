import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useApp } from "../context/AppContext";

function CartPage() {
  const navigate = useNavigate();
  const { cart, updateCartQuantity, removeFromCart, setCart, user, showToast } = useApp();
  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const [loading, setLoading] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState(null);

  const isValidUUID = (id) => Boolean(id && typeof id === "string" && id.trim().length > 0);

  const checkout = async () => {
    if (!user) {
      setCheckoutResult({ status: "error", message: "Login required for checkout" });
      return showToast("Login required for checkout", "error");
    }
    if (!cart.length) {
      setCheckoutResult({ status: "error", message: "Your cart is empty" });
      return showToast("Cart is empty", "error");
    }
    if (loading) return;

    setLoading(true);
    setCheckoutResult({ status: "pending", message: "Processing checkout..." });

    const validItems = cart.filter((item) => isValidUUID(item.product_id));

    if (validItems.length === 0) {
      const message = "Cart items are invalid. Please refresh and try again.";
      setCheckoutResult({ status: "error", message });
      showToast(message, "error");
      setLoading(false);
      return;
    }

    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      const currentUserId = user?.id || user?._id || storedUser?.id || storedUser?._id;
      if (!currentUserId) {
        const message = "User ID missing. Please login again.";
        setCheckoutResult({ status: "error", message });
        showToast(message, "error");
        setLoading(false);
        return;
      }
      console.log("Starting checkout with userId:", currentUserId, "items:", validItems);
      
      const response = await api.post("/orders/checkout", {
        user_id: currentUserId,
        products: validItems.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
        items: validItems.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
      });
      
      const data = response.data;
      console.log("Checkout response:", data);

      if (!data?.success) {
        const message = data?.message || data?.error || "Checkout failed. Please try again.";
        setCheckoutResult({ status: "error", message });
        showToast(message, "error");
        setLoading(false);
        return;
      }

      const orderResult = data;
      if (!orderResult) {
        const message = "Order not created. Please try again.";
        setCheckoutResult({ status: "error", message });
        showToast(message, "error");
        setLoading(false);
        return;
      }

      setCart([]);
      const message = "Order placed successfully.";
      const orderId = orderResult.orderId || orderResult.id || orderResult._id;
      const totalAmount = orderResult.totalAmount || orderResult.total_amount || total;
      
      setCheckoutResult({
        status: "success",
        message,
        orderId,
        totalAmount,
      });
      showToast(message, "success");

      setTimeout(() => {
        navigate("/order-success", {
          state: {
            orderId,
            totalAmount,
          },
        });
      }, 2000);
    } catch (err) {
      console.error("Checkout error:", err);
      const message = err.response?.data?.message || err.response?.data?.error || err.message || "Checkout failed. Please try again.";
      setCheckoutResult({ status: "error", message });
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card p-4 rounded-2xl">
        <h2 className="text-xl font-semibold">Your Cart</h2>
        <p className="text-sm text-slate-500">Review items before checkout.</p>
      </div>

      {checkoutResult && (
        <div className={`card p-4 rounded-2xl ${checkoutResult.status === "success" ? "border-2 border-emerald-500 bg-emerald-50" : checkoutResult.status === "error" ? "border-2 border-rose-500 bg-rose-50" : "border-2 border-blue-500 bg-blue-50"}`}>
          <h3 className="text-lg font-semibold">
            {checkoutResult.status === "success" ? "✓ Checkout Successful" : checkoutResult.status === "pending" ? "⏳ Processing..." : "✗ Checkout Error"}
          </h3>
          <p className="mt-2 text-sm text-slate-700">{checkoutResult.message}</p>
          {checkoutResult.orderId && (
            <p className="mt-2 text-sm text-slate-700">Order ID: <span className="font-mono font-bold text-brand-600">{checkoutResult.orderId}</span></p>
          )}
          {checkoutResult.totalAmount != null && (
            <p className="mt-1 text-sm text-slate-700">Total Amount: <span className="font-bold text-emerald-700">INR {Number(checkoutResult.totalAmount).toLocaleString()}</span></p>
          )}
        </div>
      )}

      {cart.length === 0 && <div className="card p-4 rounded-2xl text-slate-500">No items in cart. Continue shopping!</div>}

      {cart.map((item) => (
        <div key={item.product_id} className="card p-4 rounded-2xl flex items-center justify-between gap-4 flex-wrap">
          <div className="flex-1">
            <p className="font-semibold">{item.name}</p>
            <p className="text-sm text-slate-500">INR {item.price.toLocaleString()}</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="px-3 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 transition" onClick={() => updateCartQuantity(item.product_id, -1)}>−</button>
            <span className="w-8 text-center font-medium">{item.quantity}</span>
            <button className="px-3 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 transition" onClick={() => updateCartQuantity(item.product_id, 1)}>+</button>
            <button className="px-3 py-1 rounded bg-rose-500 text-white hover:bg-rose-600 transition ml-2" onClick={() => removeFromCart(item.product_id)}>Remove</button>
          </div>
        </div>
      ))}

      {cart.length > 0 && (
        <div className="card p-4 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm text-slate-500">Subtotal</p>
              <p className="font-semibold">INR {total.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Free Shipping</p>
              <p className="font-semibold text-emerald-600">Save INR 500</p>
            </div>
          </div>
          <div className="border-t border-slate-200 dark:border-slate-700 pt-3 mb-4">
            <div className="flex justify-between items-center">
              <p className="font-semibold text-lg">Total: INR {total.toLocaleString()}</p>
            </div>
          </div>
          <button onClick={checkout} disabled={loading} className="w-full px-5 py-3 rounded-2xl bg-brand-500 text-white hover:bg-brand-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? "Processing..." : "Complete Checkout"}
          </button>
        </div>
      )}
    </div>
  );
}

export default CartPage;
