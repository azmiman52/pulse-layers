const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const url = "http://127.0.0.1:4173/";
fs.mkdirSync("reports", { recursive: true });
for (const profile of ["mobile", "desktop"]) {
  const args = [
    path.resolve("node_modules/lighthouse/cli/index.js"),
    url,
    "--quiet",
    "--chrome-flags=--headless --no-first-run --disable-extensions",
    "--only-categories=performance,accessibility,best-practices,seo",
    "--output=html",
    "--output=json",
    "--output-path=./reports/" + profile,
    ...(profile === "desktop" ? ["--preset=desktop"] : []),
  ];
  const run = spawnSync(process.execPath, args, {
    stdio: "inherit",
    timeout: 120000,
  });
  if (run.status !== 0) throw run.error || new Error(profile + " audit failed");
  const result = JSON.parse(
    fs.readFileSync("reports/" + profile + ".report.json", "utf8"),
  );
  console.log(profile, result.finalDisplayedUrl, result.runWarnings);
  for (const category of Object.values(result.categories)) {
    console.log(category.title, Math.round(category.score * 100));
    for (const { id, weight } of category.auditRefs) {
      const item = result.audits[id];
      if (item.score !== null && item.score < 1 && weight > 0)
        console.log(id, item.displayValue || item.title);
    }
  }
}
