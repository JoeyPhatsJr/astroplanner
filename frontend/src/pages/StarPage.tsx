import { Check, ExternalLink, LogIn, Plus } from "lucide-react";
import { Fragment, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { isNotFound } from "../api/client";
import { useCurrentEquipment, useObserver } from "../api/hooks";
import { useStar, useStarVisibility, type StarResponse } from "../api/variables";
import { AccountCheckNote, useAccountCheckRetry } from "../components/account/AccountCheckError";
import { MissionCard } from "../components/variables/MissionCard";
import { StarExplainer } from "../components/variables/StarExplainer";
import { TonightWindow } from "../components/variables/TonightWindow";
import { EmptyState, ErrorState, LoadingRegion, Notice, Skeleton, SkeletonText } from "../components/ui/States";
import { loginHref } from "../lib/returnTo";
import { useDocTitle } from "../lib/useDocTitle";
import { useActiveSession } from "../state/activeSession";
import { vsxRange } from "./VariableHunterPage";
import { PageHeader, PageHeaderSkeleton } from "../components/ui/PageHeader";

export function StarPage() {
  const { slug } = useParams();
  const q = useStar(slug);
  useDocTitle(q.data ? q.data.star.name : isNotFound(q.error) ? "Star not found" : "Variable Hunter");
  if (q.isLoading) return <StarSkeleton />;
  if (q.error) {
    if (isNotFound(q.error))
      return (
        <EmptyState title="Star not found" action={<Link to="/variables" className="btn">Back to Variable Hunter</Link>}>
          That star is not in the curated list.
        </EmptyState>
      );
    return <ErrorState error={q.error} onRetry={() => q.refetch()} title="Couldn’t load this star" />;
  }
  if (!q.data) return null;
  return <StarBody data={q.data} slug={slug as string} />;
}

/** The star page in outline: heading with the Add pill, the summary rows, then the two mission cards. */
function StarSkeleton() {
  return (
    <LoadingRegion label="Loading star…" className="page-wide flex flex-col gap-5">
      <PageHeaderSkeleton
        back={{ to: "/variables", label: "Variable Hunter" }}
        titleWidth="w-56"
        subtitle={["w-72"]}
        actions={<Skeleton className="h-9 w-48" />}
      />
      {/* Tonight, Seestar fit, Period and Light curve, each as tall as its usual answer. */}
      <div aria-hidden className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
        {[
          { dt: 1, dd: ["w-56"] },
          { dt: 2, dd: ["w-full", "w-5/6"] },
          { dt: 1, dd: ["w-28"] },
          { dt: 1, dd: ["w-full", "w-1/3", "w-48"] },
        ].map((row, i) => (
          <Fragment key={i}>
            <div className="text-sm">
              {Array.from({ length: row.dt }).map((_, j) => (
                <SkeletonText key={j} className={j ? "w-24" : "w-20"} />
              ))}
            </div>
            <div className="max-w-[62ch] text-sm">
              {row.dd.map((w, j) => (
                <SkeletonText key={j} className={`${w} ${j === 2 ? "mt-2" : ""}`} />
              ))}
            </div>
          </Fragment>
        ))}
      </div>
      <div aria-hidden className="flex flex-col gap-2">
        <SkeletonText className="w-24 text-lg font-semibold" />
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="panel flex flex-col gap-2 p-4">
              <SkeletonText className="w-1/3 font-semibold" />
              <SkeletonText className="w-1/2 text-sm" />
              <Skeleton className="h-2 w-full rounded-full" />
              <SkeletonText className="w-1/4 text-sm" />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

function AddToPlan({ starId, slug }: { starId: string; slug: string }) {
  const o = useObserver();
  const vis = useStarVisibility(slug);
  const active = useActiveSession();
  const v = vis.data?.visibility;
  const inSession = active.inSession(starId);
  const loc = useLocation();
  const addRef = useRef<HTMLButtonElement>(null);
  const signInRef = useRef<HTMLAnchorElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // The account check failed: say so beside Add, with a retry. Its answer brings back Add or the sign-in link.
  const check = useAccountCheckRetry([signInRef, addRef, boxRef]);
  const reason = !o
    ? "Set a location in Settings to plan this star."
    : vis.isLoading
      ? "Checking tonight’s visibility."
      : !v
        ? "Tonight’s visibility is unavailable."
        : !v.can_observe
          ? v.status_text
          : null;
  const disabled = active.auth === "loading" || check.failed || inSession || active.isAdding || reason !== null;
  // Plans belong to an account: signed out, the way in replaces Add, unless the star definitely can't be
  // planned (no location, or tonight's answer is in and says no). Not while visibility loads, so it never swaps.
  const unplannable = !o || (!vis.isLoading && !v?.can_observe);
  // While a retry from here is still answering, the note keeps its place (and focus) one render longer.
  if (active.auth === "signedOut" && !unplannable && !check.failed) {
    return (
      <Link ref={signInRef} to={loginHref(loc.pathname + loc.search)} className="btn btn-primary min-h-11">
        <LogIn className="size-4" aria-hidden />
        Sign in to add to session
      </Link>
    );
  }
  const showReason = reason !== null && !inSession;
  const describedBy = [check.failed && "vh-add-account", showReason && "vh-add-reason"].filter(Boolean).join(" ");
  return (
    <div ref={boxRef} tabIndex={-1} className="flex flex-col items-start gap-1.5">
      <button
        ref={addRef}
        type="button"
        className={`btn ${inSession ? "btn-ghost text-ice" : "btn-primary"}`}
        disabled={disabled}
        aria-describedby={describedBy || undefined}
        onClick={() => active.addTarget(starId, v?.best_window ?? null)}
      >
        {inSession ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        {inSession ? "In tonight’s plan" : "Add to tonight’s plan"}
      </button>
      {check.failed && <AccountCheckNote id="vh-add-account" check={check} />}
      {showReason && (
        <p id="vh-add-reason" className="text-xs text-muted">
          {reason}
        </p>
      )}
      {active.error && <Notice tone="warn">{active.error}</Notice>}
    </div>
  );
}

/** VSX's period exactly as published, in days; under a day, also in hours (the same number, converted). */
function vsxPeriod(days: number): string {
  const hours = days < 1 ? `, about ${(days * 24).toFixed(1)} hours` : "";
  return `${days} ${days === 1 ? "day" : "days"}${hours} (VSX)`;
}

function StarBody({ data, slug }: { data: StarResponse; slug: string }) {
  const eq = useCurrentEquipment();
  const { star } = data;
  const period = typeof data.vsx.period_days === "number" ? data.vsx.period_days : null;
  return (
    <div className="page-wide flex flex-col gap-5">
      <PageHeader
        title={star.name}
        back={{ to: "/variables", label: "Variable Hunter" }}
        subtitle={
          <>
            <p>
              {data.type_label} · {star.constellation} · {vsxRange(data.vsx)}
            </p>
          </>
        }
        actions={<AddToPlan starId={star.id} slug={slug} />}
      />

      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]" aria-label="Summary">
        <dt className="text-sm font-semibold text-ink-2">Tonight</dt>
        <dd className="m-0 max-w-[62ch]">
          <TonightWindow slug={slug} bare />
        </dd>
        {data.nights.length > 0 && (
          <>
            <dt className="text-sm font-semibold text-ink-2">Your nights</dt>
            <dd className="m-0 max-w-[62ch] text-sm text-ink">{data.nights.length}</dd>
          </>
        )}
        {data.seestar_fit && (
          <>
            <dt className="text-sm font-semibold text-ink-2">Seestar fit{eq ? ` · ${eq.name}` : ""}</dt>
            <dd className="m-0 max-w-[62ch] text-sm text-ink-2">{data.seestar_fit.text}</dd>
          </>
        )}
        {period !== null && (
          <>
            <dt className="text-sm font-semibold text-ink-2">Period</dt>
            <dd className="m-0 max-w-[62ch] text-sm text-ink">
              {vsxPeriod(period)}
              {/* The note explains which period VSX lists, so it shows only beside that number. */}
              {data.period_note && <p className="mt-0.5 text-xs text-muted">{data.period_note}</p>}
            </dd>
          </>
        )}
        <dt className="text-sm font-semibold text-ink-2">Light curve</dt>
        <dd className="m-0 flex max-w-[62ch] flex-col gap-2">
          <p className="text-sm text-ink-2">
            AstroPlanner doesn’t download AAVSO observations, so it draws no light curve. AAVSO’s own pages have this star’s
            record.
          </p>
          <a href={data.source_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 self-start text-sm text-ice hover:underline">
            View {star.primary_designation} on AAVSO VSX <span aria-hidden>→</span>
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </dd>
      </dl>

      {data.missions.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="vh-missions">
          <h2 id="vh-missions" className="font-semibold text-lg">
            Missions
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {data.missions.map((m) => (
              <MissionCard key={m.key} mission={m} />
            ))}
          </div>
        </section>
      )}

      <StarExplainer sourceUrl={data.source_url} starName={star.primary_designation} />

      <div className="flex flex-col gap-0.5 text-xs text-muted">
        {data.attribution.map((a) => (
          <p key={a}>{a}</p>
        ))}
        <p>Facts retrieved {data.retrieved}.</p>
      </div>
    </div>
  );
}
