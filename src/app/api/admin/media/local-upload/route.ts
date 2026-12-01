import { NextResponse } from "next/server";

import { isAdminSessionValid, isSameOrigin } from "@/lib/admin/auth";
import { R2_MAX_ORIGINAL_BYTES } from "@/lib/media/r2";
import {
  isLocalMediaStorageEnabled,
  isSafeMediaKey,
  writeLocalOriginal,
} from "@/lib/media/storage";

/**
 * Local-only upload sink for the private originals bucket.
 *
 * R2 deploys use a presigned PUT directly to Cloudflare. Without R2
 * credentials (local development), the editor PUTs to this route instead so the
 * upload button still works. It is disabled in production.
 */

export const maxDuration = 60;

export async function PUT(request: Request): Promise<NextResponse> {
  if (!isLocalMediaStorageEnabled()) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  if (!(await isAdminSessionValid()) || !isSameOrigin(request.headers)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const key = new URL(request.url).searchParams.get("key") ?? "";

  if (!key.startsWith("originals/") || !isSafeMediaKey(key)) {
    return NextResponse.json({ error: "validation" }, { status: 400 });
  }

  const declared = Number(request.headers.get("content-length") ?? "0");

  if (declared > R2_MAX_ORIGINAL_BYTES) {
    return NextResponse.json({ error: "tooLarge" }, { status: 413 });
  }

  const bytes = new Uint8Array(await request.arrayBuffer());

  if (bytes.byteLength === 0 || bytes.byteLength > R2_MAX_ORIGINAL_BYTES) {
    return NextResponse.json({ error: "tooLarge" }, { status: 413 });
  }

  await writeLocalOriginal(key, bytes);

  return NextResponse.json(
    { status: "uploaded" },
    { headers: { "cache-control": "no-store" } },
  );
}
