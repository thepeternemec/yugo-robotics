# Yugo Robotics website and pitch

- Public website: https://yugorobotics.com/
- The pitch is unlisted, noindexed, and not linked from the landing.

The browser pitch has ten business slides and seven optional appendix slides.
The main deck covers the buyer, changeover costs, proposed subscription, sales
strategy, pilot, team and raise. The technical demos are in the appendix.
The cover and the dual-arm simulation share a single 3D workcell. The market
slide links to the International Federation of Robotics report behind the
installed-base comparison.

Use the arrow keys to present. The main presentation stops at the pre-seed
ask. Choose Appendix to open the supporting material or use Slides to jump
directly to a topic. The closing slide is accessible at `/pitch#ask`.
Print or save as PDF to export just the ten main slides.

The homepage pairs the dual-arm simulation with the example Python in
`precision.py`. The desktop buttons in `motion-trace.js` use the existing
editor timeline. Phones show the active instruction above the arms. Technology
adds two example instructions to the editable pose controls. Both pages let
visitors change an inspection rule, compare production cells and explore
local execution, rollout and the cost of a changeover.

The inspection demo is shared with Technology, the pitch appendix, About us,
Partners, Benchmarks, Blog and the article. The five editorial pages also
include an illustrative weekly downtime comparison.

The pitch remains unlisted and disallowed in robots.txt.

## Run locally

From the repository root:

```sh
python3 -m http.server 4173 --directory website
```

Open http://localhost:4173/ and http://localhost:4173/pitch/.
The pitch supports keyboard navigation, slide selection, speaker notes,
fullscreen presentation, and printing to PDF.

## Deploy

The existing Vercel project is `yugo-robotics` in the `peter-ee6e` team.
Use these project settings:

- Git repository: `thepeternemec/yugo-robotics`
- Production branch: `main`
- Root directory: `website`
- Framework: Other
- Build command: none
- Install command: none
- Output directory: `.`

`vercel.json` in this directory configures clean URLs and response headers.
The root directory keeps the research source, scripts, and assets outside the
public website. Never deploy the repository root as the static output.

For an intentional CLI deployment, first link this directory to that existing
project and inspect the resolved team and project, then deploy:

```sh
cd website
npx vercel link --yes --scope peter-ee6e --project yugo-robotics
npx vercel project inspect --non-interactive --scope peter-ee6e
npx vercel deploy --prod --yes --scope peter-ee6e
```

Do not commit `.vercel/` or `.env*` files created by the CLI.

## Content and data

Pricing is a custom subscription per robot, covering task training and agreed
working hours. Fixed rates, a billing period, and overage terms are not published.
The technology page and technology slide attribute the external 96/100
AA-Robotics v0.1 score to Artificial Analysis and separate Astra-assisted training
from on-premises production execution.

The deployment form prepares an email to contact@yugorobotics.com in the visitor’s
email app. The visitor sends the draft. A local brief download is also available.
The static site does not send mail through a backend. The pitch's `noindex` metadata is not access control.

The 4.3× motion-time result versus a VLA baseline is user-supplied and scoped to
one simulated task. It is not attributed to Apple and has not been independently
reproduced in this website project. Fully on-premises policy processing is the
user-specified Yugo product positioning. This website does not implement a
robot runtime or verify its capabilities.

The capability strip describes industrial tasks and equipment. It makes no
customer or compatibility claims. The policy panels and workcell illustrate the
proposed product. The animation does not reproduce the benchmark.

The research source and its Apple attribution remain at the repository root.
The website's self-hosted fonts include their SIL Open Font License
notices in `assets/`. The robot and workcell SVG illustrations are original
Yugo website assets; no Odin demonstration footage or credentials are reused.

## Design system

The [shared design specification](../DESIGN.md) came from getdesign.md.
Geist Sans and JetBrains Mono are served locally.

- `landing.css` covers the page foundation, header, navigation and hero.
- `home-motion.css` keeps the hero in the document flow and limits scroll
  animations to section entrances. `jobs.js` loads the selected task view.
- `site.js` handles navigation, bookmarks and inquiries. `planner.js` powers
  the weekly downtime example and optional estimates in the two forms.
- `story.js` handles section reveals and the halftone footer.

The landing demo and pitch opening share `factory-3d.js` and `factory-3d.css`.
The pitch loads the landing foundation in `landing.css` and uses
`pitch/pitch-deck.css` for slide layouts, controls, transitions and printing.
`pitch/workcell.css` fits the shared workcell to the presentation stage.
The shared `hero-signal.js` pauses hidden canvases and respects reduced motion.
Presentation controls switch between the dark opening and white story slides.
Without JavaScript, the deck displays every slide in sequence. The print layout uses still images for the workcell.

- Two original industrial manipulators with beveled cast housings, concentric
  joints, fasteners, cable conduits, and a parallel gripper.
- A roller conveyor, drilled fixture table, local control cabinet, and rear guard.
- Inverse-kinematic pick/place choreography with wrist orientation compensation.
  The illustrative cycle runs in 2.4 seconds (5× the original animation speed).
  The final inventory crossfade intentionally resets this illustrative loop.
- Physically based silver/graphite materials, locally generated environment
  reflections, and soft shadows. No robot brand or hardware compatibility implied.
- Pointer drag and arrow-key rotation, Home to reset the view, and a compact pause control.
- A white workcell viewport inside the landing demo and the pitch opening.
- Offscreen, background-tab, print, and reduced-motion suspension. Reduced motion
  renders a still view; explicit camera interaction remains available.
- Instanced static hardware, capped pixel ratio/shadows, and a 30fps mobile cap.
- An original rendered PNG fallback for no JavaScript, unavailable WebGL, failed
  module loading, context loss, and print. Environment lighting is rebuilt after
  WebGL context restoration.

Three.js r170 is vendored in `assets/three.module.min.js` under its included
`Three.js-LICENSE.txt` (MIT). No CDN, external textures, runtime network services,
or model downloads are used. The workcell is a visualization, not a validated
robot simulation, live telemetry, or footage of the 4.3× benchmark.

## Browser regression checks

From the repository root, with Playwright installed outside the production site:

```sh
PLAYWRIGHT_PATH=/absolute/path/to/playwright \
CHROMIUM_PATH=/absolute/path/to/chromium \
node tests/website-factory.cjs

PLAYWRIGHT_PATH=/absolute/path/to/playwright \
CHROMIUM_PATH=/absolute/path/to/chromium \
node tests/website-landing.cjs

PLAYWRIGHT_PATH=/absolute/path/to/playwright \
CHROMIUM_PATH=/absolute/path/to/chromium \
node tests/website-pitch.cjs
```

The landing suite checks the hero controls, job selection, pilot form,
responsive navigation, reduced motion and the interactive changeover demo.
`website-scroll.cjs` checks natural scrolling, section links and task selection.
`website-constrained.cjs` checks embedded browsers and low-bandwidth fallbacks.
The pitch suite checks navigation, slide fit, speaker notes, motion controls
and print visibility.

`PLAYWRIGHT_PATH` and `CHROMIUM_PATH` can be omitted when the package and its
matching browser are available normally. `ARTIFACTS_DIR` selects screenshot
output. `UPDATE_FACTORY_POSTER=1` deliberately regenerates the fallback PNG
from the reduced-motion desktop view. `SITE_URL` targets a deployed site instead
of the test's temporary local server; do not combine it with poster regeneration.

## Shared site navigation

Edit the shared HTML in `website-source/partials/`, then run
`python3 scripts/sync-site-chrome.py` from the repository root. Commit the
rendered HTML alongside the partials so visitors can navigate without JavaScript.
The homepage, Technology page and pitch share the on-site evaluation in
`pilot-review.html`. Use `--planner-only` to refresh those evaluations and the
weekly downtime examples from `changeover-planner.html`.
