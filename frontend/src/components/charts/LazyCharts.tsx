import { lazy, Suspense, type ComponentProps } from "react";
import { LoadingRegion, Skeleton, SkeletonText } from "../ui/States";

// Recharts is the largest dependency; load it only when a chart is actually rendered.
const AltitudeChartImpl = lazy(() => import("./AltitudeChart").then((m) => ({ default: m.AltitudeChart })));

const FramesChartImpl = lazy(() => import("./FramesChart").then((m) => ({ default: m.FramesChart })));

/** While the chart code downloads: the plot area at the chart's own height, and the altitude chart's legend line. */
function AltitudeChartSkeleton() {
  return (
    <LoadingRegion label="Loading altitude chart…">
      <Skeleton className="h-[240px] w-full rounded-lg" />
      <div aria-hidden className="mt-2 flex gap-x-4 text-xs">
        {["w-20", "w-14", "w-16", "w-24"].map((w) => (
          <SkeletonText key={w} className={w} />
        ))}
      </div>
    </LoadingRegion>
  );
}

function FramesChartSkeleton() {
  return (
    <LoadingRegion label="Loading frames chart…">
      <Skeleton className="h-[200px] w-full rounded-lg md:h-[220px]" />
    </LoadingRegion>
  );
}

export function AltitudeChart(props: ComponentProps<typeof AltitudeChartImpl>) {
  return (
    <Suspense fallback={<AltitudeChartSkeleton />}>
      <AltitudeChartImpl {...props} />
    </Suspense>
  );
}

export function FramesChart(props: ComponentProps<typeof FramesChartImpl>) {
  return (
    <Suspense fallback={<FramesChartSkeleton />}>
      <FramesChartImpl {...props} />
    </Suspense>
  );
}
