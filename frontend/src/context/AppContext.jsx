import { createContext, useContext, useMemo, useState, useCallback, useEffect } from "react";

const AppContext = createContext(null);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeUser(user) {
  if (!user) return null;
  if (user.role === "admin") {
    return { ...user, id: user.id || user._id || "admin" };
  }

  return {
    ...user,
    id: user.id || user._id || crypto.randomUUID(),
    trustScore: Number(user.trustScore ?? 100),
  };
}

export function AppProvider({ children }) {
  const [user, setUserState] = useState(() => {
    try {
      return normalizeUser(JSON.parse(localStorage.getItem("user")));
    } catch {
      return null;
    }
  });
  const [cart, setCart] = useState(() => {
    try {
      const storedCart = JSON.parse(localStorage.getItem("cart")) || [];
      const cleanedCart = storedCart.filter((item) => UUID_REGEX.test(item.product_id));
      localStorage.setItem("cart", JSON.stringify(cleanedCart));
      return cleanedCart;
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("wishlist")) || [];
    } catch {
      return [];
    }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [toast, setToast] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    const normalized = normalizeUser(user);
    if (normalized) {
      localStorage.setItem("user", JSON.stringify(normalized));
    }
  }, [user]);

  const setUser = useCallback((nextUser) => {
    if (typeof nextUser === "function") {
      setUserState((prevUser) => {
        const updated = normalizeUser(nextUser(prevUser));
        if (updated) {
          localStorage.setItem("user", JSON.stringify(updated));
        } else {
          localStorage.removeItem("user");
        }
        return updated;
      });
    } else {
      const updated = normalizeUser(nextUser);
      if (updated) {
        localStorage.setItem("user", JSON.stringify(updated));
      } else {
        localStorage.removeItem("user");
      }
      setUserState(updated);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("trustchain_token");
    localStorage.removeItem("cart");
    localStorage.removeItem("wishlist");
    setUser(null);
    setCart([]);
    setWishlist([]);
  }, [setUser]);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2600);
  };

  const addToCart = (product) => {
    const productUuid = product._id || product.id;
    if (!productUuid) return;

    const item = {
      product_id: productUuid,
      name: product.title || product.name,
      price: product.price,
      image: product.image || product.image_url,
      quantity: 1,
    };

    setCart(prev => {
      const existing = prev.find(p => p.product_id === item.product_id);

      if (existing) {
        return prev.map(p =>
          p.product_id === item.product_id
            ? { ...p, quantity: p.quantity + 1 }
            : p
        );
      }

      return [...prev, item];
    });
  };

  const updateCartQuantity = (productId, delta) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product_id === productId ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((i) => i.product_id !== productId));
  };

  useEffect(() => {
    try {
      localStorage.setItem("cart", JSON.stringify(cart));
    } catch (e) {
      console.error("Failed to save cart:", e);
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem("wishlist", JSON.stringify(wishlist));
    } catch (e) {
      console.error("Failed to save wishlist:", e);
    }
  }, [wishlist]);

  const toggleWishlist = (product) => {
    setWishlist((prev) => {
      const exists = prev.some((item) => item._id === product._id || item.id === product.id);
      if (exists) return prev.filter((item) => (item._id || item.id) !== (product._id || product.id));
      return [...prev, product];
    });
  };

  const value = useMemo(
    () => ({
      user,
      setUser,
      logout,
      cart,
      setCart,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      wishlist,
      setWishlist,
      toggleWishlist,
      searchQuery,
      setSearchQuery,
      darkMode,
      setDarkMode,
      toast,
      showToast,
      isLoading,
      setIsLoading,
    }),
    [user, cart, wishlist, searchQuery, darkMode, toast, isLoading, setUser, logout]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
