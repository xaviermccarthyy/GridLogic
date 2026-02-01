const fs = require("fs");
const path = require("path");

const outDir = path.resolve("assets");
const outFile = path.join(outDir, "icon.png");

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

if (fs.existsSync(outFile)) {
  console.log(`Icon already exists at ${outFile}, skipping generation.`);
  process.exit(0);
}

const base64Png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5nX1sAAAAASUVORK5CYII=";

fs.writeFileSync(outFile, Buffer.from(base64Png, "base64"));
console.log(`Icon written to ${outFile}`);
