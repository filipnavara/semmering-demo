// Repackage the survey tiles for the ride without needing the original GIS tools.
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";

const output = process.argv.includes("--dist") ? "dist" : "public";
const read = (name) => gunzipSync(readFileSync("public/" + name + ".bin"));
const save = (name, bytes) =>
  writeFileSync(output + "/ride-" + name + ".bin", gzipSync(bytes));
const world = JSON.parse(read("world"));
const path = world.north.concat(world.route);
const preview = world.north.length * 2 + world.prefix + 2918;
const sections = new Map();
function section(x, y) {
  let nearest = Infinity,
    d = 0;
  // Find the closest part of the railway to the centre of this 250 m tile.
  for (let i = 0; i < path.length; i += 25) {
    const r = (path[i][0] - x - 125) ** 2 + (path[i][2] + y + 125) ** 2;
    if (r < nearest) {
      nearest = r;
      d = i * 2;
    }
  }
  const closeTo = (m) => {
    const p = path[m / 2];
    return Math.hypot(p[0] - x - 125, p[2] + y + 125) < 1000;
  };
  const id = closeTo(0) || closeTo(preview) ? "opening" : Math.floor(d / 2000);
  if (!sections.has(id)) sections.set(id, { city: [], roads: [], tiles: [] });
  return sections.get(id);
}
const city = read("city"),
  roads = read("streets");
let offset = 0;
for (const tile of world.chunks) {
  const [x, y, n] = tile,
    group = section(x, y);
  group.tiles.push(tile);
  group.city.push(city.subarray(offset, offset + 21 * n));
  offset += 21 * n;
}
if (offset !== city.length) throw Error("City tile size mismatch");
for (let i = 0; i < roads.length;) {
  const end = i + 12 + 7 * roads.readUInt32LE(i + 8);
  if (end > roads.length) throw Error("Street tile size mismatch");
  section(roads.readFloatLE(i), roads.readFloatLE(i + 4)).roads.push(
    roads.subarray(i, end),
  );
  i = end;
}
world.sections = {};
for (const [id, group] of sections) {
  world.sections[id] = group.tiles;
  save(id, Buffer.concat([...group.city, ...group.roads]));
}
delete world.chunks;
save("world", JSON.stringify(world));

// Second differences make smooth slopes compress well and preserve every centimetre.
const land = read("land"),
  grid = new Uint16Array(land.buffer, land.byteOffset, land.length / 2);
for (let i = grid.length - 1; i > world.w; i--)
  grid[i] -= grid[i - 1] + grid[i - world.w] - grid[i - world.w - 1];
save("heights", land);

// Vite copies public/ verbatim. Keep the four survey inputs out of the deployment.
if (output === "dist") {
  for (const name of ["world", "land", "city", "streets"])
    unlinkSync("dist/" + name + ".bin");
}
