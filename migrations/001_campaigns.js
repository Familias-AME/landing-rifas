export const up = (pgm) => {
  pgm.sql('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
  pgm.createTable('campaigns', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    code: { type: 'text', notNull: true, unique: true },
    year: { type: 'integer', notNull: true },
    name: { type: 'text', notNull: true },
    status: { type: 'text', notNull: true, default: 'draft', check: "status IN ('draft', 'active', 'closed', 'drawn')" },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  }, { ifNotExists: true });
  pgm.createIndex('campaigns', 'status', {
    name: 'ux_campaigns_one_active',
    unique: true,
    where: "status = 'active'",
  });
  pgm.sql(`
    INSERT INTO campaigns (code, year, name, status)
    VALUES ('reyes_2026', 2026, 'Campaña Reyes 2026', 'closed')
    ON CONFLICT (code) DO NOTHING
  `);

  pgm.createTable('users', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    username: { type: 'text', notNull: true, unique: true },
    name: { type: 'text', notNull: true },
    password_hash: { type: 'text', notNull: true },
    role: { type: 'text', notNull: true, check: "role IN ('admin', 'viewer')" },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  }, { ifNotExists: true });

  pgm.createTable('tickets', {
    campaign_id: { type: 'uuid', notNull: true, references: 'campaigns', onDelete: 'restrict' },
    number: { type: 'char(4)', notNull: true },
  }, { ifNotExists: true });
  pgm.sql(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS campaign_id uuid`);
  pgm.sql(`
    UPDATE tickets
    SET campaign_id = (SELECT id FROM campaigns WHERE slug = 'legacy')
    WHERE campaign_id IS NULL
  `);
  pgm.sql(`ALTER TABLE tickets ALTER COLUMN campaign_id SET NOT NULL`);
  pgm.sql(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tickets_campaign_id_fkey') THEN
        ALTER TABLE tickets ADD CONSTRAINT tickets_campaign_id_fkey
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE RESTRICT;
      END IF;
    END $$;
  `);
  pgm.sql(`ALTER TABLE tickets DROP CONSTRAINT IF EXISTS tickets_pkey CASCADE`);
  pgm.addConstraint('tickets', 'tickets_pkey', { primaryKey: ['campaign_id', 'number'] });

  pgm.createTable('orders', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    campaign_id: { type: 'uuid', notNull: true, references: 'campaigns', onDelete: 'restrict' },
    status: { type: 'varchar(20)', notNull: true, default: 'PENDING' },
    email: { type: 'varchar(255)' },
    amount: { type: 'numeric(10,2)' },
    payment_id: { type: 'varchar(255)' },
    expires_at: { type: 'timestamptz', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  }, { ifNotExists: true });
  pgm.sql(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS campaign_id uuid`);
  pgm.sql(`
    UPDATE orders
    SET campaign_id = (SELECT id FROM campaigns WHERE slug = 'legacy')
    WHERE campaign_id IS NULL
  `);
  pgm.sql(`ALTER TABLE orders ALTER COLUMN campaign_id SET NOT NULL`);
  pgm.sql(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_campaign_id_fkey') THEN
        ALTER TABLE orders ADD CONSTRAINT orders_campaign_id_fkey
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE RESTRICT;
      END IF;
    END $$;
  `);

  pgm.createTable('order_tickets', {
    order_id: { type: 'uuid', notNull: true, references: 'orders', onDelete: 'cascade' },
    campaign_id: { type: 'uuid', notNull: true, references: 'campaigns', onDelete: 'restrict' },
    ticket_number: { type: 'char(4)', notNull: true },
    assigned_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    released_at: { type: 'timestamptz' },
    release_reason: { type: 'varchar(20)' },
  }, { ifNotExists: true });
  pgm.sql(`ALTER TABLE order_tickets ADD COLUMN IF NOT EXISTS campaign_id uuid`);
  pgm.sql(`
    UPDATE order_tickets ot
    SET campaign_id = o.campaign_id
    FROM orders o
    WHERE o.id = ot.order_id AND ot.campaign_id IS NULL
  `);
  pgm.sql(`ALTER TABLE order_tickets ALTER COLUMN campaign_id SET NOT NULL`);
  pgm.sql(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_tickets_campaign_id_fkey') THEN
        ALTER TABLE order_tickets ADD CONSTRAINT order_tickets_campaign_id_fkey
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE RESTRICT;
      END IF;
    END $$;
  `);
  pgm.sql(`ALTER TABLE order_tickets DROP CONSTRAINT IF EXISTS order_tickets_pkey`);
  pgm.addConstraint('order_tickets', 'order_tickets_pkey', { primaryKey: ['order_id', 'ticket_number'] });
  pgm.addConstraint('order_tickets', 'order_tickets_campaign_ticket_fkey', {
    foreignKeys: { columns: ['campaign_id', 'ticket_number'], references: 'tickets(campaign_id, number)' },
  });

  pgm.sql(`CREATE INDEX IF NOT EXISTS idx_orders_campaign_id ON orders (campaign_id)`);
  pgm.sql(`CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status)`);
  pgm.sql(`CREATE INDEX IF NOT EXISTS idx_orders_expires_at ON orders (expires_at)`);
  pgm.sql(`CREATE INDEX IF NOT EXISTS idx_orders_paid_amount ON orders (amount) WHERE status = 'PAID'`);
  pgm.sql(`CREATE INDEX IF NOT EXISTS idx_order_tickets_order_id ON order_tickets (order_id)`);
  pgm.sql(`DROP INDEX IF EXISTS ux_ticket_active_reservation`);
  pgm.sql(`CREATE UNIQUE INDEX ux_ticket_active_reservation ON order_tickets (campaign_id, ticket_number) WHERE released_at IS NULL`);
};

export const down = (pgm) => {
  pgm.dropTable('order_tickets', { cascade: true });
  pgm.dropTable('orders', { cascade: true });
  pgm.dropTable('tickets', { cascade: true });
  pgm.dropTable('users', { cascade: true });
  pgm.dropTable('campaigns', { cascade: true });
};
