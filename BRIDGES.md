# Road bridge survey

Distances are approximate positions on the ride from Praha-Vysočany. For bridges beside the railway, use the distance as a camera starting point. The train may be several blocks away.

## Coverage after repairs

All 2,213 sample points on the 74 mapped road bridge paths within 300 m of the ride fall on modeled asphalt within the 0.5 m edge tolerance. This includes all 16 paths that cross the ride directly. Separate carriageways can share a deck.

### Road connections

At a typical street connection the deck has a six-metre transition to the pavement, sampled on the same terrain triangles used by the street renderer. The two Wilsonova ramps instead meet the main bridge at a shared elevated joint. Its outside lanes taper over the next 62 m.

At the station, a continuous six-lane approach splits into the main road and both ramps. Its cross sections, lane markings and street furniture are approximate. The test samples the three joints and checks the terrain against the pavement every two metres along the approach.

The crossing test compares 16 approach samples at Wilsonova, Dvorecký most and Barrandov with the street triangles in `public/streets.bin`, with a 15 cm tolerance. It checks seven points on either side of the Wilsonova joint within 2 cm of the common deck height. These targeted height checks complement the plan coverage survey.

## Wilsonova and the station approaches

| Ride km | Modeled structure | Evidence |
| --- | --- | --- |
| 5.63–5.74 | Two outer ramps climb separately and merge into the main deck. | IPR 1000509. The minimum tested headroom above the railway is 6.71 m. |
| 5.84 | The main road and both slip roads span the tramway. | The crossing checks sample the two interpolated tram curves. |
| 5.92 | The south approach continues onto the high ground toward the station. | Mapped carriageways and terrain. |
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
