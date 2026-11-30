import { Skeleton } from "@/components/ui/skeleton";

/** Static shell while the `?listing=` context resolves. */
export function ContactFormSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8"
    >
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-4 w-full max-w-sm" />
      <div className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-11 w-full sm:w-40" />
      </div>
    </div>
  );
}
