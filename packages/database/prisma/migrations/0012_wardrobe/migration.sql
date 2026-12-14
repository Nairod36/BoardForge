-- Only new cosmetics are gated. Keep the administrator's existing shop visibility.
WITH collection (id, skin, title, price, sort_order) AS (VALUES
  ('4faadae9-4c2e-41d5-8b74-234dcb522601', 'animal:tiger', 'Tigre', 500, 100),
  ('4faadae9-4c2e-41d5-8b74-234dcb522602', 'hat:halo', 'Auréole', 250, 101),
  ('4faadae9-4c2e-41d5-8b74-234dcb522603', 'eyewear:goggles', 'Lunettes pilote', 180, 102),
  ('4faadae9-4c2e-41d5-8b74-234dcb522604', 'outfit:orbit', 'Orbite', 300, 103),
  ('4faadae9-4c2e-41d5-8b74-234dcb522605', 'neck:crystal', 'Cristal', 150, 104),
  ('4faadae9-4c2e-41d5-8b74-234dcb522606', 'shoes:wings', 'Ailées', 200, 105)
), reserved AS (
  INSERT INTO "LockedCosmetic" ("key") SELECT skin FROM collection RETURNING "key"
)
INSERT INTO "ShopItem" ("id", "kind", "name", "pricePoints", "cosmeticKey", "active", "sort")
SELECT id, 'cosmetic', title, price, skin, true, sort_order
FROM collection JOIN reserved ON reserved."key" = collection.skin;
