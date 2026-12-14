-- Site administrators. Only an administrator (or a database operator) can change a role.
ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'user';
ALTER TABLE "User" ADD CONSTRAINT valid_role CHECK ("role" IN ('user', 'admin'));

-- Promote the founder account DODO. The oldest matching account wins if several share the name.
UPDATE "User" SET "role" = 'admin'
WHERE id = (
  SELECT id FROM "User"
  WHERE upper(name) = 'DODO'
     OR upper(coalesce(alias, '')) = 'DODO'
     OR upper(coalesce(avatar ->> 'name', '')) = 'DODO'
  ORDER BY "createdAt"
  LIMIT 1
);
