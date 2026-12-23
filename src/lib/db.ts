import { createClient, type InValue } from "@libsql/client";
import fs from "fs";
import path from "path";

// Ordinateur local : fichier data/stk.db. En ligne : base Turso (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN).
const remote = process.env.TURSO_DATABASE_URL;
if (!remote && process.env.VERCEL) throw new Error("TURSO_DATABASE_URL manquant");
if (!remote) fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });

const client = createClient({
  url: remote || "file:data/stk.db",
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      voice TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      content TEXT NOT NULL DEFAULT '',
      media TEXT NOT NULL DEFAULT '[]',
      is_news INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS post_likes (
      post_id INTEGER NOT NULL REFERENCES posts(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      PRIMARY KEY (post_id, user_id)
    )`,
  `CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      is_group INTEGER NOT NULL DEFAULT 0,
      name TEXT DEFAULT '',
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS conversation_members (
      conversation_id INTEGER NOT NULL REFERENCES conversations(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      PRIMARY KEY (conversation_id, user_id)
    )`,
  `CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL REFERENCES conversations(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      content TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS songs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Divers',
      tonality TEXT DEFAULT '',
      lyrics TEXT DEFAULT '',
      solfa_path TEXT DEFAULT '',
      playback_path TEXT DEFAULT '',
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS schedule (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      song_id INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
      event_date TEXT NOT NULL,
      event_name TEXT NOT NULL DEFAULT '',
      note TEXT DEFAULT '',
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
  `CREATE TABLE IF NOT EXISTS verses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day TEXT NOT NULL UNIQUE,
      text_mg TEXT NOT NULL DEFAULT '',
      text_fr TEXT NOT NULL DEFAULT '',
      reference TEXT DEFAULT '',
      source TEXT NOT NULL DEFAULT 'ai',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`
];

async function init() {
  await client.batch(SCHEMA, "write");
  const users = await client.execute("PRAGMA table_info(users)");
  if (!users.rows.some(r => r.name === "avatar")) await client.execute("ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT ''");
  const comments = await client.execute("PRAGMA table_info(comments)");
  if (!comments.rows.some(r => r.name === "parent_id")) await client.execute("ALTER TABLE comments ADD COLUMN parent_id INTEGER");
  await client.execute(`CREATE TABLE IF NOT EXISTS conversation_reads (
    conversation_id INTEGER NOT NULL, user_id INTEGER NOT NULL, last_read_id INTEGER NOT NULL,
    PRIMARY KEY (conversation_id, user_id))`);
  // Chat : présence en ligne et pièces jointes
  if (!users.rows.some(r => r.name === "last_seen")) await client.execute("ALTER TABLE users ADD COLUMN last_seen TEXT");
  const messages = await client.execute("PRAGMA table_info(messages)");
  for (const col of ["attachment_url", "attachment_name", "attachment_kind"]) {
    if (!messages.rows.some(r => r.name === col)) await client.execute(`ALTER TABLE messages ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
  }
  await client.execute(`CREATE TABLE IF NOT EXISTS library_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT '',
    size INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  // Présence aux répétitions du samedi
  await client.execute(`CREATE TABLE IF NOT EXISTS attendance (
    session_date TEXT NOT NULL, user_id INTEGER NOT NULL, status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (session_date, user_id))`);
  // Sondages
  await client.execute(`CREATE TABLE IF NOT EXISTS polls (
    id INTEGER PRIMARY KEY AUTOINCREMENT, question TEXT NOT NULL,
    multiple INTEGER NOT NULL DEFAULT 0, closed INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  await client.execute(`CREATE TABLE IF NOT EXISTS poll_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT, poll_id INTEGER NOT NULL,
    label TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0)`);
  await client.execute(`CREATE TABLE IF NOT EXISTS poll_votes (
    poll_id INTEGER NOT NULL, option_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
    PRIMARY KEY (option_id, user_id))`);
  // Réglages de l'application (photo de couverture…)
  await client.execute(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '')`);
  // Chat : messages modifiés et réactions (une par membre et par message)
  if (!messages.rows.some(r => r.name === "edited_at")) await client.execute("ALTER TABLE messages ADD COLUMN edited_at TEXT NOT NULL DEFAULT ''");
  await client.execute(`CREATE TABLE IF NOT EXISTS message_reactions (
    message_id INTEGER NOT NULL, user_id INTEGER NOT NULL, emoji TEXT NOT NULL,
    PRIMARY KEY (message_id, user_id))`);
  // Réactions aux publications : les anciens « j'aime » deviennent « J'adore »
  const likes = await client.execute("PRAGMA table_info(post_likes)");
  if (!likes.rows.some(r => r.name === "emoji")) await client.execute("ALTER TABLE post_likes ADD COLUMN emoji TEXT NOT NULL DEFAULT '❤️'");
  await client.execute("UPDATE message_reactions SET emoji = '❤️' WHERE emoji = '👍'");
  // Agenda : programme de l'année
  await client.execute(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, date TEXT NOT NULL, end_date TEXT NOT NULL,
    time TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
    created_by INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  // Notifications sur le téléphone : appareils abonnés et choix de chaque membre
  await client.execute(`CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  await client.execute(`CREATE TABLE IF NOT EXISTS push_prefs (
    user_id INTEGER PRIMARY KEY, messages INTEGER NOT NULL DEFAULT 1, likes INTEGER NOT NULL DEFAULT 1,
    comments INTEGER NOT NULL DEFAULT 1, polls INTEGER NOT NULL DEFAULT 1, programmes INTEGER NOT NULL DEFAULT 1,
    presence INTEGER NOT NULL DEFAULT 1, posts INTEGER NOT NULL DEFAULT 0)`);
}

const g = globalThis as unknown as { __stkReady?: Promise<void> };
function ready() {
  if (!g.__stkReady) g.__stkReady = init().catch(e => { g.__stkReady = undefined; throw e; });
  return g.__stkReady;
}

type Row = Record<string, unknown>;

class Statement {
  constructor(private sql: string) {}
  private async execute(args: unknown[]) {
    await ready();
    return client.execute({ sql: this.sql, args: args.map(a => (a === undefined ? null : a)) as InValue[] });
  }
  private toObjects(r: Awaited<ReturnType<Statement["execute"]>>): Row[] {
    return r.rows.map(row => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));
  }
  async get(...args: unknown[]): Promise<Row | undefined> { return this.toObjects(await this.execute(args))[0]; }
  async all(...args: unknown[]): Promise<Row[]> { return this.toObjects(await this.execute(args)); }
  async run(...args: unknown[]) {
    const r = await this.execute(args);
    return { changes: r.rowsAffected, lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
  }
}

export const db = { prepare: (sql: string) => new Statement(sql) };
