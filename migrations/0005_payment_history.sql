-- LA FIN Perfume D1 migration 0005: Payment history audit log.
-- Run after 0004_tracking_and_upi.sql.

CREATE TABLE IF NOT EXISTS payment_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  order_code TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  amount INTEGER,
  payment_method TEXT NOT NULL DEFAULT 'upi',
  event_type TEXT NOT NULL,
  old_status TEXT NOT NULL DEFAULT '',
  new_status TEXT NOT NULL DEFAULT 'pending',
  utr TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL DEFAULT 'system',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payment_events_order ON payment_events(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_created ON payment_events(created_at DESC);

-- Backfill existing orders so historical payments show up immediately.
INSERT INTO payment_events (order_id, order_code, customer_name, customer_email, amount, payment_method, event_type, old_status, new_status, utr, actor, note, created_at)
SELECT o.id, o.order_code, o.customer_name, o.customer_email, o.total_amount, o.payment_method,
  CASE WHEN o.payment_status = 'paid' THEN 'status_changed'
       WHEN o.utr != '' THEN 'utr_submitted'
       ELSE 'order_created' END,
  '',
  o.payment_status,
  o.utr,
  CASE WHEN o.payment_status = 'paid' THEN 'admin' ELSE 'customer' END,
  CASE WHEN o.payment_status = 'paid' THEN 'Existing paid order'
       WHEN o.utr != '' THEN 'Existing UTR submission'
       ELSE 'Order placed' END,
  o.updated_at
FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id = o.id);
