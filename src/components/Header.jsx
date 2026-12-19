export function Header({ variant = "default" } = {}) {
  if (variant === "campaign") {
    return (
      <header className="bg-[#fdf8f2]">
        <h1>
          <picture className="block aspect-[1672/941] w-full max-h-[min(40svh,22rem)]">
            <source
              media="(max-width: 767px)"
              sizes="min(100vw, 39.1rem)"
              srcSet="/assets/Portada-Reyes-2027-Mobile-V2-840.webp 840w, /assets/Portada-Reyes-2027-Mobile-V2-1280.webp 1280w"
            />
            <img
              sizes="39.1rem"
              srcSet="/assets/Portada-Reyes-2027-840.webp 840w, /assets/Portada-Reyes-2027-1280.webp 1280w"
              src="/assets/Portada-Reyes-2027-1280.webp"
              alt="Familias AME Argentina. Este año, los Reyes somos todos. Bono de Reyes 2027."
              width="1672"
              height="941"
              fetchPriority="high"
              className="block h-full w-full object-contain"
            />
          </picture>
        </h1>
      </header>
    );
  }

  const whitoutImage = variant === "withoutImage";
  return (
    <header className="text-center shadow-sm">
      <div className="bg-fame-green-dark text-white py-5">
        <h1 className="text-2xl md:text-3xl font-bold">
          Familias AME Argentina
        </h1>
      </div>

      {!whitoutImage && 
        <div
          className="relative flex items-center justify-center bg-cover bg-center px-4 py-28 md:py-40"
          style={{ backgroundImage: "url('/assets/slide-cura.jpg')" }}
        >
          <div className="absolute inset-0 bg-linear-to-b from-black/70 via-black/35 to-black/70" />

          <div className="relative z-10 max-w-5xl text-center">
            <h2 className="
              text-3xl md:text-5xl lg:text-6xl
              font-extrabold text-white
              drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]
            ">
              Bono FAME Argentina 2027
            </h2>

            <h3 className="
              mt-4 text-xl md:text-2xl lg:text-3xl
              font-semibold text-fame-accent
              tracking-wide
              drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]
            ">
              Juntos somos más
            </h3>
          </div>
        </div>
      }
    </header>
  );
}
