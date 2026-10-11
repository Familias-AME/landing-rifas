import { useEffect, useState } from "preact/hooks";
import { fetchJson } from "../utils/api";

export function CampaignsPanel({ token, onSelect }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ code: "", year: new Date().getFullYear(), name: "" });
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

  async function create(e) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      await fetchJson("/admin/campaigns", token, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      setForm({ code: "", year: new Date().getFullYear(), name: "" });
      await load();
    } catch (err) { setError("No se pudo crear la campaña. Verificá que el código sea único."); }
    finally { setSaving(false); }
  }

  async function activate(code) {
    setSaving(true); setError("");
    try {
      await fetchJson(`/admin/campaigns/${encodeURIComponent(code)}/activate`, token, { method: "POST" });
      await load();
    } catch (err) { setError("No se pudo activar la campaña."); }
    finally { setSaving(false); }
  }

  return <section class="rounded-2xl border border-fame-black/10 bg-white p-5 shadow-sm">
    <h2 class="text-lg font-extrabold text-fame-black">Campañas</h2>
    <p class="mt-1 text-sm text-fame-black/60">La campaña activa se usa en el sitio público.</p>
    <form onSubmit={create} class="mt-4 grid gap-3 sm:grid-cols-3">
      <input required value={form.code} onInput={(e) => setForm({ ...form, code: e.target.value })} placeholder="Código: navidad_2026" class="rounded-xl border border-fame-black/15 px-3 py-2 text-sm" />
      <input required type="number" min="2000" max="2100" value={form.year} onInput={(e) => setForm({ ...form, year: e.target.value })} class="rounded-xl border border-fame-black/15 px-3 py-2 text-sm" />
      <input required value={form.name} onInput={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre" class="rounded-xl border border-fame-black/15 px-3 py-2 text-sm" />
      <button disabled={saving} class="sm:col-span-3 rounded-xl bg-fame-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Crear campaña y 10.000 tickets</button>
    </form>
    {error && <p class="mt-3 text-sm text-fame-danger">{error}</p>}
    <div class="mt-5 space-y-2">
      {loading ? <p class="text-sm text-fame-black/60">Cargando campañas…</p> : items.map((campaign) => <div key={campaign.id} class="flex items-center justify-between gap-3 rounded-xl border border-fame-black/10 px-3 py-3">
        <button onClick={() => onSelect(campaign)} class="min-w-0 text-left"><div class="font-bold text-fame-black">{campaign.name}</div><div class="text-xs text-fame-black/60">{campaign.code} · {campaign.year}</div></button>
        <div class="flex items-center gap-2">{campaign.status === "active" ? <span class="rounded-full bg-fame-primary/15 px-3 py-1 text-xs font-bold text-fame-green-dark">Activa</span> : <button disabled={saving} onClick={() => activate(campaign.code)} class="rounded-xl border border-fame-primary/40 px-3 py-1 text-xs font-bold text-fame-green-dark disabled:opacity-50">Activar</button>}<button onClick={() => onSelect(campaign)} class="rounded-xl bg-fame-black px-3 py-1 text-xs font-bold text-white">Ver</button></div>
      </div>)}
    </div>
  </section>;
}
