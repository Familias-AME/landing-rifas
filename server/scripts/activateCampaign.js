import dotenv from "dotenv";
import pkg from "pg";

dotenv.config({ path: process.env.NODE_ENV === "prod" ? ".env" : ".env.local" });

const { Pool } = pkg;
const [code] = process.argv.slice(2);
if (!code) throw new Error("Usage: npm run campaign:activate -- <campaign-code>");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  const { rowCount } = await client.query(
    `UPDATE campaigns SET status = 'draft' WHERE status = 'active'`
  );
  const { rows } = await client.query(
    `UPDATE campaigns SET status = 'active' WHERE code = $1 RETURNING id, code, name`,
    [code]
  );
  if (!rows[0]) throw new Error(`Campaign not found: ${code}`);
  await client.query("COMMIT");
  console.log(JSON.stringify({ previousCampaignsDeactivated: rowCount, activeCampaign: rows[0] }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
