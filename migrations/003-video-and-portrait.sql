UPDATE site_content
SET content = content || jsonb_build_object(
  'alt', replace(replace(content->>'alt', 'Marie Geuns', 'Marie Gueuns'), 'Marie Cerulis', 'Marie Gueuns'),
  'bio', replace(replace(content->>'bio', 'Marie Geuns', 'Marie Gueuns'), 'Marie Cerulis', 'Marie Gueuns'),
  'phone', 'En visio, où que vous soyez.',
  'frame', 'wave'
), revision = revision + 1, updated_at = now()
WHERE section_id = 'portrait';
