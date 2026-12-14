# Building custom 3D hubs, pavilions, and expo rooms

Both walk worlds generate their layout from `site/site.json`, `site/taxonomy.json`, and
`site/data/companies.json`. When you want a recognizable real-world landmark — a campus
headquarters, a custom district pavilion, or an indoor conference expo hall — you can author
it procedurally in headless Blender and drop the resulting `.glb` into `public/models/`.

This guide documents a repeatable pipeline for building lightweight, collision-safe custom
architecture that renders fast in WebGL.

## 1. Author from one shared floor plan

Keep dimensions, doorway coordinates, booth positions, and wall footprints in a **single
plan module** (Python or JSON) and emit two files from the same build step:

1. **`<building>.glb`** — the visual Three.js mesh (`public/models/`).
2. **`<building>.layout.json`** — semantic metadata consumed by the walker (spawn point,
   walkable floor polygons or obstacle boxes, doorway portals, signage anchors, and booth slots).

Deriving geometry and collision bounds from the same coordinates prevents invisible walls,
floating signs, and doorways that look open but block the walker.

## 2. Headless Blender workflow

Use Blender's Python API (`blender --background --python build_building.py`) so every
change is diffable in Git and reproducible in CI.

```bash
# Build the mesh and layout metadata
blender --background --python art/custom/build_hall.py -- --out public/models/hall.glb

# Render fast multi-angle QA stills before opening the browser
blender --background --python art/custom/build_hall.py -- --preview /tmp/hall-preview
```

Recommended conventions for Three.js / WebGL compatibility:

- **Scale & orientation:** `1 Blender unit = 1 meter`, `+Y` up in glTF export (`export_yup=True`),
  origin `(0, 0, 0)` centered on the ground floor so placement on the island terrain is trivial.
- **Mesh budget:** Aim for **< 15,000 triangles** per hero building or expo hall and **< 500 KB**
  per `.glb` (use glTF Draco or KTX2/WebP only if needed; flat-shaded or vertex-colored palettes
  usually compress under 150 KB with zero texture fetches).
- **Materials:** Prefer Principled BSDF with clean roughness/metallic values and subtle emissive
  accents for dark mode (`0.3–0.8` emissive strength on interior window panes or stage backdrops)
  so buildings glow warmly at night without needing extra point lights.
- **No overlapping coplanar faces:** Offset signage plates, window frames, and floor rugs by at
  least `0.02 m` from walls/floors to avoid WebGL z-fighting.

## 3. Fast visual QA with `--preview` Workbench stills

Checking geometry in the browser on every tweak is slow. Add a `--preview <dir>` flag to your
build script that switches Blender to the **Workbench** engine and renders 4–6 fixed camera angles
(exterior three-quarter, entrance elevation, top-down cutaway, and eye-level interior at `z = 1.6 m`)
in under 3 seconds. Inspecting the cutaway still immediately catches blocked aisles, clipping props,
and misaligned signage.

## 4. Automated reachability & clearance checks

For walkable interiors (such as an expo room with sponsor booths, stages, and columns), verify
walkability in code before exporting:

1. **Discretize the floor** on a `0.5 m` grid using the same obstacle boxes written to
   `<building>.layout.json`, inflated by the walker's collision radius (typically `0.45 m`).
2. **Flood-fill (BFS) from the entrance spawn cell.**
3. **Assert every point of interest** (every booth front, stage approach, and exit portal) is
   reachable from the entrance, and every doorway opening has at least `1.8 m` clear width.

Running this check inside the build script guarantees a layout tweak never traps the walker or
seals off a booth.

## 5. Integrating with the campus walk

The default campus world (`src/island/` and `art/`) builds its hub, district buildings, trees,
and landmarks from Python scripts in [`art/`](../art/README.md):

- Run `npm run art` to rebuild the campus kit from `art/`.
- Run `npm run art:walker` to rebuild the animated walker character.
- Inspect any model in isolation with `/?kit` during `npm run dev`.
- Switch between the Campus Island and Classic Village worlds at runtime with the **Campus | Classic**
  pill in Walk view, or by passing `?world=campus` or `?world=classic` in the URL.
