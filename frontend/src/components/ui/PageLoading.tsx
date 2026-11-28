import { useEffect, useState } from "react";
import { PageHeaderSkeleton } from "./PageHeader";
import { LoadingRegion, Skeleton } from "./States";

/**
 * Route-level skeleton (code still downloading, or the account check before AstroLog): a page heading and a
 * panel, the shape every app page starts with. Drawn only if the wait passes 200 ms, so quick loads never flash.
 */
export function PageLoading() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), 200);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <LoadingRegion label="Loading page…" className="page-wide flex flex-col gap-5">
      {late && (
        <div className="page-loading flex flex-col gap-5">
          <PageHeaderSkeleton titleWidth="w-56" subtitle={["w-96"]} />
          <Skeleton className="h-48 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
        </div>
      )}
    </LoadingRegion>
  );
}
