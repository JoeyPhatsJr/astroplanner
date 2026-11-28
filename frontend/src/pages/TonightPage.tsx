import { MapPin, MoonStar, Telescope } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useCurrentEquipment, useCurrentLocation, useNightDate, useRecommendations, useTonight } from "../api/hooks";
import type { Category, TonightResponse } from "../api/types";
import { SessionPlanPanel } from "../components/session/SessionPlanPanel";
import { TargetCard, TargetCardSkeleton } from "../components/targets/TargetCard";
import { TargetDetail } from "../components/targets/TargetDetail";
import { TargetFilters } from "../components/targets/TargetFilters";
import { FactsRow, FactsRowSkeleton, ForecastMeta, ForecastMetaSkeleton } from "../components/tonight/Conditions";
import { NightStrip, NightStripSkeleton } from "../components/tonight/NightStrip";
import { ScoreHero, ScoreHeroSkeleton } from "../components/tonight/ScoreHero";
import { EmptyState, ErrorState, LoadingRegion, Notice, SkeletonText, SlowLoadHint } from "../components/ui/States";
import { formatLatLon } from "../lib/format";
import { forecastReason } from "../lib/forecastGap";
import { darkForecastGaps, nightHeadline } from "../lib/nightHeadline";
import { nightPageTitle, tzAbbrev } from "../lib/time";
import { useDocTitle } from "../lib/useDocTitle";
import { useActiveSession } from "../state/activeSession";
import { usePrefs } from "../state/prefs";
import { PageHeader } from "../components/ui/PageHeader";

const TOP_N = 9;

export function TonightPage() {
  useDocTitle("Tonight");
  const { prefs, update } = usePrefs();
  const { location, isLoading: locLoading, error: locError, refetch } = useCurrentLocation();
  const tonight = useTonight();
  const { nightDate, isAuto } = useNightDate();
  const [category, setCategory] = useState<Category>("all");
  const [observableOnly, setObservableOnly] = useState(true);
  const recs = useRecommendations({ category });
  const [openId, setOpenId] = useState<string | null>(null);
  const active = useActiveSession();
  const equipment = useCurrentEquipment();

  if (locError) return <ErrorState error={locError} onRetry={refetch} title="Couldn't load your locations" />;
  if (!locLoading && !location)
    return (
      <EmptyState icon={<MapPin className="size-6" />} title="Add an observing location" action={<Link to="/settings" className="btn btn-primary">Add a location</Link>}>
        Everything on this page is computed for a specific place and time. Search for a city or enter coordinates in Settings.
      </EmptyState>
    );

  // While the place loads, the page keeps its loaded layout: header, conditions and target cards are skeletons
  // where they will be, and the targets heading, filters and session plan are already the real ones (they need
  // no place), so nothing remounts or moves when the place arrives.
  const tz = location?.timezone ?? "UTC";
  const data = tonight.data;
  const results = recs.data?.results ?? [];
  const shown = (observableOnly ? results.filter((r) => r.visibility.can_observe) : results).slice(0, TOP_N);

  // A reason that holds for every card shown (for example "Moon stays below the horizon") is said once.
  const shared = shown.length > 1 ? shown[0].score.why.filter((x) => shown.every((r) => r.score.why.includes(x))) : [];

  return (
    <div className="page-wide flex flex-col gap-6">
      <PageHeader
        title={nightPageTitle(nightDate, isAuto)}
        subtitle={
          location ? (
            <>
              {location.label}
              <span className="text-muted tabular-nums"> · {formatLatLon(location.latitude_deg, location.longitude_deg)}</span>
            </>
          ) : (
            <SkeletonText className="w-72 max-w-full" />
          )
        }
        notice={
          location?.is_sample ? (
            <>
              This is a sample location.{" "}
              <Link to="/settings" className="text-ice hover:underline">
                Set your own location
              </Link>
              .
            </>
          ) : undefined
        }
      />

      {(locLoading || tonight.isLoading) && (
        <>
          <LoadingRegion label={locLoading ? "Loading tonight…" : "Computing tonight…"}>
            <TonightPanelsSkeleton />
          </LoadingRegion>
          <SlowLoadHint />
        </>
      )}
      {tonight.error && <ErrorState error={tonight.error} onRetry={() => tonight.refetch()} title="Couldn't compute tonight" />}

      {data && (
        <>
          {!data.night.has_darkness && (
            <Notice tone="warn">
              <span className="font-semibold text-ink">No {data.night.darkness} darkness this night. </span>
              {data.night.notes.join(" ")}{" "}
              {prefs.darkness === "astronomical" && data.night.sun_min_alt_deg < -12 && (
                <button type="button" className="ml-1 text-ice underline-offset-2 hover:underline" onClick={() => update({ darkness: "nautical" })}>
                  Use nautical darkness (Sun below −12°) instead
                </button>
              )}
            </Notice>
          )}
          {prefs.darkness === "nautical" && (
            <Notice>
              Darkness is set to nautical (Sun below −12°): brighter skies than astronomical night.{" "}
              <button type="button" className="text-ice hover:underline" onClick={() => update({ darkness: "astronomical" })}>
                Switch back to astronomical
              </button>
            </Notice>
          )}

          <TonightPanels data={data} tz={tz} fetching={tonight.isFetching} />
        </>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px]">
        <section className="flex min-w-0 flex-col gap-4" aria-labelledby="targets-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            {/* While the note loads this block takes the row, as the loaded note does (its text fills it). */}
            <div className={locLoading || recs.isLoading ? "w-full" : undefined}>
              <h2 id="targets-heading" className="font-semibold text-2xl">
                Best targets tonight
              </h2>
              {(locLoading || recs.isLoading) && (
                // The count and ranking note: two lines on a wide screen, four on a phone.
                <div className="text-sm">
                  <SkeletonText className="w-full" />
                  <SkeletonText className="w-full md:hidden" />
                  <SkeletonText className="w-full md:hidden" />
                  <SkeletonText className="w-1/2" />
                </div>
              )}
              {recs.data && (
                <p className="text-sm text-muted">
                  {recs.data.observable_count} of {results.length} catalog targets clear {prefs.minAltitudeDeg}° during darkness. Ranked by a heuristic recommendation score.
                  {equipment && equipment.fov_definition === "unknown" && equipment.fov_deg != null && (
                    <> Field sizes assume about {Math.round(equipment.fov_deg * 60)}′ across; the {equipment.name} FOV axis is unverified.</>
                  )}
                </p>
              )}
            </div>
            <TargetFilters idPrefix="tn" category={category} onCategory={setCategory} observableOnly={observableOnly} onObservableOnly={setObservableOnly} />
          </div>
          {active.error && <Notice tone="warn">{active.error}</Notice>}
          {(locLoading || recs.isLoading) && <TargetGridSkeleton />}
          {recs.error && <ErrorState error={recs.error} onRetry={() => recs.refetch()} />}
          {recs.data && recs.data.weather_status !== "ok" && (
            <Notice tone="warn">Scores below leave the weather out until a forecast is available.</Notice>
          )}
          {recs.data && shown.length === 0 && (
            <EmptyState icon={<MoonStar className="size-6" />} title={recs.data.has_darkness ? "No targets meet your limits" : "No darkness, so no targets"}>
              {recs.data.has_darkness
                ? `No ${category === "all" ? "catalog targets" : category + "s"} stay above ${prefs.minAltitudeDeg}° for at least 30 minutes of darkness. Try a lower minimum altitude or another type.`
                : "Targets are only recommended when they are above your altitude limit during darkness."}
            </EmptyState>
          )}
          {shown.length > 0 && (
            <>
            {shared.length > 0 && <p className="text-sm text-ink-2">For every target below: {shared.join("; ")}.</p>}
            <div className={`grid grid-cols-1 gap-3 md:grid-cols-2 ${recs.isFetching ? "opacity-70" : ""}`}>
              {shown.map((r) => (
                <TargetCard
                  key={r.target.id}
                  rec={r}
                  tz={tz}
                  minAlt={prefs.minAltitudeDeg}
                  fovDeg={equipment?.fov_deg ?? null}
                  onOpen={() => setOpenId(r.target.id)}
                  onAdd={() => active.addTarget(r.target.id, r.score.forecast_window ?? r.visibility.best_window)}
                  inSession={active.inSession(r.target.id)}
                  adding={active.isAdding}
                />
              ))}
            </div>
            {shown.some((r) => r.target.sky_field_arcmin != null) && (
              <p className="text-label text-muted">
                Sky images: Digitized Sky Survey, red plates, scaled to each object with the width marked on the picture. © AURA and the plate copyright holders; used for non-profit purposes.
              </p>
            )}
            </>
          )}
          {recs.data && (
            <Link to="/explore" className="inline-flex items-center gap-2 self-start text-sm text-ice hover:underline">
              <Telescope className="size-4" aria-hidden /> Browse all {results.length} targets in Explore
            </Link>
          )}
        </section>
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <SessionPlanPanel />
        </aside>
      </div>

      <TargetDetail targetId={openId} onClose={() => setOpenId(null)} onReopen={setOpenId} />
    </div>
  );
}

export function TonightPanels({ data, tz, fetching }: { data: TonightResponse; tz: string; fetching: boolean }) {
  const { night, forecast, score } = data;
  const hasForecast = forecast.status === "ok";
  const dark = night.dark_intervals;
  const gaps = darkForecastGaps(night, forecast.hourly, data.night_clear);
  const headline = nightHeadline({
    clear: data.night_clear,
    darkMinutes: night.dark_minutes,
    darkStartUtc: dark.length ? dark[0].start_utc : null,
    darkEndUtc: dark.length ? dark[dark.length - 1].end_utc : null,
    hasDarkness: night.has_darkness,
    darkness: score.darkness,
    hasForecast,
    scoreStatus: score.status,
    missingDarkMinutes: gaps.missingDarkMinutes,
    clearEndsAtMissing: gaps.clearEndsAtMissing,
    forecastMessage: forecastReason(forecast),
    tz,
  });
  const stripTip = `${hasForecast ? "Each block is one forecast hour. Solid means overcast. " : ""}Thin band is the Moon above the horizon. Hours are ${tzAbbrev(night.display_start_utc, tz)}.`;
  return (
    <section className={`panel grid grid-cols-1 gap-5 p-5 md:p-6 lg:grid-cols-[minmax(260px,320px)_1fr] lg:grid-rows-[auto_1fr] ${fetching ? "opacity-70" : ""}`} aria-label="Tonight’s conditions">
      <div className="min-w-0 lg:row-span-2" data-testid="score-cell">
        <ScoreHero score={score} tz={tz} headline={headline} />
      </div>
      <div className="min-w-0 self-start lg:col-start-2" role="group" aria-label="Night from dusk to dawn">
        <NightStrip night={night} forecast={forecast} clear={data.night_clear} bestWindow={score.total !== null ? score.window : null} tz={tz} />
      </div>
      <div className="flex min-w-0 flex-col gap-4 self-start border-t border-line-soft pt-4 lg:col-start-2" data-testid="facts-block">
        <FactsRow night={night} forecast={forecast} />
        <p className="text-label text-muted">{stripTip}</p>
        <ForecastMeta forecast={forecast} tz={tz} />
      </div>
    </section>
  );
}

/** The conditions panel while the night is computed: the same grid, with ScoreHero, strip and facts skeletons. */
function TonightPanelsSkeleton() {
  return (
    <div aria-hidden className="panel grid grid-cols-1 gap-5 p-5 md:p-6 lg:grid-cols-[minmax(260px,320px)_1fr] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0 lg:row-span-2">
        <ScoreHeroSkeleton />
      </div>
      <div className="min-w-0 self-start lg:col-start-2">
        <NightStripSkeleton />
      </div>
      <div className="flex min-w-0 flex-col gap-4 self-start border-t border-line-soft pt-4 lg:col-start-2">
        <FactsRowSkeleton />
        <div className="text-label">
          <SkeletonText className="w-3/4 max-md:w-full" />
          <SkeletonText className="w-1/3 md:hidden" />
        </div>
        <ForecastMetaSkeleton />
      </div>
    </div>
  );
}

/** Six target cards in the recommendations grid (the first rows a screen shows). */
function TargetGridSkeleton() {
  return (
    <LoadingRegion label="Loading tonight's targets…" className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <TargetCardSkeleton key={i} />
      ))}
    </LoadingRegion>
  );
}
