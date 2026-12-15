ALTER TABLE "bluebook"."items" ALTER COLUMN "url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "bluebook"."items" ALTER COLUMN "normalized_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "bluebook"."items" ALTER COLUMN "platform" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "bluebook"."items" ADD CONSTRAINT "items_url_and_normalized_url_together_check" CHECK (("url" is null) = ("normalized_url" is null));