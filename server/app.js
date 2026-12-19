import express from "express";
import cors from "cors";
import { createExpirationDate } from "./utils.js";
import { logger } from "./utils/logger.js"
import { requireAuth, requireRole } from "./middlewares/auth.js";
import * as XLSX from "xlsx";

const ALLOWED_ORIGINS = [
  "https://bono.fameargentina.org.ar",
  "https://bono2026.fameargentina.org.ar",
  "http://localhost:5173",
];

function corsMiddleware() {
  return cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  });
}

function parsePricing(body) {
  const unitPrice = Number(body?.unit_price);
  const sourcePromotions = body?.promotions ?? [];
  if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0 || !Array.isArray(sourcePromotions)) return null;

  const quantities = new Set();
  const promotions = [];
  for (const promotion of sourcePromotions) {
    const quantity = Number(promotion?.quantity);
    const totalPrice = Number(promotion?.total_price);
    if (
      !Number.isSafeInteger(quantity) || quantity <= 1 ||
      !Number.isSafeInteger(totalPrice) || totalPrice <= 0 ||
      totalPrice >= quantity * unitPrice || quantities.has(quantity)
    ) return null;
    quantities.add(quantity);
    promotions.push({ quantity, totalPrice });
  }
  return { unitPrice, promotions };
}

function parsePrizesConfig(config) {
  const title = typeof config?.title === "string" ? config.title.trim() : "";
  const subtitle = config?.subtitle;
  const items = config?.items;
  const mainIndex = config?.main_index;
  if (
    !title || (subtitle !== undefined && typeof subtitle !== "string") ||
    !Array.isArray(items) ||
    !Number.isInteger(mainIndex) || mainIndex < 0 || mainIndex >= items.length
  ) return null;

  const prizes = [];
  for (const item of items) {
    const description = typeof item?.description === "string" ? item.description.trim() : "";
    if (!description) return null;
    prizes.push({ description });
  }
  return {
    title,
    ...(subtitle === undefined ? {} : { subtitle: subtitle.trim() }),
    items: prizes,
    main_index: mainIndex,
  };
}

function getOffer(campaign, amount) {
  if (!Number.isSafeInteger(amount) || amount < 1) return null;
  if (amount === 1) return { quantity: 1, totalPrice: campaign.unit_price };
  const promotion = campaign.promotions.find((item) => item.quantity === amount);
  return promotion ? { quantity: promotion.quantity, totalPrice: promotion.total_price } : null;
}

// middleware: agrega reqId + logger por request
function requestLogger() {
  return (req, res, next) => {
    const reqId = req.headers["x-request-id"] || crypto.randomUUID();
    req.reqId = String(reqId);

    const start = Date.now();

    req.log = logger.child({
      reqId: req.reqId,
      method: req.method,
      path: req.path,
      origin: req.headers.origin || null,
      ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress || null,
    });

    req.log.info("[APP] request start");

    res.on("finish", () => {
      req.log.info(
        {
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
        },
        "[APP] request end"
      );
    });

    next();
  };
}

export function createApp({ orderService, mercadoPagoService, mailService, authService, ticketService, campaignRepository, db }) {
  const app = express();

  app.use(corsMiddleware());
  app.use(express.json());
  app.use(requestLogger());

  app.post("/create-preference", async (req, res) => {
    const startedAt = Date.now();
    const { amount, email } = req.body;

    req.log.info({ amount, email }, "[PREFERENCE] start creating preference");

    if (!amount || isNaN(amount)) {
      req.log.warn({ amount }, "[PREFERENCE] bad request invalid or missing amount");
      return res.status(400).json({ error: "amount inválido o faltante" });
    }

    const ticketsAmount = Number(amount);

    try {
      const campaign = await campaignRepository.getActiveForSales();
      if (!campaign) {
        return res.status(409).json({ error: "La venta de esta campaña no está disponible" });
      }
      const offer = getOffer(campaign, ticketsAmount);
      if (!offer) {
        return res.status(400).json({ error: "La cantidad seleccionada no está disponible" });
      }
      const expiresAt = createExpirationDate(
        Number(process.env.EXPIRE_PREFERENCE_MIN || 60)
      );

      const result = await orderService.createPreferenceFlow(
        ticketsAmount,
        email,
        expiresAt,
        { campaignId: campaign.id }
      );

      if (!result.ok && result.error === "INSUFFICIENT_STOCK") {
        req.log.warn(
          { ticketsAmount, durationMs: Date.now() - startedAt },
          "[PREFERENCE] cannot create preference due to stock"
        );
        return res.status(409).json({ error: "No hay suficientes rifas disponibles" });
      }

      if (!result.ok && result.error === "CAMPAIGN_NOT_AVAILABLE") {
        return res.status(409).json({ error: "La venta de esta campaña no está disponible" });
      }

      const { orderId, numbers } = result;

      req.log.info(
        { orderId, numbersCount: numbers?.length ?? 0 },
        "[PREFERENCE] tickets blocked for preference"
      );

      try {
        const mpPref = await mercadoPagoService.createPreference({
          orderId,
          ticketsAmount,
          totalPrice: offer.totalPrice,
          expirationDateTo: expiresAt,
        });

        req.log.info(
          {
            orderId,
            initPoint: mpPref.init_point,
            durationMs: Date.now() - startedAt,
          },
          "[PREFERENCE] create preference completed success"
        );

        return res.status(200).json({ init_point: mpPref.init_point });
      } catch (mpErr) {
        try {
          await orderService.onPreferenceCreateFailed(orderId);
          req.log.warn({ orderId }, "[PREFERENCE] rollback when creating preference");
        } catch (rollbackErr) {
          req.log.error({ err: rollbackErr, orderId }, "[PREFERENCE] rollback failed");
        }

        req.log.error(
          { err: mpErr, orderId, durationMs: Date.now() - startedAt },
          "[PREFERENCE] MercadoPago error when creating"
        );

        return res.status(500).send("Error");
      }
    } catch (err) {
      if (err.code === "CAMPAIGN_NOT_AVAILABLE") {
        return res.status(409).json({ error: "La venta de esta campaña no está disponible" });
      }
      req.log.error(
        { err, durationMs: Date.now() - startedAt },
        "[PREFERENCE] generic error when creating"
      );
      return res.status(500).json({ error: "Error al reservar rifas" });
    }
  });

  app.post("/webhook", async (req, res) => {
    const startedAt = Date.now();

    const type = req.body?.type || req.query?.type || req.query?.topic;
    const paymentId =
      req.body?.data?.id || req.query?.["data.id"] || req.query?.id;

    // Para webhooks, es útil dejar trazado aunque no sea payment
    req.log.info({ type, paymentId }, "[WEBHOOK] WEBHOOK_RECEIVED");

    if (type !== "payment" || !paymentId) {
      req.log.info({ type, paymentId }, "[WEBHOOK] WEBHOOK_IGNORED");
      return res.sendStatus(200);
    }

    try {
      const payment = await mercadoPagoService.getPaymentById(paymentId);
      const orderId = payment?.external_reference;
      const status = String(payment?.status || "").toLowerCase();

      if (!orderId) {
        req.log.warn({ paymentId, status }, "[WEBHOOK] WEBHOOK_NO_ORDER_ID");
        return res.sendStatus(200);
      }

      const wlog = req.log.child({ orderId, paymentId, mpStatus: status });

      if (status === "approved") {
        const amount = payment.transaction_amount;
        const orderPaymentId = payment.id;

        const { changed, order } = await orderService.handlePaymentApproved(
          orderId,
          orderPaymentId,
          amount
        );

        wlog.info({ changed, amount }, "[WEBHOOK] WEBHOOK_APPROVED_HANDLED");

        if (changed === 1 && order) {
          try {
            await mailService.sendPurchaseEmail({
              to: order.email,
              numbers: order.tickets.filter((t) => t.active).map((t) => t.number),
              prizesConfig: order.prizesConfig,
              orderId,
              amount,
            });
            wlog.info({ to: order.email }, "[WEBHOOK] WEBHOOK_MAIL_SENT");
          } catch (mailErr) {
            wlog.error({ err: mailErr }, "[WEBHOOK] WEBHOOK_MAIL_FAILED");
          }
        }
      }

      if (["rejected", "cancelled", "expired"].includes(status)) {
        const reason =
          status === "expired" ? "EXPIRED" :
          status === "cancelled" ? "CANCELLED" :
          "ERROR";

        await orderService.handlePaymentFailedOrExpired(orderId, reason);
        wlog.warn({ reason }, "[WEBHOOK] WEBHOOK_PAYMENT_FAILED_HANDLED");
      }

      req.log.info(
        { durationMs: Date.now() - startedAt, orderId },
        "WEBHOOK_DONE"
      );

      return res.sendStatus(200);
    } catch (err) {
      req.log.error(
        { err, durationMs: Date.now() - startedAt },
        "[WEBHOOK] WEBHOOK_ERROR"
      );
      return res.sendStatus(err.status || 500);
    }
  });

  app.get("/health-check", (req, res) => {
    req.log.info("HEALTHCHECK");
    res.send("ok");
  });

  app.get("/admin/campaigns", requireAuth, requireRole("admin"), async (req, res) => {
    try {
      const campaigns = await campaignRepository.list();
      return res.json({ ok: true, items: campaigns });
    } catch (err) {
      req.log.error({ err }, "[ADMIN] CAMPAIGNS_LIST_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });

  app.post("/admin/campaigns", requireAuth, requireRole("admin"), async (req, res) => {
    const code = String(req.body?.code ?? "").trim().toLowerCase();
    const name = String(req.body?.name ?? "").trim();
    const fromDateRaw = req.body?.from_date;
    const toDateRaw = req.body?.to_date;
    const fromDate = new Date(fromDateRaw);
    const toDate = new Date(toDateRaw);
    const pricing = parsePricing(req.body);
    const prizesConfig = parsePrizesConfig(req.body?.prizes_config);
    if (
      !/^[a-z0-9_-]+$/.test(code) ||
      !name ||
      typeof fromDateRaw !== "string" || !fromDateRaw.endsWith("Z") ||
      typeof toDateRaw !== "string" || !toDateRaw.endsWith("Z") ||
      Number.isNaN(fromDate.getTime()) ||
      Number.isNaN(toDate.getTime()) ||
      fromDate >= toDate ||
      !pricing
    ) {
      return res.status(400).json({ ok: false, error: "INVALID_CAMPAIGN" });
    }

    if (!prizesConfig) {
      return res.status(400).json({ ok: false, error: "INVALID_PRIZES_CONFIG" });
    }

    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const campaign = await campaignRepository.create({ code, name, fromDate, toDate, ...pricing, prizesConfig }, client);
      await client.query("COMMIT");
      return res.status(201).json({ ok: true, campaign });
    } catch (err) {
      await client.query("ROLLBACK");
      if (err.code === "23505") return res.status(409).json({ ok: false, error: "CAMPAIGN_CODE_EXISTS" });
      req.log.error({ err }, "[ADMIN] CAMPAIGN_CREATE_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    } finally {
      client.release();
    }
  });

  app.put("/admin/campaigns/:code", requireAuth, requireRole("admin"), async (req, res) => {
    const code = String(req.params.code ?? "").trim().toLowerCase();
    const name = String(req.body?.name ?? "").trim();
    const fromDateRaw = req.body?.from_date;
    const toDateRaw = req.body?.to_date;
    const fromDate = new Date(fromDateRaw);
    const toDate = new Date(toDateRaw);
    const pricing = parsePricing(req.body);
    const prizesConfig = parsePrizesConfig(req.body?.prizes_config);

    if (
      !/^[a-z0-9_-]+$/.test(code) ||
      !name ||
      typeof fromDateRaw !== "string" || !fromDateRaw.endsWith("Z") ||
      typeof toDateRaw !== "string" || !toDateRaw.endsWith("Z") ||
      Number.isNaN(fromDate.getTime()) ||
      Number.isNaN(toDate.getTime()) ||
      fromDate >= toDate ||
      !pricing
    ) {
      return res.status(400).json({ ok: false, error: "INVALID_CAMPAIGN" });
    }

    if (req.body?.prizes_config !== undefined && !prizesConfig) {
      return res.status(400).json({ ok: false, error: "INVALID_PRIZES_CONFIG" });
    }

    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const campaign = await campaignRepository.update(code, { name, fromDate, toDate, ...pricing, prizesConfig }, client);
      if (!campaign) {
        await client.query("ROLLBACK");
        return res.status(404).json({ ok: false, error: "CAMPAIGN_NOT_FOUND" });
      }
      await client.query("COMMIT");
      return res.json({ ok: true, campaign });
    } catch (err) {
      await client.query("ROLLBACK");
      req.log.error({ err }, "[ADMIN] CAMPAIGN_UPDATE_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    } finally {
      client.release();
    }
  });

  app.post("/admin/campaigns/:code/activate", requireAuth, requireRole("admin"), async (req, res) => {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const campaign = await campaignRepository.activate(req.params.code, client);
      if (!campaign) {
        await client.query("ROLLBACK");
        return res.status(404).json({ ok: false, error: "CAMPAIGN_NOT_FOUND" });
      }
      if (campaign.error === "CAMPAIGN_PRICE_NOT_CONFIGURED") {
        await client.query("ROLLBACK");
        return res.status(400).json({ ok: false, error: "CAMPAIGN_PRICE_NOT_CONFIGURED" });
      }
      await client.query("COMMIT");
      return res.json({ ok: true, campaign });
    } catch (err) {
      await client.query("ROLLBACK");
      req.log.error({ err }, "[ADMIN] CAMPAIGN_ACTIVATE_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    } finally {
      client.release();
    }
  });

  app.get("/admin/orders", requireAuth, requireRole("admin"), async (req, res) => {
    try {
      const campaign = await campaignRepository.getByCode(req.query.campaignCode);
      if (!campaign) return res.status(404).json({ ok: false, error: "CAMPAIGN_NOT_FOUND" });
      const orders = await orderService.getOrders(campaign.id);
      req.log.info({ total: orders.length }, "[ADMIN] ADMIN_ORDERS_OK");
      return res.status(200).json({
        ok: true,
        total: orders.length,
        items: orders,
      });
    } catch (err) {
      req.log.error({ err }, "[ADMIN] ADMIN_ORDERS_ERROR");
      return res.status(500).json({
        ok: false,
        error: "INTERNAL_ERROR",
      });
    }
  });

  app.get("/admin/stats/daily", requireAuth, requireRole("admin", "viewer"), async (req, res) => {
    const { campaignCode } = req.query;
    if (typeof campaignCode !== "string" || !campaignCode.trim()) {
      return res.status(400).json({ ok: false, error: "INVALID_CAMPAIGN_CODE" });
    }
    try {
      const days = await orderService.getDailyStats(campaignCode);
      if (!days) return res.status(404).json({ ok: false, error: "CAMPAIGN_NOT_FOUND" });
      return res.set("Cache-Control", "no-store").json({ ok: true, days });
    } catch (err) {
      req.log.error({ err }, "[ADMIN] DAILY_STATS_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });

  app.get("/admin/stats", requireAuth, requireRole("admin", "viewer"), async (req, res) => {
    try {
      const campaign = await campaignRepository.getByCode(req.query.campaignCode);
      if (!campaign) return res.status(404).json({ ok: false, error: "CAMPAIGN_NOT_FOUND" });
      const stats = await orderService.getStats(campaign.id);
      req.log.info({ stats }, "[ADMIN] STATS_OK");
      return res.status(200).json({ ok: true, stats });
    } catch (err) {
      req.log.error({ err }, "[ADMIN] STATS_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });

  app.get("/admin/orders/export", requireAuth, requireRole("admin"), async (req, res) => {
    try {
      const orders = await orderService.getOrders();

      const formatDateAR = (v) => {
        if (!v) return "";
        const d = v instanceof Date ? v : new Date(v);
        return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-AR");
      };

      const ticketsToString = (tickets) => {
        if (!Array.isArray(tickets) || tickets.length === 0) return "";
        return tickets
          .map((t) => t?.number)
          .filter(Boolean)
          .join(", ");
      };

      const rows = orders.map((o) => ({
        "Order ID": o.id ?? "",
        "Email": o.email ?? "",
        "Estado": o.status ?? "",
        "Monto": o.amount != null ? Number(o.amount) : "",
        "Payment ID": o.paymentId ?? "",
        "Creada": formatDateAR(o.createdAt),
        "Expira": formatDateAR(o.expiresAt),

        // opciones de tickets:
        "Tickets": ticketsToString(o.tickets),
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);

      // (opcional) anchos lindos
      worksheet["!cols"] = [
        { wch: 36 }, // Order ID
        { wch: 28 }, // Email
        { wch: 12 }, // Estado
        { wch: 10 }, // Monto
        { wch: 28 }, // Payment ID
        { wch: 20 }, // Creada
        { wch: 20 }, // Expira
        { wch: 45 }, // Tickets
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Órdenes");

      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

      res.setHeader("Content-Disposition", "attachment; filename=ordenes.xlsx");
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.send(buffer);
    } catch (err) {
      req.log.error({ err }, "[EXPORT_ORDERS]");
      res.status(500).json({ error: "No se pudo exportar el Excel" });
    }
  });

  app.get("/admin/tickets/:ticket", async (req, res) => {
    try {
      const result = await ticketService.getTicketsStatus(req.params.ticket);
      if (!result.ok) return res.status(400).json(result);

      return res.status(200).json({ ok: true, item: result.items[0] });
    } catch (err) {
      req.log.error({ err }, "[ADMIN] TICKET_STATUS_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });

  app.post("/admin/tickets/status", requireAuth, requireRole("admin", "viewer"), async (req, res) => {
    try {
      const { tickets, campaignCode } = req.body || {};
      const campaign = await campaignRepository.getByCode(campaignCode);
      if (!campaign) return res.status(404).json({ ok: false, error: "CAMPAIGN_NOT_FOUND" });
      const result = await ticketService.getTicketsStatus(tickets, { campaignId: campaign.id });
      if (!result.ok) return res.status(400).json(result);

      return res.status(200).json(result);
    } catch (err) {
      req.log.error({ err }, "[ADMIN] TICKETS_STATUS_ERROR");
      return res.status(500).json({ ok: false, error: "INTERNAL_ERROR" });
    }
  });

  app.post("/auth/login", async (req, res) => {
    const { username, password } = req.body || {};

    const result = await authService.login(username, password);

    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.json({ token: result.token, user: result.user });
  });

  app.get("/config", async (req, res) => {
    try {
      const active = await campaignRepository.getActive();
      const { sales_enabled, prizes_config, ...campaign } = active ?? {};
      res.json({
        ticketsEnabled: Boolean(sales_enabled),
        campaign: sales_enabled ? campaign : null,
        prizes_config: prizes_config ?? null,
      });
    } catch (err) {
      req.log.error({ err }, "[CONFIG] CAMPAIGN_LOOKUP_ERROR");
      res.status(500).json({ error: "No se pudo consultar la campaña activa" });
    }
  });

  app.get("/orders/:orderId/prizes", async (req, res) => {
    const { orderId } = req.params;
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(orderId)) {
      return res.sendStatus(404);
    }
    try {
      const prizesConfig = await campaignRepository.getPrizesByOrderId(orderId);
      if (!prizesConfig) return res.sendStatus(404);
      return res.json({ prizes_config: prizesConfig });
    } catch (err) {
      req.log.error({ err }, "[ORDER_PRIZES] CAMPAIGN_LOOKUP_ERROR");
      return res.status(500).json({ error: "No se pudieron consultar los premios" });
    }
  });

  return app;
}
