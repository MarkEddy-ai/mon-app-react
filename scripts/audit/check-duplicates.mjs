import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceRoot = path.join(root, "src");
const extensions = new Set([".js", ".jsx", ".ts", ".tsx"]);
const moneyLibrary = path.join(sourceRoot, "lib", "formatMoney.js");
const portLibrary = path.join(sourceRoot, "lib", "portCodes.js");

async function listSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listSourceFiles(absolute));
    else if (extensions.has(path.extname(entry.name))) files.push(absolute);
  }
  return files;
}

const failures = [];
for (const file of await listSourceFiles(sourceRoot)) {
  const content = await readFile(file, "utf8");
  const relative = path.relative(root, file);

  if (file !== moneyLibrary) {
    const declarations = [
      ...content.matchAll(/^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm),
      ...content.matchAll(/^\s*(?:export\s+)?(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/gm),
    ];
    const isMoneyHelper = (name) =>
      /^(?:format.*(?:money|montant|centime|dzd)|(?:parse|convert).*(?:money|montant|centime|dzd)|(?:money|montant|centime|dzd).*format|(?:centimes|dzd)to(?:centimes|dzd))$/i.test(name);
    const localMoneyHelpers = declarations
      .map((match) => match[1])
      .filter(isMoneyHelper);
    if (localMoneyHelpers.length) {
      failures.push(`${relative}: helpers monétaires locaux — ${localMoneyHelpers.join(", ")}`);
    }
    if (/\b(?:montant|tarif|solde|facture)\w*Centimes\s*\/\s*100\b/i.test(content)) {
      failures.push(`${relative}: conversion centimes/DZD locale`);
    }
    if (/Math\.round\s*\([^;\n]*(?:montant|tarif|dzd)[^;\n]*\*\s*100\b/i.test(content)) {
      failures.push(`${relative}: conversion monétaire flottante locale`);
    }
  }

  const portHelperDeclaration =
    /^\s*(?:export\s+)?function\s+(?:normaliserCodePort|normalizePortCode|createPortLookup)\s*\(|^\s*(?:export\s+)?(?:const|let)\s+(?:normaliserCodePort|normalizePortCode|createPortLookup)\s*=/im;
  if (file !== portLibrary && portHelperDeclaration.test(content)) {
    failures.push(`${relative}: normalisation/résolution de port redéclarée hors de src/lib/portCodes.js`);
  }
}

if (failures.length) {
  console.error("Échec — helpers monétaires ou de port dupliqués détectés :");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("OK — conversions monétaires et résolution de port centralisées.");
}
