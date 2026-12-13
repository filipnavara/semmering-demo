# What the Semmering ride taught us about Streets of Prague

The most useful addition would be a **check of the finished city from the perspective of each traveller**. Can a car follow each lane onto a bridge and back down? Can a tram, train, pedestrian or another car pass underneath? Perform both checks on the final triangles, including adjacent tiles, even when the source paths and profiles already agree.

These are lessons from the 18.694 km Vysočany–Jinonice demo and suggestions for the city pipeline. They do not imply that every demo defect exists in the city. Some arose when we simplified source data or combined it with handcrafted models.

## Why the first survey missed things

The [bridge survey](BRIDGES.md) found asphalt under all 2,213 plan samples on 74 bridge-tagged road paths within 300 m of the ride. Wilsonova still had broken lanes. A road directly below a deck can give a false positive, and the sampled line can be continuous while an outer lane ends in midair. At Žvahov the bridge tags were on the two railway ways. A road-only inventory could never have counted it.

The separate approach check now covers 74 ordinary deck ends with 182 lanes. The matching count of 74 is coincidental. It fits 27 adjustments and checks six custom station and Legerova joints separately. These checks cover known structures. Detecting unknown or untagged ones requires a separate inventory.

## Priorities for the city pipeline

1. **Inventory crossings in both directions.** Combine OSM roads, rail, tram, footways, stairs, water, bridge and tunnel tags with IPR Mosty footprints and elevation evidence. Include service links, side-by-side decks and features ending just outside a tile. Deduplicate clipped ways while retaining source IDs and levels. Where paths intersect without a shared node, look for evidence of separation. Preserve genuine level crossings. Flag ambiguous cases for inspection.
2. **Resolve which surface carries each feature.** Preserve ground, retaining walls, deck tops, tunnel roofs and lower streets as separate surfaces. Use the connected approach, elevation and direction to choose the right one. Clip duplicate ground asphalt, stripes and paths only on the displaced level. Carry kerbs, rails, wires, crossings and pavement with their parent surface. Keep street-level paths visible below elevated transport.
3. **Construct the entire junction.** Share the position, elevation, tangent, lane boundaries and pavement edges of each joint. Widen before a split. Grow the island after the branches separate. Keep barriers, piers and lamps out of the swept paths. A short approach fitter can handle a small surveying gap. A fork, sharp turn or lane-count change needs explicit topology.
4. **Fit terrain around the result.** Sample the actual triangles, using the renderer's diagonal and units. A coarse height grid cannot describe an overhang. Cut the lower corridor wide enough for the corners of the intersecting cells, then model retaining walls and the deck separately. Restore the longitudinal grade from the approaches. Rebuild paving and vegetation after grading. Preserve the roof of a tunnel above its lower floor.
5. **Check the exported mesh independently.** Index triangles by horizontal cell, material, feature ID and level. Include neighbouring tiles, generated portals, landmark replacements and special structures. Reject paint, a deck underside, a pavement or a lower street as a substitute for drivable asphalt. Test the final quantized geometry after clipping. Run a small set of difficult tiles on each change and a wider survey periodically.

### Tests worth porting first

| Probe | Failure it catches | Demo implementation |
| --- | --- | --- |
| Follow every lane, across the seam and at least 1 m beyond. Sample the whole approach. | Missing outside lane, median mistaken for a gap, step, hump, dip or wrong level | [landing-fit.mjs](landing-fit.mjs), [unit tests](landing-fit.test.mjs), [mesh check](check-landings.mjs) |
| Sample both rail heads, adjacent tracks and the space above and beside moving vehicles. | Buried track, floating rail, pier collision, overhead obstruction | [check-rails.py](check-rails.py), [check-crossings.mjs](check-crossings.mjs) |
| Follow lower streets on the centre and two wheel paths. Count separate overhead spans and test floor continuity, grade and clearance. | Filled underpass, terrain breaking through, missing second deck or closed daylight gap | [Wilsonova](wilsonova.js), [Žvahov](zvahov.js) |
| Measure the outside tracks at successive cross sections, including crossovers and changes in track count. | A bridge that follows one train while another track hangs off the side | [river.js](river.js), [check-river.mjs](check-river.mjs) |
| Render each side, along the lower route, from above and in motion. | Exposed mesh ends, leftover walls, clipping, implausible tapers and abrupt camera cuts | [ride-test.mjs](ride-test.mjs), [stream-test.mjs](stream-test.mjs) plus manual inspection |

For ordinary approaches the demo tries a 6 m transition first, then searches up to 16 m with limited changes in width, lateral position and height. It checks bank samples every metre, targets grades up to 14% and compares street joins within 15 cm. Shared station seams are checked within 2 cm. Lower-road probes use roughly 0.5 m intervals. These are demo tolerances, not civil engineering standards. Preserve passing defaults. Report unresolved cases instead of silently stretching every road.

In Streets of Prague, retain the existing profiles in `pipeline/road_ribbons.py`, `tram_ribbons.py` and `rail_ribbons.py`. Use the driving edge and widths from `bridge_joins.py` to generate expectations. Compare those expectations with the output of `tin_tiles.py` and the final rendered structure meshes. Keep the early checks in `check_build.py`. Add the final check as a second stage. Record tile pair, source way, direction, level, lane or rail, distance along the path, expected and actual heights, hit material and a reproducible camera position.

## Prague regression locations

Distances are ride positions from Vysočany, useful for finding the view. Store geographic coordinates and source IDs in city tests.

| Location | Case to preserve |
| --- | --- |
| Pod Plynojemem, 2.80 km | Separate road and double-track tram bridges side by side |
| Vítkov, around 3.36 km | Hillside paths, steps and pedestrian passages under railways, with continuous landings |
| Wilsonova and Bolzanova, 5.63–5.92 km | Independent ramp grades, a widening merge, and a curved tramway below the main road and both slips |
| Hlavní nádraží, 6.12–6.30 km | Underground station passage and stairs, no asphalt across the tracks, six-lane frontage and a curved service road under two decks with daylight between |
| Legerova, 6.40 km view | Road built with a tunnel portal, Vinohradská junction at the crest, two lanes widening to four, three continuing onto Wilsonova and one turning towards the Opera |
| Nusle, 8.32 km | Three railway tracks above a tram street and Botič. Preserve both lower routes |
| Vyšehrad and the Vltava approach | Curved track envelope changes at crossovers. Share deck corners and check the whole rail fan |
| Smíchov, 10.78 km and beyond | Dense switchwork, a footbridge between buildings, rail clearance, sidings and roads crossing the cutting |
| Zlíchov and Barrandov | Road tunnel mouths, adjacent ramps and two climbing tram viaducts with different grades |
| Hlubočepy viaducts | Closed pier faces, continuous arch undersides and supports clear of the lower railway |
| Praha-Žvahov, 15.23 km | Bridge tags on both railway ways, residential road below. Posted 3.5 m vehicle limit and modeled geometric headroom are distinct |
| Jinonice and Radlická | Road and pedestrian spans beyond the last platform. Include the visible surroundings beyond the route endpoint |

## Other transferable work

- **Rail geometry.** Use connectivity and outgoing directions to distinguish turnouts from diamonds. Preserve shared nodes and grades, include connecting rails and sleepers, and avoid buffer stops at tile cuts. Check both ends of each moving path. See [turnouts.js](turnouts.js), [yard.py](yard.py) and [railway.js](railway.js).
- **Buildings.** Group connected coplanar wall triangles and project a common facade grid. Stop complete storeys at the lowest eaves boundary. Leave gables and roof slopes free of partial windows. Replace the complete generic shell when adding a landmark, including thin walls surviving in adjacent chunks. See [scenery.js](scenery.js), [opera.js](opera.js) and [landmarks.js](landmarks.js).
- **Prague identity.** Reuse surveyed footprints and recognizable silhouettes for the station halls, State Opera, National Museum, Vítkov memorial, Karlín church and St. Ludmila. Use distant skyline geometry for Petřín and the Castle. Verify provenance and licences before moving assets. Distinguish surveyed dimensions from illustrative details.
- **Vegetation and lighting.** Exclude mature crowns and shrubs from tracks, bridge decks, portals, road cuts and sightlines. Resample plant bases after terrain changes. Use varied foliage, textured ballast, contact shading, selective lit windows, station lighting and reflections. Keep miniature depth of field optional for street-level navigation.
- **Cameras.** Precompute visibility against terrain, buildings and trees. Check approach, closest point and departure, then blend views by distance. Give landmarks and long spans room in the frame. For an outside tunnel view, keep the terrain intact and show an optional live interior view. See [scenic.js](scenic.js).
- **Movement and sound.** Build routes from connected track sequences and use one simulation clock for vehicle positions, stops, service changes and spatial audio. Test pause, seek and replay. The demo's passing timetable is illustrative. See [traffic.js](traffic.js), [sound.js](sound.js) and [check-traffic.mjs](check-traffic.mjs).
- **Loading.** Start with nearby geometry, package the rest in independently decodable chunks, reprioritize after a jump, and yield between batches. Use delta-compressed heights, batching and instancing. Adapt the ride's route ordering to camera distance and travel direction in a free-roaming city. Verify first interaction, a long jump and eventual completeness. See [pack.mjs](pack.mjs) and [stream-test.mjs](stream-test.mjs).

## Reproduce the demo checks

Run `npm run check-roads`, `node check-river.mjs` and `node check-traffic.mjs` against the bundled data. Run `npm run fit-roads` deliberately when the inputs change and inspect the resulting table. The rail terrain check uses Python and the survey dependencies. The full coverage comparison also requires the local Streets of Prague source tiles. The offline playback test uses `npm run standalone` followed by `node ride-test.mjs --quick`.

Port the checks, source relationships and fixtures first. The demo's metre offsets, hand-shaped deck sections, inferred grades and camera keyframes belong to this particular route.
