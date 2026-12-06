import { createOrderService } from '../../server/services/orderService'

test("createPreferenceFlow -> INSUFFICIENT_STOCK si reserva devuelve menos", async () => {
  const fakeDb = {
    connect: async () => ({
      query: async () => {},
      release: () => {},
    }),
  };

  const orderRepo = {
    createOrder: async () => {},
  };

  const reservationRepo = {
    reserveRandomTickets: async () => ({ ok: false, numbers: ["0001"] }),
  };

  const orderService = createOrderService(fakeDb, orderRepo, reservationRepo, { campaignId: "campaign-id" });

  // hack: el fake client necesita BEGIN/ROLLBACK/COMMIT
  fakeDb.connect = async () => ({
    query: async () => {},
    release: () => {},
  });

  const result = await orderService.createPreferenceFlow(3, "a@b.com", new Date());

  expect(result.ok).toBe(false);
  expect(result.error).toBe("INSUFFICIENT_STOCK");
});

test("createPreferenceFlow rechaza ventas si no hay una campaña vigente", async () => {
  const fakeDb = {
    connect: async () => ({ query: async () => {}, release: () => {} }),
  };
  const orderRepo = { createOrder: async () => {} };
  const reservationRepo = { reserveRandomTickets: async () => ({ ok: true, numbers: ["0001"] }) };
  const orderService = createOrderService(fakeDb, orderRepo, reservationRepo, {
    getCampaignId: async () => null,
  });

  await expect(orderService.createPreferenceFlow(1, "a@b.com", new Date())).rejects.toMatchObject({
    code: "CAMPAIGN_NOT_AVAILABLE",
  });
});
