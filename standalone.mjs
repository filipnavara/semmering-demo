// Bundle all local data as blob URLs so the ride also opens directly from disk.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const assets = {};
for (const name of readdirSync("dist")) {
  if (!/\.(webp|glb|bin)$/.test(name)) continue;
  const type = name.endsWith(".webp")
    ? "image/webp"
    : "application/octet-stream";
  assets[name] = [type, readFileSync("dist/" + name).toString("base64")];
}
const boot = `window.embedded=(()=>{
  const files=${JSON.stringify(assets)};
  return name=>{
    const [type,b64]=files[name];
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    delete files[name];
    return URL.createObjectURL(new Blob([bytes],{type}));
  };
})();`;
const html = readFileSync("dist/index.html", "utf8")
  .replace(
    /src="[^"]*opening.jpg"/,
    'src="data:image/jpeg;base64,' +
      readFileSync("dist/opening.jpg").toString("base64") +
      '"',
  )
  .replace(
    /<script [^>]+src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      boot +
      "\n" +
      readFileSync("dist" + path, "utf8").replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" [^>]+href="([^"]+)">/,
    (_, path) => "<style>" + readFileSync("dist" + path, "utf8") + "</style>",
  );
const notices = [
  "LICENSE",
  "THREE-LICENSE.txt",
  "FANTOVA.md",
  "VYSEHRAD.md",
  "KARLIN.md",
]
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
writeFileSync(
  "Semmering.html",
  html.replace(
    "</body>",
    () =>
      '<script type="text/plain" id="licenses">' + notices + "</script></body>",
  ),
);
