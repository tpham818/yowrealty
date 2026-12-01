import Image, { type ImageProps } from "next/image";

import { cn } from "@/lib/utils";

export interface RemoteImageProps extends Omit<
  ImageProps,
  "src" | "alt" | "sizes" | "priority"
> {
  src: string;
  alt: string;
  /** Required so every image gets a responsive `srcset`. */
  sizes: string;
  /**
   * Preload an above-the-fold image. Maps to Next 16's `preload` prop; the
   * older `priority` name is deprecated.
   */
  priority?: boolean;
}

/**
 * The single image wrapper for remote listing/media URLs.
 *
 * Cards and pages must render photos through this component, never
 * `next/image` directly. The custom loader in `src/lib/media/image-loader.ts`
 * points every request at a pre-generated R2 derivative, so production never
 * hits `/_next/image` and Cloudflare can cache the bytes immutably.
 *
 * Fixture photos use Unsplash URLs; the loader keeps them responsive by
 * rewriting the `w` query parameter rather than rounding through Vercel.
 */
export function RemoteImage({
  src,
  alt,
  sizes,
  priority = false,
  className,
  ...props
}: RemoteImageProps) {
  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      sizes={sizes}
      preload={priority}
      className={cn("object-cover", className)}
    />
  );
}
