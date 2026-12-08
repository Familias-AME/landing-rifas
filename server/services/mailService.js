// services/mailService.js
import nodemailer from "nodemailer";
import fs from "fs/promises";
import path from "path";
import { createSesService } from "./sesService.js";
import { logger } from "../utils/logger.js";
import { renderPurchaseEmail } from "../templates/purchaseEmail.js";

/**
 * modes:
 *  - "file": guarda el mail en ./tmp/mails (dev sin red)
 *  - "ethereal": (dev con red)
 *  - "smtp": (prod con SMTP real)
 *  - "test": no envía
 *  - "sesApi": (prod con api de amazon SES)
 */
export function createMailService({ mode = "file", previewAssetsUrl } = {}) {
  let transporterPromise = null;
  const sesService = mode === "sesApi" ? createSesService() : null;

  const log = logger.child({ service: "mail", mode });

  log.info("[MAIL] service initialized");

  async function getTransporter() {
    if (mode === "test" || mode === "file" || mode === "sesApi") return null;

    if (!transporterPromise) {
      transporterPromise = (async () => {
        log.info("[MAIL] creating transporter");

        if (mode === "smtp") {
          const port = Number(process.env.SMTP_PORT || 587);
          const secure =
            port === 465 || String(process.env.SMTP_SECURE).toLowerCase() === "true";

          // Logueamos config sin secretos
          log.info(
            {
              host: process.env.SMTP_HOST,
              port,
              secure,
              user: process.env.SMTP_USER ? "set" : "missing",
              pass: process.env.SMTP_PASS ? "set" : "missing",
              from: process.env.SMTP_FROM || "default",
              requireTLS: port === 587,
            },
            "[MAIL] SMTP config"
          );

          const t = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },

            // timeouts para fallar rápido y con info
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 20_000,

            tls: { servername: process.env.SMTP_HOST },
            requireTLS: port === 587,
          });

          // Verifica configuración (opcional pero útil).
          // OJO: en algunos proveedores puede tardar; si querés, podés desactivarlo por env.
          if (process.env.SMTP_VERIFY === "true") {
            try {
              await t.verify();
              log.info("[MAIL] SMTP verify ok");
            } catch (e) {
              log.warn({ err: e }, "[MAIL] SMTP verify failed");
            }
          }

          log.info("[MAIL] transporter created (smtp)");
          return t;
        }

        // ethereal
        const testAccount = await nodemailer.createTestAccount();

        log.info(
          {
            host: testAccount.smtp.host,
            port: testAccount.smtp.port,
            secure: testAccount.smtp.secure,
            user: testAccount.user,
          },
          "[MAIL] Ethereal account created"
        );

        const t = nodemailer.createTransport({
          host: testAccount.smtp.host,
          port: testAccount.smtp.port,
          secure: testAccount.smtp.secure,
          auth: { user: testAccount.user, pass: testAccount.pass },
        });

        log.info("[MAIL] transporter created (ethereal)");
        return t;
      })();
    }

    return transporterPromise;
  }

  async function writeMailToDisk({ to, subject, html, meta = {} }) {
    const baseDir =
      process.env.MAIL_OUT_DIR || path.resolve(process.cwd(), "tmp", "mails");
    await fs.mkdir(baseDir, { recursive: true });

    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const safeTo = String(to).replace(/[^a-z0-9@._-]/gi, "_");
    const prefix = `${ts}__${safeTo}__${meta.orderId || "no-order"}`;

    const htmlPath = path.join(baseDir, `${prefix}.html`);
    await fs.writeFile(htmlPath, html, "utf8");

    log.info(
      { outDir: baseDir, file: htmlPath, subject, meta },
      "[MAIL] mail saved to disk"
    );

    return htmlPath;
  }

  return {
    async sendPurchaseEmail({ to, numbers, orderId, amount, prizesConfig }) {
      if (!to || mode === "test") return;

      const startedAt = Date.now();
      const mlog = log.child({
        orderId,
        numbersCount: numbers?.length ?? 0,
        amount,
        to,
      });

      const from =
        process.env.SMTP_FROM ||
        "BONO NACIONAL Familias AME Argentina <bono@fameargentina.org.ar>";
      const bcc = process.env.ADMIN_EMAIL || undefined;

      const assetsUrl = mode === "file" && previewAssetsUrl
        ? previewAssetsUrl
        : new URL("/assets/", process.env.MP_SUCCESS_URL || "https://bono.fameargentina.org.ar");
      const { subject, text, html } = renderPurchaseEmail({ numbers, orderId, amount, prizesConfig }, assetsUrl);

      mlog.info({ from, bcc, subject }, "[MAIL] sendPurchaseEmail start");

      try {
        if (mode === "file") {
          const htmlPath = await writeMailToDisk({
            to,
            subject,
            html,
            meta: { orderId, amount, numbersCount: numbers?.length ?? 0 },
          });

          mlog.info(
            { durationMs: Date.now() - startedAt, htmlPath },
            "[MAIL] sendPurchaseEmail done (file)"
          );
          return htmlPath;
        }

        if (mode === "sesApi") {
          mlog.info("[MAIL] sending via SES API");

          const res = await sesService.sendEmail({
            from,
            to,
            bcc,
            subject,
            text,
            html,
          });

          mlog.info(
            { durationMs: Date.now() - startedAt, messageId: res?.MessageId ?? null },
            "[MAIL] sendPurchaseEmail done (sesApi)"
          );
          return;
        }

        const transporter = await getTransporter();

        const info = await transporter.sendMail({
          from,
          to,
          bcc,
          subject,
          text,
          html,
        });

        if (mode === "ethereal") {
          const previewUrl = nodemailer.getTestMessageUrl(info);
          mlog.info({ previewUrl }, "[MAIL] ethereal preview");
        }

        mlog.info(
          {
            durationMs: Date.now() - startedAt,
            messageId: info?.messageId ?? null,
            accepted: info?.accepted ?? null,
            rejected: info?.rejected ?? null,
            response: info?.response ?? null,
          },
          "[MAIL] sendPurchaseEmail done"
        );
      } catch (err) {
        mlog.error(
          { err, durationMs: Date.now() - startedAt },
          "[MAIL] sendPurchaseEmail failed"
        );
        throw err;
      }
    },
  };
}
