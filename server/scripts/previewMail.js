import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { createMailService } from "../services/mailService.js";

const compraDeEjemplo = {
  to: "vista-previa@example.com",
  orderId: "DEMO",
  amount: 10000,
  numbers: ["0123", "0456"],
  prizesConfig: {
    title: "Premios",
    main_index: 0,
    items: [
      { description: "Orden de compra para Smart TV de 50 pulgadas 📺" },
      { description: "Kamado (¡ideal para tus mejores asados!) 🔥" },
      { description: "Orden de compra para Tablet 📱" },
      { description: "Orden de compra para Dron 🚁" },
      { description: "Orden de compra en ConriBaby 👶🛍️" },
    ],
  },
};

const mail = createMailService({
  mode: "file",
  previewAssetsUrl: new URL("../../public/assets/", import.meta.url),
});
const archivo = resolve(await mail.sendPurchaseEmail(compraDeEjemplo));
console.log(`Vista previa guardada en ${archivo}`);

try {
  await promisify(execFile)("xdg-open", [archivo]);
} catch {
  console.warn("Abrí el archivo en tu navegador usando la ruta de arriba.");
}
