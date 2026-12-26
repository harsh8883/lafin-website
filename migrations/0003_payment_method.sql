-- LA FIN Perfume D1 migration 0003: Payment method on orders.
-- Run after 0002_customers.sql.

ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cod';
