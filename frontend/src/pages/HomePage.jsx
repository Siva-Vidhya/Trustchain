import { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import ProductCard from "../components/ProductCard";
import { useApp } from "../context/AppContext";
import ensureUUID from "../utils/ensureUUID";

const categoryTiles = [
  { title: "Electronics", image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9" },
  { title: "Fashion", image: "https://images.unsplash.com/photo-1441986300917-64674bd600d8" },
  { title: "Beauty", image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9" },
  { title: "Accessories", image: "https://images.unsplash.com/photo-1611923134239-b9be5816f7f0" },
];

const fallbackProducts = [
  { id: "550e8400-e29b-41d4-a716-446655440001", name: "Nike Running Shoes", category: "Footwear", price: 3999, image_url: "https://images.unsplash.com/photo-1542291026-7eec264c27ff" },
  { id: "550e8400-e29b-41d4-a716-446655440002", name: "Apple iPhone 13", category: "Electronics", price: 69999, image_url: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9" },
  { id: "550e8400-e29b-41d4-a716-446655440003", name: "Noise Cancelling Headphones", category: "Electronics", price: 12000, image_url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e" },
  { id: "550e8400-e29b-41d4-a716-446655440004", name: "Casual Hoodie", category: "Clothing", price: 2200, image_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab" },
  { id: "550e8400-e29b-41d4-a716-446655440005", name: "UltraFit Sneakers", category: "Footwear", price: 5200, image_url: "https://images.unsplash.com/photo-1460353581641-37baddab0fa2" },
  { id: "550e8400-e29b-41d4-a716-446655440006", name: "Classic White Tee", category: "Clothing", price: 999, image_url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab" },
  { id: "550e8400-e29b-41d4-a716-446655440007", name: "Denim Jacket", category: "Fashion", price: 2899, image_url: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246" },
  { id: "550e8400-e29b-41d4-a716-446655440008", name: "Bluetooth Earbuds Pro", category: "Electronics", price: 6999, image_url: "https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46" },
  { id: "550e8400-e29b-41d4-a716-446655440009", name: "Pro Camera Phone", category: "Electronics", price: 58999, image_url: "https://images.unsplash.com/photo-1598327105666-5b89351aff97" },
  { id: "550e8400-e29b-41d4-a716-446655440010", name: "Smartwatch Z", category: "Accessories", price: 7999, image_url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30" },
  { id: "550e8400-e29b-41d4-a716-446655440011", name: "Matte Lipstick Set", category: "Beauty", price: 1499, image_url: "https://images.unsplash.com/photo-1583241800698-1f65f97da2f5" },
  { id: "550e8400-e29b-41d4-a716-446655440012", name: "Glow Foundation", category: "Beauty", price: 1899, image_url: "https://images.unsplash.com/photo-1522338242992-e1a54906a8da" },
  { id: "550e8400-e29b-41d4-a716-446655440013", name: "Hydrating Serum", category: "Beauty", price: 1299, image_url: "https://images.unsplash.com/photo-1556228578-8c89e6adf883" },
  { id: "550e8400-e29b-41d4-a716-446655440014", name: "Leather Crossbody Bag", category: "Accessories", price: 3499, image_url: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa" },
  { id: "550e8400-e29b-41d4-a716-446655440015", name: "Gaming Laptop 15", category: "Electronics", price: 89999, image_url: "https://images.unsplash.com/photo-1517336714739-489689fd1ca8" },
  { id: "550e8400-e29b-41d4-a716-446655440016", name: "Mechanical Keyboard", category: "Electronics", price: 4599, image_url: "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae" },
  { id: "550e8400-e29b-41d4-a716-446655440017", name: "Designer Sunglasses", category: "Accessories", price: 2599, image_url: "https://images.unsplash.com/photo-1511499767150-a48a237f0083" },
  { id: "550e8400-e29b-41d4-a716-446655440018", name: "Athleisure Joggers", category: "Clothing", price: 1999, image_url: "https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb" },
  { id: "550e8400-e29b-41d4-a716-446655440019", name: "Canvas Backpack", category: "Accessories", price: 2199, image_url: "https://images.unsplash.com/photo-1491637639811-60e2756cc1c7" },
  { id: "550e8400-e29b-41d4-a716-446655440020", name: "Wireless Charger Pad", category: "Electronics", price: 1699, image_url: "https://images.unsplash.com/photo-1587033411391-5d9e51cce126" },
];

function HomePage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToCart, showToast, wishlist, toggleWishlist, searchQuery } = useApp();

  useEffect(() => {
    api
      .get("/products")
      .then((res) => {
        console.log("Products API response:", res.data);
        if (res.data && res.data.length > 0) {
          setProducts(res.data);
        } else {
          console.log("Using fallback products");
          setProducts(fallbackProducts);
        }
      })
      .catch((err) => {
        console.error("Products API error:", err);
        console.log("Using fallback products");
        setProducts(fallbackProducts);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    console.log("HomePage products state:", products);
  }, [products]);

  const normalizedProducts = useMemo(() => {
    return (products || []).map((p) => {
      const id = p._id || p.id || ensureUUID();
      return {
        _id: id,
        title: p.title || p.name || "Product",
        image: p.image || p.image_url || "https://via.placeholder.com/400x300?text=Product",
        price: Number(p.price ?? p.unit_price ?? 0),
        category: p.category || "misc",
        riskLevel: p.riskLevel || p.risk_level || "low",
      };
    });
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return normalizedProducts;
    return normalizedProducts.filter((p) => p.title.toLowerCase().includes(q));
  }, [normalizedProducts, searchQuery]);

  const featured = filteredProducts.slice(0, 8);
  const trending = filteredProducts.slice(8, 18);
  const remaining = filteredProducts.slice(18);

  return (
    <div className="space-y-8">
      <section
        className="card rounded-2xl overflow-hidden min-h-[260px] relative"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(15,23,42,0.8), rgba(15,23,42,0.25)), url('https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1400&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="p-8 text-white max-w-xl">
          <h2 className="text-4xl font-bold">Shop smarter. Shop secure.</h2>
          <p className="mt-3 text-sm text-slate-100">Discover premium picks in fashion, beauty, electronics, and more.</p>
        </div>
      </section>

      <section>
        <h3 className="text-xl font-semibold mb-4">Categories</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {categoryTiles.map((tile) => (
            <div key={tile.title} className="card rounded-2xl overflow-hidden relative group h-36">
              <img src={`${tile.image}?auto=format&fit=crop&w=700&q=70`} alt={tile.title} className="w-full h-full object-cover group-hover:scale-105 transition" />
              <div className="absolute inset-0 bg-black/35 flex items-end p-3">
                <span className="text-white font-semibold">{tile.title}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-xl font-semibold mb-4">Featured Products</h3>
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="card h-72 animate-pulse bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              ))}
            </div>
          ) : normalizedProducts && normalizedProducts.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featured.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  isFavorite={wishlist.some((w) => (w._id || w.id) === product._id)}
                  onToggleFavorite={toggleWishlist}
                  onAdd={(p) => {
                    console.log("Loaded product:", p);
                    addToCart(p);
                    showToast(`${p.title || p.name} added to cart.`);
                  }}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Loading products...</p>
          )}
      </section>

      <section>
        <h3 className="text-xl font-semibold mb-4">More Products</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {!loading && normalizedProducts && normalizedProducts.length > 0 ? (
            remaining.map((product) => (
              <ProductCard
                key={`grid-${product._id}`}
                product={product}
                isFavorite={wishlist.some((w) => (w._id || w.id) === product._id)}
                onToggleFavorite={toggleWishlist}
                onAdd={(p) => {
                  console.log("Loaded product:", p);
                  addToCart(p);
                  showToast(`${p.title || p.name} added to cart.`);
                }}
              />
            ))
          ) : loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : (
            <p className="text-sm text-slate-500">Loading products...</p>
          )}
        </div>
      </section>

      <section>
        <h3 className="text-xl font-semibold mb-4">Trending Now</h3>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {!loading && normalizedProducts && normalizedProducts.length > 0 ? (
            trending.map((product) => (
              <div key={product._id} className="min-w-[260px]">
                <ProductCard
                  product={product}
                  isFavorite={wishlist.some((w) => (w._id || w.id) === product._id)}
                  onToggleFavorite={toggleWishlist}
                  onAdd={(p) => {
                    console.log("Loaded product:", p);
                    addToCart(p);
                    showToast(`${p.title || p.name} added to cart.`);
                  }}
                />
              </div>
            ))
          ) : loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : (
            <p className="text-sm text-slate-500">Loading products...</p>
          )}
        </div>
      </section>
    </div>
  );
}

export default HomePage;
