-- Supabase exposes every table it can see through its Data API. Drizzle's own record of which
-- migrations ran had row level security off, so it showed up as an open table. With RLS on and
-- no policies, the API's roles (anon, authenticated) read and write nothing. The migrator is not
-- affected: it connects as postgres (DATABASE_URL), which created and owns this table and has
-- BYPASSRLS on Supabase, and RLS (not forced) never applies to a table's owner.
ALTER TABLE "drizzle"."__drizzle_migrations" ENABLE ROW LEVEL SECURITY;
