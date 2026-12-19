import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { ChartBarIcon, ArrowPathIcon } from "@heroicons/react/24/outline";
import { fetchJson } from "../utils/api";
import { dailySeries, salesRange, salesTimeZone } from "../utils/dailySales";

const metrics = {
  ticketsSold: "Rifas vendidas",
  amountTotal: "Recaudación (ARS)",
  paidOrders: "Pedidos pagados",
};
const pesos = new Intl.NumberFormat("es-AR", {
  style: "currency", currency: "ARS", minimumFractionDigits: 0,
});
const timestamp = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short", timeStyle: "short", timeZone: salesTimeZone,
});
const control = "mt-1 block w-full min-w-0 rounded-xl border border-fame-black/20 bg-white px-3 py-2 text-sm font-medium";
const formatDate = date => date.split("-").reverse().join("/");

function SalesChart({ series, metric }) {
  const [cursor, setCursor] = useState(null);
  const last = series.length - 1;
  const format = value => metric === "amountTotal" ? pesos.format(value) : value.toLocaleString("es-AR");
  const total = series.reduce((sum, day) => sum + day[metric], 0);
  const peak = series.reduce((max, day) => Math.max(max, day[metric]), 0);
  const step = Math.max(1, Math.ceil(peak * 1.05 / 4));
  const x = i => last ? 100 * i / last : 50;
  const y = i => 100 - 100 * series[i][metric] / (4 * step);
  const points = series.map((_, i) => `${x(i)},${y(i)}`).join(" ");
  const selected = cursor ?? last;
  const detail = formatDate(series[selected].date) + " · " + format(series[selected][metric]);
  const viewport = useRef(null);
  useLayoutEffect(() => {
    const container = viewport.current;
    container.scrollLeft = container.scrollWidth;
  }, []);

  function inspect(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - left) / width));
    setCursor(Math.round(ratio * last));
  }

  return (
    <div class="mt-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p class="text-xs font-semibold text-fame-black/60">Total del período</p>
          <p class="text-2xl font-extrabold">{format(total)}</p>
        </div>
        <output class="rounded-lg bg-fame-primary/10 px-3 py-2 text-sm font-bold">{detail}</output>
      </div>
      <div class="mt-4 grid grid-cols-[auto_minmax(0,1fr)] text-xs text-fame-black/70">
        <div class="mt-2 flex h-48 flex-col justify-between text-right leading-none">
          {[4, 3, 2, 1, 0].map(n => <span key={n} class="h-0 flex items-center justify-end">{format(n * step)}</span>)}
        </div>
        <div ref={viewport} class="overflow-x-auto px-5 pt-2 pb-9">
          <div
            class="relative h-48 cursor-crosshair text-fame-primary focus-visible:outline-2"
            style={{ minWidth: last * 2.75 + "rem" }}
            role="slider" tabIndex={0} aria-label={metrics[metric]} aria-valuemin={0}
            aria-valuemax={last} aria-valuenow={selected} aria-valuetext={detail}
            onPointerDown={inspect} onPointerMove={inspect}
            onKeyDown={event => {
              const positions = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: last };
              if (!(event.key in positions)) return;
              event.preventDefault();
              const next = Math.max(0, Math.min(last, positions[event.key]));
              setCursor(next);
              const container = viewport.current;
              const width = event.currentTarget.clientWidth;
              const left = width * x(next) / 100;
              const right = left + container.scrollWidth - width;
              if (left < container.scrollLeft) container.scrollLeft = left;
              else if (right > container.scrollLeft + container.clientWidth) {
                container.scrollLeft = right - container.clientWidth;
              }
            }}
          >
            {[0, 25, 50, 75, 100].map(top => (
              <div key={top} class="absolute inset-x-0 border-t border-fame-black/10" style={{ top: top + "%" }} />
            ))}
            {last > 0 && <svg class="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={`0,100 ${points} 100,100`} fill="currentColor" opacity="0.08" />
              <polyline points={points} stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"
                vector-effect="non-scaling-stroke" fill="none" />
            </svg>}
            <div class="absolute inset-y-0 border-l border-dashed border-current/60" style={{ left: x(selected) + "%" }}>
              <div class="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-fame-primary shadow"
                style={{ top: y(selected) + "%" }} />
            </div>
            <div class="absolute inset-x-0 top-full mt-3 h-4 text-fame-black/70">
              {series.map((day, index) => (
                <span key={day.date} class="absolute -translate-x-1/2 whitespace-nowrap"
                  style={{ left: x(index) + "%" }}>
                  {formatDate(day.date).slice(0, 5)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SalesReport({ campaign, data }) {
  const [metric, setMetric] = useState("ticketsSold");
  const [period, setPeriod] = useState("all");
  const [custom, setCustom] = useState(null);
  const { days, updatedAt } = data;
  const full = salesRange(campaign, days, updatedAt, "all");
  const range = period === "custom" ? custom : salesRange(campaign, days, updatedAt, period);
  const valid = range.from && range.to && range.from <= range.to &&
    (period !== "custom" || (range.from >= full.from && range.to <= full.to));
  const series = useMemo(() => valid ? dailySeries(days, range) : [],
    [days, valid, range.from, range.to]);

  return (
    <div class="mt-4 border-t border-fame-black/10 pt-4">
      <div class="grid gap-3 text-xs font-semibold sm:grid-cols-2 lg:grid-cols-4">
        <label>Indicador
          <select class={control} value={metric} onChange={e => setMetric(e.currentTarget.value)}>
            {Object.entries(metrics).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label>Período
          <select class={control} value={period} onChange={e => {
            if (e.currentTarget.value === "custom" && !custom) setCustom(full);
            setPeriod(e.currentTarget.value);
          }}>
            <option value="all">Campaña completa</option>
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {period === "custom" && ["from", "to"].map(field => (
          <label key={field} class="min-w-0">{field === "from" ? "Desde" : "Hasta"}
            <input class={control} type="date" min={full.from} max={full.to} value={custom[field]}
              onInput={e => setCustom({ ...custom, [field]: e.currentTarget.value })} />
          </label>
        ))}
      </div>
      {!valid ? <p role="alert" class="mt-4 text-sm">Elegí un rango válido entre {formatDate(full.from)} y {formatDate(full.to)}.</p>
        : !series.some(day => day.paidOrders) ? <p class="mt-5 text-sm">No hay ventas en este período.</p>
        : <SalesChart key={range.from + range.to} series={series} metric={metric} />}
      <p class="mt-4 text-xs text-fame-black/60">
        {valid && <>{formatDate(range.from)} – {formatDate(range.to)} · </>}
        Actualizado el {timestamp.format(updatedAt)} (hora argentina)
      </p>
    </div>
  );
}

export function DailySalesPanel({ campaign, token, cache }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const code = campaign.code;

  async function load(refresh = false) {
    setLoading(true);
    setError(false);
    // Share in-flight requests even if the user leaves and reopens this campaign.
    let entry = cache.get(code);
    if (!entry) {
      entry = {};
      cache.set(code, entry);
    }
    if (!entry.pending && (refresh || !entry.data)) {
      entry.pending = fetchJson("/admin/stats/daily?campaignCode=" + encodeURIComponent(code), token)
        .then(result => {
          if (result) entry.data = { days: result.days, updatedAt: new Date() };
        })
        .finally(() => { entry.pending = null; });
    }
    try {
      await entry.pending;
    } catch {
      setError(true);
    } finally {
      setData(entry.data);
      setLoading(false);
    }
  }

  return (
    <section class="mb-5 rounded-2xl border border-fame-black/10 bg-white p-4 text-fame-black shadow-sm sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="flex items-center gap-2 font-extrabold">
          <ChartBarIcon class="size-5 text-fame-primary" /> Ventas por día
        </h2>
        <div class="flex flex-wrap gap-2">
          {open && (data || error) && (
            <button class="flex items-center gap-2 rounded-xl border border-fame-black/20 px-3 py-2 text-sm font-bold disabled:opacity-50"
              disabled={loading} onClick={() => load(true)}>
              <ArrowPathIcon class={`size-4 ${loading ? "animate-spin" : ""}`} />
              {error ? "Reintentar" : "Actualizar"}
            </button>
          )}
          <button class="rounded-xl bg-fame-primary px-3 py-2 text-sm font-bold text-white"
            aria-expanded={open} onClick={() => {
              if (!open && !data && !loading) load();
              setOpen(!open);
            }}>
            {open ? "Ocultar gráfico" : "Ver gráfico"}
          </button>
        </div>
      </div>
      {open && <>
        {loading && <p role="status" class="mt-4 text-sm">Cargando ventas…</p>}
        {error && <p role="alert" class="mt-4 text-sm">No se pudieron cargar las ventas.{data && " Se conservan los datos anteriores."}</p>}
        {data && <SalesReport campaign={campaign} data={data} />}
      </>}
    </section>
  );
}
