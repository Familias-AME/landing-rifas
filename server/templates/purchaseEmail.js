function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

export function renderPurchaseEmail({ numbers, orderId, amount, prizesConfig }, assetsUrl) {
  const orgName = "FAME Argentina";
  const currency = "$";
  const numbersList = (numbers || []).join(" - ");

  const drawInfo =
    "El sorteo se realizará el 6 de enero de 2027 por Lotería Nacional Nocturna.";

  const coronaUrl = new URL("corona-para-imprimir.pdf", assetsUrl).href;
  const headerUrl = new URL("Portada-Reyes-2027.png", assetsUrl).href;

  const prizes = (prizesConfig?.items ?? []).map(({ description }, index) =>
    `${index + 1}º Premio: ${description}`
  );
  const prizeRows = prizes.map((prize, index) => {
    const style = index === prizesConfig.main_index
      ? "background-color:#fff1db;border-left:3px solid #e7a55f;font-weight:bold"
      : "border-bottom:1px solid #eee";
    return `<tr><td style="padding:9px 12px;${style}">${escapeHtml(prize)}</td></tr>`;
  });

  const infoHtml =
    `<div style="margin:16px 0 8px">
      <h2 style="margin:28px 0 8px;color:#215444;font-size:22px">¿Qué es el Bono de Reyes?</h2>
      <p>El Bono de Reyes sostiene gran parte de lo que hacemos en Familias AME Argentina durante todo el año.
        Acompañamos a cada familia desde el diagnóstico, capacitamos a profesionales de la salud de todo el
        país e impulsamos la investigación y la pesquisa neonatal de la atrofia muscular espinal (AME).</p>

      <h3 style="margin:24px 0 8px;color:#215444;font-size:18px">Gracias a tu bono, esto hicimos en 2026</h3>
      <ul style="margin:8px 0 16px; padding-left:20px">
        <li><strong>54 familias</strong> participaron de la Reunión Anual de Familias. Nos reunimos más de 200 personas.</li>
        <li><strong>40 kinesiólogos</strong> de todo el país recibieron capacitación.</li>
        <li><strong>Más de 160 profesionales de guardia</strong> se capacitaron en el Hospital Fernández.</li>
        <li><strong>25 becas</strong> para la capacitación de Neumonología del Garrahan.</li>
      </ul>
      <p>También sostuvimos el Banco Ortopédico, ofrecimos 10 webinars para familias e impulsamos la
        pesquisa neonatal y la investigación con el Dr. Alfredo Cáceres (IUCBC).</p>

      <h3 style="margin:24px 0 8px;color:#215444;font-size:18px">Vamos por los 10.000 bonos</h3>
      <p>En 2026 llegamos a 8.649 bonos. En 2027 queremos ir por más, y cada bono nos acerca.</p>
      <ul style="margin:8px 0 16px; padding-left:20px">
        <li>Con <strong>4.000 bonos</strong> superamos lo recaudado en 2026.</li>
        <li>Con <strong>8.650 bonos</strong> superamos la cantidad de bonos de 2026.</li>
      </ul>

      <h3 style="margin:24px 0 8px;color:#215444;font-size:18px">Este año, los Reyes somos todos.</h3>
      <p>Ponete la corona. <strong>Cada bono cuesta $8.000. Con tu compra participás por 5 premios.</strong>
        Si compartís la campaña, nos ayudás a llegar a más familias.</p>

      <p style="margin:16px 0 8px">Gracias de corazón por estar del otro lado.<br />
      AME no discrimina, y por eso tu ayuda es esencial.</p>

      <p style="margin:16px 0 8px; font-weight:bold">Juntos Somos Más.</p>

      <div style="margin:24px 0 16px; padding:16px; background-color:#eff8f4; border-left:4px solid #137357; border-radius:4px">
        <p style="margin:8px 0; font-size:16px; line-height:1.6; color:#215444">
          Porque cada gesto suma y cada historia abraza,<br />
          con la compra del Bono de Reyes de Familias AME Argentina queremos regalarte una corona para imprimir, recortar y armar en familia. ¡Ponétela y grabate o sacate una foto para FAME!
        </p>
        <p style="margin:12px 0 8px">
          <a href="${escapeHtml(coronaUrl)}"
             style="display:inline-block; background-color:#137357; color:#ffffff; padding:12px 24px; text-decoration:none; border-radius:6px; font-weight:bold; font-size:16px">
            👑 Descargar Corona para imprimir
          </a>
        </p>
      </div>
     </div>`;

  const subject = `Tus números asignados - ${orgName}`;

  const text =
    `¡Gracias por comprar nuestro bono!\n\n` +
    `Referencia: ${orderId}\n` +
    `Monto: ${currency}${amount}\n` +
    `Tus números asignados son: ${numbersList}\n\n` +
    `${drawInfo}\n\n` +
    (prizes.length ? `${prizesConfig.title}:\n- ${prizes.join("\n- ")}` : "") +
    `\n\nDescargar corona para imprimir: ${coronaUrl}`;

  const html = `<!doctype html>
    <html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body style="margin:0;background-color:#f6f4ef">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f4ef">
        <tr><td align="center">
          <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background-color:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#231f20;line-height:1.55">
            <tr><td><img src="${escapeHtml(headerUrl)}" width="640" alt="Familias AME Argentina · Bono de Reyes 2027 · Este año, los Reyes somos todos." style="display:block;width:100%;height:auto;border:0"></td></tr>
            <tr><td style="padding:24px">
              <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">¡Gracias por comprar nuestro bono!</h1>
              <div style="padding:16px 20px;background-color:#eff8f4;border-left:4px solid #137357">
                <p style="margin:0;color:#215444">Tus números asignados son</p>
                <p style="margin:4px 0 0;font-size:26px;font-weight:bold;color:#154b3a">${escapeHtml(numbersList)}</p>
              </div>
              <p>${drawInfo}</p>
              ${prizes.length ? `<h2 style="margin:20px 0 6px;font-size:20px;color:#215444">${escapeHtml(prizesConfig.title)}</h2>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${prizeRows.join("")}</table>` : ""}
              ${infoHtml}
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body></html>`;

  return { subject, text, html };
}
