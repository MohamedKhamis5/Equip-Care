import { DatabaseSync } from 'node:sqlite';
import { dbPath, ensureStorageDirs } from '../config/paths.js';

ensureStorageDirs();

const db = new DatabaseSync(dbPath);

// Enable foreign keys and WAL mode for integrity & concurrent safety (REQ-27, REQ-29)
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export default db;
export { dbPath };
