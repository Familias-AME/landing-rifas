export function AboutSection() {
  return (
    <section className="bg-fame-green/10">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="relative overflow-hidden pb-10 lg:min-h-52 lg:pr-60">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-fame-soft/20 px-3 py-1 text-sm font-semibold text-fame-black ring-1 ring-fame-black/10">
              <span aria-hidden="true" className="text-base">💛</span>
              Familias AME Argentina · Campaña 2027
            </div>
            <h2 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-fame-black lg:text-3xl">
              ¿Qué es el <span className="text-fame-primary">Bono de Reyes</span>?
            </h2>
            <p className="mt-3 max-w-4xl text-base leading-relaxed text-fame-black/80 lg:text-lg">
              El Bono de Reyes sostiene gran parte de lo que hacemos en Familias AME Argentina durante todo el año.
              Acompañamos a cada familia desde el diagnóstico, capacitamos a profesionales de la salud de todo el
              país e impulsamos la investigación y la pesquisa neonatal de la atrofia muscular espinal (AME).
            </p>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 right-0 hidden aspect-square w-60 bg-contain bg-no-repeat opacity-95 drop-shadow-lg lg:block lg:bg-[url('/assets/rey-corona.webp')]"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-fame-black/10">
            <h3 className="text-lg font-extrabold text-fame-black">
              Gracias a tu bono, esto hicimos en 2026
            </h3>
            <ul className="mt-4 list-disc space-y-3 pl-5 leading-relaxed text-fame-black/85 marker:text-fame-primary">
              <li><strong>54 familias</strong> participaron de la Reunión Anual de Familias. Nos reunimos más de 200 personas.</li>
              <li><strong>40 kinesiólogos</strong> de todo el país recibieron capacitación.</li>
              <li><strong>Más de 160 profesionales de guardia</strong> se capacitaron en el Hospital Fernández.</li>
              <li><strong>25 becas</strong> para la capacitación de Neumonología del Garrahan.</li>
            </ul>
            <p className="mt-4 leading-relaxed text-fame-black/85">
              También sostuvimos el Banco Ortopédico, ofrecimos 10 webinars para familias e impulsamos la
              pesquisa neonatal y la investigación con el Dr. Alfredo Cáceres (IUCBC).
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-fame-black/10">
            <h3 className="text-lg font-extrabold text-fame-black">
              Vamos por los <span className="text-fame-primary">10.000 bonos</span>
            </h3>
            <p className="mt-4 leading-relaxed text-fame-black/85">
              En 2026 llegamos a 8.649 bonos. En 2027 queremos ir por más, y cada bono nos acerca.
            </p>
            <ul className="mt-4 list-disc space-y-3 pl-5 leading-relaxed text-fame-black/85 marker:text-fame-primary">
              <li>Con <strong>4.000 bonos</strong> superamos lo recaudado en 2026.</li>
              <li>Con <strong>8.650 bonos</strong> superamos la cantidad de bonos de 2026.</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-fame-black/10 md:col-span-2">
            <h3 className="text-lg font-extrabold text-fame-black">Este año, los Reyes somos todos.</h3>
            <p className="mt-4 leading-relaxed text-fame-black/85">
              Ponete la corona. <strong>Cada bono cuesta $8.000. Con tu compra participás por 5 premios.</strong>{" "}
              Si compartís la campaña, nos ayudás a llegar a más familias.
            </p>
          </div>
          <div className="rounded-2xl bg-fame-green/15 p-6 ring-1 ring-fame-black/10">
            <p className="font-extrabold leading-snug text-fame-black">
              El sorteo es el <span className="text-fame-primary">miércoles 6 de enero de 2027</span> por la
              Lotería Nacional nocturna.
            </p>
            <a
              href="https://www.fameargentina.com.ar"
              className="
                mt-5 inline-flex w-full items-center justify-center rounded-xl
                bg-fame-primary px-4 py-2.5 font-semibold text-white shadow-sm
                hover:bg-fame-green-dark transition
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fame-soft/50
              "
            >
              Ir a la página principal
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
