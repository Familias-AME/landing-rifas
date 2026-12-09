export function createReservationRepository(db) {
  const getExecutor = (client) => client || db;

  return {
    /**
     * Reserva N tickets al azar para una order.
     * - Concurrencia safe: FOR UPDATE SKIP LOCKED
     * - No “falla”: si no hay suficientes, devuelve ok=false
     * - Deja historial en order_tickets
     */
    async reserveRandomTickets(orderId, campaignId, quantity, client) {
      const executor = getExecutor(client);

      const { rows } = await executor.query(
        `
        WITH candidates AS (
          SELECT t.number
          FROM tickets t
          WHERE t.campaign_id = $2
          AND NOT EXISTS (
            SELECT 1
            FROM order_tickets ot
            WHERE ot.campaign_id = t.campaign_id
              AND ot.ticket_number = t.number
              AND ot.released_at IS NULL
          )
          ORDER BY random()
          LIMIT $3
          FOR UPDATE SKIP LOCKED
        ),
        inserted AS (
          INSERT INTO order_tickets (order_id, campaign_id, ticket_number)
          SELECT $1, $2, c.number
          FROM candidates c
          RETURNING ticket_number
        )
        SELECT ticket_number
        FROM inserted
        ORDER BY ticket_number;
        `,
        [orderId, campaignId, quantity]
      );

      const numbers = rows.map(r => r.ticket_number.trim());
      return { ok: numbers.length === quantity, numbers };
    },

    /**
     * Libera tickets activos de una order, dejando historial.
     * - reason: 'EXPIRED' | 'ERROR' | 'CANCELLED' | 'PENDING'
     */
    async releaseOrderTickets(orderId, reason = "EXPIRED", client) {
			const executor = getExecutor(client);

			const { rowCount } = await executor.query(
				`
				UPDATE order_tickets ot
				SET released_at = NOW(), release_reason = $2
				WHERE ot.order_id = $1
					AND ot.released_at IS NULL
					AND EXISTS (
						SELECT 1 FROM orders o
						WHERE o.id = ot.order_id
							AND o.status IN ('PENDING','EXPIRED','ERROR','CANCELLED')
					)
				`,
				[orderId, reason]
			);

			return rowCount;
		},

    async getStats(campaignId) {
      const { rows } = await db.query(`
        WITH per_order AS (
          SELECT o.status, o.amount, COUNT(ot.order_id) AS qty
          FROM orders o
          LEFT JOIN order_tickets ot ON ot.order_id = o.id AND ot.released_at IS NULL
          WHERE o.campaign_id = $1 AND o.status IN ('PAID', 'PENDING')
          GROUP BY o.id
        )
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE status = 'PAID'), 0)::bigint AS amount_total,
          COALESCE(SUM(qty) FILTER (WHERE status = 'PAID'), 0)::int AS tickets_sold,
          COALESCE(SUM(qty) FILTER (WHERE status = 'PENDING'), 0)::int AS tickets_pending,
          json_build_object(
            '1', COUNT(*) FILTER (WHERE status = 'PAID' AND qty = 1),
            '3', COUNT(*) FILTER (WHERE status = 'PAID' AND qty = 3),
            '5', COUNT(*) FILTER (WHERE status = 'PAID' AND qty = 5),
            '10', COUNT(*) FILTER (WHERE status = 'PAID' AND qty = 10),
            '20', COUNT(*) FILTER (WHERE status = 'PAID' AND qty = 20)
          ) AS packs
        FROM per_order
      `, [campaignId]);
      const stats = rows[0];
      return {
        amountTotal: Number(stats.amount_total),
        ticketsSold: stats.tickets_sold,
        ticketsPending: stats.tickets_pending,
        packs: stats.packs,
      };
    },

    async getTicketsStatus(campaignId, ticketNumbers, client) {
      const executor = getExecutor(client);

      const { rows } = await executor.query(
        `
        SELECT
          t.number AS ticket_number,

          -- si hay reserva activa, estos campos existen
          o.id AS order_id,
          o.status AS order_status,
          o.email,
          o.amount,
          o.created_at,
          o.expires_at
        FROM tickets t
        LEFT JOIN order_tickets ot
          ON ot.campaign_id = t.campaign_id
          AND ot.ticket_number = t.number
        AND ot.released_at IS NULL
        LEFT JOIN orders o
          ON o.id = ot.order_id
        WHERE t.campaign_id = $1
          AND t.number = ANY($2::text[])
        `,
        [campaignId, ticketNumbers]
      );

      // Nota: si te pasan un ticket que NO existe en tickets, no aparece acá.
      return rows;
    },
	}
}
