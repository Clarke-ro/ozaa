-- Every table gets a secret key for its QR code (src/guest/tableKey.ts). Tables that already
-- exist get a random one here: Postgres works out a volatile default once per row. Two random
-- UUIDs give 244 random bits, written URL-safe (base64url, no padding). The default is dropped
-- afterwards, because the server makes new keys itself.
ALTER TABLE "dining_tables" ADD COLUMN "secret" text DEFAULT (
  replace(replace(rtrim(encode(decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='), '+', '-'), '/', '_')
) NOT NULL;--> statement-breakpoint
ALTER TABLE "dining_tables" ALTER COLUMN "secret" DROP DEFAULT;
