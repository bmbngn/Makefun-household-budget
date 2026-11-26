// DompetKu — program penyerahan (Node 22, pustaka standar saja).
// Menyalin app/ dan screenshots/ dari samping berkas ini ke /output lalu
// menulis /output/dossier.json lewat pustaka make.fun yang divendor.
// Di luar kontainer grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const shots = join(root, "screenshots");

mkdirSync(outDir, { recursive: true });
cpSync(join(root, "app"), join(outDir, "app"), { recursive: true });
mkdirSync(join(outDir, "screenshots"), { recursive: true });
if (existsSync(shots)) cpSync(shots, join(outDir, "screenshots"), { recursive: true });

// Batas-batas yang dipakai penilai: paling banyak 4 tangkapan layar yang
// masing-masing paling besar 256 KiB, app/ paling banyak 993 berkas dan
// direktori serta 16 MiB, dan teks dossier paling besar 160 KiB.
writeFileSync(
  join(outDir, "dossier.json"),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
