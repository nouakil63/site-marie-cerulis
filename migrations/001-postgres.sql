CREATE TABLE IF NOT EXISTS settings (id text PRIMARY KEY, value text NOT NULL);
CREATE TABLE IF NOT EXISTS bookings (
  id text PRIMARY KEY, service text NOT NULL, start bigint NOT NULL, "end" bigint NOT NULL,
  customer text NOT NULL, status text NOT NULL, payment text NOT NULL, amount integer NOT NULL CHECK (amount > 0),
  "transaction" text NOT NULL, transaction_date text NOT NULL, hold_until bigint NOT NULL,
  meeting_url text, event_id text, client_sent integer NOT NULL DEFAULT 0,
  admin_sent integer NOT NULL DEFAULT 0, revision integer NOT NULL DEFAULT 0,
  delivery_error text, created bigint NOT NULL, CHECK ("end" > start)
);
CREATE INDEX IF NOT EXISTS bookings_start ON bookings(start);
CREATE INDEX IF NOT EXISTS bookings_status ON bookings(status);
CREATE TABLE IF NOT EXISTS slot_locks (start bigint PRIMARY KEY, booking_id text NOT NULL REFERENCES bookings(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS locks_booking ON slot_locks(booking_id);
CREATE TABLE IF NOT EXISTS posts (
  id text PRIMARY KEY, title text NOT NULL, slug text NOT NULL UNIQUE, category text NOT NULL,
  excerpt text NOT NULL, body text NOT NULL, image text NOT NULL,
  published integer NOT NULL DEFAULT 0, updated bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (key text PRIMARY KEY, count integer NOT NULL, expires bigint NOT NULL);
CREATE INDEX IF NOT EXISTS rate_limits_expires ON rate_limits(expires);
