// Restaura as imagens do app a partir dos arquivos .b64 versionados.
// Uso: node scripts/restore-assets.mjs   (ou: bun run restore-assets)
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "client", "src", "assets");
let count = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith(".b64")) {
      const target = path.slice(0, -4);
      writeFileSync(target, Buffer.from(readFileSync(path, "utf8"), "base64"));
      console.log("restaurado:", target);
      count++;
    }
  }
}
walk(root);
console.log(count + " imagens restauradas.");
