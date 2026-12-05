-- Monochrome storefront theme, and product photos hosted with the site (public/products/).
UPDATE themes SET status = 'Archived' WHERE status = 'Published';
INSERT INTO themes (id, name, preset_key, version, status, violet, intensity, published_at)
VALUES (lower(hex(randomblob(16))), 'Monochrome', 'mono', (SELECT COALESCE(MAX(version), 0) + 1 FROM themes), 'Published', '#0A0A0A', 'Reduced',
        strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

UPDATE products SET image_url = '/products/' || slug || '.jpg', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE slug IN ('iphone-15', 'iphone-16', 'iphone-17', 'iphone-18-pro-max', 'iphone-16-pro-max', 'garmin-forerunner-265', 'apple-watch-ultra-2');

UPDATE products SET image_url = '/products/' || slug || '.png', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE slug IN ('ipad-mini-7-a17-pro', 'mac-mini-m4', 'macbook-air-13-m3', 'dji-mini-4-pro', 'dji-osmo-pocket-3', 'airpods-pro-2');

UPDATE products SET image_url = '/products/mac-mini-m4.png', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE slug = 'mac-mini-m4-pro';
