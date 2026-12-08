import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import pkg from "pg";

dotenv.config({ path: process.env.NODE_ENV === "prod" ? ".env" : ".env.local" });

const { Pool } = pkg;
const { ADMIN_PASSWORD, ANALYTICS_PASSWORD, DATABASE_URL } = process.env;
if (!ADMIN_PASSWORD || !ANALYTICS_PASSWORD) {
  throw new Error("ADMIN_PASSWORD and ANALYTICS_PASSWORD are required");
}

const pool = new Pool({ connectionString: DATABASE_URL });
try {
  const [adminHash, analyticsHash] = await Promise.all([
    bcrypt.hash(ADMIN_PASSWORD, 10),
    bcrypt.hash(ANALYTICS_PASSWORD, 10),
  ]);
  await pool.query(
    `INSERT INTO users (username, name, password_hash, role)
     VALUES ('admin', 'Administrador', $1, 'admin'), ('analytics', 'Estadísticas', $2, 'viewer')
     ON CONFLICT (username) DO NOTHING`,
    [adminHash, analyticsHash]
  );
} finally {
  await pool.end();
}
