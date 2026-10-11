export function createCampaignRepository(db) {
  return {
    async list(client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `SELECT id, code, year, name, status, created_at
         FROM campaigns
         ORDER BY year DESC, created_at DESC`
      );
      return rows;
    },

    async create({ code, year, name }, client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `INSERT INTO campaigns (code, year, name, status)
         VALUES ($1, $2, $3, 'draft')
         RETURNING id, code, year, name, status, created_at`,
        [code, year, name]
      );
      await executor.query(
        `INSERT INTO tickets (campaign_id, number)
         SELECT $1, LPAD(generate_series(0, 9999)::text, 4, '0')::char(4)`,
        [rows[0].id]
      );
      return rows[0];
    },

    async activate(code, client) {
      const executor = client ?? db;
      await executor.query(`UPDATE campaigns SET status = 'draft' WHERE status = 'active'`);
      const { rows } = await executor.query(
        `UPDATE campaigns SET status = 'active' WHERE code = $1
         RETURNING id, code, year, name, status, created_at`,
        [code]
      );
      return rows[0] ?? null;
    },

    async getActive(client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `SELECT id, code, year, name, status
         FROM campaigns
         WHERE status = 'active'`
      );
      return rows[0] ?? null;
    },
    async getByCode(code, client) {
      const executor = client ?? db;
      const { rows } = await executor.query(`SELECT id, code, year, name, status FROM campaigns WHERE code = $1`, [code]);
      return rows[0] ?? null;
    },
  };
}
