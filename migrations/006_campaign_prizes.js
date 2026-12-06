const defaultPrizes = {
  title: "Premios",
  items: [
    { description: '1 Orden de compra por un Televisor 50"' },
    { description: "1 Orden de compra por una Tablet" },
    { description: "1 Olla Essen" },
    { description: "1 Combo de juguetes" },
    { description: "1 Caja de productos Havanna" },
    { description: "1 Combo de reposera y bolso térmico" },
  ],
  main_index: 0,
};

export const up = (pgm) => {
  pgm.addColumn("campaigns", {
    prizes_config: { type: "jsonb", notNull: true, default: JSON.stringify(defaultPrizes) },
  });
};

export const down = (pgm) => {
  pgm.dropColumn("campaigns", "prizes_config");
};
