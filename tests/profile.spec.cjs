const { test, expect } = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");

const scenarios = [
  {
    value: "success",
    status: "200 OK",
    layers: ["React", "Java", "PostgreSQL", "Java", "React"],
    failures: 0,
  },
  { value: "validation", status: "400 Bad Request", layers: ["React", "Java", "React"], failures: 1 },
  {
    value: "database",
    status: "503 Service Unavailable",
    layers: ["React", "Java", "PostgreSQL", "Java", "React"],
    failures: 2,
  },
];

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ulul");
});

async function freeze(page) {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 3000));
}

async function layout(page) {
  const errors = await page.evaluate(() => {
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push("Horizontal overflow");
    for (const element of document.querySelectorAll(
      "section,footer,button,a,select,h1,.result,.simulator",
    )) {
      if (!element.offsetWidth) continue;
      if (element.scrollWidth > element.clientWidth + 1) issues.push("Clipping: " + element.className);
      if (element.matches("button,a,select") && (element.offsetWidth < 44 || element.offsetHeight < 44))
        issues.push("Target size: " + element.className);
    }
    return issues;
  });
  expect(errors).toEqual([]);
}

async function scan(page, state) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const summary = results.violations.flatMap((v) =>
    v.nodes.map((n) => [v.id, n.target, n.failureSummary]),
  );
  const review = results.incomplete.map((v) => [v.id, v.nodes.map((n) => n.target)]);
  await test
    .info()
    .attach(state, {
      body: JSON.stringify({ summary, review, passedRules: results.passes.length }, null, 2),
      contentType: "application/json",
    });
  if (review.length) console.log(state, "manual review:", review.map(([rule]) => rule).join(", "));
  expect.soft(summary, state).toEqual([]);
}

for (const width of [320, 390, 768, 1024, 1440])
  test("responsive controls at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const i of [0, 2, 1]) {
      await page.locator(".level").nth(i).click();
      await expect(page.locator(".skill").nth(i)).toHaveAttribute("aria-pressed", "true");
      await page
        .locator(".skill")
        .nth((i + 1) % 3)
        .click();
      await expect(page.locator(".level").nth((i + 1) % 3)).toHaveAttribute("aria-pressed", "true");
      await layout(page);
    }
  });

test("system theme, manual preference and reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const toggle = page.locator(".theme");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("storage unavailable", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("disabled");
      },
    }),
  );
  await page.reload();
  await page.locator(".theme").click();
  await expect(page.locator(".theme")).toHaveAttribute("aria-pressed", "true");
});

test("keyboard activation, wraparound and focus return", async ({ page }) => {
  await page.keyboard.press("Tab");
  await expect(page.locator(".theme")).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await expect(page.locator(".link")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".level").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Previous layer" }).press("Enter");
  await expect(page.locator(".current")).toHaveText("Database");
  await page.getByRole("button", { name: "Next layer" }).press("Space");
  await expect(page.locator(".current")).toHaveText("Frontend");
  await page.locator(".run").press("Enter");
  await page.locator(".back").press("Space");
  await expect(page.locator(".skill").first()).toBeFocused();
});

test("stop, switch, replay and cancel via diagram", async ({ page }) => {
  await freeze(page);
  const run = page.locator(".run");
  await run.click();
  await page.clock.runFor(1250);
  await run.click();
  await page.clock.runFor(7000);
  await expect(page.locator(".trace")).toBeHidden();
  await run.click();
  await page.locator("select").selectOption("validation");
  await expect(page.locator(".trace")).toBeHidden();
  await run.click();
  await page.clock.runFor(3750);
  await expect(page.locator(".result")).toContainText("400");
  await run.click();
  await expect(page.locator(".trace li:visible")).toHaveCount(1);
  await page.locator(".level").last().click();
  await page.clock.runFor(5000);
  await expect(page.locator(".current")).toHaveText("Database");
});

for (const { width, theme } of [
  { width: 390, theme: "light" },
  { width: 1280, theme: "dark" },
]) {
  test.describe(theme + " " + width, () => {
    test.use({ viewport: { width, height: 844 }, colorScheme: theme });
    test("axe profile and selected layers", async ({ page }) => {
      for (const index of [1, 0, 2]) {
        await page.locator(".skill").nth(index).click();
        await scan(page, "layer-" + index);
      }
    });
    for (const scenario of scenarios)
      test(scenario.value + " trace and accessibility", async ({ page }) => {
        await freeze(page);
        const requests = [];
        page.on("request", (req) => requests.push(req.url()));
        await page.locator("#scenario").selectOption(scenario.value);
        await page.locator(".run").click();
        for (const [i, layer] of scenario.layers.entries()) {
          await expect(page.locator(".level[aria-pressed=true] text")).toHaveText(layer);
          await expect(page.locator(".trace li:visible")).toHaveCount(i + 1);
          if (i === 1) {
            expect(
              await page.locator(".moving").evaluate((el) => getComputedStyle(el).animationName),
            ).toBe("none");
          }
          await layout(page);
          await page.clock.runFor(1250);
        }
        await expect(page.locator(".result")).toContainText(scenario.status);
        await expect(page.getByRole("status")).toContainText("Simulation complete. " + scenario.status);
        await expect(
          page.getByRole("list", { name: "Request steps" }).getByRole("listitem"),
        ).toHaveCount(scenario.layers.length);
        await expect(page.locator(".trace li strong")).toHaveText(scenario.layers);
        await expect(page.locator(".trace li.failed")).toHaveCount(scenario.failures);
        expect(requests).toEqual([]);
        // axe schedules its own timers, so run scans with the browser clock ticking.
        await page.clock.resume();
        await scan(page, "completed");
        await layout(page);
        await page.locator(".run").click();
        await scan(page, "running");
      });
  });
}
test("error contrast on a solid background in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await freeze(page);
  await page.selectOption("#scenario", "database");
  await page.locator(".run").click();
  await page.clock.runFor(2500);
  await expect(page.locator(".result")).toContainText("Connection timed out");
  for (const theme of ["dark", "light"]) {
    const contrast = await page.locator(".result").evaluate((element) => {
      const luminance = (rgb) =>
        rgb
          .match(/\d+/g)
          .slice(0, 3)
          .map((n) => n / 255)
          .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
          .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0.05);
      const foreground = luminance(getComputedStyle(element).color);
      const footer = getComputedStyle(element.parentElement);
      if (!footer.backgroundColor.startsWith("rgb(") || footer.backgroundImage !== "none") return 0;
      const background = luminance(footer.backgroundColor);
      return Math.max(foreground / background, background / foreground);
    });
    expect(contrast, theme).toBeGreaterThanOrEqual(4.5);
    await page.locator(".theme").click();
  }
});

test("animation enabled and accessible controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.getByRole("combobox", { name: "Request scenario" })).toBeVisible();
  await freeze(page);
  await page.getByRole("button", { name: "Run simulation" }).click();
  await expect(page.getByRole("status")).toContainText("Running simulation");
  await page.clock.runFor(1250);
  await expect(page.locator(".moving")).toHaveCSS("animation-name", "send");
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Simulation stopped.");
});

test("HTTP compression negotiation and preview isolation", async ({ request }) => {
  const get = (encoding) => request.get("/", { headers: { "Accept-Encoding": encoding } });
  const plain = await get("gzip;q=0, identity");
  const zipped = await get("gzip");
  expect(plain.headers()["content-encoding"]).toBeUndefined();
  expect(zipped.headers()["content-encoding"]).toBe("gzip");
  expect(zipped.headers()["vary"]).toBe("Accept-Encoding");
  expect(await zipped.text()).toBe(await plain.text());
  expect(+zipped.headers()["content-length"]).toBeLessThan(+plain.headers()["content-length"]);
  expect((await request.get("/package.json")).status()).toBe(404);
});
