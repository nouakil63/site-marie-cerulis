CREATE TABLE IF NOT EXISTS site_content (
  section_id text PRIMARY KEY,
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS site_media (
  id uuid PRIMARY KEY,
  mime text NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  data bytea NOT NULL CHECK (octet_length(data) <= 3145728),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Apply the requested two-hour duration once. Existing appointments retain their reserved times.
UPDATE settings SET value = jsonb_set(jsonb_set(jsonb_set(value::jsonb,
  '{services,premiere,duration}', '120'), '{services,naturopathie,duration}', '120'),
  '{services,energetique,duration}', '120')::text
WHERE id = 'general' AND value::jsonb ? 'services';
