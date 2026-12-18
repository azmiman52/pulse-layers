// Serve only the profile, even when this folder contains private test artifacts.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { gzip } = require("node:zlib");
const host = "127.0.0.1";
const port = Number(process.env.AVEFOLD_PORT || 4173);
http
  .createServer((req, res) => {
    if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405, { Allow: "GET, HEAD" }).end();
    if (!["/", "/index.html"].includes(req.url.split("?")[0])) return res.writeHead(404).end();
    fs.readFile(path.join(__dirname, "index.html"), (error, html) => {
      if (error) return res.writeHead(500).end();
      const headers = {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        Vary: "Accept-Encoding",
        "X-Content-Type-Options": "nosniff",
      };
      const acceptsGzip = (req.headers["accept-encoding"] || "").split(",").some((entry) => {
        const [encoding, quality = "1"] = entry
          .trim()
          .toLowerCase()
          .split(/\s*;\s*q\s*=\s*/);
        return encoding === "gzip" && Number(quality) > 0;
      });
      function send(body) {
        res.writeHead(200, { ...headers, "Content-Length": body.length });
        res.end(req.method === "HEAD" ? undefined : body);
      }
      if (!acceptsGzip) return send(html);
      gzip(html, (err, compressed) => {
        if (err) return send(html);
        headers["Content-Encoding"] = "gzip";
        send(compressed);
      });
    });
  })
  .listen(port, host, () => console.log("http://" + host + ":" + port));
