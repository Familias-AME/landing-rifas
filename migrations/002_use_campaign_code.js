export const up = (pgm) => {
  pgm.sql(`
    UPDATE campaigns
    SET code = 'reyes_2026', year = 2026, name = 'Campaña Reyes 2026', status = 'closed'
    WHERE code = 'legacy'
  `);
  pgm.dropConstraint('campaigns', 'campaigns_year_code_key', { ifExists: true });
  pgm.dropColumn('campaigns', 'slug', { ifExists: true });
  pgm.sql(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_code_key') THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_code_key UNIQUE (code);
      END IF;
    END $$;
  `);
};

export const down = (pgm) => {
  pgm.dropConstraint('campaigns', 'campaigns_code_key');
  pgm.addColumn('campaigns', { slug: { type: 'text' } });
  pgm.sql(`UPDATE campaigns SET slug = code WHERE slug IS NULL`);
  pgm.alterColumn('campaigns', 'slug', { notNull: true });
  pgm.addConstraint('campaigns', 'campaigns_slug_key', { unique: 'slug' });
  pgm.addConstraint('campaigns', 'campaigns_year_code_key', { unique: ['year', 'code'] });
};
