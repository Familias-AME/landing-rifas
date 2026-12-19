import { useEffect, useMemo, useState } from "preact/hooks";
import { getSession } from "../utils/auth";
import { OrdersPanel } from "./OrdersPanel";
import { StatsPanel } from "./StatsPanel";
import { DailySalesPanel } from "./DailySalesPanel";
import { fetchJson } from "../utils/api";
import { TicketLookupPanel } from "./TicketLookupPanel";
import { CampaignsPanel } from "./CampaignsPanel";
import { CreateCampaignPanel } from "./CreateCampaignPanel";

async function loadStats({ token, campaignCode, setStats, setLoadingStats }) {
  setLoadingStats(true);
  try {
    const data = await fetchJson(`/admin/stats?campaignCode=${encodeURIComponent(campaignCode)}`, token);
    if (!data) return;

    setStats(normalizeStats(data));
  } catch {
    setStats({ revenue: 0, soldTickets: 0, pendingTickets: 0, packs: {} });
  } finally {
    setLoadingStats(false);
  }
}

async function loadOrders({
  token,
  canSeeOrders,
  campaignCode,
  setItems,
  setLoadingOrders,
}) {
  if (!canSeeOrders) {
    setItems([]);
    setLoadingOrders(false);
    return;
  }

  setLoadingOrders(true);
  try {
    const data = await fetchJson(`/admin/orders?campaignCode=${encodeURIComponent(campaignCode)}`, token);
    if (!data) return;

    const orders = data.items ?? data.orders ?? [];
    setItems(orders.map(normalizeOrder));
  } catch {
    setItems([]);
  } finally {
    setLoadingOrders(false);
  }
}

function toMs(d) {
  const ms = d ? new Date(d).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

function normalizeOrder(o) {
  return {
    id: o.id,
    status: o.status,
    email: o.email,
    amount: Number(o.amount) || 0,
    paymentId: o.paymentId ?? o.payment_id ?? null,
    createdAt: o.createdAt ?? o.created_at ?? null,
    expiresAt: o.expiresAt ?? o.expires_at ?? null,
    tickets: (o.tickets ?? []).map((t) => ({
      number: t.number,
      active: !!t.active,
    })),
  };
}

function normalizeStats(payload) {
  const s = payload?.stats ?? payload ?? {};

  const packsRaw = s.packs ?? s.salesByPack ?? {};
  const packs = {
    1: Number(packsRaw["1"] ?? packsRaw[1] ?? 0),
    3: Number(packsRaw["3"] ?? packsRaw[3] ?? 0),
    5: Number(packsRaw["5"] ?? packsRaw[5] ?? 0),
    10: Number(packsRaw["10"] ?? packsRaw[10] ?? 0),
    20: Number(packsRaw["20"] ?? packsRaw[20] ?? 0),
  };

  return {
    revenue: Number(s.amountTotal ?? s.revenue ?? 0),
    soldTickets: Number(s.ticketsSold ?? s.soldTickets ?? 0),
    pendingTickets: Number(s.ticketsPending ?? s.pendingTickets ?? 0),
    packs,
  };
}

/* --------------------------- Page --------------------------- */

export function PanelPage() {
  const [session, setSession] = useState(null);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [dailySalesCache] = useState(() => new Map());
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(false);

  const [loadingOrders, setLoadingOrders] = useState(true);
  const [items, setItems] = useState([]);

  const [loadingStats, setLoadingStats] = useState(true);
  const [stats, setStats] = useState({
    revenue: 0,
    soldTickets: 0,
    pendingTickets: 0,
    packs: { 1: 0, 3: 0, 5: 0, 10: 0, 20: 0 },
  });


  useEffect(() => {
    const userSession = getSession();
    if (!userSession) {
      const next = encodeURIComponent(window.location.pathname || "/panel");
      window.location.replace(`/login?next=${next}`);
      return;
    }
    setSession(userSession);
  }, []);

  if (!session) return null;

  const canSeeOrders = session.user?.role === "admin";

  useEffect(() => {
    if (!session?.token || !selectedCampaign) return;
    
    loadStats({
      token: session.token,
      campaignCode: selectedCampaign.code,
      setStats,
      setLoadingStats,
    });

    loadOrders({
      token: session.token,
      campaignCode: selectedCampaign.code,
      canSeeOrders,
      setItems,
      setLoadingOrders,
    });
  }, [session?.token, canSeeOrders, selectedCampaign?.code]);

  const ordered = useMemo(() => {
    return [...items].sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  }, [items]);

  return (
    <div class="min-h-screen bg-fame-soft/10">
      <div class="max-w-7xl mx-auto px-4 py-6">
        {creatingCampaign ? <CreateCampaignPanel token={session.token} onCreated={() => setCreatingCampaign(false)} onCancel={() => setCreatingCampaign(false)} /> : editingCampaign ? <CreateCampaignPanel token={session.token} campaign={selectedCampaign} onCreated={(campaign) => { setSelectedCampaign(campaign); setEditingCampaign(false); }} onCancel={() => setEditingCampaign(false)} /> : !selectedCampaign ? <CampaignsPanel token={session.token} onSelect={setSelectedCampaign} onCreate={() => setCreatingCampaign(true)} /> : <>
        <div class="mb-5 flex items-center justify-between rounded-2xl border border-fame-black/10 bg-white px-5 py-4 shadow-sm"><div><div class="text-xs font-semibold text-fame-black/50">Campaña seleccionada</div><div class="font-extrabold text-fame-black">{selectedCampaign.name}</div>{selectedCampaign.from_date && selectedCampaign.to_date && <div class="mt-1 text-xs text-fame-black/60">{new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(selectedCampaign.from_date))} — {new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(selectedCampaign.to_date))} GMT-3</div>}</div><div class="flex gap-2"><button onClick={() => setEditingCampaign(true)} class="rounded-xl bg-fame-primary px-3 py-2 text-sm font-bold text-white">Editar campaña</button><button onClick={() => setSelectedCampaign(null)} class="rounded-xl border border-fame-black/20 px-3 py-2 text-sm font-bold">Cambiar campaña</button></div></div>
        <DailySalesPanel
          key={selectedCampaign.code}
          campaign={selectedCampaign}
          token={session.token}
          cache={dailySalesCache}
        />
        <div class="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">
          <div class="space-y-6">
            <StatsPanel stats={stats} loading={loadingStats} />
            <TicketLookupPanel
              token={session.token}
              campaignCode={selectedCampaign.code}
            />
          </div>

          <OrdersPanel
            loading={loadingOrders}
            ordered={ordered}
            canSeeOrders={canSeeOrders}
          />
        </div>
        </>}
      </div>
    </div>
  );
}
