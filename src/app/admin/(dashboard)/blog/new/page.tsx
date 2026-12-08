import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { BlogPostForm } from "@/components/admin/blog-post-form";
import { Button } from "@/components/ui/button";
import type { AdminBlogPost } from "@/lib/admin/blog-types";
import { getAdminDictionary } from "@/lib/admin/locale";
import { isMediaUploadConfigured } from "@/lib/media/storage";

export const instant = false;

function emptyBlogPost(): AdminBlogPost {
  return {
    id: "",
    slug: "",
    category: "travel",
    status: "draft",
    titleVi: "",
    titleEn: "",
    excerptVi: "",
    excerptEn: "",
    bodyVi: "",
    bodyEn: "",
    coverImageUrl: "",
    coverAltVi: "",
    coverAltEn: "",
    publishedAt: null,
    archivedAt: null,
    version: 1,
    // The create form never displays timestamps; keep the value static so the
    // route can render without reading the clock.
    createdAt: "",
    updatedAt: "",
  };
}

export default async function AdminNewBlogPostPage() {
  const { t } = await getAdminDictionary();
  const uploadEnabled = isMediaUploadConfigured();

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/admin/blog">
            <ArrowLeftIcon aria-hidden="true" />
            {t.blog.editor.backToPosts}
          </Link>
        </Button>

        <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
          {t.blog.editor.titleNew}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.blog.editor.subtitle}
        </p>
      </div>

      <BlogPostForm
        mode="create"
        post={emptyBlogPost()}
        t={t}
        uploadEnabled={uploadEnabled}
      />
    </div>
  );
}
