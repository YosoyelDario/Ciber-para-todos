import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS grants (
      email TEXT PRIMARY KEY, active INTEGER NOT NULL, destinations TEXT NOT NULL,
      subject TEXT, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS school_records (
      key TEXT PRIMARY KEY, folder_id TEXT UNIQUE NOT NULL, data TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const listSchools = () =>
    db
      .prepare('SELECT * FROM school_records')
      .all()
      .map((row) => ({ ...JSON.parse(row.data), updatedAt: row.updated_at }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.key.localeCompare(b.key));
  const saveSchools = (records) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const record of records) {
        const { updatedAt: _previous, ...data } = record;
        const serialized = JSON.stringify(data);
        const current = db
          .prepare('SELECT data, updated_at FROM school_records WHERE key=?')
          .get(record.key);
        if (current?.data === serialized) continue;
        const updatedAt = new Date(
          Math.max(Date.now(), current ? Date.parse(current.updated_at) + 1 : 0),
        ).toISOString();
        db.prepare(
          'INSERT INTO school_records VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET folder_id=excluded.folder_id, data=excluded.data, updated_at=excluded.updated_at',
        ).run(record.key, record.folderId, serialized, updatedAt);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
  return {
    listSchools,
    getSchool: (key) => listSchools().find((school) => school.key === key) || null,
    saveSchools,
    seedSchools(records) {
      if (db.prepare("SELECT value FROM app_metadata WHERE key='schools_initialized'").get())
        return;
      saveSchools(records);
      db.prepare("INSERT INTO app_metadata VALUES ('schools_initialized', '1')").run();
    },
    list: () => db.prepare('SELECT * FROM grants ORDER BY email').all().map(decode),
    get: (email) => decode(db.prepare('SELECT * FROM grants WHERE email=?').get(email)),
    save(email, active, destinations, actor) {
      db.prepare(
        `INSERT INTO grants VALUES (?, ?, ?, NULL, ?, ?)
        ON CONFLICT(email) DO UPDATE SET active=excluded.active, destinations=excluded.destinations,
        updated_at=excluded.updated_at, updated_by=excluded.updated_by`,
      ).run(email, active ? 1 : 0, JSON.stringify(destinations), new Date().toISOString(), actor);
    },
    bind(email, subject) {
      db.prepare('UPDATE grants SET subject=? WHERE email=? AND subject IS NULL').run(
        subject,
        email,
      );
    },
    close: () => db.close(),
  };
}
function decode(row) {
  return row
    ? { ...row, active: Boolean(row.active), destinations: JSON.parse(row.destinations) }
    : null;
}
