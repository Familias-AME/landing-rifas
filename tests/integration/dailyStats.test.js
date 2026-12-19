import { jest } from "@jest/globals";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../../server/app.js";
import { getDb } from "../../server/db.js";
import { createOrderRepository } from "../../server/repositories/orderRepository.js";
import { createOrderService } from "../../server/services/orderService.js";

const pool = getDb();
afterAll(() => pool.end());

test("ventas diarias por campaña y día argentino en una sola consulta", async () => {
  const client = await pool.connect();
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "daily-test";
  try {
    await client.query("BEGIN");
    const code = randomUUID();
    const empty = randomUUID();
    const { rows: [campaign] } = await client.query(
      "INSERT INTO campaigns (code, name) VALUES ($1, 'Sales') RETURNING id", [code]
    );
    await client.query("INSERT INTO campaigns (code, name) VALUES ($1, 'Empty')", [empty]);
    const { rows: [order] } = await client.query(`
      INSERT INTO orders (campaign_id, status, amount, expires_at, updated_at) VALUES
        ($1, 'PAID', 12000, now(), '2026-12-02T02:59:59Z'),
        ($1, 'PAID', 5000, now(), '2026-12-01T22:00:00Z'),
        ($1, 'PAID', 7500, now(), '2026-12-02T03:00:00Z'),
        ($1, 'PENDING', 500, now(), now()),
        ($1, 'EXPIRED', 500, now(), now())
      RETURNING id`, [campaign.id]);
    await client.query(`
      INSERT INTO tickets (campaign_id, number) VALUES ($1,'0001'), ($1,'0002'), ($1,'0003')
    `, [campaign.id]);
    await client.query(`
      INSERT INTO order_tickets (campaign_id, order_id, ticket_number, released_at)
      VALUES ($1,$2,'0001',NULL), ($1,$2,'0002',NULL), ($1,$2,'0003',now())
    `, [campaign.id, order.id]);

    const db = { query: jest.fn(client.query.bind(client)) };
    const orderService = createOrderService(db, createOrderRepository(db));
    const api = request(createApp({ orderService }));
    const get = (campaignCode, role) => api.get("/admin/stats/daily")
      .query({ campaignCode }).auth(jwt.sign({ role }, process.env.JWT_SECRET), { type: "bearer" });

    await api.get("/admin/stats/daily").expect(401);
    await get(code, "guest").expect(403);
    await get("", "admin").expect(400);
    expect(db.query).not.toHaveBeenCalled();
    await get(code, "viewer").expect(200, { ok: true, days: [
      { date: "2026-12-01", ticketsSold: 2, amountTotal: 17000, paidOrders: 2 },
      { date: "2026-12-02", ticketsSold: 0, amountTotal: 7500, paidOrders: 1 },
    ] });
    expect(db.query).toHaveBeenCalledTimes(1);
    await get(empty, "admin").expect(200, { ok: true, days: [] });
    await get(randomUUID(), "admin").expect(404, { ok: false, error: "CAMPAIGN_NOT_FOUND" });
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    await client.query("ROLLBACK");
    client.release();
  }
});
