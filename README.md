# Prague Semmering

[Ride the live demo](https://filipnavara.github.io/semmering-demo/) · [Download the standalone HTML](https://raw.githubusercontent.com/filipnavara/semmering-demo/main/Semmering.html)

![The S65 railcar pair crossing the Hlubočepy viaduct](preview.jpg)

The ride is lit and tone mapped like film: sunlight on polished rail heads, sky in the train's glazing, and haze that thins with distance. Every camera is sharp from a few metres out to the horizon. Only near foreground, such as a close bracket or wire, softens.

Open **Semmering.html** in a recent WebGL 2 browser. It includes the renderer, route and scenery and works from disk. Press **Start ride** to leave Praha-Vysočany. The default 3× ride takes about seven minutes on a machine capable of rendering in real time.

You can start as soon as the controls appear. The viaduct preview and Vysočany load first. Roads, buildings, landmarks and the sharper terrain texture fill in while you ride. If you skip ahead, the loader prioritizes the new location.

- Space toggles playback. The speed button cycles through 1×, 2×, 3× and 6×.
- C cycles through Chase, Cab, Aerial, Scenic and Trackside. Press **T** to go straight to Trackside. Drag to turn, scroll to zoom, double-click to reset the view.
- Scrub the route, use the arrows to move 100 m, or click a station. Through rides pause briefly at Praha hlavní nádraží, Praha-Smíchov and Praha-Žvahov. Aerial, Scenic and Trackside stay above both tunnels with a live magnified cutaway of the train. Chase temporarily switches to Cab. Press C in a tunnel to cycle through Cab, Aerial and Scenic.
- Use the moon button or press **N** to switch between daylight and night at any point in the ride.
- Press **M** or use the speaker button to enable sound. The browser synthesizes electric and diesel traction, wheel impacts, passing traffic, braking, bridge resonance and tunnel reverb. Approaching stations trigger a chime and, when a local Czech speech voice is available, a spoken announcement.

## Passing trains

Trackside uses fixed cameras that pan from the approaching cab to the departing tail. Try 1× speed near 1.4 km to meet another CityElefant, 2.93 km for the express and 13.69 km to see a freight train pass under the lower viaduct. The other trains follow surveyed rails on a simulated timetable. Their positions follow playback, including pauses, station dwells and seeking.

## Trains and transfers

- **S2 · Praha-Vysočany → Praha hlavní nádraží** — a three-car ČD CityElefant with a 471 motor car, 071 trailer and 971 driving trailer.
- **S7 · Praha hlavní nádraží → Praha-Smíchov** — the Beroun service, represented by the same type of double-deck unit.
- **S65 · Praha-Smíchov → Praha-Jinonice** — the original red and cream pair on the Semmering.

The line badge and destination boards change automatically at the stops. Selecting a station directly puts you on the departing train. The two CityElefant legs represent separate services in the [PID timetable](https://pid.cz/jizdni-rady-podle-linek/zeleznice/). The [Škoda specification](https://admin.skodagroup.com/wp-content/uploads/2021/06/471cityelefantproductlist.pdf) provides the overall dimensions. The livery, fittings and train assignments are illustrative.

## Views along the route

- At Vysočany, switch to Aerial to see the two island platforms and their [canopies](https://g.denik.cz/63/18/praha-vysocany-stanice-vlak-sprava-zeleznic-20230522.jpg). At 2.80 km, Aerial shows the separate road and double-track tram bridges at Pod Plynojemem. The train enters the Vítkov tunnel at 3.79 km. At 5.84 km, look right toward Wilsonova and its ramps over the tramway. The deck heights follow the IPR bridge survey. The short gap between the mapped tram tracks under Wilsonova uses interpolated curves. Select **Praha hl. n.** at 6.12 km to start from the original departure point.
- At 3.36 km, Scenic view looks across the stairs and pedestrian subways on Vítkov. The paths follow mapped walking routes. Stair dimensions, grades and underpass clearances are approximate.
- From 4.47 km, the live capsule fades as the camera rises past the National Memorial on Vítkov. At 4.88 km it faces Jan Žižka on horseback, then arcs around the terrace toward Karlín.
- At 5.23 km, Scenic view looks from Karlínské náměstí past the twin spires of Saints Cyril and Methodius. The camera returns to the train on the approach to hlavní nádraží.
- At 5.44 km, the view opens out across Vítkov to the Žižkov TV Tower.
- At 6.42–6.47 km, Scenic view frames the State Opera and the departing train. The model uses the IPR building dimensions with simplified sculpture and architectural details based on [the front elevation](https://www.brouzdak.cz/pamatky/historicke-objekty/statni-opera-praha) and [a side view](https://www.sedesatka.cz/obrazek/5f2be2043d3ca/statni-opera-praha---zdroj-ctk%2C-kamaryt-michal_590x394.jpeg).
- At 6.51–6.55 km, Scenic view passes the [New Building of the National Museum](https://prague.eu/en/architecture-1958-89-national-assembly/). The former Federal Assembly's glazed upper storeys bridge over the old exchange. Look through the opening to the roof below.
- At 6.56–6.81 km, Scenic view sweeps across Wenceslas Square past the National Museum (Národní muzeum). Look for the fountain and the gilded dome at 6.65 km.
- At 7.16 km, Scenic faces the rose window and twin spires of St. Ludmila’s Basilica on náměstí Míru. The live train capsule returns as the camera rejoins the Vinohrady tunnel.
- At 9.85 km, look beyond the river launches and the trusses for Petřín and Prague Castle. Try the same view at night for the floodlit skyline.
- At 10.78 km, Scenic faces the glazed station hall at Praha-Smíchov. Aerial also shows the construction strip and parked freight wagons. The worksite is an illustrative scene inspired by [the station project](https://mapy.spravazeleznic.cz/letaky/S631700105_202509100859.pdf) and [the station architecture](https://www.archmap.cz/cs/objekt/78694). Parked stock and boat movements are illustrative.
- At 12.03 km, turn the Aerial camera toward Dobříšská to see the [Zlíchov road tunnel](https://commons.wikimedia.org/wiki/Category:Zl%C3%ADchovsk%C3%BD_tunel). The model includes both ends, short recessed linings and the slip road above the south end. The underground roadway is omitted.

- At 13.70 and 14.35 km, Scenic pulls out for broadside views of the lower and upper Hlubočepy viaducts.

- At 18.10–18.63 km, Scenic view follows the railway past [Waltrovka](https://www.archiweb.cz/en/n/press/waltrovka). Look for Dynamica, the twin rounded towers of Aviatica, the two Mechanica offices and Walter. The camera rises over the platform for the final stop.

The chimney stacks, skylights, mouldings and courtyard gardens are procedural. Run `python3 courtyards.py` with NumPy, SciPy and Shapely 2.1 to regenerate the garden locations from the baked city mesh.

## Rendering

The scene renders into a linear HDR buffer and passes through `lens.js`: a thin-lens depth of field focused by view depth over a 24 mm-high sensor at f/2.8 (f/8 in Cab), veiling glare from light above white, and a single ACES tone mapping at the end. `sky.js` draws the sky in linear radiance and filters it into an environment map for the standard materials, which cover the rail heads, train paint and glazing. Day and night each use their own filtered sky. Ground turf, tree crowns and tunnel soot are procedural, so no textures were added to `public/`. Distant terrain fades into the same haze colour as the horizon.

## Development

Use Node.js 22.12+ and npm. Run `npm ci`, then `npm run dev`. Use `npm run build` for a web build in dist/ or `npm run standalone` to recreate Semmering.html. The single-file build embeds the same data as the web build. Serve the web build with the .bin files intact, without treating them as HTTP gzip-encoded responses.

`npm run dev` and `npm run build` run `pack.mjs` to group the baked survey tiles into the opening view and 2 km sections. Restart the dev server after changing the baked files. To test slow downloads, serve the build with `npx vite preview` and run `node stream-test.mjs` in another terminal. It holds back two downloads, starts playback and jumps to the museum before releasing them.

Pushes to `main` run the geometry checks and deploy the web build through GitHub Actions. Run `npm run standalone` before committing a changed offline copy.

Run `node check-crossings.mjs` to check bridge headroom and pier clearance along the route, plus window placement. Run `node check-traffic.mjs` for traffic path continuity and clearance. Run `node check-river.mjs` to verify that all three approach tracks and the paired river tracks fit on the bridge deck. With Google Chrome installed, run `node ride-test.mjs` after the standalone build for a full offline trip and replay test. `node check.mjs intro 0 2780 4200 6124 7224 9874 10778 13698 14358 15348 18694` saves sample screenshots in /tmp.

## Geography and limits

The 18.694 km ride follows a connected path through the IPR Praha DTM DI railway survey. The first 6.124 km link the Streets of Prague S3 station location at Vysočany to the main station via Nové spojení. The Vítkov bores, viaducts and station canopies are simplified models. The combined ride is illustrative and does not represent a scheduled through service. From the main station, distances use the Streets of Prague S7 alignment to Praha-Smíchov and PID GTFS shape L1065V8 onward to Jinonice. Two links south of Smíchov are inferred, including the connection from the passenger platform toward the Semmering. The yard may differ from its current layout. The elevation fit combines survey, terrain and bridge heights and smooths abrupt steps across junctions. The Vinohrady tunnel, vaulted station roof and Vyšehrad railway bridge are illustrative. The ride uses the rightmost of three Vinohrady entrances. The neighbouring bores are modelled for the first 120 m, with a separate street surface over the tracks. The upper viaduct uses the pier layout of IPR bridge 1000213 with an adjustment for the skew crossing. Jinonice uses the Radlická road and pedestrian decks from structures 1000313 and 1000683. The road overpasses at Nuselský most, Dobříšská, Křížová, Nový Zlíchov, Kosořská, U Dívčích hradů and Radlická follow mapped street alignments. Deck heights and supports are fitted to the bridge survey where available, with adjustments for the simulated rail and terrain elevations. Nearby Na Zlíchově and K Barrandovu and the Žvahov footbridge also have separate decks. Other streets are draped over the terrain. The Barrandov tram climb follows the mapped tracks and the deck profiles of IPR structures 1000198 and 1000174, with approximate pier spacing. Lane markings are inferred from the road data. Signals are decorative. Turnouts, waiting passengers and parked trains are static. The reflections near the Vltava use an additional low-resolution render pass. The camera labelled Cab looks forward from the front of the train. The vehicle, speed profile, platforms, overhead lines, track details and masonry details are artistic approximations. The train passes through a simplified city without moving street traffic. Side cameras can occasionally pass through buildings and foliage.

The binary data in public/ is ready to use. To repeat the optional conversion, run `python bake.py /path/to/streets-of-prague` with NumPy, SciPy, Pillow, Shapely 2.1+ and pyproj. Supply a checkout containing the built 250 m praha_now tiles (December 6, 2026 format, 63 × 63 height grids), the September 2026 DI archives under pipeline/.cache/dtm/DI, and pipeline/.cache/pid/PID_GTFS.zip. Verify the baked geometry with `python check-rails.py /path/to/streets-of-prague`. This checks terrain clearance at 25 cm intervals, tunnel roof clearance, shared junction heights, train alignment and unmatched ends within 630 m of the ride. Omit the checkout path to skip the source comparison. The lower viaduct, Fantova, figures and Vyšehrad GLBs and the facades, street-plaster, street-trees and bark WebP textures are copied unchanged from that project's public/ directory. The conversion retains nearby building triangles, rasterizes land cover, grades the rail corridor, adds woodland and compresses the results. Other Streets of Prague builds can have different data formats or GTFS shape IDs.

## Credits

- [St. Ludmila’s Basilica](KARLIN.md#st-ludmilas-basilica) from Streets of Prague, including portal details adapted from Enfo’s photograph. The model and texture atlas are licensed under CC BY-SA 4.0.
- [Hradčany, Petřín and the Žižkov TV Tower](KARLIN.md#prague-skyline) from Streets of Prague.
- [National Museum, National Memorial on Vítkov, Saints Cyril and Methodius in Karlín and the Žižkov pedestrian tunnel portal](KARLIN.md) from Streets of Prague. The church includes photographic reliefs by ŠJů, CC BY 4.0.

- [Vyšehrad basilica](VYSEHRAD.md) from Streets of Prague, with photographs by Ludek. The model and atlas are CC BY-SA 4.0.

- [Fantova budova](FANTOVA.md) from Streets of Prague, with photographic details by Lynx1211 and ŠJů. See the linked credits for source photographs and licenses. The model is CC BY-SA 4.0.

- City tiles, passenger figures, façade and vegetation textures, and lower viaduct from [Streets of Prague](https://github.com/jonasjancarik/streets-of-prague). See its [asset notes](https://github.com/jonasjancarik/streets-of-prague/blob/main/assets/SOURCES.md). This project includes the AGPL-3.0 license in LICENSE.
- The New Building and Waltrovka models in `modern.js` use simplified [OpenStreetMap](https://www.openstreetmap.org/copyright) footprints and building parts, with tower outlines and roof elevations from the local IPR building mesh. Coordinates in `modern-sites.json` are east and south in metres. Facade rhythms, entrance lettering, roof equipment, lighting and some heights are illustrative. The Waltrovka treatment covers the five main office buildings. Surrounding housing retains the ordinary city geometry.
- Terrain, buildings, railway survey (DTM DI), bridge surveys, vegetation and streets use datový podklad © [IPR Praha](https://geoportalpraha.cz/), CC BY. Surface data © [ČÚZK](https://geoportal.cuzk.cz/), CC BY 4.0.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- Route adapted from [PID / ROPID open data](https://pid.cz/o-systemu/opendata/), CC BY 4.0.
- [Three.js](https://threejs.org/) under MIT, see THREE-LICENSE.txt.

See the [road bridge survey](BRIDGES.md) for coverage, modeled approaches and estimated spans.
