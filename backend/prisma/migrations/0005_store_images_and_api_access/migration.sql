-- Store images outside the web service's temporary filesystem.
CREATE TABLE IF NOT EXISTS public."StoreImage" (
    "url" TEXT PRIMARY KEY,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoreImage_bytes" CHECK (octet_length("data") BETWEEN 1 AND 4194304),
    CONSTRAINT "StoreImage_type" CHECK ("contentType" IN ('image/jpeg','image/png','image/webp'))
);

-- The storefront uses the server's Prisma connection. These tables require
-- no direct access through Supabase's unauthenticated or signed-in Data API.
ALTER TABLE public."StoreImage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ProductVariant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public."_prisma_migrations" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE api_role text;
BEGIN
    FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
        EXECUTE format('REVOKE ALL ON TABLE public."StoreImage", public."ProductVariant" FROM %I', api_role);
        IF to_regclass('public."_prisma_migrations"') IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON TABLE public."_prisma_migrations" FROM %I', api_role);
        END IF;
    END LOOP;
END $$;
