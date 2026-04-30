const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { Client } = require("pg");

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment");
}

const databaseHost = supabaseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
const connectionString = `postgresql://postgres:${encodeURIComponent(supabaseKey)}@${databaseHost}:5432/postgres`;

const schemaPath = path.join(__dirname, "..", "supabase", "schema.sql");
const schemaSql = fs.readFileSync(schemaPath, "utf8");

const statements = schemaSql
  .split(/;\s*\n/)
  .map((stmt) => stmt.trim())
  .filter((stmt) => stmt && !stmt.startsWith("--"));

async function applySchema() {
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  await client.connect();

  try {
    for (const statement of statements) {
      console.log("Executing:", statement.split("\n")[0].slice(0, 120));
      await client.query(statement);
    }
    console.log("Schema applied successfully.");
  } catch (error) {
    console.error("Schema application failed:", error.message || error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

applySchema();
