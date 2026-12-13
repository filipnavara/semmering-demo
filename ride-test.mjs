import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 840, height: 550 },
    offline: true,
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(-800));
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(new URL("./Semmering.html", import.meta.url).href);
  await page.waitForSelector("footer", { timeout: 60000 });
  assert.equal(await page.getAttribute("#seek", "max"), "18694");
  assert.equal(await page.textContent("#service"), "S2 → S7 → S65");
  assert.equal(await page.title(), "S2 → S7 → S65 · Prague Semmering");
  async function checkTitle(service) {
    const legs = {
      S2: "Vysočany → Hlavní nádraží",
      S7: "Hlavní nádraží → Smíchov",
      S65: "Smíchov → Jinonice",
    };
    assert.equal(await page.textContent("#service"), service);
    assert.equal(await page.textContent("h1"), legs[service]);
    assert.equal(
      await page.title(),
      service + " · " + legs[service] + " · Prague Semmering",
    );
  }
  await page.click("#night");
  assert.equal(await page.getAttribute("#night", "aria-pressed"), "true");
  await page.click("#speed");
  await page.click("#play");
  assert.equal(await page.getAttribute("#sound", "aria-pressed"), "false");
  await page.click("#sound");
  assert.equal(await page.getAttribute("#sound", "aria-pressed"), "true");
  await page.keyboard.press("Space");
  assert.equal(await page.textContent("#play"), "Play");
  const paused = await page.inputValue("#seek");
  await page.keyboard.press("n");
  assert.equal(await page.getAttribute("#night", "aria-pressed"), "false");
  assert.equal(await page.inputValue("#seek"), paused);
  // Both flyovers stay outside while Cab stays in the bore.
  async function seek(metres) {
    await page.locator("#seek").evaluate((el, m) => {
      el.value = m;
      el.dispatchEvent(new Event("input"));
    }, metres);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  }
  // Scrubbing selects the departing service even when travelling backwards.
  for (const [d, service] of [
    [0, "S2"],
    [6124, "S7"],
    [10778, "S65"],
    [10777, "S7"],
    [6123, "S2"],
  ]) {
    await seek(d);
    await checkTitle(service);
  }
  for (const d of [5183, 7820]) {
    await seek(d);
    assert.equal(await page.textContent("#camera"), "Cab");
    await seek(d + 100);
    assert.equal(await page.textContent("#camera"), "Chase");
  }
  async function tunnelView() {
    await seek(7250);
    return page.screenshot({
      clip: { x: 240, y: 160, width: 360, height: 160 },
    });
  }
  await page.keyboard.press("c");
  const cab = await tunnelView();
  assert.equal(await page.textContent("#camera"), "Cab");
  await page.keyboard.press("c");
  assert.equal(await page.textContent("#camera"), "Aerial");
  assert(!(await tunnelView()).equals(cab), "Aerial switched to Cab");
  for (const d of [3600, 4200, 4900, 5250, 6450, 6700, 7450, 7900, 6700]) {
    await seek(d);
    assert.equal(await page.textContent("#camera"), "Aerial");
  }
  await page.keyboard.press("c");
  assert.equal(await page.textContent("#camera"), "Scenic");
  assert(!(await tunnelView()).equals(cab), "Missing Scenic cutaway");
  await seek(4200);
  assert.equal(await page.textContent("#camera"), "Scenic");
  await page.keyboard.press("c");
  assert.equal(await page.textContent("#camera"), "Trackside");
  assert(!(await tunnelView()).equals(cab), "Missing Trackside cutaway");
  await page.keyboard.press("c");
  assert.equal(await page.textContent("#camera"), "Cab");
  await page.keyboard.press("c");
  await page.keyboard.press("c");
  for (const d of [
    4880, 4950, 5180, 5184, 5230, 5710, 6550, 6690, 6860, 13698, 14352,
  ]) {
    await seek(d);
    assert.equal(await page.textContent("#camera"), "Scenic");
  }
  await seek(6514);
  assert.equal(await page.textContent("#place"), "Nová budova Národního muzea");
  await seek(18393);
  assert.equal(await page.textContent("#place"), "Waltrovka");
  await seek(6650);
  assert.equal(await page.textContent("#place"), "Národní muzeum");
  await seek(7164);
  assert.equal(await page.textContent("#place"), "Bazilika svaté Ludmily");
  await seek(7850);
  assert.equal(await page.textContent("#camera"), "Scenic");
  await page.keyboard.press("c");
  assert.equal(await page.textContent("#camera"), "Trackside");
  for (const d of [
    95, 1400, 2930, 4340, 6124, 7390, 9130, 9950, 10778, 13695, 14345, 15348,
    18694,
  ]) {
    await seek(d);
    assert.equal(await page.textContent("#camera"), "Trackside");
  }
  await page.keyboard.press("c");
  assert.equal(await page.textContent("#camera"), "Chase");
  await page.keyboard.press("t");
  assert.equal(await page.textContent("#camera"), "Trackside");
  await page.keyboard.press("c");
  await page.keyboard.press("m");
  assert.equal(await page.getAttribute("#sound", "aria-pressed"), "false");
  await page.keyboard.press("m");
  await page.click("#reset");
  await page.click("#night");

  await page.keyboard.press("Space");
  for (const name of ["Cab", "Aerial", "Scenic", "Trackside", "Chase"]) {
    await page.keyboard.press("c");
    assert.equal(await page.textContent("#camera"), name);
  }
  for (const target of [
    500, 1280, 2783, 4200, 5480, 6124, 6614, 7244, 7924, 9874, 10778, 13578,
    14278, 15348, 17478, 18694,
  ]) {
    if (process.argv.includes("--quick")) {
      await page.locator("#seek").evaluate((el, t) => {
        el.value = t - 15;
        el.dispatchEvent(new Event("input"));
      }, target);
    }
    await page.waitForFunction(
      (t) => +document.getElementById("seek").value >= t,
      target,
      { timeout: 100000 },
    );
    if (target === 6124) await page.keyboard.press("n");
    console.log(await page.textContent("#caption"));
    if ([6124, 10778, 15348].includes(target)) {
      await page.waitForTimeout(500);
      assert.equal(await page.inputValue("#seek"), String(target));
      if (target !== 15348) {
        const [from, to] = target === 6124 ? ["S2", "S7"] : ["S7", "S65"];
        await checkTitle(from);
        await page.waitForFunction(
          (to) => document.getElementById("service").textContent === to,
          to,
        );
        await checkTitle(to);
        assert.equal(await page.inputValue("#seek"), String(target));
      }
    }
  }
  // The range input rounds to the nearest metre before the vehicle stops.
  await page.waitForFunction(
    () => document.getElementById("play").textContent === "Replay",
  );
  await page.click("#play");
  await page.waitForFunction(
    () => +document.getElementById("seek").value < 100,
  );
  assert.equal(await page.textContent("#play"), "Pause");
  await checkTitle("S2");
  await page.waitForSelector("#detail", { state: "hidden" });
  assert.deepEqual(errors, []);
  console.log("Offline ride and replay passed");
} finally {
  await browser.close();
}
