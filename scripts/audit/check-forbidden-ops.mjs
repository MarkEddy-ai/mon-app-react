import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceExtensions = new Set([".js", ".jsx", ".ts", ".tsx"]);
const rules = [
  {
    name: "Supabase côté application",
    roots: ["src"],
    pattern: /@supabase\/supabase-js|\bsupabaseClient\b|\bsupabase\s*\.\s*(?:from|auth)\b/i,
  },
  {
    name: "suppression physique Convex",
    roots: ["convex"],
    pattern: /\b(?:ctx\s*\.\s*)?db\s*\.\s*delete\s*\(/,
  },
  {
    name: "secret de service dans le frontend",
    roots: ["src"],
    pattern: /\b(?:SUPABASE_SERVICE_ROLE_KEY|VITE_[A-Z0-9_]*(?:SERVICE_ROLE|SECRET|PRIVATE_KEY))\b/i,
  },
];

async function listSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === "_generated" || entry.name === "node_modules") continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listSourceFiles(absolute));
    else if (sourceExtensions.has(path.extname(entry.name))) files.push(absolute);
  }
  return files;
}

const failures = [];
for (const rule of rules) {
  for (const rootName of rule.roots) {
    const files = await listSourceFiles(path.join(root, rootName));
    for (const file of files) {
      const content = await readFile(file, "utf8");
      content.split(/\r?\n/).forEach((line, index) => {
        if (rule.pattern.test(line)) {
          failures.push(`${path.relative(root, file)}:${index + 1}: ${rule.name}`);
        }
        rule.pattern.lastIndex = 0;
      });
    }
  }
}

if (failures.length) {
  console.error("Échec — opérations interdites détectées :");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("OK — aucun appel Supabase frontend, secret de service client ou delete Convex détecté.");
}
