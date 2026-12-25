# Wall Mosaic Studio

A standalone, offline browser app for designing **3D relief walls** — sculpted wood walls whose
pattern comes from the varying depth of each block or plywood strip.

![Wall Mosaic Studio Pattern editor showing Kyma flutes on a sculpted plywood contour wall](docs/screenshot.jpg)

*Pattern editor — Kyma Flutes on plywood contour strips.*

![Wall Mosaic Studio showing shallow folded origami blocks](docs/origami-blocks.jpg)

*Shallow folded blocks — a per-piece origami finish on a 4×4 post grid.*

## Run it

Open `index.html` in a modern browser (Chrome, Safari, Firefox, Edge). No build step, server, account
or internet connection is needed — Three.js and OrbitControls are bundled in `vendor/`.

## What it does

- **Two constructions**
  - **Blocks** — a wall of wooden posts, each cut to its own length, with rounded-pixel, straight,
    complex multi-bevel, pattern-aligned facet and **folded origami** finishes (alternating diagonal
    tent folds, peaks and shallow bowls).
  - **Plywood contour strips** — full-height plywood strips whose front edges are cut to a smooth
    continuous profile. Set plywood thickness and an optional **space between strips** so light or
    the wall face can show through.
- **Patterns** — waves, ripple, swirl, interference, bumps, hills, pyramid, diamond, gradient,
  checker, random and custom height maps. Depth range, number of levels, cycles, seed and direction
  are adjustable.
- **Pattern editor** — a dedicated layered editor with a live 2D depth preview. Stack fluted waves,
  waves, ripple, swirl, ridges, terraces, rolling hills and depth ramps; tune weight, blend mode,
  repeat, angle, sharpness (cliff steepness), flow/warp and phase per layer. Presets include
  **Kyma Flutes**, **Soft Ripple**, **Dunes**, **Sharp Ridges**, **Topo Steps** and **Origami
  Blocks**; the **Shallow folded blocks** style preset pairs folded facets with a low 0.75–3 in
  depth range for the modular folded-wood look.
- **Openings** — doors, windows, outlets, switches, air-conditioning units and custom rectangles can
  be dragged on the wall; they cut gaps in strips or remove/cap posts. Clearance and max cut depth
  are configurable.
- **Finishes** — natural wood tones by depth or a plain single tone.
- **Exports**
  - **STL** — watertight mesh for 3D printing or further CAD.
  - **DXF** (plywood strips) — one file per plywood sheet, in millimetres, with profiles
    automatically nested side by side and short parts stacked end-to-end with kerf.
  - **1:1 print templates** — tiled, letter-landscape pages for tracing profiles on paper.
  - **Engineering drafting sheet SVG** — A3/A4 with border, zone ticks, title block, notes and
    selectable front elevation, horizontal section, vertical section, schedule and sheet-nesting
    thumbnails.
  - **CSV** — cut list, stock/nesting plan and piece list.
  - **Save/load setup JSON**.

## Tips

- Small bevel widths (0.4–0.6 in) in **Rounded pixels** mode give flat-topped blocks with soft
  rounded edges; larger widths pillow each block into a dome.
- In **Plywood contour strips** mode, leave **Space between strips** at 0 for a continuous carved
  surface, or set e.g. 3/4 in for a slatted wall that lets light pass through.
- For dense fluted surfaces (Kyma style), **Plywood contour strips** resolves the ribs much more
  cleanly than a 4×4 post grid; use **Blocks** for per-piece looks such as *Shallow folded blocks*.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell and controls |
| `style.css` | Styling |
| `app.js` | State, model generation, 3D scene, SVG/STL/DXF/CSV/template exports |
| `vendor/three.min.js`, `vendor/OrbitControls.js` | Bundled Three.js r128 + OrbitControls (MIT) |

## Scripting hook

The page exposes `window.WallMosaicStudio` for automated checks: `state`, `model()`, `sheetSvg()`,
`stl()`, `dxfFiles()`, `templatesHtml()`, `csv()`, `redraw()`.
