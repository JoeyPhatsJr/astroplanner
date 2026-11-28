import { ChevronLeft, ChevronRight, ChevronDown, Eye, MapPin, Telescope, X } from "lucide-react";
import { useState } from "react";
import { usePhone } from "../../lib/usePhone";
import { Link } from "react-router-dom";
import { useAuthStatus } from "../../api/auth";
import { useCurrentEquipment, useCurrentLocation, useEquipmentList, useLocations, useNightDate, useSaveGuestPlace } from "../../api/hooks";
import { GUEST_ID, isGuestId } from "../../lib/guestPlace";
import { addDays, defaultNightDate, nightLabel, NIGHT_ROLLOVER_HOUR } from "../../lib/time";
import { usePrefs } from "../../state/prefs";
import { Overlay, SheetTop } from "../ui/Overlay";
import { Select } from "../ui/Select";
import { NightPicker } from "../ui/NightPicker";
import { SkeletonText } from "../ui/States";

export function HeaderControls() {
  const { prefs, update } = usePrefs();
  const locations = useLocations();
  const { location } = useCurrentLocation();
  const eq = useCurrentEquipment();
  const phone = usePhone();
  const [sheetOpen, setSheetOpen] = useState(false);

  const nightVision = (
    <button
      type="button"
      className={`btn btn-ghost btn-icon gap-1.5 2xl:px-3 md:ml-auto ${prefs.nightVision ? "text-ice" : "text-ink-2"}`}
      aria-pressed={prefs.nightVision}
      aria-label="Night vision"
      title="Night vision: dim red display that preserves dark adaptation"
      onClick={() => update({ nightVision: !prefs.nightVision })}
    >
      <Eye className="size-4" aria-hidden />
      <span className="hidden text-sm 2xl:inline">Night vision</span>
    </button>
  );

  const addLocation = !locations.isLoading && !locations.data?.length && !prefs.guestPlace && (
    <Link to="/settings" className="btn btn-primary">
      Add a location
    </Link>
  );

  const live = (
    <span className="sr-only" aria-live="polite">
      {prefs.nightDate ? `Selected ${nightLabel(prefs.nightDate)}` : ""}
    </span>
  );

  if (phone) {
    const chipText = location ? `${location.label} · ${eq?.name ?? "No equipment"}` : "No location";
    const chipLoading = !location && locations.isLoading;
    return (
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <button
          type="button"
          className="btn min-h-11 min-w-0 flex-1 justify-between gap-2 border-line-soft bg-panel text-left"
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(true)}
        >
          {chipLoading ? (
            <span className="min-w-0 flex-1 text-sm">
              <span className="sr-only">Loading places…</span>
              <SkeletonText className="w-3/4" />
            </span>
          ) : (
            <span className="truncate text-sm">{chipText}</span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
        {nightVision}
        {addLocation}
        {live}
        <Overlay
          open={sheetOpen}
          onClosed={() => {}}
          onDismiss={() => setSheetOpen(false)}
          onReopen={() => setSheetOpen(true)}
          variant="drawer"
          labelledBy="hdr-sheet-title"
          panelClassName="border-t border-line bg-night text-ink"
        >
          <SheetTop className="border-b border-line-soft">
          <div className="flex items-center gap-3 px-5 py-3">
            <h2 id="hdr-sheet-title" className="min-w-0 flex-1 truncate text-lg font-semibold">
              Location and scope
            </h2>
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" onClick={() => setSheetOpen(false)}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          </SheetTop>
          <div className="flex flex-col gap-5 p-5">
            <Controls stacked />
          </div>
        </Overlay>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 md:justify-start md:gap-3">
      <Controls />
      {nightVision}
      {addLocation}
      {live}
    </div>
  );
}

/**
 * A picker whose options are still loading: a pill the picker's size, named for screen readers ("Loading
 * places"). The real select replaces it in place once the list arrives.
 */
function PickerSkeleton({ label, stacked, width }: { label: string; stacked: boolean; width: string }) {
  // Inline: the header select's 35 px. Stacked in the phone sheet: its taller py-2.5 field with 16 px text.
  const size = stacked ? "h-[2.875rem] w-full" : `h-[2.1875rem] ${width}`;
  return (
    <span role="status" aria-label={label} className={`skeleton block min-w-0 shrink rounded-lg ${size}`}>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Location, equipment and night controls; inline in the header, or stacked with visible labels in the phone sheet. */
function Controls({ stacked = false }: { stacked?: boolean }) {
  const { prefs, update } = usePrefs();
  const locations = useLocations();
  const equipment = useEquipmentList();
  const { location } = useCurrentLocation();
  const eq = useCurrentEquipment();
  const { nightDate, isAuto } = useNightDate();
  const signedIn = useAuthStatus() === "signedIn";
  const saveGuest = useSaveGuestPlace();
  const guestInUse = isGuestId(location?.id);
  const locationOptions = [
    ...(locations.data ?? []).map((l) => ({ value: l.id, label: l.label })),
    ...(prefs.guestPlace ? [{ value: GUEST_ID, label: `${prefs.guestPlace.label} (this browser)` }] : []),
  ];

  const setNight = (d: string) => {
    const auto = location ? defaultNightDate(Date.now(), location.timezone) : null;
    update({ nightDate: d === auto ? null : d });
  };

  const labelClass = stacked ? "label" : "sr-only";
  const fieldWrap = stacked ? "flex min-w-0 flex-col" : "flex min-w-0 items-center gap-1.5";
  const fieldClass = stacked ? "py-2.5" : "py-1.5";

  return (
    <>
      <div className={fieldWrap}>
        {!stacked && <MapPin className="hidden size-4 shrink-0 text-muted sm:block" aria-hidden />}
        {locations.isLoading && !locationOptions.length ? (
          <>
            {stacked && (
              <span className="label" aria-hidden>
                Observing location
              </span>
            )}
            <PickerSkeleton label="Loading places…" stacked={stacked} width="w-[13.375rem]" />
          </>
        ) : (
          <>
            <label htmlFor="hdr-location" className={labelClass}>
              Observing location
            </label>
            <Select
              id="hdr-location"
              className={`${fieldClass} ${stacked ? "" : "max-w-[14rem]"}`}
              value={location?.id ?? ""}
              options={locationOptions}
              placeholder="No locations"
              disabled={!locationOptions.length}
              describedBy={guestInUse ? "hdr-guest-note" : undefined}
              onChange={(id) => update({ locationId: id, nightDate: null })}
            />
          </>
        )}
        {guestInUse && (
          <span id="hdr-guest-note" className={stacked ? "mt-1.5 text-xs text-muted" : "sr-only"}>
            Saved in this browser only
          </span>
        )}
        {guestInUse && signedIn && (
          <button
            type="button"
            // Inline it fits only on wide screens (like the night label below); Settings always offers it too.
            className={`btn btn-ghost text-ice ${stacked ? "mt-2 self-start" : "hidden shrink-0 whitespace-nowrap 2xl:inline-flex"}`}
            disabled={saveGuest.isPending}
            onClick={() => saveGuest.mutate()}
          >
            {saveGuest.isPending ? "Saving…" : "Save to my account"}
          </button>
        )}
        {saveGuest.error && (
          <span role="alert" className={stacked ? "mt-1.5 text-xs text-warn" : "text-xs text-warn"}>
            Couldn’t save the place. Try again in Settings.
          </span>
        )}
      </div>

      <div className={fieldWrap}>
        {!stacked && <Telescope className="hidden size-4 shrink-0 text-muted sm:block" aria-hidden />}
        {equipment.isLoading ? (
          <>
            {stacked && (
              <span className="label" aria-hidden>
                Equipment profile
              </span>
            )}
            <PickerSkeleton label="Loading equipment profiles…" stacked={stacked} width="w-[11.875rem]" />
          </>
        ) : (
          <>
            <label htmlFor="hdr-equipment" className={labelClass}>
              Equipment profile
            </label>
            <Select
              id="hdr-equipment"
              className={`${fieldClass} ${stacked ? "" : "max-w-[13rem]"}`}
              value={eq?.id ?? ""}
              options={(equipment.data ?? []).map((x) => ({ value: x.id, label: x.name }))}
              disabled={!equipment.data?.length}
              onChange={(id) => update({ equipmentId: id })}
            />
          </>
        )}
      </div>

      {nightDate && location && (
        <div className={stacked ? "flex flex-col" : "flex items-center gap-1"} role="group" aria-label="Observing night">
          {stacked && (
            <p className="label" title={`Times shown in ${location.timezone}`}>
              Night (evening of) · {nightLabel(nightDate)}
            </p>
          )}
          <div className="flex items-center gap-1">
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Previous night" onClick={() => setNight(addDays(nightDate, -1))}>
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            {!stacked && (
              // The long "Night of … → morning of …" label only fits beside the other controls on wide screens;
              // below 2xl it pushed Night vision and Sign in onto a second, misaligned row at common laptop widths.
              <span className="hidden items-center gap-2 2xl:flex">
                <span className="text-sm tabular-nums text-ink-2" title={`Times shown in ${location.timezone}`}>
                  {nightLabel(nightDate)}
                </span>
              </span>
            )}
            <NightPicker
              id="hdr-night"
              ariaLabel="Night date (evening of)"
              describedBy="hdr-night-help"
              className={stacked ? "min-w-0 flex-1 py-2.5" : "w-[10.5rem] py-1.5"}
              value={nightDate}
              onChange={setNight}
            />
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Next night" onClick={() => setNight(addDays(nightDate, 1))}>
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
          {!isAuto ? (
            <button type="button" className={`btn btn-ghost text-ice ${stacked ? "mt-2 self-start" : "hidden sm:inline-flex"}`} onClick={() => update({ nightDate: null })}>
              Tonight
            </button>
          ) : null}
          <span id="hdr-night-help" className="sr-only">
            The date is the evening the night starts. Before {NIGHT_ROLLOVER_HOUR}:00 local time the default is the previous evening.
          </span>
        </div>
      )}
    </>
  );
}
