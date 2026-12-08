export const up = (pgm) => {
  pgm.dropColumn('campaigns', 'year', { ifExists: true });
};

export const down = (pgm) => {
  pgm.addColumn('campaigns', { year: { type: 'integer' } });
};
