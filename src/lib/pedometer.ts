/**
 * Schrittzähler über den Bewegungssensor des Browsers (DeviceMotion).
 * Funktioniert nur, solange die App im Vordergrund offen ist – Browser stoppen Sensoren im Hintergrund.
 *
 * Verfahren: Betrag der Beschleunigung → gleitender Mittelwert als Grundlinie → Spitzen über einer Schwelle,
 * mit Mindestabstand 0,3 s (max. ~3 Schritte/s). Erst ab 4 Schritten in Folge wird gezählt
 * (filtert einzelnes Wackeln heraus).
 */
export interface PedometerState { running: boolean; steps: number; error?: string }

export class Pedometer {
  private baseline = 9.81;
  private lastPeak = 0;
  private above = false;
  private streak: number[] = [];
  private handler = (e: DeviceMotionEvent) => this.onMotion(e);
  steps = 0;
  threshold = 1.2; // m/s² über der Grundlinie
  constructor(private onStep: (total: number) => void) {}

  static supported() { return typeof window !== 'undefined' && 'DeviceMotionEvent' in window; }

  /** Muss aus einem Klick heraus gestartet werden (iOS fragt dann nach der Erlaubnis). */
  async start(): Promise<void> {
    const DM = (window as any).DeviceMotionEvent;
    if (DM && typeof DM.requestPermission === 'function') {
      const r = await DM.requestPermission();
      if (r !== 'granted') throw new Error('Zugriff auf Bewegungssensoren wurde abgelehnt.');
    }
    window.addEventListener('devicemotion', this.handler);
  }
  stop() { window.removeEventListener('devicemotion', this.handler); }

  /** Für Tests und Sensor-Ereignisse: ein Messwert (Beschleunigung inkl. Schwerkraft) zum Zeitpunkt t in ms. */
  feed(ax: number, ay: number, az: number, t: number) {
    const mag = Math.sqrt(ax * ax + ay * ay + az * az);
    this.baseline = this.baseline * 0.95 + mag * 0.05;
    const d = mag - this.baseline;
    if (!this.above && d > this.threshold) {
      this.above = true;
      if (t - this.lastPeak > 300) {
        this.lastPeak = t;
        this.streak = this.streak.filter(x => t - x < 2500);
        this.streak.push(t);
        if (this.streak.length === 4) { this.steps += 4; this.onStep(this.steps); }
        else if (this.streak.length > 4) { this.steps += 1; this.onStep(this.steps); }
      }
    } else if (this.above && d < this.threshold * 0.4) this.above = false;
  }

  private onMotion(e: DeviceMotionEvent) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null || a.y == null || a.z == null) return;
    this.feed(a.x, a.y, a.z, e.timeStamp || performance.now());
  }
}
