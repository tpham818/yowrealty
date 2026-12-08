ALTER TABLE "blog_posts" DROP CONSTRAINT "blog_posts_category_check";--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_category_check" CHECK ("blog_posts"."category" in ('travel', 'market', 'urban', 'living', 'legal', 'news', 'projects'));
