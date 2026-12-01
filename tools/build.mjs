#!/usr/bin/env node
/*
 * Build the extension ZIP and a .xpi copy for temporary Firefox installs.
 * The package contains only the `extension/` directory, never tests or tools.
 */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "extension", "manifest.json"), "utf8"));
const filename = `vitrine-${manifest.version}.zip`;
const output = join(root, "dist", filename);

mkdirSync(join(root, "dist"), { recursive: true });

const result = spawnSync(
  "npx",
  [
    "web-ext",
    "build",
    "--source-dir",
    "extension",
    "--artifacts-dir",
    "dist",
    "--filename",
    filename,
    "--overwrite-dest"
  ],
  { cwd: root, stdio: "inherit", shell: process.platform === "win32" }
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

copyFileSync(output, join(root, "dist", `vitrine-${manifest.version}.xpi`));
console.log(`\nPacotes:\n  dist/${filename}\n  dist/vitrine-${manifest.version}.xpi`);
