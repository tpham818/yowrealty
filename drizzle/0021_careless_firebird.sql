CREATE TABLE "blog_subscribers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blog_subscribers_email_lowercase_check" CHECK ("blog_subscribers"."email" = lower("blog_subscribers"."email")),
	CONSTRAINT "blog_subscribers_email_length_check" CHECK (char_length("blog_subscribers"."email") between 3 and 254),
	CONSTRAINT "blog_subscribers_locale_check" CHECK ("blog_subscribers"."locale" in ('en', 'vi'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "blog_subscribers_email_idx" ON "blog_subscribers" USING btree ("email");--> statement-breakpoint
CREATE INDEX "blog_subscribers_created_at_idx" ON "blog_subscribers" USING btree ("created_at" DESC NULLS LAST);