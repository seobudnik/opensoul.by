"use strict";

/**
 * Скачивает тексты постов с Wayback.
 * node content/fetch-wayback.js
 * node content/fetch-wayback.js 30   — только первые N ещё не скачанных
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(__dirname, "wayback-texts.json");
const inv = JSON.parse(fs.readFileSync(path.join(ROOT, "inventory.json"), "utf8"));
const LIMIT = Number(process.argv[2] || 999);

const posts = inv.urls.filter((u) => /^\/20/.test(u.path) && u.archive);
let store = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

function sleep(ms) {
  execFileSync("powershell", ["-NoProfile", "-Command", `Start-Sleep -Milliseconds ${ms}`], {
    stdio: "ignore",
  });
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/&#171;/g, "«")
    .replace(/&#187;/g, "»")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, " ");
}

function extract(html) {
  const rawTitle = decodeEntities((html.match(/<title>([^<]+)/) || [])[1] || "");
  const title = rawTitle
    .split(/—|–|\|/)[0]
    .replace(/Клубный дом.*/i, "")
    .trim();

  const article = (html.match(/<article[^>]*class="[^"]*post-[^"]*"[^>]*>([\s\S]*?)<\/article>/i) || [])[1] || "";
  const scope = article || html;
  const entry = (scope.match(/class="entry-content[^"]*"[^>]*>([\s\S]*?)$/i) || [])[1] || scope;

  // links in content (embeds)
  const links = [];
  const linkRe = /href="(https?:\/\/[^"]+)"[^>]*>([^<]{10,200})</gi;
  let lm;
  while ((lm = linkRe.exec(entry))) {
    if (/belsat|svaboda|ratsyya|youtube|youtu\.be|vimeo/i.test(lm[1])) {
      links.push({ href: lm[1].split("?")[0], text: decodeEntities(lm[2]).trim() });
    }
  }

  const text = decodeEntities(
    entry
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, " ")
      .replace(/<figure[\s\S]*?<\/figure>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  )
    .replace(/ПОЖЕРТВОВАТЬ.*/i, "")
    .replace(/Leave a Reply.*/i, "")
    .trim();

  return { title, text, links };
}

function fetchUrl(url) {
  const tmp = path.join(__dirname, "_wb_tmp.html");
  execFileSync("curl.exe", ["-sL", "-A", "Mozilla/5.0", "--max-time", "90", "-o", tmp, url], {
    stdio: "ignore",
  });
  const html = fs.readFileSync(tmp, "utf8");
  if (/429 Too Many Requests/i.test(html)) return { error: "429", len: html.length };
  if (html.length < 1500) return { error: "short", len: html.length };
  return extract(html);
}

let fetched = 0;
let ok = 0;
let fail = 0;

for (const u of posts) {
  if (fetched >= LIMIT) break;
  if (store[u.path] && !store[u.path].error && (store[u.path].text || "").length + (store[u.path].links || []).length > 0) {
    continue;
  }
  const idUrl = String(u.archive).replace(/\/web\/(\d+)\//, "/web/$1id_/");
  process.stdout.write("GET " + u.path + " ... ");
  let res = fetchUrl(idUrl);
  if (res.error === "429") {
    console.log("429, wait 25s");
    sleep(25000);
    res = fetchUrl(idUrl);
  }
  if (res.error) {
    console.log("FAIL", res.error);
    store[u.path] = { error: res.error, archive: u.archive };
    fail++;
  } else {
    store[u.path] = {
      title: res.title,
      text: res.text,
      links: res.links,
      archive: u.archive,
      len: res.text.length,
    };
    console.log("ok", res.text.length, "links", res.links.length, "|", res.title.slice(0, 60));
    ok++;
  }
  fs.writeFileSync(OUT, JSON.stringify(store, null, 2), "utf8");
  fetched++;
  sleep(7000);
}

const good = Object.values(store).filter((x) => !x.error).length;
console.log("batch fetched", fetched, "ok", ok, "fail", fail, "total good in store", good);
