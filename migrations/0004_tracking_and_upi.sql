-- LA FIN Perfume D1 migration 0004: Order tracking & UPI payment verification.
-- Run after 0003_payment_method.sql.

ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN utr TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN courier TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN tracking_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN current_location TEXT NOT NULL DEFAULT '';
