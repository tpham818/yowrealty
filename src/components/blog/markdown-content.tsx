import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { RemoteImage } from "@/components/media/remote-image";
import { cn } from "@/lib/utils";

/**
 * Google Maps links open in a new tab so readers do not lose the article while
 * checking a location. Everything else stays in the same tab.
 */
export function isGoogleMapsLink(href: string | undefined): boolean {
  if (!href) {
    return false;
  }

  let url: URL;

  try {
    url = new URL(href);
  } catch {
    return false;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return false;
  }

  const host = url.hostname.toLowerCase();

  if (host === "maps.google.com" || host === "maps.app.goo.gl") {
    return true;
  }

  if (host === "goo.gl") {
    return url.pathname.startsWith("/maps");
  }

  return (
    /(^|\.)google\.[a-z.]+$/.test(host) && url.pathname.startsWith("/maps")
  );
}

const components: Components = {
  // Article pages already render the post title as the page `h1`.
  h1: ({ children }) => (
    <h2 className="font-display text-3xl font-semibold text-ink">{children}</h2>
  ),
  h2: ({ children }) => (
    <h2 className="font-display text-2xl font-semibold text-ink">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-display text-xl font-semibold text-ink">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="font-display text-lg font-semibold text-ink">{children}</h4>
  ),
  p: ({ children }) => <p className="leading-relaxed">{children}</p>,
  a: ({ href, children }) => {
    const isMap = isGoogleMapsLink(href);

    return (
      <a
        href={href}
        rel={isMap ? "noopener noreferrer" : "noreferrer"}
        target={isMap ? "_blank" : undefined}
        className="font-medium text-ink underline decoration-highlight decoration-2 underline-offset-4 transition-colors hover:text-highlight"
      >
        {children}
      </a>
    );
  },
  ul: ({ children }) => (
    <ul className="list-disc space-y-2 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-2 pl-5">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-highlight bg-card px-4 py-3 text-ink italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border" />,
  strong: ({ children }) => (
    <strong className="font-semibold text-ink">{children}</strong>
  ),
  del: ({ children }) => (
    <del className="text-muted-foreground">{children}</del>
  ),
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-xl bg-brand p-4 text-sm leading-relaxed text-brand-foreground">
      {children}
    </pre>
  ),
  code: ({ className, children }) => {
    const isBlock = className?.startsWith("language-");

    return (
      <code
        className={cn(
          "font-mono",
          isBlock
            ? "text-sm text-inherit"
            : "rounded bg-muted px-1 py-0.5 text-[0.9em] text-ink",
          className,
        )}
      >
        {children}
      </code>
    );
  },
  img: ({ src, alt }) => {
    if (typeof src !== "string" || !src) {
      return null;
    }

    return (
      <RemoteImage
        src={src}
        alt={alt ?? ""}
        width={1200}
        height={800}
        sizes="(min-width: 768px) 720px, 100vw"
        className="h-auto w-full rounded-lg border border-border"
      />
    );
  },
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-muted px-3 py-2 text-left font-semibold text-ink">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-3 py-2">{children}</td>
  ),
  input: ({ checked, ...props }) => (
    <input
      {...props}
      checked={checked}
      disabled
      readOnly
      className="mr-1.5 size-3.5 align-middle"
    />
  ),
};

export function MarkdownContent({
  markdown,
  className,
}: {
  markdown: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "space-y-5 text-base leading-relaxed text-muted-foreground",
        className,
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
