export function createCampaignRepository(db) {
  async function withPromotions(campaigns, client) {
    if (!campaigns.length) return campaigns;
    const executor = client ?? db;
    const { rows } = await executor.query(
      `SELECT campaign_id, quantity, total_price
       FROM campaign_promotions
       WHERE campaign_id = ANY($1::uuid[])
       ORDER BY quantity ASC`,
      [campaigns.map((campaign) => campaign.id)]
    );
    const promotionsByCampaign = new Map(campaigns.map((campaign) => [campaign.id, []]));
    for (const promotion of rows) {
      promotionsByCampaign.get(promotion.campaign_id).push({
        quantity: promotion.quantity,
        total_price: Number(promotion.total_price),
      });
    }
    return campaigns.map((campaign) => ({
      ...campaign,
      unit_price: campaign.unit_price == null ? null : Number(campaign.unit_price),
      promotions: promotionsByCampaign.get(campaign.id),
    }));
  }

  async function replacePromotions(campaignId, promotions, client) {
    await client.query('DELETE FROM campaign_promotions WHERE campaign_id = $1', [campaignId]);
    for (const promotion of promotions) {
      await client.query(
        `INSERT INTO campaign_promotions (campaign_id, quantity, total_price)
         VALUES ($1, $2, $3)`,
        [campaignId, promotion.quantity, promotion.totalPrice]
      );
    }
  }

  return {
    async list(client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `SELECT id, code, name, status, from_date, to_date, unit_price, prizes_config, created_at
         FROM campaigns
         ORDER BY created_at DESC`
      );
      return withPromotions(rows, executor);
    },

    async create({ code, name, fromDate, toDate, unitPrice, promotions, prizesConfig }, client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `INSERT INTO campaigns (code, name, from_date, to_date, unit_price, prizes_config, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'draft')
         RETURNING id, code, name, status, from_date, to_date, unit_price, prizes_config, created_at`,
        [code, name, fromDate, toDate, unitPrice, prizesConfig]
      );
      await executor.query(
        `INSERT INTO tickets (campaign_id, number)
         SELECT $1, LPAD(generate_series(0, 9999)::text, 4, '0')::char(4)`,
        [rows[0].id]
      );
      await replacePromotions(rows[0].id, promotions, executor);
      return (await withPromotions(rows, executor))[0];
    },

    async update(code, { name, fromDate, toDate, unitPrice, promotions, prizesConfig }, client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `UPDATE campaigns
         SET name = $2, from_date = $3, to_date = $4, unit_price = $5,
             prizes_config = COALESCE($6, prizes_config)
         WHERE code = $1
         RETURNING id, code, name, status, from_date, to_date, unit_price, prizes_config, created_at`,
        [code, name, fromDate, toDate, unitPrice, prizesConfig]
      );
      if (!rows[0]) return null;
      await replacePromotions(rows[0].id, promotions, executor);
      return (await withPromotions(rows, executor))[0];
    },

    async activate(code, client) {
      const executor = client ?? db;
      const { rows: candidateRows } = await executor.query(
        'SELECT id, unit_price FROM campaigns WHERE code = $1 FOR UPDATE',
        [code]
      );
      if (!candidateRows[0]) return null;
      if (candidateRows[0].unit_price == null) return { error: 'CAMPAIGN_PRICE_NOT_CONFIGURED' };
      await executor.query(`UPDATE campaigns SET status = 'draft' WHERE status = 'active'`);
      const { rows } = await executor.query(
        `UPDATE campaigns SET status = 'active' WHERE code = $1
         RETURNING id, code, name, status, from_date, to_date, unit_price, prizes_config, created_at`,
        [code]
      );
      return rows[0] ? (await withPromotions(rows, executor))[0] : null;
    },

    async getPrizesByOrderId(orderId) {
      const { rows } = await db.query(
        `SELECT c.prizes_config
         FROM orders o
         JOIN campaigns c ON c.id = o.campaign_id
         WHERE o.id = $1`,
        [orderId]
      );
      return rows[0]?.prizes_config ?? null;
    },

    async getActive(client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `SELECT id, code, name, status, from_date, to_date, unit_price, prizes_config,
                (from_date <= NOW() AND to_date > NOW() AND unit_price IS NOT NULL) AS sales_enabled
         FROM campaigns
         WHERE status = 'active'`
      );
      return rows[0] ? (await withPromotions(rows, executor))[0] : null;
    },
    async getActiveForSales(client) {
      const executor = client ?? db;
      const { rows } = await executor.query(
        `SELECT id, code, name, status, from_date, to_date, unit_price
         FROM campaigns
         WHERE status = 'active'
           AND from_date <= NOW()
           AND to_date > NOW()
           AND unit_price IS NOT NULL`
      );
      return rows[0] ? (await withPromotions(rows, executor))[0] : null;
    },
    async getIdByCode(code) {
      const { rows } = await db.query("SELECT id FROM campaigns WHERE code = $1", [code]);
      return rows[0]?.id ?? null;
    },

    async getByCode(code, client) {
      const executor = client ?? db;
      const { rows } = await executor.query(`SELECT id, code, name, status, from_date, to_date, unit_price FROM campaigns WHERE code = $1`, [code]);
      return rows[0] ? (await withPromotions(rows, executor))[0] : null;
    },
  };
}
