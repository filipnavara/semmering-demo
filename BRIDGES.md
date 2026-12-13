# Road bridge survey

Distances are approximate positions on the ride from Praha-Vysočany. For bridges beside the railway, use the distance as a camera starting point. The train may be several blocks away.

## Wilsonova and the station approaches

**The largest local gap is the pair of elevated approaches north of the Bolzanova tram crossing.** At 5.63–5.74 km the main road has a deck, but the outer ramps are missing from the model. In Aerial, look to the right of the train towards the tracks north of hlavní nádraží.

| Ride km | Finding | Evidence |
| --- | --- | --- |
| 5.63–5.74 | Both outer ramps need their own decks, diverging grades and supports. Preserve clearance over the lower tracks. | IPR 1000509. The mapped ramp centre lines fall outside the modeled road deck, roughly 7–10 m above the terrain. |
| 5.84 | The main road and both slip roads span the tramway. | The crossing checks sample the two interpolated tram curves. |
| 5.92 | About 30 m of each mapped carriageway extends past the modeled deck toward the station. | The road meets high ground here. Check the transition before extending the structure. |
| 6.37 | A short curved link near the Opera is tagged as a bridge. | No corresponding surveyed span at its midpoint. Verify whether this is a raised approach. |

## Other nearby spans

These roads have bridge tags and matching elevated survey surfaces, but no matching asphalt deck in the road bridge renderer. Grouped entries can include several carriageways or ramps. Ground textures may still show the roads.

| Ride km | Location | IPR Mosty IDs |
| --- | --- | --- |
| 1.26 | Outer approach near Libeň, near the survey boundary | 1000602 |
| 1.64–1.77 | Čuprova and Spojovací, parallel carriageways east of the line | 1000567 |
| 3.45 | Pod Krejcárkem | 1000476 |
| 8.03–8.26 | Small spans at Bělehradská, Závišova and Na Folimance. The last is about 22 m from the line, separate from the railway span over Botič. | 1000682, 1000345, 1000358 |
| 8.47 | Kongresová connector | 1000324 |
| 11.86 | Access bridge to Císařská louka | 1000258 |
| 12.76–13.24 | Strakonická and the Barrandov interchange, including long curved ramps | 1000201, 1000200, 1000204, 1000202, 1000194 |

Further checks are warranted at Podvinný mlýn, Nad Kolčavkou, the bus crossing near 12.03 km, Hlubočepská, K Dalejím, Pod Útesy and Ke Hřbitovu. These have weak or absent survey matches or very small differences from ground level. The narrow surveyed span at Smíchov (10.58 km, 1000352) also needs a check against the modeled redevelopment phase before adding a footbridge.

## Scope and limits

The comparison used the project's baked railway, local Streets of Prague road tiles derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), and [IPR Praha](https://geoportalpraha.cz/) Mosty geometry. It covered 74 distinct bridge-tagged road polylines within 300 m of the 18.694 km route. Separate directions can describe the same bridge.

All 16 road polylines intersecting the ride had asphalt deck coverage in plan. For nearby roads, the survey compared samples every 3 m with the asphalt triangles from `roadBridges` in `crossings.js`, allowing 0.5 m at the edges. IPR surface elevations were compared with the terrain to distinguish raised spans from possible approach seams. The comparison does not certify individual pier positions, prove current construction status or cover every untagged structure, footway or railway bridge.
