import { Link } from "react-router-dom";
import { Logo } from "../layout/Logo";
import { FOOTER_GROUPS, type SiteLink } from "./links";

const extClass = "whitespace-nowrap underline decoration-line underline-offset-2 hover:text-ink";

/** One footer link: a router link for app routes, a new-tab anchor for outside sites. */
function FooterLink({ link, className }: { link: SiteLink; className: string }) {
  if (link.external) {
    return (
      <a className={className} href={link.to} target="_blank" rel="noreferrer">
        {link.label}
      </a>
    );
  }
  return (
    <Link to={link.to} className={className}>
      {link.label}
    </Link>
  );
}

/** The footer's home link: the logo mark and wordmark, named by the wordmark. */
function FooterBrand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className={`landing-press inline-flex min-h-11 items-center self-start text-ink md:min-h-0 ${compact ? "gap-2" : "gap-2.5"}`}
    >
      <Logo className={compact ? "size-6" : "size-7"} />
      <span className={`font-semibold ${compact ? "text-sm" : "text-lg"}`}>AstroPlanner</span>
    </Link>
  );
}

/** Sources and licences that must travel with the data, wherever forecasts or targets are shown. */
function Attribution() {
  return (
    <p className="m-0 leading-relaxed">
      Targets from{" "}
      <a className={extClass} href="https://github.com/mattiaverga/OpenNGC" target="_blank" rel="noreferrer">
        OpenNGC
      </a>{" "}
      (CC BY-SA 4.0). Weather from{" "}
      <a className={extClass} href="https://open-meteo.com/" target="_blank" rel="noreferrer">
        Open-Meteo
      </a>{" "}
      (CC BY 4.0, non-commercial). Positions computed with Astropy. Scores are heuristic planning estimates.
    </p>
  );
}

const COPYRIGHT = "© 2026 AstroPlanner · Free, non-commercial";

/**
 * Footer shared by the homescreen and the site pages: the logo and tagline, then App, About and Legal columns,
 * then the data credits. Phones: two columns, every link at least 44 px tall.
 */
export function SiteFooter() {
  return (
    <footer className="mx-auto mt-28 w-full max-w-[1160px] border-t border-line-soft px-4 pt-10 pb-16 text-sm text-muted sm:px-10">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[1.5fr_1fr_1fr_0.8fr]">
        <div className="col-span-2 flex flex-col md:col-span-1">
          <FooterBrand />
          <p className="mt-2 mb-0 max-w-[30ch] leading-relaxed md:mt-3">Plan the night, keep the record, learn to process. Free, for personal use.</p>
        </div>
        {FOOTER_GROUPS.map((g) => (
          <nav key={g.label} aria-label={g.label}>
            <h2 className="m-0 mb-1 text-xs font-semibold tracking-wide text-ink-2 uppercase md:mb-3">{g.label}</h2>
            <ul className="m-0 flex list-none flex-col p-0 md:gap-2.5">
              {g.links.map((l) => (
                <li key={l.to}>
                  <FooterLink link={l} className="landing-press inline-flex min-h-11 items-center hover:text-ink md:min-h-0" />
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mt-10 flex flex-col gap-3 border-t border-line-soft pt-6 text-xs">
        <Attribution />
        <p className="m-0">{COPYRIGHT}</p>
      </div>
    </footer>
  );
}

/**
 * The app shell's footer: the same links, compact so it doesn't compete with the planner. Each group is one
 * row (label, then its links). On phones the bottom padding clears the fixed tab bar and the home indicator.
 */
export function AppFooter() {
  return (
    <footer className="app-footer border-t border-line-soft px-4 pt-5 text-xs text-muted md:px-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:gap-12">
        <FooterBrand compact />
        <div className="flex flex-col gap-1 md:gap-2">
          {FOOTER_GROUPS.map((g) => (
            <nav key={g.label} aria-label={g.label} className="flex items-baseline gap-3">
              <h2 className="m-0 w-12 shrink-0 text-xs font-semibold text-ink-2">{g.label}</h2>
              <ul className="m-0 flex list-none flex-wrap gap-x-4 p-0 md:gap-y-1">
                {g.links.map((l) => (
                  <li key={l.to}>
                    <FooterLink link={l} className="landing-press inline-flex min-h-11 items-center hover:text-ink md:min-h-0" />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-1.5 border-t border-line-soft pt-4">
        <Attribution />
        <p className="m-0">{COPYRIGHT}</p>
      </div>
    </footer>
  );
}
