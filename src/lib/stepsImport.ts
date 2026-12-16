import { unzipSync } from 'fflate';
import { iso, parseDate } from '../domain/dates';

/**
 * Schritte aus Dateien lesen:
 *  - Health-Connect-Export (ZIP mit SQLite-Datenbank, Android 16+: Health Connect → Daten exportieren)
 *  - CSV (Datum;Schritte oder Datum,Schritte – Kopfzeile optional)
 *  - JSON ([{date, steps}] oder {"2027-01-01": 8000})
 * Ergebnis: { "JJJJ-MM-TT": Schritte }
 */
export type DaySteps = Record<string, number>;

export async function readStepsFile(file: File): Promise<{ days: DaySteps; kind: 'healthconnect' | 'csv' | 'json'; note?: string }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const isZip = buf[0] === 0x50 && buf[1] === 0x4b;
  const isSqlite = new TextDecoder().decode(buf.slice(0, 15)) === 'SQLite format 3';
  if (isZip || isSqlite) {
    let dbBytes = buf;
    if (isZip) {
      const files = unzipSync(buf);
      const name = Object.keys(files).find(n => /\.db$/i.test(n)) ?? Object.keys(files).find(n => new TextDecoder().decode(files[n].slice(0, 15)) === 'SQLite format 3');
      if (!name) throw new Error('Im ZIP wurde keine Health-Connect-Datenbank gefunden.');
      dbBytes = files[name];
    }
    const { days, note } = await readHealthConnectDb(dbBytes);
    return { days, kind: 'healthconnect', note };
  }
  const text = new TextDecoder().decode(buf).replace(/^﻿/, '');
  if (/^\s*[[{]/.test(text)) return { days: parseStepsJson(JSON.parse(text)), kind: 'json' };
  return { days: parseStepsCsv(text), kind: 'csv' };
}

export function parseStepsCsv(text: string): DaySteps {
  const out: DaySteps = {};
  for (const line of text.split(/\r?\n/)) {
    const cells = line.split(/[;,\t]/).map(c => c.trim().replace(/^"|"$/g, ''));
    if (cells.length < 2) continue;
    const date = parseDate(cells[0]);
    if (!date) continue;
    const num = cells.slice(1).map(c => Number(c.replace(/\./g, '').replace(/\s/g, ''))).find(n => isFinite(n) && n >= 0);
    if (num === undefined) continue;
    out[date] = (out[date] ?? 0) + num; // mehrere Zeilen pro Tag werden addiert
  }
  return out;
}

export function parseStepsJson(j: any): DaySteps {
  const out: DaySteps = {};
  if (Array.isArray(j)) {
    for (const r of j) {
      const date = parseDate(String(r.date ?? r.datum ?? r.day ?? ''));
      const n = Number(r.steps ?? r.schritte ?? r.count ?? r.value);
      if (date && isFinite(n)) out[date] = (out[date] ?? 0) + n;
    }
  } else if (j && typeof j === 'object') {
    for (const [k, v] of Object.entries(j)) { const d = parseDate(k); if (d && isFinite(Number(v))) out[d] = Number(v); }
  }
  return out;
}

/**
 * Health Connect speichert Schritte als Intervalle (Tabelle mit „steps“ im Namen, Spalten count + start_time in ms).
 * Das genaue Schema ist nicht offiziell dokumentiert, deshalb wird die Tabelle anhand der Spalten gesucht.
 * Mehrere Quellen (Handy + Uhr) können doppelt zählen; Health Connect bereinigt das nur in eigenen Ansichten.
 */
export async function readHealthConnectDb(bytes: Uint8Array): Promise<{ days: DaySteps; note?: string }> {
  const initSqlJs = (await import('sql.js')).default;
  const wasmUrl = (await import('sql.js/dist/sql-wasm.wasm?url')).default;
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  return parseHealthConnect(SQL, bytes);
}

/** Reine Auswertung (ohne Laden von sql.js) – auch für Tests. */
export function parseHealthConnect(SQL: { Database: new (b: Uint8Array) => any }, bytes: Uint8Array): { days: DaySteps; note?: string } {
  const dbx = new SQL.Database(bytes);
  try {
    const tables = (dbx.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values ?? []).map((r: unknown[]) => String(r[0]));
    const candidates = tables.filter((t: string) => /step/i.test(t) && !/cadence/i.test(t));
    for (const t of candidates) {
      const cols: string[] = (dbx.exec(`PRAGMA table_info("${t}")`)[0]?.values ?? []).map((r: unknown[]) => String(r[1]));
      const countCol = cols.find(c => /^count$/i.test(c)) ?? cols.find(c => /count/i.test(c));
      const startCol = cols.find(c => /^start_time$/i.test(c)) ?? cols.find(c => /start.*time/i.test(c));
      if (!countCol || !startCol) continue;
      const zoneCol = cols.find(c => /start_zone_offset/i.test(c));
      const appCol = cols.find(c => /app_info_id|package/i.test(c));
      const res = dbx.exec(`SELECT "${startCol}", "${countCol}"${zoneCol ? `, "${zoneCol}"` : ', NULL'}${appCol ? `, "${appCol}"` : ', NULL'} FROM "${t}"`);
      const rows: unknown[][] = res[0]?.values ?? [];
      // pro App und Tag summieren, dann je Tag die App mit den meisten Schritten nehmen (vermeidet Doppelzählung Handy + Uhr)
      const perApp: Record<string, Record<string, number>> = {};
      for (const [start, count, zone, app] of rows) {
        let ms = Number(start); if (!isFinite(ms)) continue;
        if (ms < 1e11) ms *= 1000; // Sekunden statt Millisekunden
        const d = zone != null && isFinite(Number(zone)) ? isoUtcOffset(ms, Number(zone)) : iso(new Date(ms));
        const a = String(app ?? 'x');
        (perApp[d] ??= {})[a] = ((perApp[d] ??= {})[a] ?? 0) + Number(count || 0);
      }
      const days: DaySteps = {};
      for (const [d, apps] of Object.entries(perApp)) days[d] = Math.max(...Object.values(apps));
      if (Object.keys(days).length) return { days, note: `Tabelle „${t}“, ${rows.length} Einträge` };
    }
    throw new Error('In der Datei wurden keine Schritte gefunden.');
  } finally { dbx.close(); }
}
function isoUtcOffset(ms: number, offsetSec: number) {
  const d = new Date(ms + offsetSec * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
