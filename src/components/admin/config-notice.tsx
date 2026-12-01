import { DatabaseZapIcon } from "lucide-react";

/** Shown when the dashboard runs without DATABASE_URL (fixtures are read-only). */
export function ConfigNotice({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-card">
      <span className="inline-flex size-10 items-center justify-center rounded-full bg-accent text-brand">
        <DatabaseZapIcon aria-hidden="true" className="size-5" />
      </span>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
