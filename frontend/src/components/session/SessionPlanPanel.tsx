import { ListOrdered, LogIn } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCurrentLocation, useNightDate } from "../../api/hooks";
import { loginHref } from "../../lib/returnTo";
import { nightLabel } from "../../lib/time";
import { useActiveSession } from "../../state/activeSession";
import { AccountCheckError } from "../account/AccountCheckError";
import { ErrorState, LoadingRegion, Notice, SkeletonText, Skeleton } from "../ui/States";
import { SessionTargetList } from "./SessionTargetList";

export function SessionPlanPanel() {
  const { auth, session, sessionsQuery, mutations: m, error } = useActiveSession();
  const loc = useLocation();
  const { nightDate } = useNightDate();
  const { location } = useCurrentLocation();
  const busy = m.reorder.isPending || m.removeTarget.isPending;

  return (
    <section className="panel flex flex-col gap-4 p-5" aria-labelledby="plan-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="plan-heading" className="font-semibold text-xl">
          Session plan
        </h2>
        {auth === "signedIn" && (
          <Link to={session ? `/astrolog/nights/${session.id}` : "/astrolog/nights"} className="text-sm text-ice hover:underline">
            {session ? "Open session" : "All sessions"}
          </Link>
        )}
      </div>
      {auth === "loading" && <SessionPlanSkeleton label="Checking your account…" />}
      {auth === "error" && <AccountCheckError />}
      {auth === "signedOut" && (
        <div className="flex flex-col items-start gap-3 text-sm text-ink-2">
          <p>Session plans are saved with your account.</p>
          <Link to={loginHref(loc.pathname + loc.search)} className="btn btn-tinted min-h-11 px-4">
            <LogIn className="size-4" aria-hidden />
            Sign in to plan
          </Link>
        </div>
      )}
      {auth === "signedIn" && error && <Notice tone="warn">{error}</Notice>}
      {auth === "signedIn" && sessionsQuery.isLoading && <SessionPlanSkeleton label="Loading your session plan…" />}
      {auth === "signedIn" && sessionsQuery.error && <ErrorState error={sessionsQuery.error} onRetry={() => sessionsQuery.refetch()} />}
      {auth === "signedIn" && !sessionsQuery.isLoading && !sessionsQuery.error && (
        <>
          {session ? (
            <>
              <p className="text-sm text-ink-2">
                <span className="text-ink">{session.title}</span>
                {nightDate ? <span className="block text-xs text-muted">{nightLabel(nightDate)}</span> : null}
              </p>
              {session.targets.length ? (
                <SessionTargetList
                  targets={session.targets}
                  tz={location?.timezone ?? null}
                  busy={busy}
                  onReorder={(ids) => m.reorder.mutate({ id: session.id, ids })}
                  onRemove={(stId) => m.removeTarget.mutate({ id: session.id, stId })}
                />
              ) : (
                <p className="text-sm text-muted">No targets yet. Use “Add to session” on a target.</p>
              )}
              <p className="text-xs text-muted">Changes save automatically.</p>
            </>
          ) : (
            <div className="flex flex-col items-start gap-2 text-sm text-ink-2">
              <ListOrdered className="size-5 text-ice" aria-hidden />
              <p>No plan for this night yet. Adding a target creates one and saves it.</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The panel's body while the account or the plan loads. Sized like its most common answers (signed out: a line
 * and Sign in to plan; no plan yet: a line or two), so the panel barely changes height when one arrives.
 */
function SessionPlanSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label} className="flex flex-col items-start gap-3">
      <div aria-hidden className="w-full text-sm">
        <SkeletonText className="w-11/12" />
        <SkeletonText className="w-2/3" />
      </div>
      <Skeleton className="h-11 w-36" />
    </LoadingRegion>
  );
}
