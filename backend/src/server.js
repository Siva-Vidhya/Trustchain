const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const returnRoutes = require("./routes/returnRoutes");
const adminRoutes = require("./routes/adminRoutes");
const fraudRoutes = require("./routes/fraudRoutes");
const systemRoutes = require("./routes/systemRoutes");
const supabase = require("./utils/supabase");
const { seedCoreData, ensureAdminUser } = require("./utils/seedData");
const trustEngine = require("./utils/trustEngine");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/returns", returnRoutes);
app.use("/api/return", returnRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/fraud", fraudRoutes);
app.use("/api/system", systemRoutes);

const PORT = process.env.PORT || 5001;

async function bootstrap() {
  const { count, error } = await supabase.from("products").select("id", { count: "exact", head: true });
  if (error) throw error;
  if (!count) {
    await seedCoreData();
    console.log("Seeded Supabase demo data");
  } else {
    await ensureAdminUser();
  }

  const server = app.listen(PORT, () => {
    console.log(`TrustChain backend (Supabase) running on port ${PORT}`);
    // Run internal test
    const { simulateFlow } = require("./utils/trustEngine");
    simulateFlow();
  });

  // Handle port already in use error
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.warn(`⚠️ Port ${PORT} is already in use. Trying port ${PORT + 1}...`);
      const fallbackPort = PORT + 1;
      const fallbackServer = app.listen(fallbackPort, () => {
        console.log(`✅ TrustChain backend (Supabase) running on port ${fallbackPort}`);
        // Run internal test
        const { simulateFlow } = require("./utils/trustEngine");
        simulateFlow();
      });

      fallbackServer.on("error", (fallbackErr) => {
        console.error("❌ Both ports are in use. Please free up port 5001 or 5002.", fallbackErr.message);
        process.exit(1);
      });
    } else {
      console.error("❌ Server error:", err.message);
      process.exit(1);
    }
  });
}

bootstrap().catch((err) => {
  console.error("Supabase bootstrap failed", err.message);
  process.exit(1);
});

// Global error handlers — log to system alerts when possible
process.on('unhandledRejection', async (reason, p) => {
  console.error('Unhandled Rejection at:', p, 'reason:', reason);
  try { await trustEngine.createSystemAlert('unhandledRejection', 'critical', null, null, String(reason), supabase); } catch (e) {}
});

process.on('uncaughtException', async (err) => {
  console.error('Uncaught Exception:', err);
  try { await trustEngine.createSystemAlert('uncaughtException', 'critical', null, null, err.message || String(err), supabase); } catch (e) {}
  process.exit(1);
});

// Express error handler
app.use(async (err, req, res, next) => {
  console.error('API error:', err);
  try { await trustEngine.createSystemAlert('api_error', 'warning', null, null, err.message || String(err), supabase); } catch (e) {}
  res.status(500).json({ error: 'Internal Server Error' });
});
