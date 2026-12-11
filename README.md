# Seashell-Inspired Grain Structure Workbench

**Repaired source: [douhu777/seashell-inspired-grain-structure-workbench](https://github.com/douhu777/seashell-inspired-grain-structure-workbench)**

Design layered hexagonal grain structures inspired by seashell microstructures. Set grain orientations and layer offsets, inspect the deposited strands in 3D, and export the mesh, data, or printer toolpaths. The workbench runs entirely in the browser.

## Quick start

1. Under **Geometry**, set the specimen length, width, and hexagon edge length in millimeters. The angle controls offer 30°, 60°, 90°, 150°, and a custom angle with both a slider and numeric input from 0° to 180°.
2. Choose a programming mode and set **Total layers** at the top left of the preview.
3. Under **Layer Stacking**, choose a repeating αβγ or ααα preset. For a custom sequence, choose whether to specify each layer or repeat a cycle.
4. Drag to rotate, scroll to zoom, or right-drag to pan. On a touchscreen, drag with one finger to rotate, pinch to zoom, and drag with two fingers to pan. **Reset** restores the default view.
5. Choose **Export** to download the project settings, geometry, or toolpaths.

## Programming modes

| Mode | What you edit |
| --- | --- |
| **Point Programming** | **In-layer Layout** lists the three positions for each numbered layer. **Repeated units** tiles that layer's unit vertically and along both diagonals. **Custom** provides individual grain edits. |
| **Line Programming** | In **Geometry**, choose one or two distinct directions from 0°, 60°, 90°, and 120°. Each family supports a cycle of line angles or individual line edits. Enable Selection guides to inspect the selected direction. |
| **Face Programming** | Each grain on an XY layer shares one angle; repeated layer angles are allowed. Layer stacking controls physical offsets along Z independently. |

Select a position in the diagram or click the specimen to edit its grain. Selection guides are optional and off by default, including in Line Programming, so figures have no forced colored cell or column. The color scope supports one cell, a straight lattice line (0°/60°/90°/120°), the current XY layer, matching orientations on that layer or throughout the specimen, and the whole specimen. Clear colors clears that scope. Coloring reuses the solved geometry rather than rebuilding its Boolean bodies.

With two line directions, the center grain is the coordinate origin. Each grain uses the angle of the intersecting line from strand 1 if the sum of the two oblique coordinates is odd, or from strand 2 if it is even. The perpendicular pair uses staggered half-step positions where needed, with an integral coordinate sum.

In ααα stacking, all layers share the same lattice and grain centers align. In αβγ, the three layers occupy distinct lattice positions. In the cyclic order a center on the upper layer projects to a vertex of a lower-layer hexagon. For edge length s with screen Y pointing down, one coordinate convention for (α, β, γ) is (0, 0), (−√3s/2, −s/2), and (0, −s). The positions are equivalent up to whole lattice translations. [Yu et al., Fig. 3a and Methods](https://www.nature.com/articles/s41467-024-53850-w.pdf)

Sample dimensions are shared across all three modes. When you switch modes with unsaved edits, **Save and stay** downloads an editable project file and keeps the mode open. **Discard and switch** returns the current mode to its last saved settings and opens the requested mode. Use **Export → Open project** to continue from a saved file.

Select a grain and choose **Delete** to remove it from the model and exports. Point and Line Programming remove the grain on the selected layer. Face Programming removes the corresponding position from every layer. **Undo delete** restores the most recent removal in the current mode.

## Geometry, display, and manufacturing

**[Open the live workbench](https://douhu777.github.io/seashell-inspired-grain-structure-workbench/)**

Hexagonal vertices are constructed on an integer lattice. Neighboring cells share
the same edge coordinates, and the undeleted cell envelopes tile the sample plane
without gaps or overlap in α, β, and γ stacking. **Cell coverage** reports this area;
**Overall fill** separately reports A's material volume.

- Both strand diameter and rod center spacing use **0.1 mm** numeric-control steps.
  Changing geometry, materials, or connectivity keeps the selected display mode.
- Rods retain the original rounded stadium profile and physical layer spacing.
  Their ends are clipped against the actual cell/sample planes. Curved sides have
  smooth normals; the clipping faces retain flat normals.
- Single-material roads have no artificial grain-boundary inset. Outer road
  envelopes fit both transverse boundaries and distribute remaining width
  evenly between roads. The spacing field is nominal: fitted pitch can be
  slightly larger. This also applies to merged grain regions.
- The live A preview clips convex bead faces directly, so parameter changes draw
  before the background Boolean analysis completes. It preserves individual layers.
  After analysis, A and B use unioned layer meshes, removing overlapping connector
  faces from the final preview. Full-stack union is deferred until export,
  with a cached result for subsequent A/B or STL/3MF downloads.
- **Connect grain boundaries** adds local full-width links inside a grain and a
  spanning forest of links between neighboring grains. It does not add closed
  perimeter bands around every grain. Stroke segments shorter than one nominal
  width are omitted.
- **Merge matching grains** fits continuous roads across matching single-material
  grain regions. In a two-material layout, the required B channels take
  priority over matching-grain merges.
- Closed geometry supports up to 12,000 roads. Larger designs show the underlying
  grain layout and a geometry-limit message. Reduce size or increase spacing.

The rotating coordinate indicator uses physical X/Y in the printing plane and Z
through the layer stack. XY/XZ/YZ buttons provide orthogonal views. Solid grain
layers touch; orientation-dependent surface shading replaces display separation.
Nacre and plant-fibre examples use full XY layers stacked along Z, including
repeated angles (parallel layers and 0°/90° cross-ply). All examples retain regular
hexagonal unit envelopes; nacre is explicitly a hexagonal platelet analogue.

## Two-material constraints

Enable **Generate complementary material B**. Both phases use the selected
strand diameter as their nominal minimum printable road/channel width.
The A center pitch is at least twice that diameter. Each grain reserves half a
diameter on its sides for B, and the sample reserves a connected outer B frame.
Selected full-width A links cross that channel network to connect the A grains.

The engine constructs `B = selected sample slab minus A`. Disconnected A specks
below 0.3 × diameter² × layer height are reassigned to B. Enclosed disconnected
B pockets are reassigned to A, and the resulting volumes and reassignment count
are reported. Default single/two/three-layer examples produce one A body and one B
body without pocket reassignment. This replaces the previous fragmented complement.

Every layer's connectivity and the contact between adjacent layers are checked.
The final export additionally verifies the unioned A/B bodies. A design with
disconnected material or no printable B volume cannot export; adjust cell size,
spacing, stacking, or enable the grain links. Deliberate grain deletion can make
a design fail these checks. Nominal geometric checks do not replace the actual
printer's slicer resolution, nozzle calibration, or material bonding behavior.

For a full B layer range, A and B partition the sample with zero volumetric
overlap and `volume(A) + volume(B) = volume(sample)` within numerical tolerance.
For a partial range, the unselected void remains empty. Layer 1 is at the top.

## Export formats

| Format | Contents |
| --- | --- |
| **STL / 3MF** | The closed, clipped, unioned A body with local print connections; 3MF specifies millimeters. |
| **Material A/B STL** | Closed Boolean phase bodies with the same millimeter coordinates and origin. Import together as parts of one object and assign materials in the slicer. |
| **G-code (rod paths only)** | The original single-extruder rod planner. It does not contain the manufacturing links, B channels, or B material. Slice the solid STL/3MF for these geometries. |
| **Project (.json)** | Editable geometry and mode settings; existing projects remain loadable. |
| **CSV / SVG** | Grain metadata and projected cell layout. |

Export waits for the current analysis, unions the layers on demand, and cancels
obsolete work after a design change. The G-code planner retains the original
temperature, filament, build-volume, travel, and retraction checks.

## Run locally or develop

Download the repository and open `index.html` in a browser. Keep `grain-3d.bundle.js` beside it for 3D and mesh export.

```sh
npm ci
npm run build
npx playwright install chromium
npm test
```

When editing the 3D or export modules, rebuild `grain-3d.bundle.js` before publishing. To test against an installed Chromium-based browser, set `GRAIN_TEST_CHROMIUM` to its executable path and run `npm test`.

## References and dependencies

- Structural inspiration from [Yu et al., Nature Communications (2024)](https://doi.org/10.1038/s41467-024-53850-w).
- Interface inspiration from [Pretty Lattice](https://github.com/songfeitong/pretty-lattice).
- 3D rendering uses Three.js. ZIP packaging for 3MF uses fflate. See the [Three.js license](THREE-LICENSE.txt) and [fflate license](FFLATE-LICENSE.txt).

### Validation

`npm test` includes an analytic 45-degree cylinder cut, closed oriented mesh-edge
checks, gap-free cell coverage, flat cap normals, balanced boundary fitting,
batch coloring, physical coordinate views, repeated-angle examples, 0.1 mm steppers,
display-mode persistence, responsive editing, one/two-layer connectivity, volume conservation, partial
B slabs, STL/3MF serialization, live-browser aligned phase downloads, and the
upstream interaction/planning regressions. The locked dependencies are installed
with `npm ci`; rebuild the bundled worker and UI with `npm run build`.
