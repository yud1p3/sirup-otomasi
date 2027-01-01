// lib/config.mjs — memuat konfigurasi project (config.json, fallback config.example.json)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REK = path.join(ROOT, 'rekaman');

function bacaConfig() {
  const p = process.env.SIRUP_CONFIG || path.join(ROOT, 'config.json');
  const contoh = path.join(ROOT, 'config.example.json');
  const file = fs.existsSync(p) ? p : contoh;
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  cfg._file = file;
  cfg._isExample = file === contoh;
  return cfg;
}

export const config = bacaConfig();
