// Sauvegarde la base (copie cohérente) et les fichiers envoyés dans backups/AAAA-MM-JJ/
// Usage : npm run backup   (garde les 14 dernières sauvegardes)
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const root = process.cwd();
const dest = path.join(root, "backups", new Date().toISOString().slice(0, 10));
fs.mkdirSync(dest, { recursive: true });

const dbFile = path.join(root, "data", "stk.db");
if (!fs.existsSync(dbFile)) { console.error("Base introuvable : " + dbFile); process.exit(1); }

const db = new Database(dbFile, { readonly: true });
db.backup(path.join(dest, "stk.db")).then(() => {
  db.close();
  const uploads = path.join(root, "data", "uploads");
  if (fs.existsSync(uploads)) fs.cpSync(uploads, path.join(dest, "uploads"), { recursive: true });
  const all = fs.readdirSync(path.join(root, "backups")).sort();
  for (const old of all.slice(0, Math.max(0, all.length - 14))) {
    fs.rmSync(path.join(root, "backups", old), { recursive: true, force: true });
  }
  console.log("Sauvegarde terminée : " + dest);
}).catch(e => { console.error(e); process.exit(1); });
