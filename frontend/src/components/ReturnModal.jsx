import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";

function ReturnModal({ order, onClose, refresh }) {
  const [step, setStep] = useState(1);
  const [reasonType, setReasonType] = useState("defective");
  const [reason, setReason] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [trustScore, setTrustScore] = useState(100);
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [fraudProbability, setFraudProbability] = useState(0);
  const [imageFlag, setImageFlag] = useState(null);
  const [riskSignals, setRiskSignals] = useState([]);
  const { user, setUser } = useApp();

  console.log("ReturnModal opened for order:", order);

  useEffect(() => {
    let score = 100;
    const reasonText = reason.toLowerCase();

    if (reasonText.includes("defective")) score -= 10;
    if (reasonText.includes("not needed")) score -= 25;
    if (reasonText.length < 10) score -= 15;
    if ((user?.returnsCount || 0) > 2) score -= 20;

    setTrustScore(Math.max(0, score));
  }, [reason, user?.returnsCount]);

  const submit = async () => {
    setLoading(true);
    setError(null);
    const storedUser = JSON.parse(localStorage.getItem("user"));

    // Get product_id from order products if available
    let productId = null;
    if (order?.products && order.products.length > 0) {
      const item = order.products[0];
      productId = item?.product?._id || item?.product_id || item?._id;
    }

    console.log("Order:", order);
    console.log("Submitting return with evidence files:", evidenceFiles.map(f => f.name));

    try {
      if (!order._id) throw new Error("Order ID is missing");
      if (!reason.trim()) throw new Error("Reason is required");

      // Use FormData to support multiple file uploads
      const formData = new FormData();
      formData.append("orderId", order._id);
      formData.append("order_id", order._id);
      if (productId) {
        formData.append("product_id", productId);
      }
      formData.append("reason", reason.trim());
      formData.append("reasonType", reasonType);
      if (evidenceFiles && evidenceFiles.length > 0) {
        evidenceFiles.forEach((file, idx) => {
          formData.append("images", file);
        });
      }

      const token = localStorage.getItem("trustchain_token");
      const res = await fetch("http://localhost:5001/api/returns/request", {
        method: "POST",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "x-user-id": storedUser?.id || storedUser?._id,
          "x-user-role": storedUser?.role || "user"
        },
        body: formData
      });

      const data = await res.json();
      console.log("RETURN RESPONSE:", data);

      if (!res.ok) {
        throw new Error(data.error || data.message || "Return failed");
      }

      if (res.status === 201 || data.success || data.returnId) {
        console.log("Return submission successful!");

        const returnedTrustScore = data.trustScore || 100;
        const returnedFraudProb = data.fraudProbability || 0;

        if (user) {
          const updatedUser = {
            ...user,
            trustScore: returnedTrustScore,
            returnsCount: (user.returnsCount || 0) + 1,
          };
          localStorage.setItem("user", JSON.stringify(updatedUser));
          setUser(updatedUser);
        }

        setResult({
          success: true,
          returnId: data.returnId,
          message: data.statusLabel || (data.status === "rejected" ? "Return Rejected" : "Return Submitted"),
          trustScore: returnedTrustScore,
          fraudProbability: returnedFraudProb,
          image_flag: data.image_flag,
          risk_signals: data.risk_signals || []
        });
        refresh();
        setStep(2);
      } else {
        throw new Error(data.error || "Unexpected response");
      }
    } catch (err) {
      const errorMsg = err.message || "Unknown error";
      console.error("Return submission failed:", { message: errorMsg, error: err });
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-40">
      <div className="card w-full max-w-2xl p-5">
        <h3 className="text-lg font-semibold mb-1">Request a Return</h3>
        <p className="text-xs text-slate-500 mb-4">Order: {order._id?.slice(0, 8)}</p>

        {step === 1 && (
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Return Reason</label>
              <select 
                value={reasonType} 
                onChange={(e) => setReasonType(e.target.value)} 
                className="w-full p-2 border rounded mt-1"
              >
                <option value="defective">Defective Product</option>
                <option value="not_received">Item Not Received</option>
                <option value="wrong_item">Wrong Item Received</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Describe Your Issue</label>
              <textarea
                className="w-full p-2 border rounded mt-1"
                rows="4"
                placeholder="Please provide details about your return request..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Upload Evidence Images (1-3, Optional)</label>
              <input
                type="file"
                accept="image/*"
                multiple
                className="w-full p-2 border rounded mt-1"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  setEvidenceFiles(files.slice(0, 3)); // limit to 3
                }}
              />
              {evidenceFiles.length > 0 && (
                <div className="mt-2 flex gap-2 flex-wrap">
                  {evidenceFiles.map((file, idx) => (
                    <div key={idx} className="relative">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`Preview ${idx + 1}`}
                        className="w-16 h-16 object-cover rounded border"
                      />
                      <button
                        type="button"
                        className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center"
                        onClick={() => setEvidenceFiles(evidenceFiles.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                {error}
              </div>
            )}
            <button 
              disabled={loading || !reason.trim()}
              className="w-full px-4 py-2 bg-brand-500 text-white rounded hover:bg-brand-600 disabled:opacity-60 disabled:cursor-not-allowed transition" 
              onClick={submit}
            >
              {loading ? "Submitting..." : "Submit Return Request"}
            </button>
          </div>
        )}

        {step === 2 && result && (
          <div className="space-y-3">
            <div className={`p-3 border rounded ${
              result.message.includes('Rejected') ? 'bg-red-50 border-red-200' :
              result.message.includes('Review') ? 'bg-amber-50 border-amber-200' :
              'bg-emerald-50 border-emerald-200'
            }`}>
              <p className={`font-semibold ${
                result.message.includes('Rejected') ? 'text-red-800' :
                result.message.includes('Review') ? 'text-amber-800' :
                'text-emerald-800'
              }`}>✓ {result.message}</p>
              {result.returnId && (
                <p className="text-xs mt-2 opacity-75">Return ID: {result.returnId.slice(0, 8)}</p>
              )}
            </div>
            {result.imageAnalysis && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded">
                <p className="font-medium text-blue-800">Image Analysis Result</p>
                <p className="text-sm mt-1">Decision: <span className={`font-semibold ${
                  result.imageAnalysis.decision === 'REJECT' ? 'text-red-600' :
                  result.imageAnalysis.decision === 'FLAG' ? 'text-amber-600' :
                  'text-emerald-600'
                }`}>{result.imageAnalysis.decision}</span></p>
                <p className="text-sm">Fraud Score: {(result.imageAnalysis.fraudScore * 100).toFixed(1)}%</p>
                {result.imageAnalysis.reasons && result.imageAnalysis.reasons.length > 0 && (
                  <div className="mt-2">
                    <p className="text-sm font-medium">Reasons:</p>
                    <ul className="text-xs list-disc list-inside">
                      {result.imageAnalysis.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded">
              <div>
                <p className="text-xs text-slate-500">Trust Score</p>
                <p className="text-lg font-semibold text-blue-600">{result.trustScore || 100}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Fraud Risk</p>
                <p className={`text-lg font-semibold ${
                  (result.fraudProbability || 0) > 50 ? 'text-red-600' :
                  (result.fraudProbability || 0) > 25 ? 'text-amber-600' :
                  'text-emerald-600'
                }`}>{Math.round(result.fraudProbability || 0)}%</p>
              </div>
            </div>
            {result.image_flag && (
              <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs">
                <p className="font-medium">Image Status: <span className={result.image_flag === 'real' ? 'text-emerald-600' : 'text-amber-600'}>{result.image_flag.toUpperCase()}</span></p>
              </div>
            )}
            {result.risk_signals && result.risk_signals.length > 0 && (
              <div className="p-2 bg-amber-50 border border-amber-200 rounded text-xs">
                <p className="font-medium mb-1">Risk Signals:</p>
                <div className="flex flex-wrap gap-1">
                  {result.risk_signals.map((sig, i) => (
                    <span key={i} className="px-2 py-1 bg-amber-100 text-amber-800 rounded text-xs">{sig}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button 
          className="mt-4 text-sm text-slate-500 hover:text-slate-700" 
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default ReturnModal;
