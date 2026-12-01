-- Correct saved editorial text without changing photographs or other client edits.
UPDATE site_content
SET content = replace(replace(content::text, 'Marie Gueuns', 'Marie Geuns'), 'Marie Guens', 'Marie Geuns')::jsonb,
    revision = revision + 1,
    updated_at = now()
WHERE content::text LIKE '%Marie Gueuns%' OR content::text LIKE '%Marie Guens%';
