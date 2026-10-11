import dotenv from "dotenv";
import pkg from "pg";

dotenv.config({ path: process.env.NODE_ENV === "prod" ? ".env" : ".env.local" });

const { Pool } = pkg;
const [yearArg, code, ...nameParts] = process.argv.slice(2);
const year = Number(yearArg);
const name = nameParts.join(" ").trim();

if (!Number.isInteger(year) || !code || !name) {
  throw new Error("Usage: npm run campaign:create -- <year> <code> <name>");
}

const normalizedCode = code.toLowerCase().trim();
if (!/^[a-z0-9_-]+$/.test(normalizedCode)) {
  throw new Error("Campaign code can only contain lowercase letters, numbers, underscores and hyphens");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const { rows } = await pool.query(
    `INSERT INTO campaigns (year, code, name, status)
     VALUES ($1, $2, $3, 'draft')
     ON CONFLICT (code) DO UPDATE SET year = EXCLUDED.year, name = EXCLUDED.name
     RETURNING id, year, code, name, status`,
    [year, normalizedCode, name]
  );
  const campaign = rows[0];
  await pool.query(
    `INSERT INTO tickets (campaign_id, number)
     SELECT $1, LPAD(generate_series(0, 9999)::text, 4, '0')::char(4)
     ON CONFLICT (campaign_id, number) DO NOTHING`,
    [campaign.id]
  );
  console.log(JSON.stringify(campaign));
} finally {
  await pool.end();
}
