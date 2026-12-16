import { describe, expect, it } from 'vitest';
import initSqlJs from 'sql.js';
import { zipSync } from 'fflate';
import { parseHealthConnect, parseStepsCsv, parseStepsJson } from '../src/lib/stepsImport';
import { parseAiJson } from '../src/lib/ai';
import { Pedometer } from '../src/lib/pedometer';

describe('Schritte-Import', () => {
  it('CSV mit Semikolon, Komma, deutschem Datum, Tausenderpunkt', () => {
    expect(parseStepsCsv('Datum;Schritte\n2027-01-05;8421\n06.01.2027,10.250\n07.01.27\t300\nkaputt')).toEqual({ '2027-01-05': 8421, '2027-01-06': 10250, '2027-01-07': 300 });
  });
  it('JSON als Liste oder Objekt', () => {
    expect(parseStepsJson([{ date: '2027-01-05', steps: 100 }, { date: '2027-01-05', steps: 50 }])).toEqual({ '2027-01-05': 150 });
    expect(parseStepsJson({ '2027-01-06': 7000 })).toEqual({ '2027-01-06': 7000 });
  });
  it('Health-Connect-Datenbank: Intervalle pro Tag, Handy + Uhr nicht doppelt', async () => {
    const SQL = await initSqlJs();
    const d = new SQL.Database();
    d.run('CREATE TABLE steps_record_table (row_id INTEGER PRIMARY KEY, start_time INTEGER, end_time INTEGER, start_zone_offset INTEGER, count INTEGER, app_info_id INTEGER)');
    const t = (s: string) => Date.parse(s);
    const ins = (start: string, n: number, app: number) => d.run('INSERT INTO steps_record_table (start_time,end_time,start_zone_offset,count,app_info_id) VALUES (?,?,?,?,?)', [t(start), t(start) + 600000, 3600, n, app]);
    ins('2027-01-05T07:00:00Z', 3000, 1); ins('2027-01-05T12:00:00Z', 4000, 1); // Handy: 7000
    ins('2027-01-05T07:00:00Z', 3200, 2); ins('2027-01-05T12:00:00Z', 4100, 2); // Uhr: 7300
    ins('2027-01-05T23:30:00Z', 500, 1); // lokale Zeit (UTC+1) = 06.01. 00:30
    const bytes = d.export();
    // wie im echten Export: Datenbank in einer ZIP-Datei
    const zip = zipSync({ 'health_connect_export.db': bytes });
    expect(zip[0]).toBe(0x50);
    const r = parseHealthConnect(SQL, bytes);
    expect(r.days).toEqual({ '2027-01-05': 7300, '2027-01-06': 500 });
  });
});

describe('KI-Antwort', () => {
  it('holt JSON aus Codeblock und säubert Zahlen', () => {
    const r = parseAiJson('Hier:\n```json\n{"title":"Bolognese","items":[{"name":"Spaghetti","grams":"250","kcal":"390","protein":13,"carbs":"78,5","fat":2},{"name":"Soße","kcal":-5,"protein":0}],"confidence":"mittel","hint":"Öl unklar"}\n```');
    expect(r.title).toBe('Bolognese');
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ kcal: 390, carbs: 78.5, grams: 250 });
  });
  it('kein Essen = Fehler', () => expect(() => parseAiJson('{"items":[]}')).toThrow());
});

describe('Live-Schrittzähler', () => {
  it('zählt Gehen (2 Schritte/s) und ignoriert einzelnes Wackeln', () => {
    let total = 0;
    const ped = new Pedometer(n => { total = n; });
    // 10 s Gehen bei 50 Hz: Sinus 2 Hz mit 3 m/s² Ausschlag
    for (let i = 0; i < 500; i++) { const t = i * 20; ped.feed(0, 9.81 + 3 * Math.sin(2 * Math.PI * 2 * t / 1000), 0, t); }
    expect(total).toBeGreaterThanOrEqual(17); expect(total).toBeLessThanOrEqual(21);
    // danach ein einzelner Stoß in Ruhe
    const before = total;
    for (let i = 0; i < 200; i++) { const t = 12000 + i * 20; ped.feed(0, 9.81 + (i === 50 ? 6 : 0), 0, t); }
    expect(total).toBe(before);
  });
});
