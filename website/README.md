# Yugo Robotics website and pitch

- Public website: https://yugo-robotics.vercel.app/
- The pitch is unlisted, noindexed, and not linked from the landing.

This directory contains the production website, the eleven-slide browser pitch,
self-hosted fonts, original SVG diagrams, and a real-time 3D factory workcell. It is a static site: no build step,
package installation, application server, database, or API keys are required.

The eleven-slide pitch uses the landing page’s Geist Sans and JetBrains Mono
fonts, geometric wordmark, light icon outlines and blue gradients. Its opening
shares the landing’s scan-line animation and interactive workcell. White story
slides include a motion-time benchmark, factory policy flow, readable policy
example and the same three industrial task illustrations. A blue-gradient
closing slide invites a deployment discussion.

The landing page follows the layout and motion of [Composio](https://composio.dev).
The hero pairs a rotating task headline with a benchmark announcement. One row
links to use cases and equipment. The first white section pairs a six-step
workflow with the interactive workcell. Three original isometric illustrations
show the candidate pilot tasks. The copy, brand, artwork and examples are Yugo’s.
The landing leads with deploying Yugo on existing robots. Research attribution
and the AMP1 background are on the separate /technology page, linked from the
navigation and footer. The deployment form prepares an email in the visitor’s email app, with a local
brief download also available. The 4.3× motion-time result remains scoped to one simulated task.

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
The landing page follows the live reference with locally served Geist Sans for
headings and body text and JetBrains Mono for navigation, buttons and code.

- `landing.css` covers the page foundation, header, navigation and hero.
- `hero-signal.js` draws the edge lighting, rotates the tasks and pauses offscreen
  or when the visitor prefers reduced motion.
- `site.js` handles shared navigation, search and the deployment form.
- `app.js` handles the landing page’s six-step demo.
- `story.css` styles the workflow, equipment grid, sample tasks and policy examples.
  `story.js` handles the policy tabs, copy control and halftone footer.
- `light.css` covers the FAQ, closing section, footer, brief dialog and narrow layouts.

The landing demo and pitch opening share `factory-3d.js` and `factory-3d.css`.
The pitch loads the landing foundation in `landing.css` and uses
`pitch/pitch-deck.css` for slide layouts, controls, transitions and printing.
`pitch/workcell.css` fits the shared workcell to the presentation stage.
The shared `hero-signal.js` pauses hidden canvases and respects reduced motion.
Presentation controls switch between the dark opening and white story slides.
Without JavaScript, the deck displays every slide in sequence. Printing includes
all eleven slides and uses the workcell’s static fallback.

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

The landing suite checks the animated hero canvas and rotating phrase, the white
section canvas and blue-sky frames, the feature accordion, the illustrated task cards,
policy copy, the six workflow steps, keyboard navigation, 3D controls, responsive
widths, mobile navigation, reduced motion, the no-JavaScript navigation fallback,
the static workcell fallback and the halftone wordmark. The pitch suite checks all eleven slides,
slide fit at 1440×900, the overview, speaker notes, the 3D control, responsive
widths, and mobile layouts, shared fonts and icons, reduced motion, hero lighting and print visibility.

`PLAYWRIGHT_PATH` and `CHROMIUM_PATH` can be omitted when the package and its
matching browser are available normally. `ARTIFACTS_DIR` selects screenshot
output. `UPDATE_FACTORY_POSTER=1` deliberately regenerates the fallback PNG
from the reduced-motion desktop view. `SITE_URL` targets a deployed site instead
of the test's temporary local server; do not combine it with poster regeneration.

The shared renderer uses an alpha canvas and a transparent shadow-catching ground
so the larger model blends into the page. The rear robot has a socket driver
and an illustrative approach, bolt-tightening, and retract cycle on the part placed by the first robot. The rear arm waits until placement and
primary-arm clearance before approaching the shared fixture.


## Shared site navigation

The homepage and Technology page use the same header, announcement, footer and
deployment dialog. Their source HTML lives in `website-source/partials/` at the
repository root. Edit a shared partial, then run `python3 scripts/sync-site-chrome.py`
from the repository root to update both static pages. The rendered HTML is
committed so navigation remains available without a client-side fetch.

`site.js` provides the shared dropdowns, search, mobile menu and deployment
contact form. The Technology page retains its own diagrams and code example.
