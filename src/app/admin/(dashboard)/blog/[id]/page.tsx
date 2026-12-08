import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { BlogPostForm } from "@/components/admin/blog-post-form";
import { ConfigNotice } from "@/components/admin/config-notice";
import { DeleteBlogPostButton } from "@/components/admin/delete-blog-post-button";
import { Button } from "@/components/ui/button";
import { getAdminBlogRepository } from "@/lib/admin/blog-repository";
import { getAdminDictionary } from "@/lib/admin/locale";
import { isAdminDatabaseReady } from "@/lib/admin/repository";
import { isMediaUploadConfigured } from "@/lib/media/storage";

export const instant = false;

export default async function AdminEditBlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { t } = await getAdminDictionary();

  if (!isAdminDatabaseReady()) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-semibold text-ink">
          {t.blog.editor.titleEdit}
        </h1>
        <ConfigNotice message={t.common.databaseMissing} />
      </div>
    );
  }

  const post = await getAdminBlogRepository().getById(id);

  if (!post) {
    notFound();
  }

  const uploadEnabled = isMediaUploadConfigured();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/admin/blog">
              <ArrowLeftIcon aria-hidden="true" />
              {t.blog.editor.backToPosts}
            </Link>
          </Button>

          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
            {t.blog.editor.titleEdit}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.blog.editor.subtitle}
          </p>
        </div>

        <DeleteBlogPostButton postId={post.id} status={post.status} t={t} />
      </div>

      <BlogPostForm
        mode="edit"
        post={post}
        t={t}
        uploadEnabled={uploadEnabled}
      />
    </div>
  );
}
