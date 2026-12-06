import { useEffect, useState } from "preact/hooks";
import { fetchJson } from "../utils/api";

export function CampaignsPanel({ token, onSelect, onCreate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchJson("/admin/campaigns", token);
      setItems(data?.items ?? []);
    } catch (err) {
      setError("No se pudieron cargar las campañas.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [token]);

  async function activate(code) {
    setSaving(true); setError("");
    try {
      await fetchJson(`/admin/campaigns/${encodeURIComponent(code)}/activate`, token, { method: "POST" });
      await load();
    } catch (err) { setError("No se pudo activar la campaña."); }
    finally { setSaving(false); }
  }

  const formatDate = (value) => value ? `${new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(value))} GMT-3` : "Sin definir";

  return <section class="rounded-2xl border border-fame-black/10 bg-white p-5 shadow-sm">
    <div class="flex items-start justify-between gap-4">
      <div><h2 class="text-lg font-extrabold text-fame-black">Campañas</h2><p class="mt-1 text-sm text-fame-black/60">La campaña activa se usa en el sitio público dentro de su período de venta.</p></div>
      <button onClick={onCreate} class="shrink-0 rounded-xl bg-fame-primary px-4 py-2 text-sm font-bold text-white">Crear nueva campaña</button>
    </div>
    {error && <p class="mt-3 text-sm text-fame-danger">{error}</p>}
    <div class="mt-5 space-y-2">
      {loading ? <p class="text-sm text-fame-black/60">Cargando campañas…</p> : items.map((campaign) => <div key={campaign.id} class="flex items-center justify-between gap-3 rounded-xl border border-fame-black/10 px-3 py-3">
        <button onClick={() => onSelect(campaign)} class="min-w-0 text-left"><div class="font-bold text-fame-black">{campaign.name}</div><div class="text-xs text-fame-black/60">{campaign.code}</div><div class="mt-1 text-xs text-fame-black/55">{formatDate(campaign.from_date)} — {formatDate(campaign.to_date)}</div></button>
        <div class="flex items-center gap-2">{campaign.status === "active" ? <span class="rounded-full bg-fame-primary/15 px-3 py-1 text-xs font-bold text-fame-green-dark">Activa</span> : <button disabled={saving} onClick={() => activate(campaign.code)} class="rounded-xl border border-fame-primary/40 px-3 py-1 text-xs font-bold text-fame-green-dark disabled:opacity-50">Activar</button>}<button onClick={() => onSelect(campaign)} class="rounded-xl bg-fame-black px-3 py-1 text-xs font-bold text-white">Ver</button></div>
      </div>)}
    </div>
  </section>;
}
