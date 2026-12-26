-- LA FIN Perfume D1 schema: inventory, orders, and admin sessions.
-- Safe to run multiple times (uses IF NOT EXISTS and INSERT OR IGNORE).

CREATE TABLE IF NOT EXISTS inventory (
  perfume_id TEXT NOT NULL,
  size_ml INTEGER NOT NULL,
  price INTEGER,
  mrp INTEGER,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  in_stock INTEGER NOT NULL DEFAULT 1 CHECK (in_stock IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (perfume_id, size_ml)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  customer_pin TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL,
  total_amount INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  stock_restored INTEGER NOT NULL DEFAULT 0 CHECK (stock_restored IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Initial inventory seed (20 ml and 50 ml for each perfume).
INSERT OR IGNORE INTO inventory (perfume_id, size_ml, price, mrp, stock, in_stock) VALUES
  ('aura-x', 20, 499, NULL, 25, 1),
  ('aura-x', 50, 999, NULL, 25, 1),
  ('victoria-sector', 20, 499, NULL, 25, 1),
  ('victoria-sector', 50, 999, NULL, 25, 1),
  ('purple-oud', 20, 499, NULL, 25, 1),
  ('purple-oud', 50, 999, NULL, 25, 1),
  ('choco-elixir', 20, 499, NULL, 25, 1),
  ('choco-elixir', 50, 999, NULL, 25, 1);
