const express = require("express");
const { v4: uuidv4 } = require("uuid");
const supabase = require("../utils/supabase");
const auth = require("../utils/authMiddleware");

const router = express.Router();

router.get("/", async (_req, res) => {
  try {
    const { data, error } = await supabase.from("products").select("*");
    if (error) {
      console.error("Product fetch error:", error);
      return res.status(500).json({ error: "Failed to fetch products" });
    }

    let productsData = data || [];

    // If DB has too few products, seed missing items from fallbackProducts
    try {
      const fallback = require("../utils/fallbackProducts");
      if (productsData.length < 10) {
        const existingIds = new Set(productsData.map((p) => p.id));
        const toInsert = fallback.filter((fp) => !existingIds.has(fp.id));
        if (toInsert.length) {
          const { error: insertErr } = await supabase.from("products").insert(
            toInsert.map((p) => ({ id: p.id, name: p.name, category: p.category, price: p.price, image_url: p.image_url, risk_level: p.risk_level }))
          );
          if (insertErr) console.error("Failed to insert fallback products:", insertErr);
          else {
            const { data: refreshed } = await supabase.from("products").select("*");
            productsData = refreshed || productsData;
          }
        }
      }
    } catch (seedErr) {
      console.error("Fallback seed error:", seedErr);
    }

    const products = (productsData || []).map((p) => ({
      _id: p.id,
      title: p.name || p.title || "Product",
      category: p.category || "misc",
      price: Number(p.price || p.unit_price || 0),
      image: p.image_url || p.image || "",
      riskLevel: p.risk_level || p.riskLevel || "low",
    }));

    return res.json(products);
  } catch (err) {
    console.error("Product fetch error:", err);
    return res.status(500).json({ error: "Failed to fetch products" });
  }
});

// Upsert products: accepts { products: [{ id, name, price, image_url, category }] }
// Ensures product records exist for provided ids. Requires auth to avoid abuse.
router.post("/upsert", auth, async (req, res) => {
  try {
    const items = Array.isArray(req.body?.products) ? req.body.products : [];
    if (!items.length) return res.json({ inserted: [] });

    const ids = items.map((p) => p.id).filter(Boolean);
    const { data: existing = [], error: fetchErr } = await supabase.from("products").select("id").in("id", ids);
    if (fetchErr) return res.status(500).json({ message: fetchErr.message });

    const existingIds = new Set(existing.map((e) => e.id));
    const toInsert = items
      .filter((p) => p.id && !existingIds.has(p.id))
      .map((p) => ({ id: p.id, name: p.name || p.title || "Product", price: Number(p.price || 0), image_url: p.image_url || "", category: p.category || "misc", risk_level: p.riskLevel || "low" }));

    if (toInsert.length) {
      const { error: insertErr } = await supabase.from("products").insert(toInsert);
      if (insertErr) return res.status(500).json({ message: insertErr.message });
    }

    res.json({ inserted: toInsert.map((p) => p.id) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
