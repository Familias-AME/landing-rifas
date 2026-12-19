import { TicketSection } from "./TicketSection";

function TicketSectionSkeleton() {
  return (
    <section
      className="grid min-h-128 place-items-center bg-fame-green/10 px-6 py-10 sm:min-h-112 md:min-h-100"
      aria-busy="true"
      aria-label="Cargando información de la venta"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 motion-safe:animate-pulse" aria-hidden="true">
        <div className="mb-3 h-7 w-2/3 rounded-lg bg-fame-black/10" />
        <div className="h-4 w-full rounded bg-fame-black/10" />
        <div className="h-4 w-4/5 rounded bg-fame-black/10" />
      </div>
    </section>
  );
}

export function TicketSectionWrapper({ config }) {
  if (config === null) return <TicketSectionSkeleton />;
  if (!config.ticketsEnabled || !config.campaign) {
    return (
      <div className="	w-full bg-fame-green/10">
        <div className="
					px-6 py-10
					text-center
					ring-
			">
					<div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-fame-green/25">
					<span className="text-3xl">💚</span>
					</div>

					<h2 className="text-2xl md:text-3xl font-extrabold text-fame-black">
					La venta ha finalizado
					</h2>

					<p className="mt-3 text-base md:text-lg text-fame-black/80">
					¡¡Gracias por participar y mucha suerte para todos!!
					</p>
				</div>
			</div>
    );
  }

  return <TicketSection campaign={config.campaign} />;
}
