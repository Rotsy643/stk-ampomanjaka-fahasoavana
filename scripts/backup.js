// Sauvegarde toutes les tables en JSON dans backups/AAAA-MM-JJ/ (garde les 14 dernières).
// Usage : npm run backup
//   - en ligne : TURSO_DATABASE_URL et TURSO_AUTH_TOKEN dans le fichier .env
//   - sur l'ordinateur : sans variables, lit data/stk.db (et copie data/uploads)
const fs = require("fs");
const path = require("path");
const { createClient } = require("@libsql/client");

try {
  for (const l of fs.readFileSync(".env", "utf8").split("\n")) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}

const remote = process.env.TURSO_DATABASE_URL;
const client = createClient({ url: remote || "file:data/stk.db", authToken: process.env.TURSO_AUTH_TOKEN });
const dest = path.join(process.cwd(), "backups", new Date().toISOString().slice(0, 10));

(async () => {
  fs.mkdirSync(dest, { recursive: true });
  const tables = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  const dump = {};
  for (const { name } of tables.rows) {
    const r = await client.execute(`SELECT * FROM "${name}"`);
    dump[name] = r.rows.map(row => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));
  }
  fs.writeFileSync(path.join(dest, "base.json"), JSON.stringify(dump, null, 1));
  const uploads = path.join(process.cwd(), "data", "uploads");
  if (!remote && fs.existsSync(uploads)) fs.cpSync(uploads, path.join(dest, "uploads"), { recursive: true });
  const all = fs.readdirSync(path.join(process.cwd(), "backups")).sort();
  for (const old of all.slice(0, Math.max(0, all.length - 14))) {
    fs.rmSync(path.join("backups", old), { recursive: true, force: true });
  }
  console.log("Sauvegarde terminée : " + dest + (remote ? " (les fichiers en ligne ne sont pas copiés)" : ""));
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
