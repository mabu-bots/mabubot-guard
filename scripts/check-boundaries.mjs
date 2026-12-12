// Layer boundary check: config/platform/domain must not import discord.js;
// domain imports nothing from other layers; platform must not import
// config/discord; only src/config/env.ts may read process.env.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const violations = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".ts")) check(p);
  }
}
function check(file) {
  const rel = relative(root, file);
  const text = readFileSync(file, "utf8");
  const layer = rel.split("/")[1]; // src/<layer>/...
  const imports = [...text.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
  for (const spec of imports) {
    if (
      spec === "discord.js" &&
      ["config", "platform", "domain"].includes(layer)
    )
      violations.push(`${rel}: ${layer} layer must not import discord.js`);
    if (layer === "domain" && /\.\/(config|platform|discord)\//.test(spec))
      violations.push(`${rel}: domain must not import ${spec}`);
    if (layer === "platform" && /\.\/(config|discord)\//.test(spec))
      violations.push(`${rel}: platform must not import ${spec}`);
    if (
      layer === "config" &&
      spec.startsWith(".") &&
      !spec.includes("platform/logger")
    )
      violations.push(`${rel}: config must not import ${spec}`);
  }
  if (rel !== "src/config/env.ts" && /process\.env/.test(text))
    violations.push(
      `${rel}: process.env may only be read in src/config/env.ts`,
    );
}
walk(join(root, "src"));
if (violations.length) {
  console.error("Boundary violations:\n" + violations.join("\n"));
  process.exit(1);
}
console.log("check-boundaries: OK");
