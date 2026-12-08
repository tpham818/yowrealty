"use client";

import { useRef } from "react";
import {
  BoldIcon,
  CodeIcon,
  Heading2Icon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
} from "lucide-react";

import { MarkdownContent } from "@/components/blog/markdown-content";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AdminMessages } from "@/lib/admin/messages";
import { cn } from "@/lib/utils";

export interface MarkdownEditorProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  t: AdminMessages;
  error?: string;
  hint?: string;
  className?: string;
}

const TOOLBAR = [
  { action: "bold", labelKey: "bold", Icon: BoldIcon },
  { action: "italic", labelKey: "italic", Icon: ItalicIcon },
  { action: "heading", labelKey: "heading", Icon: Heading2Icon },
  { action: "list", labelKey: "list", Icon: ListIcon },
  { action: "orderedList", labelKey: "orderedList", Icon: ListOrderedIcon },
  { action: "quote", labelKey: "quote", Icon: QuoteIcon },
  { action: "link", labelKey: "link", Icon: LinkIcon },
  { action: "code", labelKey: "code", Icon: CodeIcon },
] as const;

type ToolbarAction = (typeof TOOLBAR)[number]["action"];

/**
 * Split-pane Markdown editor used by the blog dashboard.
 *
 * The textarea stays mounted so the value submits with the surrounding form;
 * the preview renders the same safe Markdown pipeline as the public article.
 */
export function MarkdownEditor({
  id,
  name,
  label,
  value,
  onChange,
  t,
  error,
  hint,
  className,
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const labels = t.blog.editor.markdown;

  function replaceSelection(prefix: string, suffix = prefix, fallback = "") {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end) || fallback;
    const next =
      value.slice(0, start) + prefix + selected + suffix + value.slice(end);

    onChange(next);

    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + prefix.length + selected.length + suffix.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  function prefixLines(prefix: string) {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const nextBreak = value.indexOf("\n", end);
    const lineEnd = nextBreak === -1 ? value.length : nextBreak;
    const block = value.slice(lineStart, lineEnd);
    const nextBlock = block
      .split("\n")
      .map((line) => `${prefix}${line}`)
      .join("\n");
    const next = value.slice(0, lineStart) + nextBlock + value.slice(lineEnd);

    onChange(next);

    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = lineStart + nextBlock.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  function handleToolbar(action: ToolbarAction) {
    switch (action) {
      case "bold":
        replaceSelection("**", "**", "bold text");
        break;
      case "italic":
        replaceSelection("_", "_", "italic text");
        break;
      case "heading":
        prefixLines("## ");
        break;
      case "list":
        prefixLines("- ");
        break;
      case "orderedList":
        prefixLines("1. ");
        break;
      case "quote":
        prefixLines("> ");
        break;
      case "link":
        replaceSelection("[", "](https://)", "link text");
        break;
      case "code":
        replaceSelection("`", "`", "code");
        break;
    }
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>

      <div className="overflow-hidden rounded-lg border border-input bg-card shadow-xs">
        <div
          role="toolbar"
          aria-label={label}
          className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/50 px-1.5 py-1"
        >
          {TOOLBAR.map(({ action, labelKey, Icon }) => {
            const itemLabel = labels[labelKey];

            return (
              <Button
                key={action}
                type="button"
                variant="ghost"
                size="icon-sm"
                title={itemLabel}
                aria-label={itemLabel}
                onClick={() => handleToolbar(action)}
              >
                <Icon aria-hidden="true" />
              </Button>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-2">
          <Textarea
            ref={textareaRef}
            id={id}
            name={name}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={labels.write}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error ? `${id}-error` : hint ? `${id}-hint` : undefined
            }
            className="min-h-[320px] resize-y rounded-none border-0 font-mono text-sm shadow-none focus-visible:ring-0"
          />

          <div className="min-h-[320px] border-t border-border bg-background p-4 lg:border-t-0 lg:border-l">
            <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {labels.preview}
            </p>
            {value.trim() ? (
              <MarkdownContent markdown={value} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {labels.emptyPreview}
              </p>
            )}
          </div>
        </div>
      </div>

      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
