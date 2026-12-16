import type { AiSettings, FoodItem } from '../domain/types';
import { blobToBase64 } from './image';

/**
 * Foto-Analyse über eine Vision-KI. Der API-Schlüssel liegt nur auf diesem Gerät (IndexedDB)
 * und wird direkt an den Anbieter geschickt – es gibt keinen eigenen Server dazwischen.
 * Kosten: je Foto grob 0,1–1 Cent (je nach Modell). Ergebnis ist immer eine Schätzung.
 */
export interface AiResult { items: FoodItem[]; title: string; confidence: 'niedrig' | 'mittel' | 'hoch'; hint: string }

const PROMPT = `Du bist Ernährungsberater. Schätze die Mahlzeit auf dem Foto.
Gib NUR JSON zurück, ohne Text davor oder danach, in genau diesem Format:
{"title":"kurzer deutscher Name der Mahlzeit","items":[{"name":"Lebensmittel","grams":123,"kcal":0,"protein":0,"carbs":0,"fat":0}],"confidence":"niedrig|mittel|hoch","hint":"ein kurzer Satz, was unsicher ist (z. B. Öl, Soße, Portionsgröße)"}
Regeln: deutsche Namen, realistische Portionsgrößen für Erwachsene, versteckte Fette (Öl, Butter, Soßen) mitzählen, lieber etwas zu hoch als zu niedrig schätzen. Werte als Zahlen.`;

export class AiError extends Error {}

export async function analyzeMeal(photo: Blob, s: AiSettings, extraText = ''): Promise<AiResult> {
  if (s.provider === 'off' || !s.apiKey.trim()) throw new AiError('Kein API-Schlüssel hinterlegt (Einstellungen → KI).');
  const b64 = await blobToBase64(photo);
  const text = PROMPT + (extraText.trim() ? `\nHinweis des Nutzers: ${extraText.trim()}` : '');
  let raw: string;
  if (s.provider === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': s.apiKey.trim(),
        'anthropic-version': '2023-06-01',
        // erlaubt den Aufruf direkt aus dem Browser (Schlüssel bleibt auf dem Gerät)
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: s.model || 'claude-haiku-5-5',
        max_tokens: 1200,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
          { type: 'text', text }
        ] }]
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new AiError(errText(r.status, j?.error?.message));
    raw = (j.content ?? []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('');
  } else {
    const base = (s.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const r = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${s.apiKey.trim()}` },
      body: JSON.stringify({
        model: s.model || 'gpt-4o-mini',
        max_tokens: 1200,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: [
          { type: 'text', text },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } }
        ] }]
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new AiError(errText(r.status, j?.error?.message));
    raw = j.choices?.[0]?.message?.content ?? '';
  }
  return parseAiJson(raw);
}

function errText(status: number, msg?: string) {
  if (status === 401 || status === 403) return 'API-Schlüssel ungültig oder ohne Berechtigung.';
  if (status === 429) return 'Zu viele Anfragen oder Guthaben aufgebraucht. Später nochmal versuchen.';
  if (status === 404) return 'Modell nicht gefunden. Modellname in den Einstellungen prüfen.';
  return `KI-Fehler ${status}${msg ? ': ' + msg : ''}`;
}

/** Robust: holt das JSON auch aus Text mit Code-Block drumherum und prüft die Zahlen. */
export function parseAiJson(raw: string): AiResult {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) throw new AiError('Die KI hat kein verwertbares Ergebnis geliefert.');
  let j: any;
  try { j = JSON.parse(m[0]); } catch { throw new AiError('Die KI-Antwort war kein gültiges JSON.'); }
  const n = (v: unknown) => { const x = Number(String(v ?? 0).replace(',', '.')); return isFinite(x) && x >= 0 ? x : 0; };
  const items: FoodItem[] = (Array.isArray(j.items) ? j.items : []).map((i: any) => ({
    name: String(i.name ?? 'Lebensmittel').slice(0, 80), grams: n(i.grams) || undefined,
    kcal: Math.round(n(i.kcal)), protein: Math.round(n(i.protein) * 10) / 10, carbs: Math.round(n(i.carbs) * 10) / 10, fat: Math.round(n(i.fat) * 10) / 10
  })).filter((i: FoodItem) => i.kcal > 0 || i.protein > 0);
  if (!items.length) throw new AiError('Auf dem Foto wurde kein Essen erkannt.');
  const conf = ['niedrig', 'mittel', 'hoch'].includes(j.confidence) ? j.confidence : 'mittel';
  return { items, title: String(j.title ?? '').slice(0, 80), confidence: conf, hint: String(j.hint ?? '').slice(0, 200) };
}
