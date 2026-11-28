import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useVariables, type VariableListItem } from "../api/variables";
import { TonightWindow } from "../components/variables/TonightWindow";
import { EmptyState, ErrorState, LoadingRegion, Skeleton, SkeletonText } from "../components/ui/States";
import { PageHeader } from "../components/ui/PageHeader";
import { useDocTitle } from "../lib/useDocTitle";

export function vsxRange(v: VariableListItem["vsx"]): string {
  if (v.max_mag === null || v.min_mag === null) return "range not listed";
  return `range ${v.max_mag}–${v.min_mag}${v.band ? ` ${v.band}` : ""} (VSX)`;
}

/** A star card still loading: name and type badge, constellation and range, tonight's window. */
function StarCardSkeleton() {
  return (
    <div aria-hidden className="panel flex flex-col gap-2 p-4">
      <span className="flex items-center justify-between gap-2">
        <SkeletonText className="w-2/5 text-xl font-semibold" />
        <Skeleton className="h-[1.15rem] w-24 rounded-full" />
      </span>
      <SkeletonText className="w-3/5 text-sm" />
      <SkeletonText className="w-4/5 text-sm" />
    </div>
  );
}

export function VariableHunterPage() {
  useDocTitle("Variable Hunter");
  const q = useVariables();
  return (
    <div className="page-wide flex flex-col gap-5">
      <PageHeader
        title="Variable Hunter"
        subtitle="A short, curated list of variable stars that a Seestar can follow. Tonight's windows are calculated for your saved location."
      />
      {q.isLoading ? (
        <LoadingRegion label="Loading variable stars…" className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <StarCardSkeleton key={i} />
          ))}
        </LoadingRegion>
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} title="Couldn't load the variable stars" />
      ) : !q.data || q.data.stars.length === 0 ? (
        <EmptyState icon={<Sparkles className="size-6" />} title="No variable stars listed">
          The curated list is empty.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2" aria-label="Variable stars">
          {q.data.stars.map((s) => (
            <li key={s.id} className="contents">
              <Link to={`/variables/${s.slug}`} className="panel press flex flex-col gap-2 p-4 hover:border-ice/40">
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-xl text-ink">{s.name}</span>
                  <span className="badge">{s.type_label}</span>
                </span>
                <span className="text-sm text-ink-2">
                  {s.constellation} · {vsxRange(s.vsx)}
                </span>
                <TonightWindow slug={s.slug} plain />
                {s.nights_count != null && s.nights_count > 0 && <span className="text-sm text-ink-2">Your nights: {s.nights_count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q.data && (
        <div className="flex flex-col gap-0.5 text-xs text-muted">
          <p>Catalog data: International Variable Star Index (VSX), operated at AAVSO, Cambridge, Massachusetts, USA.</p>
        </div>
      )}
    </div>
  );
}
