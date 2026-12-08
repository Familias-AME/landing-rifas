export const up = (pgm) => {
  pgm.sql(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS from_date timestamptz`);
  pgm.sql(`ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS to_date timestamptz`);
  pgm.sql(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_valid_date_range') THEN
        ALTER TABLE campaigns ADD CONSTRAINT campaigns_valid_date_range
          CHECK (from_date IS NULL OR to_date IS NULL OR from_date < to_date);
      END IF;
    END $$;
  `);
};

export const down = (pgm) => {
  pgm.dropConstraint('campaigns', 'campaigns_valid_date_range', { ifExists: true });
  pgm.dropColumn('campaigns', 'to_date', { ifExists: true });
  pgm.dropColumn('campaigns', 'from_date', { ifExists: true });
};
