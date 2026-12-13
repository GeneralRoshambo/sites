"use strict";

/*
  Haylett & Co. form server.
  No dependencies. Serves the static site, accepts one form, writes JSON lines.

  Run:  node server.js
  Reads PORT and FORM_SECRET from .env (see .env.example).
*/

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const LOG_FILE = path.join(DATA_DIR, "enquiries.jsonl");
const MAX_BODY = 32 * 1024;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const TOKEN_HOURS = 12;

function loadEnv() {
  const file = path.join(ROOT, ".env");
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 3007);
const SECRET = process.env.FORM_SECRET || "";

// The business name for the error pages. The page text uses config.js.
const BRAND = "Haylett &amp; Co.";

if (!SECRET) {
  console.warn("FORM_SECRET is empty. Copy .env.example to .env and set it.");
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

const buckets = new Map();

function bucketFor(now) {
  return Math.floor(now / (TOKEN_HOURS * 60 * 60 * 1000));
}

function tokenFor(bucket) {
  return crypto
    .createHmac("sha256", SECRET)
    .update("haylett-form:" + bucket)
    .digest("hex")
    .slice(0, 32);
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function tokenIsValid(value) {
  if (!value || !SECRET) return false;
  const now = Date.now();
  return (
    safeEqual(value, tokenFor(bucketFor(now))) ||
    safeEqual(value, tokenFor(bucketFor(now) - TOKEN_HOURS * 60 * 60 * 1000))
  );
}

function allowed(ip) {
  const now = Date.now();
  const hits = (buckets.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) {
    buckets.set(ip, hits);
    return false;
  }
  hits.push(now);
  buckets.set(ip, hits);
  return true;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({ "Cache-Control": "no-store" }, headers));
  res.end(body);
}

function sendFile(res, status, file, type, method) {
  const stream = fs.createReadStream(file);
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": type.startsWith("font/") ? "public, max-age=31536000, immutable" : "no-cache"
  });
  if (method === "HEAD") {
    stream.destroy();
    res.end();
    return;
  }
  stream.pipe(res);
  stream.on("error", () => res.destroy());
}

function errorPage(title, line) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title><meta name="robots" content="noindex">
<link rel="stylesheet" href="/styles.css"></head>
<body>
<header class="site-head"><div class="wrap head-inner"><a class="wordmark" href="/">${BRAND}</a></div></header>
<main class="wrap page-narrow">
<p class="label"><span class="mark"></span>${escapeHtml(title)}</p>
<h1>${escapeHtml(line)}</h1>
<p>Nothing was sent. Go back and try again, or write to the address in the footer.</p>
<p><a class="link-quiet" href="/#ask">Back to the form</a></p>
</main>
</body>
</html>`;
}

function parseBody(buffer) {
  const out = {};
  const text = buffer.toString("utf8");
  for (const pair of text.split("&")) {
    if (!pair) continue;
    const eq = pair.indexOf("=");
    const key = decodeURIComponent((eq === -1 ? pair : pair.slice(0, eq)).replace(/\+/g, " "));
    const value = eq === -1 ? "" : decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, " "));
    if (!(key in out)) out[key] = value;
  }
  return out;
}

function looksLikeContact(value) {
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const digits = value.replace(/[^0-9]/g, "");
  return email.test(value) || digits.length >= 10;
}

function validate(fields) {
  const errors = [];
  const clean = {};
  for (const key of ["name", "business", "contact", "problem"]) {
    clean[key] = String(fields[key] || "").trim().replace(/\s+/g, " ");
  }
  clean.problem = String(fields.problem || "").trim();
  if (clean.name.length < 2 || clean.name.length > 80) errors.push("name");
  if (clean.business.length < 2 || clean.business.length > 120) errors.push("business");
  if (clean.contact.length < 5 || clean.contact.length > 120 || !looksLikeContact(clean.contact)) {
    errors.push("contact");
  }
  if (clean.problem.length < 10 || clean.problem.length > 2000) errors.push("problem");
  return { errors, clean };
}

function thankYouPage() {
  const file = path.join(ROOT, "thank-you.html");
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  return errorPage("Thank you", "Thank you. We have your note.");
}

function readBody(req, done) {
  let done_ = false;
  const chunks = [];
  let size = 0;
  req.on("data", (chunk) => {
    if (done_) return;
    size += chunk.length;
    if (size > MAX_BODY) {
      done_ = true;
      done(new Error("too large"));
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on("end", () => {
    if (done_) return;
    done_ = true;
    done(null, Buffer.concat(chunks));
  });
  req.on("error", () => {
    if (done_) return;
    done_ = true;
    done(new Error("read failed"));
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === "GET" && pathname === "/api/form-key") {
    if (!SECRET) {
      return send(res, 503, JSON.stringify({ error: "not configured" }), {
        "Content-Type": "application/json; charset=utf-8"
      });
    }
    return send(res, 200, JSON.stringify({ token: tokenFor(bucketFor(Date.now())) }), {
      "Content-Type": "application/json; charset=utf-8"
    });
  }

  if (pathname === "/api/enquiry") {
    if (req.method !== "POST") {
      return send(res, 405, "Use POST.", { "Content-Type": "text/plain; charset=utf-8" });
    }
    if (!SECRET) {
      return send(res, 503, errorPage("Form not ready", "The form is not set up yet."), {
        "Content-Type": "text/html; charset=utf-8"
      });
    }
    const key = req.headers["x-form-key"] || url.searchParams.get("key") || "";
    if (!tokenIsValid(key) && !safeEqual(key, SECRET)) {
      return send(res, 403, errorPage("Not accepted", "This form could not be verified."), {
        "Content-Type": "text/html; charset=utf-8"
      });
    }
    const ip = (req.socket.remoteAddress || "unknown").replace(/^::ffff:/, "");
    if (!allowed(ip)) {
      return send(res, 429, errorPage("Too many notes", "Too many notes from this connection. Try again later."), {
        "Content-Type": "text/html; charset=utf-8"
      });
    }
    return readBody(req, (err, buffer) => {
      if (err) {
        return send(res, 413, errorPage("Too long", "That note was too long to accept."), {
          "Content-Type": "text/html; charset=utf-8"
        });
      }
      const fields = parseBody(buffer);
      const result = validate(fields);
      if (result.errors.length) {
        return send(res, 422, errorPage("Check the form", "Some fields were missing or wrong."), {
          "Content-Type": "text/html; charset=utf-8"
        });
      }
      const record = {
        at: new Date().toISOString(),
        name: result.clean.name,
        business: result.clean.business,
        contact: result.clean.contact,
        problem: result.clean.problem,
        ip,
        agent: String(req.headers["user-agent"] || "").slice(0, 300)
      };
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.appendFileSync(LOG_FILE, JSON.stringify(record) + "\n");
      } catch (e) {
        console.error("Could not write enquiry:", e.message);
        return send(res, 500, errorPage("Not saved", "The note could not be saved."), {
          "Content-Type": "text/html; charset=utf-8"
        });
      }
      return send(res, 200, thankYouPage(), { "Content-Type": "text/html; charset=utf-8" });
    });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, "Method not allowed.", { "Content-Type": "text/plain; charset=utf-8" });
  }

  let rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const file = path.join(ROOT, rel);
  const segments = rel.split(/[\\/]+/).filter(Boolean);
  const hidden = segments.some((seg) => seg.startsWith("."));
  const inData = segments.length && segments[0].toLowerCase() === "data";
  if (!file.startsWith(ROOT + path.sep) || hidden || inData) {
    return send(res, 404, errorPage("Not found", "That page is not here."), {
      "Content-Type": "text/html; charset=utf-8"
    });
  }
  const stat = fs.existsSync(file) && fs.statSync(file);
  if (!stat || !stat.isFile()) {
    return send(res, 404, errorPage("Not found", "That page is not here."), {
      "Content-Type": "text/html; charset=utf-8"
    });
  }
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  return sendFile(res, 200, file, type, req.method);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Haylett & Co. on http://localhost:" + PORT);
  if (!SECRET) console.log("Set FORM_SECRET in .env before sending test notes.");
});
