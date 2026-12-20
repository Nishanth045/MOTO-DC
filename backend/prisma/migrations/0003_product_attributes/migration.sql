-- Reversible migration: adds optional structured product attributes (helmets, tyres, lighting, engine parts).
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "attributes" JSONB;
