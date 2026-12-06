import dotenv from "dotenv";
import pkg from "pg";

dotenv.config({ path: process.env.NODE_ENV === "prod" ? ".env" : ".env.local" });

const { Pool } = pkg;
const [code, fromDateArg, toDateArg, unitPriceArg, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(" ").trim();
const fromDate = new Date(fromDateArg);
const toDate = new Date(toDateArg);
const unitPrice = Number(unitPriceArg);

if (!code || !name || Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || fromDate >= toDate || !Number.isSafeInteger(unitPrice) || unitPrice <= 0) {
  throw new Error("Usage: npm run campaign:create -- <code> <from-date-utc> <to-date-utc> <unit-price> <name>");
}

const normalizedCode = code.toLowerCase().trim();
if (!/^[a-z0-9_-]+$/.test(normalizedCode)) {
  throw new Error("Campaign code can only contain lowercase letters, numbers, underscores and hyphens");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const { rows } = await pool.query(
    `INSERT INTO campaigns (code, name, from_date, to_date, unit_price, status)
     VALUES ($1, $2, $3, $4, $5, 'draft')
     ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, from_date = EXCLUDED.from_date, to_date = EXCLUDED.to_date, unit_price = EXCLUDED.unit_price
     RETURNING id, code, name, status, from_date, to_date, unit_price`,
    [normalizedCode, name, fromDate, toDate, unitPrice]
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
