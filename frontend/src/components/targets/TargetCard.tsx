import { AlertTriangle, Check, Plus } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuthStatus } from "../../api/auth";
import type { Recommendation } from "../../api/types";
import { loginHref } from "../../lib/returnTo";
import { formatDuration, formatTime, tzAbbrev } from "../../lib/time";
import { HistoryBadge } from "../astrolog/HistoryBadge";
import { Skeleton, SkeletonText } from "../ui/States";
import { SkyThumb } from "./SkyThumb";
import { Sparkline } from "./Sparkline";

export function ScoreChip({
  total,
  max,
  capped = false,
}: {
  total: number | null;
  max: number | null;
  /** Clouded out: no forecast-clear time in the window, so the score is capped. */
  capped?: boolean;
}) {
  if (total === null || max === null) return null;
  return (
    <div className="flex-none text-right">
      <p className="font-semibold text-2xl tabular-nums text-ink">
        {Math.round(total)}
        <span className="font-sans text-xs text-muted">/{max}</span>
      </p>
      {capped ? (
        <p className="mt-0.5 text-micro text-warn">clouded out</p>
      ) : (
        max < 100 && <p className="mt-0.5 text-micro text-warn">weather excluded</p>
      )}
    </div>
  );
}

/**
 * A TargetCard still loading: the same panel, picture slot and lines (name and score, designation, window, clear
 * time, then the altitude sparkline and Add), so the real card replaces it in place. Silent; wrap the grid in a
 * LoadingRegion.
 */
export function TargetCardSkeleton() {
  return (
    <div aria-hidden className="panel flex min-w-0 gap-3 p-3">
      <Skeleton className="size-[112px] flex-none self-start rounded-[10px]" />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-between gap-2">
          <SkeletonText className="w-3/5 text-base" />
          <SkeletonText className="w-10 flex-none text-2xl" />
        </div>
        <SkeletonText className="mt-0.5 w-4/5 text-label" />
        <SkeletonText className="mt-1.5 w-1/2 text-sm" />
        <SkeletonText className="w-2/5 text-label" />
        <div className="mt-auto flex items-center gap-2 pt-1.5">
          <Skeleton className="h-[18px] w-[62px] rounded-[4px]" />
          <Skeleton className="ml-auto h-9 w-[4.25rem] max-sm:w-11" />
        </div>
      </div>
    </div>
  );
}

export function TargetCard({
  rec,
  tz,
  minAlt,
  fovDeg = null,
  onOpen,
  onAdd,
  inSession,
  adding,
}: {
  rec: Recommendation;
  tz: string;
  minAlt: number;
  fovDeg?: number | null;
  onOpen: () => void;
  onAdd: () => void;
  inSession: boolean;
  adding: boolean;
}) {
  const { target: t, visibility: v, score } = rec;
  const w = v.best_window;
  const clear = score.forecast_window?.minutes ?? null;
  const up = v.observable_minutes ?? null;
  const showDesignation =
    t.primary_designation && t.primary_designation !== t.name;
  const sub = [
    showDesignation ? t.primary_designation : null,
    t.kind,
    t.constellation,
  ]
    .filter(Boolean)
    .join(" · ");
  const caution = score.cautions[0];
  const auth = useAuthStatus();
  const loc = useLocation();
  // 36 px tall to sit quietly in the card; the invisible ::before stretches the touch target to 44 px.
  const addClass = "btn press relative z-10 ml-auto flex-none before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']";
  return (
    <article
      className={`panel relative flex min-w-0 gap-3 p-3 transition-transform duration-[120ms] ease-[var(--ease-out)] has-[.card-open:active]:scale-[0.97] motion-reduce:has-[.card-open:active]:scale-100 ${inSession ? "border-ice/50" : ""}`}
    >
      <SkyThumb target={t} fovDeg={fovDeg} size={112} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-between gap-2">
          <h3 className="min-w-0 [overflow-wrap:anywhere] font-semibold text-base text-ink">
            <button
              type="button"
              onClick={onOpen}
              className="card-open text-left after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ice"
            >
              {t.name}
            </button>
          </h3>
          <ScoreChip total={score.total} max={score.max_total} capped={!!score.cap} />
        </div>
        <p className="mt-0.5 truncate text-label text-muted" title={sub}>
          {sub}
        </p>
        <p className="mt-1.5 text-sm font-medium tabular-nums text-ink">
          {w ? (
            <>
              {formatTime(w.start_utc, tz)}–{formatTime(w.end_utc, tz)}{" "}
              <span className="font-normal text-muted">
                {tzAbbrev(w.start_utc, tz)}
              </span>
            </>
          ) : (
            <span className="font-normal text-muted">{v.status_text}</span>
          )}
        </p>
        {clear != null ? (
          <p className="text-label font-medium tabular-nums text-ice">
            {formatDuration(clear)} clear
            {up != null && up - clear > 1 && (
              <span className="ml-1 font-normal text-muted">
                of {formatDuration(up)} up
              </span>
            )}
          </p>
        ) : up != null && up > 0 ? (
          <p className="text-label tabular-nums text-muted">{formatDuration(up)} up</p>
        ) : null}
        {caution && (
          <p className="mt-1 flex gap-1.5 text-label text-warn/90">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {caution}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1.5">
          <Sparkline
            values={rec.sparkline_alt_deg}
            minAlt={minAlt}
            width={62}
            height={18}
          />
          <HistoryBadge catalogId={t.id} className="relative z-10" />
          {auth === "signedOut" && v.can_observe ? (
            // Plans belong to an account: the same control, as a way in that comes back to this page.
            // (A target that can't be observed keeps its disabled Add, signed in or not.)
            <Link
              to={loginHref(loc.pathname + loc.search)}
              className={`${addClass} btn-tinted min-h-9 min-w-11`}
              aria-label={`Sign in to add ${t.name} to a session`}
            >
              <Plus className="size-4" aria-hidden />
              <span className="max-sm:sr-only">Sign in to add</span>
            </Link>
          ) : (
            <button
              type="button"
              className={`${addClass} ${inSession ? "btn-icon btn-ghost size-11 text-ice" : "btn-tinted min-h-9 min-w-11"}`}
              onClick={onAdd}
              disabled={auth === "loading" || auth === "error" || inSession || adding || !v.can_observe}
              aria-label={inSession ? `${t.name} is in your session` : `Add ${t.name} to session`}
            >
              {inSession ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <>
                  <Plus className="size-4" aria-hidden />
                  <span className="max-sm:sr-only">Add</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
