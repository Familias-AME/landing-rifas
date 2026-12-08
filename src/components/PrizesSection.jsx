export const DEFAULT_PRIZES_SUBTITLE = "Participás automáticamente por alguno de estos premios";

export function PrizesSection({ config, variant = "default" }) {
  if (!config) return null;

  const subtitle = config.subtitle ?? DEFAULT_PRIZES_SUBTITLE;
  const sectionBg = variant === "plain" ? "bg-transparent" : "bg-fame-green/10";
  
  return (
    <section className={`${sectionBg} px-5 py-14 text-center`}>
      <h2 className={`${subtitle ? "mb-3" : "mb-10"} text-3xl font-extrabold text-fame-black`}>
        {config.title}
      </h2>
      {subtitle && (
        <p className="mb-10 whitespace-pre-line text-sm text-fame-black/70">
          {subtitle}
        </p>
      )}

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
        {config.items.map((prize, idx) => {
          const isMain = idx === config.main_index;

          return (
            <div
              key={idx}
              className={`
                relative flex flex-col items-center justify-center
                rounded-2xl p-6 text-center
                shadow-sm transition-all duration-300
                hover:-translate-y-1 hover:shadow-lg
                ${isMain
                  ? 'bg-fame-accent/30 ring-2 ring-fame-accent'
                  : 'bg-white ring-1 ring-fame-black/10'}
              `}
            >
              {/* Etiqueta */}
              <span
                className={`
                  mb-3 rounded-full px-4 py-1 text-sm font-bold
                  ${isMain
                    ? 'bg-fame-accent text-fame-black'
                    : 'bg-fame-soft/20 text-fame-black'}
                `}
              >
                {idx + 1}º Premio
              </span>

              {/* Descripción */}
              <p className="text-base font-medium text-fame-black">
                {prize.description}
              </p>

              {/* Premio principal */}
              {isMain && (
                <div className="mt-4 text-xs font-semibold text-fame-black/70">
                  ⭐ Premio principal
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
