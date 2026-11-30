CREATE FUNCTION "bluebook"."new_public_id"() RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  alphabet constant text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  random_bytes bytea;
  candidate text;
BEGIN
  LOOP
    random_bytes := uuid_send(gen_random_uuid());
    candidate := '';
    FOR i IN 0..5 LOOP
      candidate := candidate || substr(alphabet, 1 + get_byte(random_bytes, i) % 36, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM bluebook.items WHERE public_id = candidate);
  END LOOP;
  RETURN candidate;
END
$$;--> statement-breakpoint
ALTER TABLE "bluebook"."items" ADD COLUMN "public_id" text DEFAULT bluebook.new_public_id() NOT NULL;--> statement-breakpoint
ALTER TABLE "bluebook"."items" ADD COLUMN "slug" text GENERATED ALWAYS AS (btrim(left(regexp_replace(left(btrim(regexp_replace(normalize(regexp_replace(regexp_replace(normalize(lower(normalize(title collate "und-x-icu", NFKC)), NFD), '([a-z])[\u0300-\u036f]+', '\1', 'g'), '[''’]', '', 'g'), NFC), '[^[:alnum:]\u0300-\u036f\u0483-\u0489\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0900-\u0dff\u0e00-\u0eff\u0f00-\u109f\u1780-\u17ff\u3099\u309a]+', '-', 'g'), '-') || '-', 61), '-[^-]*$', ''), 60), '-')) STORED NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "items_public_id_unique" ON "bluebook"."items" ("public_id");--> statement-breakpoint
ALTER TABLE "bluebook"."items" ADD CONSTRAINT "items_public_id_format_check" CHECK (public_id ~ '^[a-z0-9]{6}$');