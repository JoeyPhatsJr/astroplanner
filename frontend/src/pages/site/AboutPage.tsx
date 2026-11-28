import { Link } from "react-router-dom";
import { GALLERY, HERO_PHOTO } from "../../components/landing/content";
import { SOURCE_URL } from "../../components/site/links";
import { SitePageIntro } from "../../components/site/SitePageIntro";

/**
 * The developer's story, in their own words (assembled from their messages; keep it verbatim apart from line
 * breaks). The pictures are their own captures, captioned like the landing page: the object only, no scope,
 * exposure or date, and none of them is the Bubble Nebula night the story describes.
 */
export function AboutPage() {
  return (
    <div className="site-page">
      <SitePageIntro
        docTitle="About"
        eyebrow="About"
        title="Why I built AstroPlanner."
        lede="Andromeda’s light has been travelling for two and a half million years. I built AstroPlanner so it doesn’t land on a cloudy night."
      />

      <figure className="site-about-hero">
        <div className="landing-hero-photo">
          <img
            src={HERO_PHOTO.src1920}
            srcSet={`${HERO_PHOTO.src960} 960w, ${HERO_PHOTO.src1920} 1920w`}
            sizes="(max-width: 1160px) 100vw, 1080px"
            width={HERO_PHOTO.width}
            height={HERO_PHOTO.height}
            alt={HERO_PHOTO.alt}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <figcaption>
          <span className="font-semibold text-ink-2">{HERO_PHOTO.name}</span> {HERO_PHOTO.detail}. My own capture.
        </figcaption>
      </figure>

      <div className="site-doc">
        <h2 className="site-h2">One night, one picture</h2>
        <p>
          I put my Seestar S30 out, let it look at the Moon for a bit, then set it on the Bubble Nebula to run overnight. In the morning I
          had the raw frames and the Seestar’s own stack. I stacked the raws again in Siril, hoping for more detail and colour, because it
          sometimes turns out better when I choose the settings myself instead of letting the Seestar do it.
        </p>

        <h2 className="site-h2">One app for the whole night</h2>
        <p>
          AstroPlanner covers that whole night: whether tonight is worth setting up, what to point at and when, a record of what you shot,
          and a coach for processing it yourself in Siril.
        </p>

        <h2 className="site-h2">Watching a star change</h2>
        <p>
          Then I read about a star that got brighter, and I wanted to follow one myself. Variable Hunter is the start of that: four stars a
          Seestar can follow, with links to AAVSO, who keep the records.
        </p>

        <h2 className="site-h2">Who’s behind it</h2>
        <p>
          AstroPlanner is my own project, and part of where I’m headed: aerospace in college. The pictures on this site are my own
          captures.
        </p>
      </div>

      <ul className="site-about-gallery" aria-label="My captures">
        {GALLERY.map((p) => (
          <li key={p.src}>
            <figure className="m-0">
              <div className="landing-photo">
                <img
                  src={p.src}
                  alt={p.alt}
                  width={p.width}
                  height={p.height}
                  loading="lazy"
                  decoding="async"
                  style={{ objectPosition: p.focus }}
                />
              </div>
              <figcaption className="mt-2.5 text-sm font-semibold">
                {p.name}
                <span className="mt-0.5 block text-xs font-normal text-muted">{p.detail}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <div className="site-doc">
        <h2 className="site-h2">Built to be honest</h2>
        <ul className="site-limits site-about-honest">
          <li>
            Every number shows its work: <Link to="/how-it-works">How it works</Link>.
          </li>
          <li>
            It’s free and non-commercial, with no ads or tracking: <Link to="/privacy">Privacy</Link> and{" "}
            <Link to="/cookies">Cookies</Link>.
          </li>
          <li>
            The code is open on{" "}
            <a href={SOURCE_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
            .
          </li>
        </ul>
      </div>
    </div>
  );
}
