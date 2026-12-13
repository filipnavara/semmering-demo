# Road bridge survey

Distances are approximate positions on the ride from Praha-Vysočany. For bridges beside the railway, use the distance as a camera starting point. The train may be several blocks away.

## Coverage after repairs

All 2,213 sample points on the 74 mapped road bridge paths within 300 m of the ride fall on modeled asphalt within the 0.5 m edge tolerance. This includes all 16 paths that cross the ride directly. Separate carriageways can share a deck.

### Rules for joining roads to bridges

The road check enumerates the 74 ordinary approaches from the actual deck definitions. It covers 182 lane centres, including the outermost lanes. It also checks the three custom station joints and the three Legerova connections separately. These checks complement the plan survey, which cannot detect height errors or a road ending just beyond the deck.

1. **Identify the connected road and its level.** Use the surveyed path and direction. Keep bridge decks, tunnel floors and ground separate. At one plan coordinate, several triangles may be valid. For this demo the street index picks asphalt closest to the intended ground elevation. A line painted on terrain or another deck below cannot substitute for a connection.
2. **Follow each lane across the joint.** A road centreline can lie in a median. For each lane, require street triangles at the proposed landing and one metre farther along. Sample the intermediate bank every metre so a sound endpoint cannot hide a hump or dip.
3. **Fit the simplest transition that passes.** Start with six metres. Search up to 16 m, varying lateral offset, width and terminal lift. Allow median separation only on a known divided approach. Limit sideways movement to 20% of the transition length and target a grade of at most 14%. These are visual tolerances for the model. The fitter leaves a passing default alone.
4. **Treat branches as geometry.** Where paths separate at a fork, build the shared cross section once. Use those vertices for the entering and leaving lanes, and carry the lane boundaries through the split. Keep kerbs and railings out of the diverging lane. Wilsonova uses a dedicated station section. The 27 other fitted transitions use the ordinary deck builder.
5. **Verify the final mesh.** Cast rays onto asphalt just inside the seam and compare against the street triangle on the other side within 15 cm. Inspect intermediate samples for missing asphalt, steps and terrain intrusion. The test stops on unresolved lanes. The ordinary checks sample lane centres and do not certify every shoulder, stripe, road connection outside the approaches or possible obstruction.

Run `npm run fit-roads` after changing the baked streets, terrain or bridge geometry. It writes the passing adjustments to `landings.json`, keyed by endpoint in metres east and north. Each tuple stores length, sideways shift, width ratio, height adjustment and half the median gap. Run `npm run check-roads` to reproduce the fit, check the stored adjustments and run the crossing tests. The browser only reads the small table of adjustments.

#### Applying this in Streets of Prague

The useful place for the independent check is after tile clipping and mesh generation. Keep the existing surface fit in `pipeline/road_ribbons.py` and the consecutive width samples in `pipeline/bridge_joins.py`. Use the joined driving edge to supply the intended level and lane offsets. Query both neighbouring tiles at boundaries. Compare the resulting deck, drivable surface and terrain with the same lane probes, and report edge ID, lane, distance and failing triangle layer. Include a split where a single road becomes two ramps, a stacked crossing, a missing outside lane and a road over a cutting in the small tile fixtures.

The station passage is a separate issue. Before draping access paths, check whether their source level or connection to platform stairs places them underground. Flag ambiguous paths crossing multiple railway tracks for review and preserve genuine level crossings. The demo masks the known passage footprint locally. The automatic approach fitter does not infer pedestrian levels.

For a mapped underpass, test the lower route as well as the approaches above. The Wilsonova test follows the centre and two wheel paths at half-metre intervals, checks the floor against both terrain and baked streets, counts the two separate overhead spans and checks headroom against the mapped 2.50 m vehicle limit. It uses the same path data as the renderer and paving mask in `wilsonova-access.json`.

### Wilsonova details

At the north tunnel portal, Legerova starts at the edge of the Vinohradská junction. The two-lane road widens to three and then four lanes. The last lane branches towards the Opera. The fork uses the first transverse sections of both downstream decks from `wilsonova-access.json`, bypassing the ground fitter at those shared joints. The crossing test probes the junction, both deck seams, the width of the turn and the road surface against terrain and street triangles. Lane tapers and kerb positions are approximate.

The two Wilsonova ramps farther north meet the main bridge at a shared elevated joint. Its outside lanes taper over the next 62 m.

At the station, a continuous six-lane approach splits into the main road and both ramps. Its cross sections, lane markings and street furniture are approximate. The test samples the three joints and checks the terrain against the pavement every two metres along the approach.

The crossing test compares 16 approach samples at Wilsonova, Dvorecký most and Barrandov with the street triangles in `public/streets.bin`, with a 15 cm tolerance. It checks seven points on either side of the Wilsonova joint within 2 cm of the common deck height. These targeted height checks complement the plan coverage survey.

## Wilsonova and the station approaches

| Ride km | Modeled structure | Evidence |
| --- | --- | --- |
| 5.63–5.74 | Two outer ramps climb separately and merge into the main deck. | IPR 1000509. The minimum tested headroom above the railway is 6.71 m. |
| 5.84 | The main road and both slip roads span the tramway. | The crossing checks sample the two interpolated tram curves. |
| 5.92 | The south approach continues onto the high ground toward the station. | Mapped carriageways and terrain. |
| 6.30 | The one-way service road curves under both carriageways, with an open slot between them. | The local OSM extract marks both tunnels. The upper roads follow the Streets of Prague magistrála profile. Lower grades, retaining walls and parking geometry are approximate. |
| 6.37 | Short curved access deck near the Opera. | Mapped bridge tag. The height is estimated from the approaches. |

## Other nearby spans

The model includes the following elevated road groups with matching IPR surfaces.

| Ride km | Location | IPR Mosty IDs |
| --- | --- | --- |
| 1.26 | Outer approach near Libeň, near the survey boundary | 1000602 |
| 1.64–1.77 | Čuprova and Spojovací, parallel carriageways east of the line | 1000567 |
| 3.45 | Pod Krejcárkem | 1000476 |
| 8.03–8.26 | Small spans at Bělehradská, Závišova and Na Folimance. The last is about 22 m from the line, separate from the railway span over Botič. | 1000682, 1000345, 1000358 |
| 8.47 | Kongresová connector | 1000324 |
| 11.86 | Access bridge to Císařská louka | 1000258 |
| 12.76–13.24 | Strakonická and the Barrandov interchange, including long curved ramps | 1000201, 1000200, 1000204, 1000202, 1000194 |

### Interpretations and estimates

- Podvinný mlýn, Nad Kolčavkou, Hlubočepská, K Dalejím, Pod Útesy and Ke Hřbitovu use low decks with short bank transitions where the survey is incomplete or close to ground level.
- At Smíchov (near 10.58 km), the footbridge represents the older crossing in survey 1000352. Its alignment shifts around the modeled depot roofs and its height allows for railway clearance. It does not represent a specific phase of station redevelopment.
- At 12.03 km, Dvorecký most carries buses and two tram tracks. The profile and supports are approximate because the older surface survey lacks the bridge. Two building shells overlapping the west approach are omitted.
- The model simplifies the ramps, supports and lane markings at Barrandov. The main river deck extends beyond the survey corridor to reach both banks.

## Scope and limits

The comparison used the project's baked railway, local Streets of Prague road tiles derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), and [IPR Praha](https://geoportalpraha.cz/) Mosty geometry. It covered 74 distinct bridge-tagged road polylines within 300 m of the 18.694 km route.

The survey compared samples every 3 m with the asphalt triangles from `roadBridges` in `crossings.js`, allowing 0.5 m at the edges. IPR surface elevations were compared with the terrain to distinguish raised spans from possible approach seams. The comparison does not certify individual pier positions, prove current construction status or cover every untagged structure, footway or railway bridge.

Run `node check-crossings.mjs` to check representative deck heights and rail clearances against the bundled world. The full road sampling above also used the external Streets of Prague tiles.

### Praha-Žvahov, 15.23 km

The residential link towards Nad Zlíchovem passes beneath both railway tracks. The bridge tags are on the rails, so a survey of road bridges alone misses it. The model uses a common deck with skew abutments and estimates the road grade from the approaches. The signs show the mapped 3.5 m vehicle limit. The crossing test follows three paths along the baked street at half-metre intervals and checks continuity, grade, overhead coverage and clearance.

### Vyšehrad, 8.98–9.25 km

The pedestrian subway towards Ostrčilovo náměstí, the Botič channel and the shared pedestrian and cycle crossing towards Na Slupi all pass under three tracks. The first is mapped as a tunnel on the footway. IPR spans 1000365 and 1000382 cover the other two. The train reaches them just before the displayed 9.02, 9.11 and 9.29 km views.

At Botič, the street and both tram tracks cross the stream on a second deck (1000368). Drape all paving and rails on a separate copy of the height grid graded across this deck. Cutting that grid down to the stream bed would pull the road down with it. Extend tile-cut tram centrelines before offsetting the individual rails, then clip to the tile. The crossing test checks the baked street grade and all four grooves across the tile boundary, as well as floors and headroom beneath the decks. Grades, stairs and deck details are estimates.
