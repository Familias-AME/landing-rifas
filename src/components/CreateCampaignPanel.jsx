import { useRef, useState } from "preact/hooks";
import { fetchJson } from "../utils/api";
import { CampaignPrizesEditor } from "./CampaignPrizesEditor";
import { DEFAULT_PRIZES_SUBTITLE } from "./PrizesSection";

const ARGENTINA_UTC_OFFSET_HOURS = 3;

function argentinaDateTimeToUtc(value) {
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour + ARGENTINA_UTC_OFFSET_HOURS, minute)).toISOString();
}

function utcToArgentinaDateTime(value) {
  if (!value) return "";
  const argentinaDate = new Date(new Date(value).getTime() - ARGENTINA_UTC_OFFSET_HOURS * 60 * 60 * 1000);
  const pad = (number) => String(number).padStart(2, "0");
  return `${argentinaDate.getUTCFullYear()}-${pad(argentinaDate.getUTCMonth() + 1)}-${pad(argentinaDate.getUTCDate())}T${pad(argentinaDate.getUTCHours())}:${pad(argentinaDate.getUTCMinutes())}`;
}

export function CreateCampaignPanel({ token, campaign, onCreated, onCancel }) {
  const editing = Boolean(campaign);
  const [form, setForm] = useState({
    code: campaign?.code ?? "",
    name: campaign?.name ?? "",
    fromDate: utcToArgentinaDateTime(campaign?.from_date),
    toDate: utcToArgentinaDateTime(campaign?.to_date),
    unitPrice: campaign?.unit_price ?? "",
    promotions: (campaign?.promotions ?? []).map((promotion) => ({
      quantity: promotion.quantity,
      totalPrice: promotion.total_price,
    })),
  });
  const savedPrizes = campaign?.prizes_config;
  const [prizesTitle, setPrizesTitle] = useState(savedPrizes?.title ?? "Premios");
  const [prizesSubtitle, setPrizesSubtitle] = useState(savedPrizes?.subtitle ?? DEFAULT_PRIZES_SUBTITLE);
  const [prizes, setPrizes] = useState(() =>
    (savedPrizes?.items ?? []).map(({ description }, id) => ({ id, description }))
  );
  const nextPrizeId = useRef(prizes.length);
  const [mainPrizeId, setMainPrizeId] = useState(savedPrizes?.main_index ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updatePromotion(index, field, value) {
    setForm((current) => ({
      ...current,
      promotions: current.promotions.map((promotion, promotionIndex) =>
        promotionIndex === index ? { ...promotion, [field]: value } : promotion
      ),
    }));
  }

  function addPrize() {
    const id = nextPrizeId.current++;
    setPrizes([...prizes, { id, description: "" }]);
    if (prizes.length === 0) setMainPrizeId(id);
  }

  function removePrize(id) {
    setPrizes(prizes.filter((prize) => prize.id !== id));
    if (mainPrizeId === id) setMainPrizeId(null);
  }

  function movePrize(index, destination) {
    const reordered = [...prizes];
    const [prize] = reordered.splice(index, 1);
    reordered.splice(destination, 0, prize);
    setPrizes(reordered);
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const fromDate = argentinaDateTimeToUtc(form.fromDate);
    const toDate = argentinaDateTimeToUtc(form.toDate);
    const unitPrice = Number(form.unitPrice);
    const promotions = form.promotions.map((promotion) => ({
      quantity: Number(promotion.quantity),
      total_price: Number(promotion.totalPrice),
    }));

    if (!fromDate || !toDate || new Date(fromDate) >= new Date(toDate)) {
      setError("La fecha de finalización debe ser posterior a la de inicio.");
      return;
    }
    if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0) {
      setError("Ingresá un precio unitario entero y mayor a cero.");
      return;
    }
    const quantities = new Set();
    const hasInvalidPromotion = promotions.some(({ quantity, total_price }) => {
      if (
        !Number.isSafeInteger(quantity) || quantity <= 1 ||
        !Number.isSafeInteger(total_price) || total_price <= 0 ||
        total_price >= quantity * unitPrice || quantities.has(quantity)
      ) return true;
      quantities.add(quantity);
      return false;
    });
    if (hasInvalidPromotion) {
      setError("Cada promo debe tener una cantidad mayor a 1, sin repetir, y un total menor al precio unitario por la cantidad.");
      return;
    }

    const title = prizesTitle.trim();
    const items = prizes.map(({ description }) => ({ description: description.trim() }));
    const mainIndex = prizes.findIndex(({ id }) => id === mainPrizeId);
    if (!title || !items.length || items.some(({ description }) => !description)) {
      setError("Ingresá el título de la sección y la descripción de cada premio. Agregá al menos un premio.");
      return;
    }
    if (mainIndex === -1) {
      setError("Seleccioná el premio principal.");
      return;
    }

    setSaving(true);
    try {
      const data = await fetchJson(editing ? `/admin/campaigns/${encodeURIComponent(campaign.code)}` : "/admin/campaigns", token, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code,
          name: form.name,
          from_date: fromDate,
          to_date: toDate,
          unit_price: unitPrice,
          promotions,
          prizes_config: { title, subtitle: prizesSubtitle.trim(), items, main_index: mainIndex },
        }),
      });
      onCreated(data.campaign);
    } catch (err) {
      setError(editing ? "No se pudo actualizar la campaña. Verificá los datos." : "No se pudo crear la campaña. Verificá los datos y que el código sea único.");
    } finally {
      setSaving(false);
    }
  }

  return <section class="mx-auto max-w-3xl rounded-2xl border border-fame-black/10 bg-white p-5 shadow-sm sm:p-7">
    <div class="flex items-start justify-between gap-4">
      <div>
        <h2 class="text-xl font-extrabold text-fame-black">{editing ? "Editar campaña" : "Crear nueva campaña"}</h2>
        <p class="mt-1 text-sm text-fame-black/60">{editing ? "Actualizá los datos de la campaña seleccionada." : "Se creará como borrador con 10.000 tickets."}</p>
      </div>
      <button type="button" onClick={onCancel} class="rounded-xl border border-fame-black/20 px-3 py-2 text-sm font-bold">Volver</button>
    </div>

    <form onSubmit={submit} class="mt-6 grid gap-4 sm:grid-cols-2">
      <label class="grid gap-1 text-sm font-bold text-fame-black">Código
        <input required readOnly={editing} value={form.code} onInput={(e) => update("code", e.currentTarget.value)} placeholder="navidad_2026" pattern="[a-z0-9_-]+" class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal read-only:bg-fame-soft/20" />
        <span class="text-xs font-normal text-fame-black/55">{editing ? "El código identifica la campaña y no se puede modificar." : "Minúsculas, números, guiones y guiones bajos."}</span>
      </label>
      <label class="grid gap-1 text-sm font-bold text-fame-black sm:col-span-2">Nombre
        <input required value={form.name} onInput={(e) => update("name", e.currentTarget.value)} placeholder="Rifa Navidad 2026" class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal" />
      </label>
      <label class="grid gap-1 text-sm font-bold text-fame-black">Inicio de ventas (GMT-3)
        <input required type="datetime-local" value={form.fromDate} onInput={(e) => update("fromDate", e.currentTarget.value)} class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal" />
      </label>
      <label class="grid gap-1 text-sm font-bold text-fame-black">Fin de ventas (GMT-3)
        <input required type="datetime-local" value={form.toDate} onInput={(e) => update("toDate", e.currentTarget.value)} class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal" />
      </label>
      <label class="grid gap-1 text-sm font-bold text-fame-black">Precio por rifa
        <input required min="1" step="1" type="number" value={form.unitPrice} onInput={(e) => update("unitPrice", e.currentTarget.value)} placeholder="5000" class="rounded-xl border border-fame-black/15 px-3 py-2 font-normal" />
        <span class="text-xs font-normal text-fame-black/55">Importe en pesos argentinos, sin centavos.</span>
      </label>
      <div class="grid gap-2 sm:col-span-2">
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm font-bold text-fame-black">Promociones</span>
          <button type="button" onClick={() => setForm((current) => ({ ...current, promotions: [...current.promotions, { quantity: "", totalPrice: "" }] }))} class="rounded-lg border border-fame-black/20 px-3 py-1 text-xs font-bold">Agregar promo</button>
        </div>
        {form.promotions.length === 0 && <p class="text-sm text-fame-black/60">No hay promociones configuradas.</p>}
        {form.promotions.map((promotion, index) => <div key={index} class="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input required min="2" step="1" type="number" value={promotion.quantity} onInput={(e) => updatePromotion(index, "quantity", e.currentTarget.value)} placeholder="Cantidad" aria-label="Cantidad de rifas" class="min-w-0 rounded-xl border border-fame-black/15 px-3 py-2" />
          <input required min="1" step="1" type="number" value={promotion.totalPrice} onInput={(e) => updatePromotion(index, "totalPrice", e.currentTarget.value)} placeholder="Precio total" aria-label="Precio total de la promo" class="min-w-0 rounded-xl border border-fame-black/15 px-3 py-2" />
          <button type="button" onClick={() => setForm((current) => ({ ...current, promotions: current.promotions.filter((_, promotionIndex) => promotionIndex !== index) }))} class="rounded-xl border border-fame-danger/30 px-3 text-sm font-bold text-fame-danger">Quitar</button>
        </div>)}
      </div>
      <CampaignPrizesEditor
        title={prizesTitle}
        subtitle={prizesSubtitle}
        prizes={prizes}
        mainPrizeId={mainPrizeId}
        onTitleChange={setPrizesTitle}
        onSubtitleChange={setPrizesSubtitle}
        onDescriptionChange={(id, description) => setPrizes((current) =>
          current.map((prize) => prize.id === id ? { ...prize, description } : prize)
        )}
        onMainChange={setMainPrizeId}
        onMove={movePrize}
        onRemove={removePrize}
        onAdd={addPrize}
      />
      {error && <p role="alert" class="text-sm text-fame-danger sm:col-span-2">{error}</p>}
      <div class="flex justify-end gap-3 sm:col-span-2">
        <button type="button" onClick={onCancel} disabled={saving} class="rounded-xl border border-fame-black/20 px-4 py-2 text-sm font-bold disabled:opacity-50">Cancelar</button>
        <button disabled={saving} class="rounded-xl bg-fame-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? (editing ? "Guardando…" : "Creando…") : (editing ? "Guardar cambios" : "Crear campaña")}</button>
      </div>
    </form>
  </section>;
}
