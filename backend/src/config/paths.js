import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');
const monorepoRoot = path.resolve(backendRoot, '..');

// Allow a single Railway Persistent Volume via STORAGE_DIR (e.g. /app/storage)
const storageRoot = process.env.STORAGE_DIR?.trim()
  ? path.resolve(process.env.STORAGE_DIR.trim())
  : backendRoot;

export const dataDir = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.join(storageRoot, 'data');

export const dbPath = path.join(dataDir, 'equipcare.db');

export const uploadsDir = process.env.UPLOADS_DIR?.trim()
  ? path.resolve(process.env.UPLOADS_DIR.trim())
  : path.join(storageRoot, 'uploads');

export const frontendDistDir = path.join(monorepoRoot, 'frontend', 'dist');

export function ensureStorageDirs() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
}
