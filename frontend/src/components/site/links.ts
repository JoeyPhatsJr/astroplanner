/**
 * One source of truth for the site's links: the site header, its phone menu, the site footer, the app shell
 * footer and the route tests all read from here, so they can't drift apart.
 */
export interface SiteLink {
  /** An in-app route ("/privacy") or, for `external`, a full URL. */
  to: string;
  label: string;
  external?: boolean;
}

export const SOURCE_URL = "https://github.com/JoeyPhatsJr/astroplanner";

/** The app's sections. Tonight is not listed: the header's "See tonight’s sky" button already goes there. */
export const NAV_LINKS: SiteLink[] = [
  { to: "/explore", label: "Explore" },
  { to: "/astrolog", label: "AstroLog" },
  { to: "/variables", label: "Variable stars" },
];

export const ABOUT_LINK: SiteLink = { to: "/about", label: "About" };

/** Header row (desktop) and the phone Menu: the app's sections, then About. */
export const HEADER_LINKS: SiteLink[] = [...NAV_LINKS, ABOUT_LINK];

/** Footer columns, in order. Each becomes a labelled <nav> in both the site footer and the app shell footer. */
export const FOOTER_GROUPS: { label: string; links: SiteLink[] }[] = [
  { label: "App", links: [{ to: "/tonight", label: "See tonight’s sky" }, ...NAV_LINKS] },
  {
    label: "About",
    links: [
      ABOUT_LINK,
      { to: "/how-it-works", label: "How it works" },
      { to: "/credits", label: "Credits & data" },
      { to: SOURCE_URL, label: "Source on GitHub", external: true },
    ],
  },
  {
    label: "Legal",
    links: [
      { to: "/privacy", label: "Privacy" },
      { to: "/cookies", label: "Cookies" },
      { to: "/terms", label: "Terms" },
    ],
  },
];

/** Every in-app route the footer links to (for tests). */
export const FOOTER_ROUTES = FOOTER_GROUPS.flatMap((g) => g.links.filter((l) => !l.external).map((l) => l.to));
