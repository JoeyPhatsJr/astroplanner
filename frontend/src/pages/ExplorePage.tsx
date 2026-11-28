import { MapPin, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCurrentLocation, useRecommendations } from "../api/hooks";
import type { Category, Recommendation } from "../api/types";
import { Sparkline } from "../components/targets/Sparkline";
import { HistoryBadge } from "../components/astrolog/HistoryBadge";
import { ScoreChip } from "../components/targets/TargetCard";
import { TargetDetail } from "../components/targets/TargetDetail";
import { TargetFilters } from "../components/targets/TargetFilters";
import { EmptyState, ErrorState, LoadingRegion, Notice, Skeleton, SkeletonText, SlowLoadHint } from "../components/ui/States";
import { weatherReason } from "../lib/forecastGap";
import { formatDeg, formatSize } from "../lib/format";
import { formatTime } from "../lib/time";
import { useDocTitle } from "../lib/useDocTitle";
import { usePrefs } from "../state/prefs";
import { PageHeader } from "../components/ui/PageHeader";

export function ExplorePage() {
  useDocTitle("Explore");
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [debounced, setDebounced] = useState(query);
  const [category, setCategory] = useState<Category>((params.get("type") as Category) || "all");
  const openId = params.get("target");
  const { prefs } = usePrefs();
  const { location, isLoading } = useCurrentLocation();
  const recs = useRecommendations({ category, query: debounced });

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query), 250);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    const next = new URLSearchParams(params);
    if (debounced) next.set("q", debounced);
    else next.delete("q");
    if (category !== "all") next.set("type", category);
    else next.delete("type");
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [debounced, category, params, setParams]);

  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("target", id);
    else next.delete("target");
    setParams(next);
  };

  if (!isLoading && !location)
    return (
      <EmptyState icon={<MapPin className="size-6" />} title="Add an observing location first" action={<Link to="/settings" className="btn btn-primary">Add a location</Link>}>
        Visibility is computed for your location and night.
      </EmptyState>
    );

  const tz = location?.timezone ?? "UTC";
  const results = recs.data?.results ?? [];
  const observable = results.filter((r) => r.visibility.status === "observable");
  const hidden = results.filter((r) => r.visibility.status !== "observable");

  return (
    <div className="page-wide flex flex-col gap-5">
      <PageHeader
        title="Explore"
        subtitle={
          // Nothing matches: the empty state below says so, and "0 of 0 matching targets" would only repeat it.
          recs.data && results.length === 0 ? undefined : (
            <>
              {recs.data ? (
                `${recs.data.observable_count} of ${results.length} matching targets`
              ) : (
                // The count's place held at about its width, so the sentence wraps the same when it arrives.
                <>
                  <span aria-hidden className="skeleton inline-block h-[0.62em] w-[3.75rem] rounded-[4px] align-baseline" /> matching targets
                </>
              )}{" "}
              are observable for the selected night above {prefs.minAltitudeDeg}°. Every target
              shows why it is or isn’t.
            </>
          )
        }
      />

      <div className="panel flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="ex-search" className="label">
            Search by name, Messier/NGC/IC number or constellation
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="ex-search"
              type="search"
              className="field pl-8"
              placeholder="e.g. M42, Veil, NGC 7000, Cygnus"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <TargetFilters idPrefix="ex" category={category} onCategory={setCategory} />
      </div>

      {recs.data && recs.data.weather_status !== "ok" && <Notice tone="warn">Scores leave the weather out: {weatherReason(recs.data.weather_message)}</Notice>}
      {recs.isLoading && (
        <>
          <LoadingRegion label="Loading targets…">
            <ul aria-hidden className="panel divide-y divide-line-soft overflow-hidden">
              {Array.from({ length: 8 }).map((_, i) => (
                <RowSkeleton key={i} />
              ))}
            </ul>
          </LoadingRegion>
          <SlowLoadHint />
        </>
      )}
      {recs.error && <ErrorState error={recs.error} onRetry={() => recs.refetch()} />}
      {recs.data && results.length === 0 && (
        <EmptyState icon={<Search className="size-6" />} title="No targets match">
          Nothing in the {recs.data ? "58-target" : ""} catalog matches “{debounced}”. Try a Messier number like M31 or a constellation name.
        </EmptyState>
      )}
      {observable.length > 0 && (
        <ul className={`panel divide-y divide-line-soft overflow-hidden ${recs.isFetching ? "opacity-70" : ""}`} aria-label="Targets">
          {observable.map((r) => (
            <Row key={r.target.id} rec={r} tz={tz} minAlt={prefs.minAltitudeDeg} onOpen={() => setOpen(r.target.id)} />
          ))}
        </ul>
      )}
      {hidden.length > 0 && (
        <>
          <h2 className="text-xl font-semibold">Not observable tonight</h2>
          <ul className={`panel divide-y divide-line-soft overflow-hidden ${recs.isFetching ? "opacity-70" : ""}`} aria-label="Not observable tonight">
            {hidden.map((r) => (
              <Row key={r.target.id} rec={r} tz={tz} minAlt={prefs.minAltitudeDeg} onOpen={() => setOpen(r.target.id)} />
            ))}
          </ul>
        </>
      )}
      <TargetDetail targetId={openId} onClose={() => setOpen(null)} onReopen={setOpen} />
    </div>
  );
}

/** A Row still loading: name and catalog line, the window line, the sparkline (md and up) and the score. */
function RowSkeleton() {
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2.2fr)_auto_auto]">
      <span className="min-w-0">
        <SkeletonText className="w-2/5 font-medium" />
        <SkeletonText className="w-4/5 text-xs" />
      </span>
      <SkeletonText className="order-3 col-span-2 w-3/5 text-xs md:order-none md:col-span-1" />
      <Skeleton className="hidden h-7 w-[100px] rounded-[4px] md:block" />
      <span className="flex w-14 justify-end">
        <SkeletonText className="w-9 text-2xl" />
      </span>
    </li>
  );
}

export function Row({ rec, tz, minAlt, onOpen }: { rec: Recommendation; tz: string; minAlt: number; onOpen: () => void }) {
  const { target: t, visibility: v, score } = rec;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-panel-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ice md:grid-cols-[minmax(0,2fr)_minmax(0,2.2fr)_auto_auto]"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink">{t.name}</span>
          <span className="block truncate text-xs text-muted">
            {t.primary_designation.toLowerCase() !== t.name.toLowerCase() && `${t.primary_designation} · `}
            {t.kind} · {t.constellation} · {formatSize(t.angular_major_arcmin, t.angular_minor_arcmin)}
          </span>
        </span>
        <span className="order-3 col-span-2 min-w-0 text-xs md:order-none md:col-span-1 tabular-nums">
          {v.status === "observable" && v.best_window ? (
            <span className="text-ink-2">
              {formatTime(v.best_window.start_utc, tz)}–{formatTime(v.best_window.end_utc, tz)}, peak {formatDeg(v.max_alt_dark_deg)}
            </span>
          ) : (
            <span className="text-sm text-ink-2">
              {v.status_text}. {v.status_detail}
            </span>
          )}
        </span>
        <span className="hidden md:block">
          <Sparkline values={rec.sparkline_alt_deg} minAlt={minAlt} width={100} height={28} />
        </span>
        <span className="w-14 text-right">
          {score.total !== null ? <ScoreChip total={score.total} max={score.max_total} capped={!!score.cap} /> : <span className="text-xs text-muted">–</span>}
        </span>
      </button>
      <div className="mt-1 px-1 empty:hidden">
        <HistoryBadge catalogId={t.id} />
      </div>
    </li>
  );
}
