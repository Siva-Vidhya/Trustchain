function ProductCard({ product, onAdd, onToggleFavorite, isFavorite }) {
  return (
    <div className="card overflow-hidden rounded-2xl shadow-md hover:shadow-xl hover:scale-105 hover:-translate-y-1 transition-all duration-300 group">
      <div className="relative overflow-hidden">
        <img
          src={`${product.image}?auto=format&fit=crop&w=700&q=70`}
          alt={product.title}
          className="h-52 w-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <button
          onClick={() => onToggleFavorite(product)}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center shadow ${
            isFavorite ? "bg-rose-500 text-white" : "bg-white/90 text-slate-700"
          }`}
        >
          ♥
        </button>
      </div>
      <div className="p-4">
        <h3 className="font-semibold line-clamp-1">{product.title}</h3>
        <p className="text-sm text-slate-500">{product.category}</p>
        <div className="flex justify-between items-center mt-4">
          <span className="font-bold text-lg">INR {product.price}</span>
          <span className="text-xs text-slate-400">Free shipping</span>
        </div>
        <button
          onClick={() => onAdd(product)}
          className="mt-4 w-full bg-slate-900 text-white py-2 rounded-2xl hover:bg-slate-700 transition"
        >
          Add to Cart
        </button>
      </div>
    </div>
  );
}

export default ProductCard;
