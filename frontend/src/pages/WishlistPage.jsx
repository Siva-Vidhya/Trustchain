import ProductCard from "../components/ProductCard";
import { useApp } from "../context/AppContext";

function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart, showToast } = useApp();

  return (
    <div className="space-y-4">
      <div className="card p-4 rounded-2xl">
        <h2 className="text-xl font-semibold">Wishlist</h2>
        <p className="text-sm text-slate-500">Your favorite finds in one place.</p>
      </div>

      {wishlist.length === 0 && <div className="card p-4 rounded-2xl">No favorites yet.</div>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {wishlist.map((product) => (
          <ProductCard
            key={product._id}
            product={product}
            isFavorite
            onToggleFavorite={toggleWishlist}
            onAdd={(p) => {
              addToCart(p);
              showToast(`${p.title} added to cart.`);
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default WishlistPage;
