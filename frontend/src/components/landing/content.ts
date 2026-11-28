/**
 * Landing page copy and pictures, kept as data so every claim is reviewable in one place.
 *
 * Accuracy rules (CLAUDE.md): every sentence describes shipped behaviour, and every time below comes from
 * the saved example night the screenshots show (Philadelphia, PA, night of Tue 10 Nov 2026: sunset 16:48,
 * astronomical darkness from 18:21, sunrise 06:41). None of it is presented as live data. The AstroLog and
 * processing screenshots show the developer's own Bubble and Dumbbell nights (11 Sept 2026), imported into a
 * scratch copy of the app; their final pictures are the Seestar's own Bubble stack and the developer's M27 photo.
 */

export const EXAMPLE_NIGHT_LABEL = "Times from an example night in Philadelphia, 10 Nov";

/** Twilight band shown behind the page while a chapter is in view (theme tokens, so night vision turns them red). */
export type Sky = "civil" | "nautical" | "astronomical" | "dark";

export interface Chapter {
  id: string;
  /** Clock face: a local time from the example night, or a word once the night is over. */
  time: string;
  moment: string;
  title: string;
  body: string;
  shot: { src: string; alt: string };
  link?: { to: string; label: string };
  sky: Sky;
  /** How far through the story this chapter is, 0–100, for the progress line. */
  progress: number;
}

export const CHAPTERS: Chapter[] = [
  {
    id: "tonight",
    time: "16:48",
    moment: "Sunset",
    title: "Know if tonight is worth it.",
    body: "Clouds, rain, the Moon and real darkness for your exact spot, each one shown and each one labelled forecast or calculated. No mystery score.",
    shot: {
      src: "/landing/tonight-desktop.jpg",
      alt: "The Tonight screen: a heuristic score for the best two hours, an hour-by-hour strip from sunset to sunrise marking the forecast-clear stretch, and the night’s cloud, rain, Moon and darkness.",
    },
    // One label per destination across the page: every way into Tonight reads "See tonight’s sky".
    link: { to: "/tonight", label: "See tonight’s sky" },
    sky: "civil",
    progress: 8,
  },
  {
    id: "targets",
    time: "18:21",
    moment: "Astronomical darkness",
    title: "Know what to point at, and when.",
    body: "58 deep-sky targets ranked for your sky tonight, with the hours each is high enough to shoot and how it fits the Seestar S30’s field.",
    shot: {
      src: "/landing/target-detail-desktop.jpg",
      alt: "Explore with the Orion Nebula open: how it fits the Seestar’s field, its best window, its altitude through the night, and rise and set times.",
    },
    link: { to: "/explore", label: "Browse targets" },
    sky: "astronomical",
    progress: 30,
  },
  {
    id: "astrolog",
    time: "06:41",
    moment: "Sunrise, pack up",
    title: "Every night, remembered.",
    body: "Drop in the Seestar’s folder. AstroLog reads the file headers, not your pictures, and files the night under each target you shot.",
    shot: {
      src: "/landing/astrolog-library-desktop.jpg",
      alt: "The AstroLog library: one tile per target with its picture and time captured.",
    },
    link: { to: "/astrolog", label: "Open AstroLog" },
    sky: "dark",
    progress: 62,
  },
  {
    id: "processing",
    time: "Later",
    moment: "At your desk",
    title: "Learn to process it yourself.",
    body: "A ten-step coach for Siril, written for your exact files, that ends with your stack beside the Seestar’s own, measured the same way.",
    shot: {
      src: "/landing/processing-compare-desktop.jpg",
      alt: "The processing coach on its last step for a Bubble Nebula night: the Siril stack shown with the same preview stretch, and a place to add the Seestar’s own stack beside it.",
    },
    sky: "astronomical",
    progress: 84,
  },
  {
    id: "variables",
    time: "Next",
    moment: "Your next clear night",
    title: "Then watch a star change.",
    body: "Four curated variable stars a Seestar can follow, with tonight’s window for each and links to AAVSO’s records.",
    shot: {
      src: "/landing/variable-hunter-star-desktop.jpg",
      alt: "A Variable Hunter star page for SS Cygni with its brightness range, tonight’s window and missions.",
    },
    link: { to: "/variables", label: "Meet the stars" },
    sky: "nautical",
    progress: 100,
  },
];

export interface Photo {
  src: string;
  alt: string;
  name: string;
  detail: string;
  /** Where to centre the crop in a portrait tile. */
  focus: string;
  /** The file's intrinsic size, so the browser reserves the box before the picture loads. */
  width: number;
  height: number;
}

/** The developer's own captures. Captions name the object only: no scope, exposure or date is claimed. */
export const HERO_PHOTO = {
  src960: "/landing/m31-960.jpg",
  src1920: "/landing/m31-1920.jpg",
  width: 1920,
  height: 1080,
  alt: "The Andromeda Galaxy, a bright tilted spiral, with its two small companion galaxies.",
  name: "Andromeda Galaxy (M31)",
  detail: "with its companions M32 and M110",
};

export const GALLERY: Photo[] = [
  { src: "/landing/eagle.jpg", alt: "The Eagle Nebula, a red cloud of gas with dark pillars at its centre.", name: "Eagle Nebula", detail: "M16 · Serpens", focus: "55% 62%", width: 720, height: 1159 },
  { src: "/landing/veil.jpg", alt: "The Eastern Veil Nebula, a long curved thread of red and teal gas.", name: "Eastern Veil Nebula", detail: "NGC 6992 · Cygnus", focus: "62% 58%", width: 720, height: 1163 },
  { src: "/landing/dumbbell.jpg", alt: "The Dumbbell Nebula, a blue-green glowing cloud with red edges.", name: "Dumbbell Nebula", detail: "M27 · Vulpecula", focus: "50% 50%", width: 720, height: 878 },
  { src: "/landing/ngc7000.jpg", alt: "The North America Nebula region, faint red clouds across a dense star field.", name: "North America Nebula", detail: "NGC 7000 · Cygnus, a mosaic", focus: "60% 55%", width: 720, height: 1280 },
];
