# Pulse × Layers

A personal profile card for Ulul’Azmi Abdullah Iman. Select a technology to see how I’ve used it, then follow a simulated profile lookup through React, Java and PostgreSQL.

![Dark desktop profile with the Java layer highlighted](docs/desktop.webp)

## Try it

[Open the live demo](https://azmiman52.github.io/pulse-layers/)

Open [index.html](index.html) in a browser. The page includes its own CSS, JavaScript and SVG artwork. No installation, build, account or network connection is required to explore the demo. The LinkedIn link opens an external site.

1. Choose a diagram layer or a skill. The arrows also cycle through the stack.
2. Pick a scenario and select **Run simulation**. Watch the request travel down the left and the response return on the right.
3. Read the ordered trace. **Stop** cancels a run. **Back to skills** restores the selection from before the run.

| Scenario | What to watch for | Simulated result |
| --- | --- | --- |
| Successful request | The API validates a numeric ID, queries PostgreSQL and returns profile data. | 200 OK |
| Validation failure | Java rejects a nonnumeric ID before any database query. | 400 Bad Request |
| Database failure | The database times out. The API returns a temporary failure and the UI suggests a retry. | 503 Service Unavailable |

The diagram demonstrates a possible application architecture. No actual API call or database query is made. The animation runs at a fixed pace to make it readable.

## Implementation

The page uses browser APIs and inline SVG. React, Java and PostgreSQL are the skills shown on the card. A single selection function keeps the diagram, skill buttons and experience text synchronized. Each scenario is an ordered list of steps. One timer advances the active step, and cancellation clears that timer before restoring the previous layer.

The theme follows the device until the visitor picks a preference. If local storage is blocked, that choice lasts for the current page session. The clock uses the Asia/Jakarta time zone.

Native buttons and a select support the keyboard. Screen readers get a start message and a final outcome, with a persistent list for reviewing each step. Reduced motion removes travel animations while preserving arrows, layer changes and the trace.

## Local verification

Use Node.js 24 and npm for development. Chrome is required for Lighthouse.

```sh
npm ci --ignore-scripts
npx playwright install chromium firefox webkit --only-shell
npm test
```

The suite starts an isolated server on port 4175. On Linux, add `--with-deps` to the Playwright install command. The [GitHub Actions workflow](.github/workflows/checks.yml) runs the browser suite on pushes and pull requests.

For an HTTP preview, run `npm start` and open [the local page](http://127.0.0.1:4173/). With that server running, use `npm run audit` in a second terminal. The audit saves mobile and desktop HTML and JSON reports under `reports/`. Only the profile page is served.

## What changed during testing

- WebKit skipped the LinkedIn link when tabbing from the theme switch. An explicit zero tab index kept the link in sequential navigation. The keyboard test also checks that leaving the simulation restores focus to the previous skill.
- A dotted background reduced the contrast of the mobile error text. The status now sits on a solid surface. A regression test checks both themes against a 4.5:1 minimum.
- A paused test clock blocked axe’s own timers. The tests advance the simulation deterministically, then resume the clock for accessibility scans.
- The preview server supports gzip, varies responses by accepted encoding and returns the uncompressed page when requested.

<details>
<summary>Mobile view of the database timeout</summary>

<img src="docs/mobile.webp" width="320" alt="Light mobile profile showing a 503 result and the five simulated request steps">

</details>

## Development tools

I used OpenAI Codex for implementation, test automation, troubleshooting and iterative improvements. The browser tests use Playwright and axe-core. Automated accessibility checks complement testing with assistive technology.
