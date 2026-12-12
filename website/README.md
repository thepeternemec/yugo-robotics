# Yugo Robotics website and pitch

- Public website: https://yugo-robotics.vercel.app/
- The pitch is unlisted, noindexed, and not linked from the landing.

This directory contains the production website, the eleven-slide browser pitch,
self-hosted fonts, original SVG diagrams, and a real-time 3D factory workcell. It is a static site: no build step,
package installation, application server, database, or API keys are required.

The pitch is a designed deck, not a text outline: `pitch/pitch-deck.css` gives it
a black vision slide, white story slides with blue-sky product panels, an
illustrated benchmark, a three-stage factory flow, a dark three-panel product
scene, use-case illustrations, a visual roadmap, and a blue-sky closing slide.

The landing page borrows the public composio.dev information architecture and
direct, benefit-led copy style: a blue announcement bar, a black animated hero,
a white content canvas with blue-sky framed product panels, a six-step workflow
demo, a cell-integration strip, three proof cards, a shared workflow panel, a
readable-policy build section, a factory architecture, a governance grid, a
long FAQ, a closing pilot CTA, and a multi-column footer. No Composio copy,
branding, logos, screenshots, or other assets are used. The Yugo positioning,
validation stage, and all claims remain Yugo-specific. The pitch is not linked
from the landing and is disallowed in robots.txt.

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

The pilot brief form creates a local text download. It does not submit inquiries
or send data to a backend. The pitch's `noindex` metadata is not access control.

The 4.3× motion-time result versus a VLA baseline is user-supplied and scoped to
one simulated task. It is not attributed to Apple and has not been independently
reproduced in this website project. Fully on-premises policy processing is the
user-specified Yugo product positioning. This website does not implement a
robot runtime or verify its capabilities.

The landing page must not invent customers, logos, funding, certifications,
robot-brand compatibility, pilot durations, or telemetry. The shared-workflow
panel is labelled as proposed, the permission panel as an illustrative policy
boundary, and the governance grid as proposed pilot controls. The six-step
workflow is a product concept, not a shipped console. The 3D scene remains
labelled illustrative, not footage of the 4.3× result. The pilot brief downloads
locally and is not submitted.

The research source and its Apple attribution remain at the repository root.
The website's self-hosted fonts include their SIL Open Font License
notices in `assets/`. The robot and workcell SVG illustrations are original
Yugo website assets; no Odin demonstration footage or credentials are reused.

## Design system

The shared specification is [DESIGN.md](../DESIGN.md), based on the Composio
design from getdesign.md: a black hero, electric-blue accents, compact buttons,
and a white post-hero canvas with blue-sky frames. Yugo retains Helvetica and
its 3D workcell; the pitch keeps the darker Composio treatment.
`composio-tokens.css` contains the exported reference tokens; `design-tokens.css`
maps them to existing components, and `composio.css` applies the dark shared
theme used by the pitch. `light.css` applies the landing-only white content
theme and blue-sky frames; the landing hero remains black. `styles.css` defines
shared components and the browser pitch; `landing.css` defines the landing layout.
Helvetica Neue / Helvetica uses installed system fonts, with Arial and sans-serif
fallbacks. Code samples use the system monospace font.
The wordmark remains YUGO ROBOTICS on one line. Artwork uses authored neutral
fills and strokes, with no global grayscale filter.

`story.css` and `story.js` style and enhance the added content sections,
including the six-step workflow, integration cards, the feature split with a
blue-sky policy window, the dark connected build scene, shared workflow panel,
on-premises boundary, governance grid, final CTA, and footer. `light.css`
switches the landing content to white sections with blue-sky frames while
keeping the black hero and the dark pitch separate. `pitch/pitch-deck.css`
applies the same visual language to the eleven-slide deck; the pitch keeps its
navigation, speaker notes, overview, fullscreen, and print controls.
`hero-signal.js` paints an original blue/green pixel-ribbon hero animation and
rotates the highlighted phrase; it pauses offscreen and respects reduced motion.
`motion.css` and `motion.js` provide section entrances. Both the landing hero
and pitch opening use the shared `factory-3d.js` workcell and `factory-3d.css`;
`pitch/workcell.css` fits it to the presentation stage:

- Two original industrial manipulators with beveled cast housings, concentric
  joints, fasteners, cable conduits, and a parallel gripper.
- A roller conveyor, drilled fixture table, local control cabinet, and rear guard.
- Inverse-kinematic pick/place choreography with wrist orientation compensation.
  The illustrative cycle runs in 2.4 seconds (5× the original animation speed).
  The final inventory crossfade intentionally resets this illustrative loop.
- Physically based silver/graphite materials, locally generated environment
  reflections, and soft shadows. No robot brand or hardware compatibility implied.
- Pointer drag and arrow-key rotation, Home to reset the view, and a compact pause control.
- Minimal unframed presentation without labels, task panels, or stage indicators.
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
section canvas and blue-sky frames, the feature accordion, the dark build scene,
policy copy, the six workflow steps, keyboard navigation, 3D controls, responsive
widths, mobile navigation, reduced motion, the no-JavaScript navigation fallback,
and the static workcell fallback. The pitch suite checks all eleven slides,
slide fit at 1440×900, the overview, speaker notes, the 3D control, responsive
widths, and the mobile slide.

`PLAYWRIGHT_PATH` and `CHROMIUM_PATH` can be omitted when the package and its
matching browser are available normally. `ARTIFACTS_DIR` selects screenshot
output. `UPDATE_FACTORY_POSTER=1` deliberately regenerates the fallback PNG
from the reduced-motion desktop view. `SITE_URL` targets a deployed site instead
of the test's temporary local server; do not combine it with poster regeneration.

The shared renderer uses an alpha canvas and a transparent shadow-catching ground
so the larger model blends into the page. The rear robot has a socket driver
and an illustrative approach, bolt-tightening, and retract cycle on the part placed by the first robot. The rear arm waits until placement and
primary-arm clearance before approaching the shared fixture.

`typography.css` applies Helvetica Neue / Helvetica with Arial and generic sans-serif
fallbacks. It uses installed system fonts, with larger headings and body copy on
both landing and pitch; no licensed Helvetica font files are redistributed.
