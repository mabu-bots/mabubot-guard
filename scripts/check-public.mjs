// Public-readiness scan: secrets, webhook URLs, snowflake-looking literals
// (outside tests/fixtures), private IPs, tailnet names and personal
// infrastructure references must not appear in the repository.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const SKIP_DIRS = new Set(["node_modules", "dist", "data", ".git"]);
const SKIP_FILES = new Set(["package-lock.json", "scripts/check-public.mjs"]);
const RULES = [
  [
    "discord token shape",
    /[A-Za-z0-9_-]{24}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}/,
  ],
  ["webhook URL", /discord(?:app)?\.com\/api\/webhooks\//],
  ["snowflake literal", /(?<![\d.])\d{17,20}(?![\d.])/],
  [
    "private IP",
    /\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+\.\d+\b|\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+\b/,
  ],
  ["tailnet name", /\.ts\.net\b|tailnet/i],
  ["personal infra reference", /ConoHa|\/root\/|minase/i],
];
const violations = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else check(p);
  }
}
function check(file) {
  const rel = relative(root, file);
  if (SKIP_FILES.has(rel) || rel.startsWith("tests/fixtures/")) return;
  if (
    !/\.(ts|js|mjs|cjs|json|md|yml|yaml|example|sh|bat|txt)$/.test(rel) &&
    !rel.endsWith(".gitignore")
  )
    return;
  const text = readFileSync(file, "utf8");
  for (const [label, re] of RULES) {
    for (const m of text.matchAll(new RegExp(re, "g"))) {
      // Clearly-fake fixture IDs (111..., 222...) are allowed.
      if (label === "snowflake literal" && /^(\d)\1+$/.test(m[0])) continue;
      violations.push(`${rel}: ${label}: ${m[0].slice(0, 40)}`);
      break;
    }
  }
}
walk(root);
if (violations.length) {
  console.error("Public scan violations:\n" + violations.join("\n"));
  process.exit(1);
}
console.log("check-public: OK");
