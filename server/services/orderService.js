import { v4 as uuidv4 } from "uuid";

export function createOrderService(db, orderRepo, reservationRepo, { campaignId, getCampaignId } = {}) {
  async function requireCampaignId(preferredCampaignId) {
    const resolvedCampaignId = preferredCampaignId ?? campaignId ?? await getCampaignId?.();
    if (!resolvedCampaignId) {
      const error = new Error("No active campaign available for sales");
      error.code = "CAMPAIGN_NOT_AVAILABLE";
      throw error;
    }
    return resolvedCampaignId;
  }

  async function handlePaymentApprovedCore(orderId, paymentId, amount, client) {
    const changed = await orderRepo.markPaid(orderId, paymentId, amount, client);

    const order = changed === 1
      ? await orderRepo.getOrder(orderId, client)
      : null;

    return { changed, order };
  }

  async function handlePaymentApprovedWrapper(orderId, paymentId, amount) {
    const client = await db.connect();
    try {
      await client.query("BEGIN");

      // idempotente: solo cambia si estaba PENDING
      const changed = await orderRepo.markPaid(orderId, paymentId, amount, client);

      const order = changed === 1
        ? await orderRepo.getOrder(orderId, client)
        : null;

      await client.query("COMMIT");

      return { changed, order };
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }

  async function handlePaymentFailedOrExpiredCore(orderId, reason, client) {
    const changed = await orderRepo.markStatusIfPending(orderId, reason, client);
    if (changed === 1) {
      await reservationRepo.releaseOrderTickets(orderId, reason, client);
    }

    return changed;
  }

  async function handlePaymentFailedOrExpiredWrapper(orderId, reason) {
    const client = await db.connect();
    try {
      await client.query("BEGIN");

      // Solo si estaba PENDING
      const changed = await orderRepo.markStatusIfPending(orderId, reason, client);

      if (changed === 1) {
        await reservationRepo.releaseOrderTickets(orderId, reason, client);
      }

      await client.query("COMMIT");
      return changed;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }

  return {
    async createPreferenceFlow(ticketsAmount, email, expiresAt, { campaignId: requestedCampaignId } = {}) {
      const orderId = uuidv4();
      const client = await db.connect();

      try {
        await client.query("BEGIN");

        const currentCampaignId = await requireCampaignId(requestedCampaignId);
        await orderRepo.createOrder({ id: orderId, campaignId: currentCampaignId, email, expiresAt }, client);

        const { ok, numbers }  = await reservationRepo.reserveRandomTickets(
          orderId,
          currentCampaignId,
          ticketsAmount,
          client
        );

        if (!ok) {
          // No hay stock suficiente → rollback para no dejar orden colgada
          await client.query("ROLLBACK");
          return { ok: false, error: "INSUFFICIENT_STOCK" };
        }

        await client.query("COMMIT");
        return { ok: true, orderId, numbers };
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },

    async onPreferenceCreateFailed(orderId) {
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        await orderRepo.markStatusIfPending(orderId, "CANCELLED", client);
        await reservationRepo.releaseOrderTickets(orderId, "CANCELLED" , client);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },

    async handlePaymentApproved(orderId, paymentId, amount, client) {
      if (client) {
        // ya estamos en una TX
        return handlePaymentApprovedCore(orderId, paymentId, amount, client);
      }

      // no hay TX → uso wrapper
      return handlePaymentApprovedWrapper(orderId, paymentId, amount);
    },

    async handlePaymentFailedOrExpired(orderId, reason, client) {
      if (client) {
        // ya estamos en una TX
        return handlePaymentFailedOrExpiredCore(orderId, reason, client);
      }
      // no hay TX → uso wrapper
      return handlePaymentFailedOrExpiredWrapper(orderId, reason);
    },

    async addPendingPayment(orderId, paymentId, client) {
      return orderRepo.addPendingPayment(orderId, paymentId, client);
    },

    async getExpiredPendingForUpdate(limit, client) {
      return orderRepo.getExpiredPendingForUpdate(limit, client);
    },

    async getOrders(campaignId) {
      return orderRepo.getAllOrders(campaignId ?? await requireCampaignId());
    },

    async getDailyStats(campaignCode) {
      return orderRepo.getDailyStats(campaignCode);
    },

    async getStats(campaignId) {
      const client = await db.connect();
      try {
        const currentCampaignId = campaignId ?? await requireCampaignId();
        const [amountTotal, ticketsSold, ticketsPending, packs] = await Promise.all([
          reservationRepo.getPaidAmountTotal(currentCampaignId, client),
          reservationRepo.getTicketsSold(currentCampaignId, client),
          reservationRepo.getTicketsPending(currentCampaignId, client),
          reservationRepo.getSalesByPack(currentCampaignId, client),
        ]);

        return {
          amountTotal,
          ticketsSold,
          ticketsPending,
          packs,
        };
      } finally {
        client.release();
      }
    }
  };
}
