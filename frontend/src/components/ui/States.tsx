import { AlertTriangle, RotateCw } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

/**
 * One placeholder block. Decorative only: put the blocks of a loading area inside one <LoadingRegion>, which
 * tells screen readers what is loading, so they hear it once and not once per grey bar.
 */
export function Skeleton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden className={`skeleton ${className}`} style={style} />;
}

/**
 * A placeholder for one line of text. Give it the same text class as the line it stands in for (text-sm,
 * text-xl…): the box is exactly one line-height tall and the bar about cap height, so the real text swaps in
 * without moving anything. Set the width on it (w-1/2, w-40…).
 */
export function SkeletonText({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`flex h-[1lh] items-center ${className}`}>
      <span className="skeleton block h-[0.62em] w-full rounded-[4px]" />
    </span>
  );
}

/**
 * A loading area: aria-busy over the shaped placeholders (which stay silent), and one role="status" saying what
 * is loading ("Loading targets"), so a screen reader hears it once and not once per grey bar. The status holds
 * only that sentence: a real link drawn inside the area (a back link) is not read out as part of it. The whole
 * area is removed when the content arrives.
 */
export function LoadingRegion({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div aria-busy="true" className={className}>
      <span role="status" aria-label={label} className="sr-only">
        {label}
      </span>
      {children}
    </div>
  );
}

/**
 * Work in progress with no measurable progress (measuring a stack, reading a folder): the sentence that says so,
 * announced, over a thin shimmering bar. Imports that can count use a real <progress> instead.
 */
export function PendingNote({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={`flex max-w-sm flex-col gap-1.5 ${className}`}>
      <p className="text-sm text-ink-2">{children}</p>
      <Skeleton className="h-1.5 w-full rounded-full" />
    </div>
  );
}

/**
 * Shown under a skeleton that has been up a while. The API's free host sleeps after a quiet spell and
 * takes up to a minute to wake, which otherwise looks like a page that is stuck.
 */
export function SlowLoadHint({ afterMs = 5000 }: { afterMs?: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), afterMs);
    return () => clearTimeout(t);
  }, [afterMs]);
  if (!show) return null;
  return (
    <p className="text-sm text-muted" role="status">
      Still loading. After a quiet spell the server needs up to a minute to wake up.
    </p>
  );
}

export function ErrorState({ error, onRetry, title = "Couldn't load this" }: { error: unknown; onRetry?: () => void; title?: string }) {
  const message = error instanceof Error ? error.message : String(error ?? "Unknown error");
  return (
    <div role="alert" className="panel flex flex-col gap-3 border-warn/40 p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
        <div>
          <p className="font-semibold text-ink">{title}</p>
          <p className="mt-1 text-sm text-ink-2">{message}</p>
        </div>
      </div>
      {onRetry && (
        <div>
          <button type="button" className="btn" onClick={onRetry}>
            <RotateCw className="size-4" aria-hidden /> Try again
          </button>
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-start gap-3 p-6">
      {icon && <div className="text-ice">{icon}</div>}
      <p className="font-semibold text-xl text-ink">{title}</p>
      {children && <div className="max-w-prose text-sm leading-relaxed text-ink-2">{children}</div>}
      {action}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  const cls = tone === "warn" ? "border-warn/40 bg-warn/5" : "border-ice/25 bg-ice/5";
  return <div className={`rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed text-ink-2 ${cls}`}>{children}</div>;
}

export function BasisBadge({ basis }: { basis: "forecast" | "calculated" | "heuristic" }) {
  const label = { forecast: "Forecast", calculated: "Calculated", heuristic: "Heuristic" }[basis];
  const cls = basis === "forecast" ? "badge badge-accent" : "badge";
  return <span className={cls}>{label}</span>;
}
