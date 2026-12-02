import { isIndexingAllowed } from "./indexing";
import { absoluteUrl } from "./site";

/**
 * Plain-text robots policy. A custom route (instead of `MetadataRoute.Robots`)
 * lets the pre-launch block carry a human-readable comment explaining why the
 * whole site is disallowed.
 */
export function buildRobotsText(): string {
  const indexingAllowed = isIndexingAllowed();
  const lines: string[] = [];

  if (!indexingAllowed) {
    lines.push(
      "# Search indexing is disabled until launch. Set NEXT_PUBLIC_ALLOW_INDEXING=true after staff listings and legal copy are signed off.",
    );
  }

  lines.push("User-agent: *");

  if (indexingAllowed) {
    lines.push("Allow: /");
  } else {
    lines.push("Disallow: /");
  }

  lines.push("Disallow: /admin", "Disallow: /admin/", "Disallow: /api/", "");
  lines.push(`Sitemap: ${absoluteUrl("/sitemap.xml")}`);

  return `${lines.join("\n")}\n`;
}
