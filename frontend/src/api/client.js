import axios from "axios";

const API_BASE = "http://localhost:5001/api";

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("trustchain_token");
  const storedUser = JSON.parse(localStorage.getItem("user") || "null");

  config.headers = config.headers || {};

  // Debug log
  console.log("API Request Headers - User:", storedUser);

  if (storedUser?.id || storedUser?._id) {
    config.headers["x-user-id"] = storedUser.id || storedUser._id;
    console.log("Set x-user-id header:", config.headers["x-user-id"]);
  }

  if (storedUser?.role) {
    config.headers["x-user-role"] = storedUser.role;
    console.log("Set x-user-role header:", config.headers["x-user-role"]);
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.log("Set Authorization header");
  }

  // Prevent caching
  config.headers["Cache-Control"] = "no-cache, no-store, must-revalidate";
  config.headers["Pragma"] = "no-cache";
  config.headers["Expires"] = "0";

  console.log("Final headers:", config.headers);
  return config;
});

export default api;
