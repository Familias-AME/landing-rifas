export const up = (pgm) => {
  pgm.addColumn('campaigns', {
    unit_price: { type: 'integer' },
  });
  pgm.addConstraint('campaigns', 'campaigns_unit_price_positive', {
    check: 'unit_price IS NULL OR unit_price > 0',
  });

  pgm.createTable('campaign_promotions', {
    id: { type: 'bigserial', primaryKey: true },
    campaign_id: { type: 'uuid', notNull: true, references: 'campaigns', onDelete: 'cascade' },
    quantity: { type: 'integer', notNull: true },
    total_price: { type: 'integer', notNull: true },
  });
  pgm.addConstraint('campaign_promotions', 'campaign_promotions_quantity_positive', {
    check: 'quantity > 1',
  });
  pgm.addConstraint('campaign_promotions', 'campaign_promotions_total_price_positive', {
    check: 'total_price > 0',
  });
  pgm.addConstraint('campaign_promotions', 'campaign_promotions_campaign_quantity_unique', {
    unique: ['campaign_id', 'quantity'],
  });
};

export const down = (pgm) => {
  pgm.dropTable('campaign_promotions', { ifExists: true, cascade: true });
  pgm.dropConstraint('campaigns', 'campaigns_unit_price_positive', { ifExists: true });
  pgm.dropColumn('campaigns', 'unit_price', { ifExists: true });
};
