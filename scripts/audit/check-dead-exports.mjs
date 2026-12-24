import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceRoot = path.join(root, "src");
const extensions = [".js", ".jsx", ".ts", ".tsx"];

async function listSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listSourceFiles(absolute));
    else if (extensions.includes(path.extname(entry.name))) files.push(absolute);
  }
  return files;
}

function resolveLocalModule(importer, specifier) {
  if (!specifier.startsWith(".")) return null;
  const base = path.resolve(path.dirname(importer), specifier);
  const candidates = [
    base,
    ...extensions.map((extension) => `${base}${extension}`),
    ...extensions.map((extension) => path.join(base, `index${extension}`)),
  ];
  return candidates.find((candidate) => sourceFiles.has(candidate)) || null;
}

function addImportUsage(importer, clause, specifier) {
  const target = resolveLocalModule(importer, specifier);
  if (!target) return;
  const usage = usageByFile.get(target) || { names: new Set(), default: false, namespace: false };
  const trimmed = clause.trim();
  if (/^\*\s+as\s+/.test(trimmed)) usage.namespace = true;
  else {
    const named = trimmed.match(/\{([\s\S]*?)\}/);
    if (named) {
      for (const item of named[1].split(",")) {
        const original = item.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0];
        if (original) usage.names.add(original);
      }
    }
    const defaultPart = trimmed.split(",")[0].trim();
    if (defaultPart && !defaultPart.startsWith("{") && !defaultPart.startsWith("*")) {
      usage.default = true;
    }
  }
  usageByFile.set(target, usage);
}

const sourceFiles = new Set(await listSourceFiles(sourceRoot));
const usageByFile = new Map();
const exportRecords = new Map();

for (const file of sourceFiles) {
  const content = await readFile(file, "utf8");
  const namedExports = new Set();

  for (const match of content.matchAll(/\bimport\s+([\s\S]*?)\s+from\s*["']([^"']+)["'];?/g)) {
    addImportUsage(file, match[1], match[2]);
  }
  for (const match of content.matchAll(/\bexport\s+\{([\s\S]*?)\}\s+from\s*["']([^"']+)["'];?/g)) {
    addImportUsage(file, `{${match[1]}}`, match[2]);
  }
  for (const match of content.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) {
    const target = resolveLocalModule(file, match[1]);
    if (target) {
      const usage = usageByFile.get(target) || { names: new Set(), default: false, namespace: false };
      usage.namespace = true;
      usageByFile.set(target, usage);
    }
  }

  for (const match of content.matchAll(/\bexport\s+(?!default\b)(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) {
    namedExports.add(match[1]);
  }
  for (const match of content.matchAll(/\bexport\s*\{([\s\S]*?)\}(?!\s*from\b)/g)) {
    for (const item of match[1].split(",")) {
      const original = item.trim().split(/\s+as\s+/)[0];
      if (original) namedExports.add(original);
    }
  }
  exportRecords.set(file, {
    namedExports,
    hasDefaultExport: /\bexport\s+default\b/.test(content),
  });
}

const dead = [];
for (const [file, exports] of exportRecords) {
  const usage = usageByFile.get(file) || { names: new Set(), default: false, namespace: false };
  for (const name of exports.namedExports) {
    if (!usage.namespace && !usage.names.has(name)) {
      dead.push(`${path.relative(root, file)}: export nommé "${name}" non importé`);
    }
  }
  if (exports.hasDefaultExport && !usage.default && !usage.namespace) {
    dead.push(`${path.relative(root, file)}: export default non importé`);
  }
}

if (dead.length) {
  console.error("Échec — exports sans consommateur détectés :");
  for (const item of dead) console.error(`- ${item}`);
  process.exitCode = 1;
} else {
  console.log("OK — chaque export local détecté possède un import consommateur.");
}
