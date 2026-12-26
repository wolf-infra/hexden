# HexDen: context for Claude sessions

**Prints on your bed. Runs your lab.** A parametric 3D-printable rack for mini PCs (HP / Lenovo /
Dell minis, NUCs), an 8-port switch and a keystone patch panel, sized for ordinary 210 mm beds,
plus an in-browser configurator and a status light (HexDen Light). Split out of
[homelab-k3s-template](https://github.com/wolf-infra/homelab-k3s-template) on 2026-12-21 with
history; renamed from printable-mini-rack the same day (GitHub redirects the old URL).

## Layout

| Path | What |
|---|---|
| `hardware/3d-prints/` | OpenSCAD model: `rack-lib.scad` (all geometry + asserts), `rack-frame.scad` (parts), `fit-check.scad` (collision checks), `check.sh` (renders every part + runs every fit check) |
| `site/` | The live configurator (vanilla JS, three.js, OpenSCAD WASM in a worker), deployed by `pages.yml` to https://wolf-infra.github.io/hexden/ |
| `web/` | The Angular rewrite (PR #4, branch `feat/web-angular`), not live yet |
| `hardware/rack-led/` | HexDen Light firmware (TinyGo, RP2040) + controller (Go, sources: kubernetes / ping / http), PR #5 |

## Commands

- Model checks: `cd hardware/3d-prints && ./check.sh quick` (fit checks) or `./check.sh` (every part
  too). Uses `openscad` from PATH or the `openscad/openscad:trixie` Docker image (start Docker
  Desktop first). CI uses Ubuntu's old OpenSCAD 2021: watch for its quirks (an empty range like
  `[8 : 7]` runs backwards there).
- Site ↔ model options must match: `python3 site/check-params.py` (and `web/scripts/check-params.py`).
- Angular app: `cd web && bun install && bun start` (http://localhost:4200), `bun run lint`,
  `bun run test:ci`, `bun run test:e2e`, `bun run build`. The 3D preview needs LiberationSans-Bold
  locally (`brew install --cask font-liberation`).

## Decisions already made (don't relitigate)

- Steel hardware only: M6×12 button head (ISO 7380) + square nuts DIN 557 in printed cassettes;
  2 screws per faceplate by default. Hex nuts are an option (PR #2), square stays the default.
- Narrow width is the default (192 mm opening, any 210 mm bed); custom width; EIA 10-inch (PR #1).
- Hex vents with a graded dimple ring by default (flute is an option); flush frame joints and
  caps; chamfer only outer frame edges (check a corner close-up after frame changes); press-in
  feet; rear covers flush with the frame; magnetic side panels (6×2 or 5×2 mm magnets).
- Configurator UX: the stack (one device per U) is the main view; editing per device in a right
  panel; front/middle/back per U; drag and drop between U; device picker dialog with categories;
  issues with one-click fixes; undo/redo; share links (`?c=`) must keep working across versions.
- Angular: built from the owner's template https://github.com/wolf-361/angular-21-standalone-template
  (feature-first, standalone, signals, Material 3 tokens, Vitest, Playwright, bun). PR #4 removed
  the template's auth/http parts; PR #8 (stacked on #4) restructures `web/` to the owner's
  portfolio (https://github.com/wolf-361/portfolio): `core/` + `shared/` + `features/<name>/{models,
  services,components,pages}`, smart pages / dumb components, signals in services, adapters behind
  InjectionTokens, layers enforced by eslint-plugin-boundaries (rules in `web/ARCHITECTURE.md`).
  Switching Pages from `site/` to `web/` is described in PR #4, not done. Shared UI should come
  from Studio Drave's library `@studiodrave/ui` (private repo studiodrave/angular-ui) once published.
- Visual identity: "Datum × Tally" was the earlier pick, but **the owner may drop it**: don't tie
  the brand or new UI to it without asking. Logo idea: a hexagon with a "den mouth" notch.
- Phone layout, start card, 3D drag/drop, faceplate wizard come after the Angular port
  (`site/ROADMAP.md`).

## Open PRs (2026-12-21)

- #1 EIA 10-inch (drops the cassette's inner rail at that width; cassette is one-way: a keying
  feature is still to add). #2 hex nuts. **#1 and #2 both edit the cassette code**: the second to
  merge needs a rebase.
- #7 combines #1 + #2 with a cassette key and permanent fit checks: merge #7, close #1 and #2.
- #4 Angular `web/`, #8 its portfolio-style restructure (stacked on #4). #5 HexDen Light moved here + ping/http sources (after merge: make the ghcr.io
  `rack-led-controller` package public). #6 the HexDen name + this file.

## Research and reviews

- `docs/research/printableracks-r3.md`: PrintableRacks (R3) vs HexDen, top missing features.
- `docs/research/engineering-review-2026-12-21.md`: mechanical/print/thermal review, top 10 fixes,
  go/no-go for the owner's 6U build.

## Working rules

- Don't push or merge without the owner asking; branch from `main`, conventional commits
  (commitlint: header ≤ 100 chars), one PR per change; commit settled milestones, not every step.
- No personal data (names, domains, addresses, IPs) in this public repo.
- The owner writes in English and French; replies in English unless asked.
