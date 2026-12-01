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
 * `next/image` directly. YOW-0014 replaces the loader here with R2
 * derivatives without touching call sites.
 *
 * `unoptimized` defaults to true because the current Unsplash URLs already
 * request a 1200px derivative; routing them through `/_next/image` would add a
 * second optimizer hop. YOW-0014 can opt specific R2 keys back in.
 */
export function RemoteImage({
  src,
  alt,
  sizes,
  priority = false,
  unoptimized = true,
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
      unoptimized={unoptimized}
      className={cn("object-cover", className)}
    />
  );
}
