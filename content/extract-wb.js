"use strict";
const fs = require("fs");
const h = fs.readFileSync(__dirname + "/wb-sample.html", "utf8");
const title = (h.match(/<title>([^<]+)/) || [])[1];
console.log("title", title);
function extract(html) {
  let chunk = "";
  const patterns = [
    /class="entry-content"[^>]*>([\s\S]*?)<\/div>\s*<footer/i,
    /class="entry-content"[^>]*>([\s\S]*?)<\/div>/i,
    /class="post-content"[^>]*>([\s\S]*?)<\/div>/i,
    /<article[^>]*>([\s\S]*?)<\/article>/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1] && m[1].length > 80) {
      chunk = m[1];
      break;
    }
  }
  if (!chunk) chunk = html;
  return chunk
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#8211;/g, "–")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
const text = extract(h);
console.log("len", text.length);
console.log(text.slice(0, 2000));
