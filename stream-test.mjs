import { chromium } from "playwright";
import assert from "node:assert/strict";

// Hold the first two background downloads until the train is already at the
// museum. This exercises the priority queue without depending on network speed.
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 680 } });
  const errors = [],
    requested = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(-300));
  });
  const { promise, resolve } = Promise.withResolvers();
  await page.route(/\/(ride-\d+\.bin|[^/]+\.glb|map\.webp)$/, async (route) => {
    const name = route.request().url().split("/").pop();
    if (!["semmering-viaduct.glb", "figures.glb"].includes(name)) {
      requested.push(name);
      if (["ride-0.bin", "map.webp"].includes(name)) await promise;
    }
    await route.continue();
  });
  await page.goto(process.argv[2] ?? "http://localhost:4173/", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForSelector("footer", { timeout: 60000 });
  await page.waitForSelector("#detail");
  await page.click("#play");
  await page.waitForFunction(() => +document.getElementById("seek").value > 0);
  await page.click("#play");
  for (let i = 0; i < 3; i++) await page.click("#camera");
  await page.locator("#seek").evaluate((el) => {
    el.value = 6650;
    el.dispatchEvent(new Event("input"));
  });
  await page.getByText("Národní muzeum", { exact: true }).waitFor();
  assert.deepEqual(requested.slice().sort(), ["map.webp", "ride-0.bin"]);
  resolve();
  await page.waitForSelector("#detail", { state: "hidden", timeout: 90000 });
  assert.deepEqual(requested.slice(2, 4).sort(), [
    "national-museum.glb",
    "ride-3.bin",
  ]);
  for (const name of [
    "hradcany-horizon.glb",
    "petrin-tower.glb",
    "zizkov.glb",
    "ludmila.glb",
  ])
    assert.ok(requested.includes(name), name);
  assert.equal(requested.length, 21);
  assert.equal(new Set(requested).size, 21);
  assert.equal(await page.textContent("#play"), "Play");
  assert.deepEqual(errors, []);
  console.log("Playback, priority jump and complete scenery passed");
} finally {
  await browser.close();
}
