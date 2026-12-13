import { WeightEntry } from '../types';

/**
 * Web/PWA cannot live-sync Apple HealthKit (needs native iOS wrapper).
 * Supported: import weight samples from Apple Health export.xml or simple CSV.
 */

function makeId(): string {
  return Math.random().toString(36).slice(2, 11) + Date.now();
}

function toKg(value: number, unit: string): number | null {
  const u = (unit || '').toLowerCase();
  if (!u || u === 'kg' || u === 'kgm' || u.includes('kilogram')) return value;
  if (u === 'lb' || u === 'lbs' || u.includes('pound')) return value * 0.45359237;
  if (u === 'g' || u === 'gram') return value / 1000;
  return value; // assume kg if unknown numeric
}

/** Parse Apple Health export.xml BodyMass records */
export function parseAppleHealthWeightXml(xml: string): WeightEntry[] {
  const entries: WeightEntry[] = [];
  // Matches both single-line and spaced attributes
  const re =
    /<Record[^>]*type=["']HKQuantityTypeIdentifierBodyMass["'][^>]*\/?>/gi;
  const attr = (tag: string, name: string) => {
    const m = tag.match(new RegExp(`${name}=["']([^"']+)["']`, 'i'));
    return m?.[1];
  };

  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    const tag = match[0];
    const valueStr = attr(tag, 'value');
    const unit = attr(tag, 'unit') || 'kg';
    const startDate = attr(tag, 'startDate') || attr(tag, 'creationDate');
    if (!valueStr || !startDate) continue;
    const kg = toKg(parseFloat(valueStr), unit);
    if (kg == null || !isFinite(kg) || kg <= 0 || kg > 400) continue;
    const ts = Date.parse(startDate.replace(' +', '+').replace(' -', '-'));
    if (!isFinite(ts)) continue;
    entries.push({
      id: makeId(),
      timestamp: ts,
      weight: Math.round(kg * 100) / 100,
    });
  }
  return dedupeWeight(entries);
}

/**
 * CSV formats:
 * - Apple Health "Health Auto Export" style: Date,Weight,...
 * - Simple: date,weight  or timestamp,weight
 */
export function parseWeightCsv(csv: string): WeightEntry[] {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const header = lines[0].toLowerCase();
  const hasHeader =
    header.includes('date') ||
    header.includes('weight') ||
    header.includes('time') ||
    header.includes('body mass');

  const rows = hasHeader ? lines.slice(1) : lines;
  const entries: WeightEntry[] = [];

  for (const row of rows) {
    const parts = row.split(/,|\t|;/).map((p) => p.trim().replace(/^"|"$/g, ''));
    if (parts.length < 2) continue;

    // Find date-like and number-like cells
    let ts: number | null = null;
    let weight: number | null = null;
    let unit = 'kg';

    for (const cell of parts) {
      const n = parseFloat(cell.replace(/[^\d.-]/g, ''));
      if (ts == null && (cell.includes('-') || cell.includes('/') || cell.includes('T'))) {
        const parsed = Date.parse(cell);
        if (isFinite(parsed)) ts = parsed;
      }
      if (
        weight == null &&
        isFinite(n) &&
        n > 20 &&
        n < 400 &&
        !cell.includes(':') // skip time-only
      ) {
        // Prefer values that look like body weight
        weight = n;
        if (/lb/i.test(cell)) unit = 'lb';
      }
    }

    if (ts == null && parts[0]) {
      const p = Date.parse(parts[0]);
      if (isFinite(p)) ts = p;
    }
    if (weight == null && parts[1]) {
      weight = parseFloat(parts[1]);
    }

    if (ts == null || weight == null || !isFinite(weight)) continue;
    const kg = toKg(weight, unit);
    if (kg == null || kg <= 0) continue;
    entries.push({
      id: makeId(),
      timestamp: ts,
      weight: Math.round(kg * 100) / 100,
    });
  }
  return dedupeWeight(entries);
}

export function parseAppleHealthWeightFile(content: string, fileName: string): WeightEntry[] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xml') || content.trimStart().startsWith('<?xml') || content.includes('<HealthData')) {
    return parseAppleHealthWeightXml(content);
  }
  return parseWeightCsv(content);
}

function dedupeWeight(entries: WeightEntry[]): WeightEntry[] {
  const byDay = new Map<string, WeightEntry>();
  for (const e of entries.sort((a, b) => a.timestamp - b.timestamp)) {
    const d = new Date(e.timestamp);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    // keep latest that day
    byDay.set(key, e);
  }
  return Array.from(byDay.values()).sort((a, b) => a.timestamp - b.timestamp);
}

export function mergeWeightEntries(existing: WeightEntry[], incoming: WeightEntry[]): WeightEntry[] {
  const map = new Map<string, WeightEntry>();
  const dayKey = (e: WeightEntry) => {
    const d = new Date(e.timestamp);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  for (const e of existing) map.set(dayKey(e), e);
  for (const e of incoming) {
    const k = dayKey(e);
    const prev = map.get(k);
    if (!prev || e.timestamp >= prev.timestamp) map.set(k, { ...e, id: prev?.id || e.id });
  }
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
}
