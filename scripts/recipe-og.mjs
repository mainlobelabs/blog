// Generate a self-contained SVG recipe banner and its PNG social card.
// Usage: bun run scripts/recipe-og.mjs --input path/to/banner.json --output path/to/recipe
// Default input: the recipe's banner.json. Mockups: bun run scripts/recipe-og.mjs --mockups
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { createElement as h } from "satori/jsx";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const W = 1200;
const H = 630;
const C = {
  bg: "#0B1014",
  panel: "#111B24",
  line: "#1B2530",
  text: "#D7DEE4",
  muted: "#A8B4C0",
  amber: "#E8A33D",
};
const fonts = [
  { name: "Instrument Sans", data: readFileSync(join(ROOT, "static/fonts/instrument-sans-400.woff")), weight: 400 },
  { name: "Instrument Sans", data: readFileSync(join(ROOT, "static/fonts/instrument-sans-500.woff")), weight: 500 },
  { name: "Instrument Sans", data: readFileSync(join(ROOT, "static/fonts/instrument-sans-600.woff")), weight: 600 },
  { name: "Instrument Sans", data: readFileSync(join(ROOT, "static/fonts/instrument-sans-700.woff")), weight: 700 },
];
const d = (style, ...children) => h("div", { style: { display: "flex", ...style } }, ...children);
const fmt = (value) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
const label = (style, value) => d(style, value);
const mono = (style = {}) => ({ fontFamily: "Instrument Sans, sans-serif", textTransform: "uppercase", letterSpacing: "0.08em", ...style });
const panel = (style, ...children) => d({ background: C.panel, border: `1px solid ${C.line}`, padding: 16, boxSizing: "border-box", ...style }, ...children);

const logoData = readFileSync(join(ROOT, "static/img/mainlobe/mainlobe.svg")).toString("base64");
function logo() {
  return d({ flexDirection: "row", alignItems: "center", gap: 12 },
    h("img", { src: `data:image/svg+xml;base64,${logoData}`, style: { width: 96, height: 96, objectFit: "contain" } }),
    d({ flexDirection: "column", gap: 7 },
      d({ flexDirection: "row", alignItems: "center", whiteSpace: "nowrap" },
        label({ fontSize: 26, fontWeight: 700, lineHeight: 1, color: C.text }, "[main"),
        label({ fontSize: 26, fontWeight: 700, lineHeight: 1, color: C.amber }, "·"),
        label({ fontSize: 26, fontWeight: 700, lineHeight: 1, color: C.text }, "lobe] labs"),
      ),
      label({ ...mono({ fontSize: 14 }), color: C.muted }, "Independent LLM research"),
    ),
  );
}

function modelBlock(data) {
  return d({ flexDirection: "column", gap: 9 },
    label({ ...mono({ fontSize: 16 }), color: C.amber }, "Model"),
    label({ fontSize: 44, fontWeight: 700, lineHeight: 1.05, color: C.text, whiteSpace: "nowrap" }, data.model),
    label({ fontSize: 18, lineHeight: 1.35, color: C.muted }, data.fullModel),
  );
}

function hardwareBlock(data) {
  const highlights = [data.hardware, data.gpuMemory, data.powerLimit, data.parallelism].filter(Boolean);
  return panel({ flexDirection: "column", gap: 10 },
    label({ ...mono({ fontSize: 15 }), color: C.amber }, "Hardware highlights"),
    ...highlights.map((item) => d({ flexDirection: "row", alignItems: "flex-start", gap: 9 },
      d({ width: 6, height: 6, marginTop: 6, background: C.amber }),
      label({ fontSize: 16, lineHeight: 1.35, color: C.text }, item),
    )),
  );
}

function sessionRows(data) {
  const contexts = data.kvContexts;
  const capContext = data.capContext;
  return d({ flexDirection: "column", gap: 10, width: "100%" },
    d({ justifyContent: "flex-end", ...mono({ fontSize: 11, color: C.muted }) },
      label({}, "Sessions by context"),
    ),
    ...contexts.map((context) => {
      const sessions = Math.floor(data.kvPoolTokens / context);
      return d({ alignItems: "center", gap: 10, width: "100%" },
        d({ flex: 1, flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 3 },
          ...Array.from({ length: sessions }, () => d({ width: 12, height: 16, background: C.amber })),
        ),
        label({ width: 90, textAlign: "right", ...mono({ fontSize: 14, color: C.muted }) }, `${Math.floor(context / 1000)}k${context === capContext ? "*" : ""}`),
        label({ width: 55, textAlign: "right", ...mono({ fontSize: 16, color: C.amber }) }, `${sessions}×`),
      );
    }),
  );
}

function kvPanel(data) {
  return panel({ flex: 1, flexDirection: "column", justifyContent: "center", gap: 12, paddingBottom: 24 },
    d({ justifyContent: "space-between", alignItems: "center" },
      label({ ...mono({ fontSize: 16 }), color: C.amber }, "KV pool"),
      label({ ...mono({ fontSize: 15 }), color: C.amber }, `${data.precision} precision retained`),
    ),
    d({ flexDirection: "row", alignItems: "center", gap: 30 },
      d({ width: 250, flexDirection: "column", gap: 7 },
        label({ fontSize: 60, fontWeight: 700, lineHeight: 1, color: C.amber }, fmt(data.kvPoolTokens)),
        label({ fontSize: 17, lineHeight: 1.3, color: C.muted }, "tokens of pooled KV capacity"),
      ),
      d({ flex: 1, minWidth: 0, paddingLeft: 24 }, d({ flexDirection: "column", gap: 8 },
        sessionRows(data),
        ...(data.capNote ? [label({ fontSize: 11, lineHeight: 1.3, color: C.muted }, data.capNote)] : []),
      )),
    ),
  );
}

function benchmarkPanel(data) {
  const max = Math.max(...data.decodePerChat);
  return panel({ flex: 1, flexDirection: "column", justifyContent: "center", gap: 12 },
    d({ justifyContent: "space-between", alignItems: "center" },
      label({ ...mono({ fontSize: 16 }), color: C.amber }, "Decode/chat · tok/s"),
      label({ ...mono({ fontSize: 14 }), color: C.muted }, "Concurrent chats"),
    ),
    d({ flexDirection: "column", gap: 10, width: "100%" },
      ...data.chats.map((chat, index) => d({ alignItems: "center", gap: 10 },
        label({ width: 80, color: C.muted, fontSize: 16 }, `${chat} chat${chat === 1 ? "" : "s"}`),
        d({ flex: 1, height: 18, background: C.line },
          d({ width: `${(data.decodePerChat[index] / max) * 100}%`, height: "100%", background: C.amber }),
        ),
        label({ width: 85, textAlign: "right", color: C.text, fontSize: 17 }, fmt(data.decodePerChat[index])),
      )),
    ),
    d({ justifyContent: "space-between", gap: 12, borderTop: `1px solid ${C.line}`, paddingTop: 9, ...mono({ fontSize: 14 }) },
      label({ color: C.muted }, "Median TTFT"),
      label({ color: C.text }, data.chats.map((chat, index) => `${chat}× ${fmt(data.ttftSeconds[index])}s`).join("  ·  ")),
    ),
  );
}

function footer(data) {
  return d({ justifyContent: "space-between", alignItems: "center", gap: 20, borderTop: `1px solid ${C.line}`, paddingTop: 12, ...mono({ fontSize: 15 }) },
    label({ color: C.muted }, data.workload),
    label({ color: C.amber }, data.hardware),
  );
}

function combinedDesign(data) {
  return d({ width: W, height: H, background: C.bg, padding: 34, boxSizing: "border-box", flexDirection: "column", fontFamily: "Instrument Sans, sans-serif" },
    d({ justifyContent: "space-between", alignItems: "center", ...mono({ fontSize: 15 }) },
      label({ color: C.amber }, data.eyebrow || "Inference recipe"),
      label({ color: C.muted }, "Main Lobe Labs"),
    ),
    d({ flex: 1, flexDirection: "row", gap: 26, paddingTop: 20, paddingBottom: 14, minHeight: 0 },
      d({ width: 340, flexDirection: "column", justifyContent: "space-between", gap: 18, minHeight: 0 },
        logo(),
        modelBlock(data),
        hardwareBlock(data),
      ),
      d({ flex: 1, minWidth: 0, flexDirection: "column", gap: 40, minHeight: 0 },
        kvPanel(data),
        benchmarkPanel(data),
      ),
    ),
    footer(data),
  );
}

async function render(element, svgFile, pngFile) {
  const svg = await satori(element, { width: W, height: H, fonts, loadGoogleFonts: false });
  writeFileSync(svgFile, svg);
  const png = new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng();
  writeFileSync(pngFile, png);
  return { svgFile, pngFile };
}

const args = process.argv.slice(2);
let mockups = false;
let inputOption;
let outputOption;
const positional = [];
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--mockups") {
    mockups = true;
    continue;
  }
  if (arg === "--input" || arg === "--output") {
    const value = args[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`Missing value for ${arg}`);
    if (arg === "--input") inputOption = value;
    else outputOption = value;
    index += 1;
    continue;
  }
  if (arg.startsWith("--")) throw new Error(`Unknown option: ${arg}`);
  positional.push(arg);
}
if (positional.length > 1) throw new Error("Expected at most one recipe directory");
if (outputOption && positional.length) throw new Error("Use either a recipe directory or --output, not both");

const defaultRecipeDir = join(ROOT, "content/recipes/serving-nemochonk-nano-blackwell-rtx-pro-5000-x2");
const recipeDir = outputOption ? resolve(ROOT, outputOption) : positional[0] ? resolve(ROOT, positional[0]) : defaultRecipeDir;
const inputFile = inputOption ? resolve(ROOT, inputOption) : join(recipeDir, "banner.json");
const data = JSON.parse(readFileSync(inputFile, "utf8"));
const requiredFields = ["model", "fullModel", "hardware", "gpuMemory", "powerLimit", "parallelism", "kvPoolTokens", "kvContexts", "precision", "workload", "chats", "decodePerChat", "ttftSeconds"];
for (const field of requiredFields) {
  if (data[field] === undefined || data[field] === null || data[field] === "") throw new Error(`Missing required banner input "${field}" in ${inputFile}`);
}
for (const field of ["kvContexts", "chats", "decodePerChat", "ttftSeconds"]) {
  if (!Array.isArray(data[field]) || data[field].length === 0 || data[field].some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    throw new Error(`Banner input "${field}" must be a non-empty array of finite numbers`);
  }
}
if (data.chats.length !== data.decodePerChat.length || data.chats.length !== data.ttftSeconds.length) {
  throw new Error("Banner inputs chats, decodePerChat, and ttftSeconds must have equal lengths");
}
if (!Number.isFinite(data.kvPoolTokens) || data.kvPoolTokens <= 0) throw new Error("Banner input kvPoolTokens must be a positive finite number");

mkdirSync(recipeDir, { recursive: true });
const element = combinedDesign(data);

if (mockups) {
  const outputDir = "/tmp/mrzk-recipe-og";
  mkdirSync(outputDir, { recursive: true });
  const result = await render(element, join(outputDir, "combined.svg"), join(outputDir, "combined.png"));
  console.log(`mockup ${result.svgFile}`);
  console.log(`mockup ${result.pngFile}`);
} else {
  const result = await render(element, join(recipeDir, "banner.svg"), join(recipeDir, "og.png"));
  console.log(`input ${inputFile}`);
  console.log(`svg ${result.svgFile}`);
  console.log(`og  ${result.pngFile}`);
}
