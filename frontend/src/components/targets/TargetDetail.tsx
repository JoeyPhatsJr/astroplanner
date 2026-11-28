import { AlertTriangle, Check, ExternalLink, LogIn, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useCurrentEquipment, useVisibility } from "../../api/hooks";
import { formatDec, formatDeg, formatRA, formatSize } from "../../lib/format";
import { loginHref } from "../../lib/returnTo";
import { formatDateTime, formatDuration, formatTime, tzAbbrev } from "../../lib/time";
import { useActiveSession } from "../../state/activeSession";
import { usePrefs } from "../../state/prefs";
import { AltitudeChart } from "../charts/LazyCharts";
import { AccountCheckNote, useAccountCheckRetry } from "../account/AccountCheckError";
import { HistoryBadge } from "../astrolog/HistoryBadge";
import { SegmentedScoreBar, ScoreBreakdown } from "../tonight/ScoreHero";
import { Overlay, SheetTop } from "../ui/Overlay";
import { ErrorState, LoadingRegion, Notice, Skeleton, SkeletonText } from "../ui/States";
import { FramingDiagram, framingNote } from "./FramingDiagram";
import { ScoreChip } from "./TargetCard";
import { SkyThumb } from "./SkyThumb";

type DetailProps = {
  targetId: string | null;
  onClose: () => void;
  /** Phone sheet caught while closing and let go without dismissing: the page should open this target again. */
  onReopen?: (id: string) => void;
};

export function TargetDetail({ targetId, onClose, onReopen }: DetailProps) {
  const { prefs } = usePrefs();
  // Keep showing the last target while the drawer animates out.
  const [shownId, setShownId] = useState<string | null>(targetId);
  if (targetId && targetId !== shownId) setShownId(targetId);
  const q = useVisibility(shownId);
  const eq = useCurrentEquipment();
  const active = useActiveSession();
  const loc = useLocation();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const signInRef = useRef<HTMLAnchorElement>(null);
  // The account check failed: say so under Add, with a retry. Its answer brings back Add or the sign-in link.
  const check = useAccountCheckRetry([signInRef, addRef, titleRef]);

  const data = q.data;
  const tz = data?.night.timezone ?? "UTC";
  const v = data?.visibility;
  const t = data?.target;
  const inSession = t ? active.inSession(t.id) : false;

  return (
    <Overlay
      open={targetId !== null}
      onDismiss={onClose}
      onClosed={() => setShownId(null)}
      variant="drawer"
      labelledBy="target-detail-title"
      onReopen={onReopen && shownId ? () => onReopen(shownId) : undefined}
      panelClassName="border-l border-line bg-night text-ink max-sm:border-l-0 max-sm:border-t"
    >
      <SheetTop className="border-b border-line-soft">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
        <h2 ref={titleRef} tabIndex={-1} id="target-detail-title" className="min-w-0 flex-1 truncate font-semibold text-xl">
          {t ? (
            t.name
          ) : q.isLoading ? (
            <>
              <span className="sr-only">Target</span>
              <SkeletonText className="w-48 max-w-full" />
            </>
          ) : (
            "Target"
          )}
        </h2>
        {/* Where Add (inline) or, signed out on a phone, the full-width sign-in link will be. */}
        {!t && q.isLoading && (
          <Skeleton className={active.auth === "signedOut" ? "h-11 w-[13.5rem] max-sm:order-last max-sm:w-full" : "h-9 w-[9.5rem]"} />
        )}
        {t && active.auth === "signedOut" && v?.can_observe ? (
          // On phones the longer sign-in label takes its own row under the name, so the name never collapses.
          <Link ref={signInRef} to={loginHref(loc.pathname + loc.search)} className="btn btn-primary min-h-11 max-sm:order-last max-sm:w-full">
            <LogIn className="size-4" aria-hidden />
            Sign in to add to session
          </Link>
        ) : t && (
          <button
            ref={addRef}
            type="button"
            className={`btn ${inSession ? "btn-ghost text-ice" : "btn-primary"}`}
            disabled={active.auth === "loading" || check.failed || inSession || active.isAdding || !v?.can_observe}
            aria-describedby={check.failed ? "td-add-account" : undefined}
            onClick={() => active.addTarget(t.id, data?.score.forecast_window ?? v?.best_window ?? null)}
          >
            {inSession ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
            {inSession ? "In session" : "Add to session"}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close details" autoFocus>
          <X className="size-5" aria-hidden />
        </button>
        {/* Its own row under the name and controls, so the name never collapses on a phone. */}
        {t && check.failed && <AccountCheckNote id="td-add-account" check={check} className="order-last w-full" />}
      </div>
      </SheetTop>

      <div className="flex flex-col gap-5 p-5">
        {active.error && <Notice tone="warn">{active.error}</Notice>}
        {q.isLoading && <TargetDetailSkeleton />}
        {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {data && t && v && (
          <>
            <div className="flex items-start gap-4">
              <div className="flex-1">
                <p className="text-sm text-ink-2">
                  {t.primary_designation} · {t.kind} in {t.constellation}
                </p>
                {t.aliases.length > 0 && <p className="mt-1 text-xs leading-relaxed text-muted">Also: {t.aliases.join(", ")}</p>}
              </div>
              <ScoreChip total={data.score.total} max={data.score.max_total} capped={!!data.score.cap} />
            </div>
            <div className="flex flex-wrap gap-3">
              <SkyThumb key={t.id} target={t} fovDeg={eq?.fov_deg ?? null} size={168} fallback={false} />
              {eq?.fov_deg && framingNote(t.angular_major_arcmin, eq.fov_deg) && (
                <div className="relative size-[168px]">
                  <FramingDiagram major={t.angular_major_arcmin} minor={t.angular_minor_arcmin} fovDeg={eq.fov_deg} size={168} />
                  <span className="absolute bottom-1 left-1 rounded-[5px] bg-black/60 px-1.5 text-micro font-semibold text-ink">
                    {framingNote(t.angular_major_arcmin, eq.fov_deg)!.text}
                  </span>
                </div>
              )}
            </div>
            <HistoryBadge catalogId={t.id} />

            <div className={`rounded-lg border px-3.5 py-2.5 text-sm ${v.can_observe ? "border-ice/30 text-ink-2" : "border-warn/40 text-ink-2"}`}>
              <p className="font-semibold text-ink">{v.status_text}</p>
              {!v.can_observe && <p className="mt-0.5">{v.status_detail}</p>}
              {v.best_window && (
                <p className="mt-0.5">
                  Best window {formatTime(v.best_window.start_utc, tz)}–{formatTime(v.best_window.end_utc, tz)} {tzAbbrev(v.best_window.start_utc, tz)} (
                  {formatDuration(v.best_window.minutes)} above {v.min_altitude_deg}° in darkness)
                </p>
              )}
              {data.score.forecast_window && (
                <p className="mt-0.5 text-ice">
                  Forecast-favorable {formatTime(data.score.forecast_window.start_utc, tz)}–{formatTime(data.score.forecast_window.end_utc, tz)} (
                  {data.score.forecast_window.rule})
                </p>
              )}
            </div>

            <AltitudeChart data={data} minAlt={prefs.minAltitudeDeg} />

            <dl className="grid grid-cols-2 gap-x-5 gap-y-3 text-sm sm:grid-cols-3">
              <Fact label="RA (J2000)" value={formatRA(t.ra_deg)} />
              <Fact label="Dec (J2000)" value={formatDec(t.dec_deg)} />
              <Fact label="Size (catalog)" value={formatSize(t.angular_major_arcmin, t.angular_minor_arcmin)} />
              <Fact label="Magnitude" value={t.magnitude !== null ? `${t.magnitude.toFixed(1)} (${t.magnitude_band})` : "Not listed"} />
              <Fact label="Peak in darkness" value={v.max_alt_dark_utc ? `${formatDeg(v.max_alt_dark_deg)} at ${formatTime(v.max_alt_dark_utc, tz)}` : "–"} />
              <Fact label="Culmination" value={`${formatDeg(v.culmination_alt_deg)} at ${formatTime(v.culmination_utc, tz)}`} />
              <Fact label="Rises (0°)" value={v.circumpolar ? "Circumpolar" : v.rise_utc ? formatDateTime(v.rise_utc, tz) : v.never_rises ? "Never" : "Not in span"} />
              <Fact label="Sets (0°)" value={v.circumpolar ? "Circumpolar" : v.set_utc ? formatDateTime(v.set_utc, tz) : v.never_rises ? "Never" : "Not in span"} />
              <Fact
                label={`Moon separation (${v.moon_separation_deg.basis})`}
                value={`${formatDeg(v.moon_separation_deg.min)} min · Moon up ${Math.round(v.moon_separation_deg.moon_up_fraction * 100)}%`}
              />
            </dl>
            <p className="text-xs leading-relaxed text-muted">
              Integrated magnitude is a total brightness, not an imaging-difficulty score: diffuse objects with low surface brightness can be harder than their magnitude suggests.
            </p>

            {data.score.components.length > 0 && (
              <section className="flex flex-col gap-3" aria-labelledby="ts-heading">
                <h3 id="ts-heading" className="font-semibold text-lg">
                  Why this score
                </h3>
                <SegmentedScoreBar components={data.score.components} height={10} />
                <ScoreBreakdown components={data.score.components} />
                <p className="text-xs text-muted">Heuristic recommendation score. Components shown with their data basis.</p>
              </section>
            )}

            {data.score.cautions.length > 0 && (
              <ul className="flex flex-col gap-1.5 text-sm text-warn/90">
                {data.score.cautions.map((c) => (
                  <li key={c} className="flex gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {c}
                  </li>
                ))}
              </ul>
            )}
            {eq && (
              <p className="text-xs text-muted">
                Framing notes use {eq.name}
                {eq.fov_deg ? ` (~${eq.fov_deg}° field, ${eq.fov_definition === "unknown" ? "axis unverified" : eq.fov_definition})` : ""}. They are advisory and do not change the score.
              </p>
            )}

            <p className="text-xs text-muted">
              Coordinates and size from{" "}
              <a href={t.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ice hover:underline">
                OpenNGC ({t.source_id}) <ExternalLink className="size-3" aria-hidden />
              </a>
              , CC BY-SA 4.0. {t.emission_line_dominant ? "Marked emission-line dominant by the AstroPlanner curator (used only for Moon tolerance)." : ""}
            </p>
          </>
        )}
      </div>
    </Overlay>
  );
}

/**
 * The drawer body while a target's night is computed, in the loaded order: designation and score, the picture
 * and framing squares, the status box, the altitude chart, then the facts grid.
 */
function TargetDetailSkeleton() {
  return (
    <LoadingRegion label="Loading target details…" className="flex flex-col gap-5">
      <div aria-hidden className="flex items-start gap-4">
        <div className="flex-1">
          <SkeletonText className="w-3/5 text-sm" />
          <SkeletonText className="mt-1 w-2/5 text-xs" />
        </div>
        <SkeletonText className="w-10 text-2xl" />
      </div>
      <div aria-hidden className="flex flex-wrap gap-3">
        <Skeleton className="size-[168px] rounded-[10px]" />
        <Skeleton className="size-[168px] rounded-[10px]" />
      </div>
      <div aria-hidden className="rounded-lg border border-line-soft px-3.5 py-2.5 text-sm">
        <SkeletonText className="w-1/3 font-semibold" />
        <SkeletonText className="mt-0.5 w-4/5" />
        <SkeletonText className="mt-0.5 w-3/5" />
      </div>
      <div aria-hidden>
        <Skeleton className="h-[240px] w-full rounded-lg" />
        <div className="mt-2 flex gap-x-4 text-xs">
          {["w-20", "w-14", "w-16", "w-24"].map((w) => (
            <SkeletonText key={w} className={w} />
          ))}
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-2 gap-x-5 gap-y-3 text-sm sm:grid-cols-3">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i}>
            <SkeletonText className="w-3/5 text-xs" />
            <SkeletonText className="mt-0.5 w-4/5" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 tabular-nums text-ink">{value}</dd>
    </div>
  );
}
