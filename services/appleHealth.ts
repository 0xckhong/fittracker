import { WeightEntry, SleepEntry, DailyHealthActivity } from '../types';

/**
 * Apple Health integration for FitTracker:
 * 1. Scheme B (Background Cloud Sync): Normalizes & merges `apple-health.json` pushed silently
 *    by iPhone Shortcuts (or Health Auto Export) into Weight, Body Fat, Sleep, Steps, Active kcal,
 *    and Exercise minutes.
 * 2. Manual File Import: Parses Apple Health `export.xml`, JSON, or CSV archives.
 */

function makeId(prefix = 'ah'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
}

function toLocalDateKey(tsOrDate: number | string | Date): string | null {
  if (typeof tsOrDate === 'string') {
    const trimmed = tsOrDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
    if (match) {
      return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
    }
  }
  const d = tsOrDate instanceof Date ? tsOrDate : new Date(tsOrDate);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function dateKeyToNoonTimestamp(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getTime();
}

function parseFlexibleNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return isFinite(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  // Strip units such as "61.5 kg", "485 kcal", "15.2 %", "8,420 count"
  const normalized = cleaned.replace(/,/g, '');
  const m = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0]);
  return isFinite(n) ? n : null;
}

function toKg(value: number, unit = 'kg'): number | null {
  const u = (unit || '').toLowerCase();
  if (!u || u === 'kg' || u === 'kgm' || u.includes('kilogram')) return value;
  if (u === 'lb' || u === 'lbs' || u.includes('pound')) return value * 0.45359237;
  if (u === 'g' || u === 'gram') return value / 1000;
  return value;
}

/** Normalize body fat from either fraction (0.152) or percentage (15.2) */
export function normalizeBodyFatPercent(raw: unknown): number | undefined {
  const n = parseFlexibleNumber(raw);
  if (n == null || n <= 0) return undefined;
  const pct = n <= 1 ? n * 100 : n;
  if (pct < 2 || pct > 75) return undefined;
  return Math.round(pct * 10) / 10;
}

/** Normalize sleep duration into hours (handles hours, minutes, or seconds) */
export function normalizeSleepHours(raw: unknown, explicitUnit?: string): number | undefined {
  if (typeof raw === 'string' && raw.includes(':')) {
    // Handle "07:30" or "7:30:00" duration format from Shortcuts
    const parts = raw
      .trim()
      .split(':')
      .map((p) => parseFloat(p));
    if (parts.length >= 2 && parts.every((x) => isFinite(x) && x >= 0)) {
      const hrs = parts[0] + parts[1] / 60 + (parts[2] ? parts[2] / 3600 : 0);
      if (hrs > 0 && hrs <= 24) return Math.round(hrs * 100) / 100;
    }
  }
  const n = parseFlexibleNumber(raw);
  if (n == null || n <= 0) return undefined;
  const u = (explicitUnit || (typeof raw === 'string' ? raw : '')).toLowerCase();
  let hours = n;
  if (u.includes('sec') || u.includes('秒') || n > 1440) {
    hours = n / 3600;
  } else if (u.includes('min') || u.includes('分') || (n > 24 && n <= 1440)) {
    hours = n / 60;
  }
  if (hours <= 0 || hours > 24) return undefined;
  return Math.round(hours * 10) / 10;
}

export interface AppleHealthNormalizedBundle {
  updatedAt: string;
  weightEntries: WeightEntry[];
  sleepEntries: SleepEntry[];
  healthActivity: Record<string, DailyHealthActivity>;
  summaryCount: {
    weights: number;
    bodyFats: number;
    sleeps: number;
    activityDays: number;
  };
}

function decodeBase64Utf8(b64: string): string {
  const cleaned = (b64 || '').replace(/\s+/g, '');
  if (!cleaned) return '';
  if (typeof atob === 'function') {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(cleaned, 'base64').toString('utf8');
}

/**
 * Normalize an `apple-health.json` payload pushed from iOS Shortcuts (v2 multi-day `recordsB64`,
 * v1 single day, multi-day `days`, or Health Auto Export `data.metrics` JSON).
 */
export function normalizeAppleHealthInbox(payload: any): AppleHealthNormalizedBundle {
  const updatedAt = String(
    payload?.updatedAt || payload?.timestamp || payload?.exportTimestamp || new Date().toISOString()
  );
  const weightByDay = new Map<string, WeightEntry>();
  const sleepByDay = new Map<string, SleepEntry>();
  const activityByDay: Record<string, DailyHealthActivity> = {};

  const upsertWeight = (dateKey: string | null, kgRaw: unknown, unit = 'kg') => {
    if (!dateKey) return;
    const num = parseFlexibleNumber(kgRaw);
    if (num == null || num <= 0) return;
    const finalUnit =
      typeof kgRaw === 'string' && /lb/i.test(kgRaw) ? 'lb' : unit;
    const kg = toKg(num, finalUnit);
    if (kg == null || kg < 20 || kg > 350) return;
    const rounded = Math.round(kg * 100) / 100;
    const prev = weightByDay.get(dateKey);
    weightByDay.set(dateKey, {
      id: prev?.id || `ah_w_${dateKey}`,
      timestamp: dateKeyToNoonTimestamp(dateKey),
      weight: rounded,
      ...(prev?.bodyFat != null ? { bodyFat: prev.bodyFat } : {}),
    });
  };

  const upsertBodyFat = (dateKey: string | null, bfRaw: unknown) => {
    if (!dateKey) return;
    const bf = normalizeBodyFatPercent(bfRaw);
    if (bf == null) return;
    const prev = weightByDay.get(dateKey);
    weightByDay.set(dateKey, {
      id: prev?.id || `ah_w_${dateKey}`,
      timestamp: dateKeyToNoonTimestamp(dateKey),
      weight: prev?.weight ?? 0,
      bodyFat: bf,
    });
  };

  const upsertSleep = (dateKey: string | null, sleepRaw: unknown, unit?: string) => {
    if (!dateKey) return;
    const hrs = normalizeSleepHours(sleepRaw, unit);
    if (hrs == null || hrs <= 0) return;
    sleepByDay.set(dateKey, {
      id: `ah_s_${dateKey}`,
      timestamp: dateKeyToNoonTimestamp(dateKey),
      hours: hrs,
    });
  };

  const upsertActivity = (
    dateKey: string | null,
    patch: Partial<Omit<DailyHealthActivity, 'date'>>
  ) => {
    if (!dateKey) return;
    const cur = activityByDay[dateKey] || { date: dateKey };
    const next: DailyHealthActivity = { ...cur, date: dateKey, updatedAt };
    if (patch.steps != null && patch.steps > 0) {
      next.steps = Math.round(Math.max(cur.steps || 0, patch.steps));
    }
    if (patch.activeCalories != null && patch.activeCalories > 0) {
      next.activeCalories = Math.round(Math.max(cur.activeCalories || 0, patch.activeCalories));
    }
    if (patch.restingCalories != null && patch.restingCalories > 0) {
      next.restingCalories = Math.round(
        Math.max(cur.restingCalories || 0, patch.restingCalories)
      );
    }
    if (patch.exerciseMinutes != null && patch.exerciseMinutes > 0) {
      next.exerciseMinutes = Math.round(
        Math.max(cur.exerciseMinutes || 0, patch.exerciseMinutes)
      );
    }
    if (patch.workoutsSummary && patch.workoutsSummary.trim()) {
      next.workoutsSummary = patch.workoutsSummary.trim();
    }
    if (
      next.steps != null ||
      next.activeCalories != null ||
      next.restingCalories != null ||
      next.exerciseMinutes != null ||
      next.workoutsSummary
    ) {
      activityByDay[dateKey] = next;
    }
  };

  const ingestDayRecord = (rec: any, fallbackDate?: string) => {
    if (!rec || typeof rec !== 'object') return;
    const dayKey = toLocalDateKey(rec.date || fallbackDate || updatedAt);
    const weightKey = toLocalDateKey(rec.weightDate || rec.date || fallbackDate || updatedAt);
    const fatKey = toLocalDateKey(
      rec.bodyFatDate || rec.weightDate || rec.date || fallbackDate || updatedAt
    );

    if (rec.weight !== undefined) upsertWeight(weightKey, rec.weight, rec.weightUnit || 'kg');
    if (rec.bodyMass !== undefined) upsertWeight(weightKey, rec.bodyMass, rec.weightUnit || 'kg');
    if (rec.bodyFat !== undefined) upsertBodyFat(fatKey, rec.bodyFat);
    if (rec.bodyFatPercentage !== undefined) upsertBodyFat(fatKey, rec.bodyFatPercentage);

    if (rec.sleepHours !== undefined) upsertSleep(dayKey, rec.sleepHours, rec.sleepUnit);
    else if (rec.sleep !== undefined) upsertSleep(dayKey, rec.sleep, rec.sleepUnit);
    else if (rec.sleepMinutes !== undefined) upsertSleep(dayKey, rec.sleepMinutes, 'min');

    const steps = parseFlexibleNumber(rec.steps ?? rec.stepCount);
    const activeCalories = parseFlexibleNumber(
      rec.activeCalories ?? rec.activeEnergy ?? rec.activeKcal
    );
    const restingCalories = parseFlexibleNumber(
      rec.restingCalories ?? rec.basalEnergy ?? rec.restingKcal
    );
    const exerciseMinutes = parseFlexibleNumber(
      rec.exerciseMinutes ?? rec.appleExerciseTime ?? rec.workoutMinutes
    );
    const workoutsSummary =
      typeof rec.workoutsSummary === 'string'
        ? rec.workoutsSummary
        : Array.isArray(rec.workouts)
        ? rec.workouts
            .map((w: any) =>
              typeof w === 'string'
                ? w
                : `${w?.name || '運動'}${w?.duration ? ` ${Math.round(Number(w.duration))}m` : ''}${
                    w?.calories ? ` ${Math.round(Number(w.calories))}kcal` : ''
                  }`
            )
            .filter(Boolean)
            .join(' · ')
        : undefined;

    upsertActivity(dayKey, {
      steps: steps ?? undefined,
      activeCalories: activeCalories ?? undefined,
      restingCalories: restingCalories ?? undefined,
      exerciseMinutes: exerciseMinutes ?? undefined,
      workoutsSummary,
    });
  };

  if (payload && typeof payload === 'object') {
    // 0. v2 multi-day Base64 line bundle (`recordsB64`) from localized FitTracker iOS Shortcuts
    if (typeof payload.recordsB64 === 'string' && payload.recordsB64.trim()) {
      try {
        const decoded = decodeBase64Utf8(payload.recordsB64);
        const sleepMinsByDay = new Map<string, number>();
        const latestWeightTs = new Map<string, number>();
        const latestFatTs = new Map<string, number>();
        const lines = decoded.split(/\r?\n/);
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.includes('|')) continue;
          const parts = line.split('|').map((s) => s.trim());
          const kind = parts[0];
          if (kind === 'weight' && parts.length >= 3) {
            const dk = toLocalDateKey(parts[1]);
            const ts = Date.parse(parts[1]);
            const prevTs = dk ? latestWeightTs.get(dk) ?? -Infinity : -Infinity;
            if (dk && (!isFinite(ts) || ts >= prevTs)) {
              if (isFinite(ts)) latestWeightTs.set(dk, ts);
              upsertWeight(dk, parts[2], parts[3] || 'kg');
            }
          } else if (kind === 'bodyFat' && parts.length >= 3) {
            const dk = toLocalDateKey(parts[1]);
            const ts = Date.parse(parts[1]);
            const prevTs = dk ? latestFatTs.get(dk) ?? -Infinity : -Infinity;
            if (dk && (!isFinite(ts) || ts >= prevTs)) {
              if (isFinite(ts)) latestFatTs.set(dk, ts);
              upsertBodyFat(dk, parts[2]);
            }
          } else if (kind === 'steps' && parts.length >= 3) {
            const v = parseFlexibleNumber(parts[2]);
            if (v != null && v > 0) upsertActivity(toLocalDateKey(parts[1]), { steps: v });
          } else if (kind === 'kcal' && parts.length >= 3) {
            const v = parseFlexibleNumber(parts[2]);
            if (v != null && v > 0) upsertActivity(toLocalDateKey(parts[1]), { activeCalories: v });
          } else if (kind === 'exercise' && parts.length >= 3) {
            const v = parseFlexibleNumber(parts[2]);
            if (v != null && v > 0) upsertActivity(toLocalDateKey(parts[1]), { exerciseMinutes: v });
          } else if (kind === 'sleep' && parts.length >= 3) {
            const startTs = Date.parse(parts[1]);
            const endTs = Date.parse(parts[2]);
            if (isFinite(startTs) && isFinite(endTs) && endTs > startTs) {
              const mins = (endTs - startTs) / 60000;
              const endDay = toLocalDateKey(endTs);
              if (endDay && mins > 0 && mins <= 960) {
                sleepMinsByDay.set(endDay, (sleepMinsByDay.get(endDay) || 0) + mins);
              }
            }
          }
        }
        for (const [endDay, totalMins] of sleepMinsByDay.entries()) {
          upsertSleep(endDay, totalMins, 'min');
        }
      } catch {
        // Ignore malformed recordsB64 and fall through to other parsers
      }
    }

    // 1. Direct flat record from FitTracker iOS Shortcut (v1)
    if (
      payload.date ||
      payload.weight !== undefined ||
      payload.steps !== undefined ||
      payload.activeCalories !== undefined ||
      payload.sleepHours !== undefined
    ) {
      ingestDayRecord(payload);
    }

    // 2. Multi-day array or dictionary (`days`)
    if (Array.isArray(payload.days)) {
      for (const item of payload.days) ingestDayRecord(item);
    } else if (payload.days && typeof payload.days === 'object') {
      for (const [k, item] of Object.entries(payload.days)) {
        ingestDayRecord(item, k);
      }
    }

    // 3. Health Auto Export app JSON format (`data.metrics`)
    const metrics = payload?.data?.metrics || payload?.metrics;
    if (Array.isArray(metrics)) {
      for (const m of metrics) {
        const name = String(m?.name || '').toLowerCase();
        const units = String(m?.units || '');
        const pts = Array.isArray(m?.data) ? m.data : [];
        for (const pt of pts) {
          const dk = toLocalDateKey(pt?.date);
          const qty = pt?.qty ?? pt?.Avg ?? pt?.asleep ?? pt?.totalSleep;
          if (!dk || qty === undefined) continue;
          if (name.includes('weight') || name.includes('body_mass')) {
            upsertWeight(dk, qty, units);
          } else if (name.includes('body_fat')) {
            upsertBodyFat(dk, qty);
          } else if (name.includes('sleep')) {
            upsertSleep(dk, qty, units || 'hr');
          } else if (name.includes('step')) {
            const v = parseFlexibleNumber(qty);
            if (v != null) upsertActivity(dk, { steps: v });
          } else if (name.includes('active_energy')) {
            const v = parseFlexibleNumber(qty);
            if (v != null) upsertActivity(dk, { activeCalories: v });
          } else if (name.includes('basal_energy') || name.includes('resting_energy')) {
            const v = parseFlexibleNumber(qty);
            if (v != null) upsertActivity(dk, { restingCalories: v });
          } else if (name.includes('exercise_time')) {
            const v = parseFlexibleNumber(qty);
            if (v != null) upsertActivity(dk, { exerciseMinutes: v });
          }
        }
      }
    }
  }

  const weightEntries = Array.from(weightByDay.values()).sort((a, b) => a.timestamp - b.timestamp);
  const sleepEntries = Array.from(sleepByDay.values()).sort((a, b) => a.timestamp - b.timestamp);

  return {
    updatedAt,
    weightEntries,
    sleepEntries,
    healthActivity: activityByDay,
    summaryCount: {
      weights: weightEntries.filter((w) => w.weight > 0).length,
      bodyFats: weightEntries.filter((w) => w.bodyFat != null).length,
      sleeps: sleepEntries.length,
      activityDays: Object.keys(activityByDay).length,
    },
  };
}

/** Parse Apple Health export.xml BodyMass records (backward-compatible) */
export function parseAppleHealthWeightXml(xml: string): WeightEntry[] {
  return parseAppleHealthFullXml(xml).weightEntries.filter((w) => w.weight > 0);
}

/** Parse ALL core metrics from Apple Health export.xml */
export function parseAppleHealthFullXml(xml: string): AppleHealthNormalizedBundle {
  const weightByDay = new Map<string, WeightEntry>();
  const sleepMinutesByDay = new Map<string, number>();
  const stepsByDay = new Map<string, number>();
  const activeCalByDay = new Map<string, number>();
  const exerciseMinByDay = new Map<string, number>();

  const attr = (tag: string, name: string) => {
    const m = tag.match(new RegExp(`${name}=["']([^"']+)["']`, 'i'));
    return m?.[1];
  };

  const re =
    /<Record[^>]*type=["'](HKQuantityTypeIdentifier(?:BodyMass|BodyFatPercentage|StepCount|ActiveEnergyBurned|AppleExerciseTime)|HKCategoryTypeIdentifierSleepAnalysis)["'][^>]*\/?>/gi;

  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) {
    const tag = match[0];
    const type = match[1];
    const valueStr = attr(tag, 'value');
    const unit = attr(tag, 'unit') || '';
    const startStr = attr(tag, 'startDate') || attr(tag, 'creationDate');
    const endStr = attr(tag, 'endDate');
    if (!startStr) continue;
    const startTs = Date.parse(startStr.replace(' +', '+').replace(' -', '-'));
    if (!isFinite(startTs)) continue;
    const dayKey = toLocalDateKey(startTs);
    if (!dayKey) continue;

    if (type === 'HKQuantityTypeIdentifierBodyMass' && valueStr) {
      const kg = toKg(parseFloat(valueStr), unit || 'kg');
      if (kg != null && isFinite(kg) && kg > 20 && kg < 350) {
        const prev = weightByDay.get(dayKey);
        weightByDay.set(dayKey, {
          id: prev?.id || makeId('w'),
          timestamp: startTs,
          weight: Math.round(kg * 100) / 100,
          ...(prev?.bodyFat != null ? { bodyFat: prev.bodyFat } : {}),
        });
      }
    } else if (type === 'HKQuantityTypeIdentifierBodyFatPercentage' && valueStr) {
      const bf = normalizeBodyFatPercent(parseFloat(valueStr));
      if (bf != null) {
        const prev = weightByDay.get(dayKey);
        weightByDay.set(dayKey, {
          id: prev?.id || makeId('w'),
          timestamp: prev?.timestamp || startTs,
          weight: prev?.weight ?? 0,
          bodyFat: bf,
        });
      }
    } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis' && endStr) {
      const valLower = (valueStr || '').toLowerCase();
      // Exclude InBed and Awake so only actual Asleep stages count
      if (valLower.includes('inbed') || valLower.includes('awake')) continue;
      const endTs = Date.parse(endStr.replace(' +', '+').replace(' -', '-'));
      if (isFinite(endTs) && endTs > startTs) {
        const endDay = toLocalDateKey(endTs) || dayKey;
        const mins = (endTs - startTs) / 60000;
        if (mins > 0 && mins <= 960) {
          sleepMinutesByDay.set(endDay, (sleepMinutesByDay.get(endDay) || 0) + mins);
        }
      }
    } else if (type === 'HKQuantityTypeIdentifierStepCount' && valueStr) {
      const v = parseFloat(valueStr);
      if (isFinite(v) && v > 0) stepsByDay.set(dayKey, (stepsByDay.get(dayKey) || 0) + v);
    } else if (type === 'HKQuantityTypeIdentifierActiveEnergyBurned' && valueStr) {
      const v = parseFloat(valueStr);
      if (isFinite(v) && v > 0) {
        const kcal = unit.toLowerCase() === 'kj' ? v / 4.184 : v;
        activeCalByDay.set(dayKey, (activeCalByDay.get(dayKey) || 0) + kcal);
      }
    } else if (type === 'HKQuantityTypeIdentifierAppleExerciseTime' && valueStr) {
      const v = parseFloat(valueStr);
      if (isFinite(v) && v > 0) {
        exerciseMinByDay.set(dayKey, (exerciseMinByDay.get(dayKey) || 0) + v);
      }
    }
  }

  const sleepEntries: SleepEntry[] = [];
  for (const [dk, mins] of sleepMinutesByDay.entries()) {
    const hrs = Math.round((mins / 60) * 10) / 10;
    if (hrs > 0 && hrs <= 24) {
      sleepEntries.push({
        id: makeId('s'),
        timestamp: dateKeyToNoonTimestamp(dk),
        hours: hrs,
      });
    }
  }

  const allDays = new Set<string>([
    ...stepsByDay.keys(),
    ...activeCalByDay.keys(),
    ...exerciseMinByDay.keys(),
  ]);
  const healthActivity: Record<string, DailyHealthActivity> = {};
  const updatedAt = new Date().toISOString();
  for (const dk of allDays) {
    healthActivity[dk] = {
      date: dk,
      ...(stepsByDay.has(dk) ? { steps: Math.round(stepsByDay.get(dk)!) } : {}),
      ...(activeCalByDay.has(dk) ? { activeCalories: Math.round(activeCalByDay.get(dk)!) } : {}),
      ...(exerciseMinByDay.has(dk)
        ? { exerciseMinutes: Math.round(exerciseMinByDay.get(dk)!) }
        : {}),
      updatedAt,
    };
  }

  const weightEntries = Array.from(weightByDay.values()).sort((a, b) => a.timestamp - b.timestamp);
  sleepEntries.sort((a, b) => a.timestamp - b.timestamp);

  return {
    updatedAt,
    weightEntries,
    sleepEntries,
    healthActivity,
    summaryCount: {
      weights: weightEntries.filter((w) => w.weight > 0).length,
      bodyFats: weightEntries.filter((w) => w.bodyFat != null).length,
      sleeps: sleepEntries.length,
      activityDays: Object.keys(healthActivity).length,
    },
  };
}

/**
 * CSV formats:
 * - Apple Health "Health Auto Export" style: Date,Weight,...
 * - Simple: date,weight or timestamp,weight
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

    let ts: number | null = null;
    let weight: number | null = null;
    let unit = 'kg';

    for (const cell of parts) {
      const n = parseFloat(cell.replace(/[^\d.-]/g, ''));
      if (ts == null && (cell.includes('-') || cell.includes('/') || cell.includes('T'))) {
        const parsed = Date.parse(cell);
        if (isFinite(parsed)) ts = parsed;
      }
      if (weight == null && isFinite(n) && n > 20 && n < 400 && !cell.includes(':')) {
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
      id: makeId('w'),
      timestamp: ts,
      weight: Math.round(kg * 100) / 100,
    });
  }
  return dedupeWeight(entries);
}

export function parseAppleHealthWeightFile(content: string, fileName: string): WeightEntry[] {
  const lower = fileName.toLowerCase();
  if (
    lower.endsWith('.xml') ||
    content.trimStart().startsWith('<?xml') ||
    content.includes('<HealthData')
  ) {
    return parseAppleHealthWeightXml(content);
  }
  if (lower.endsWith('.json') || content.trimStart().startsWith('{')) {
    try {
      return normalizeAppleHealthInbox(JSON.parse(content)).weightEntries.filter(
        (w) => w.weight > 0
      );
    } catch {
      return [];
    }
  }
  return parseWeightCsv(content);
}

export function parseAppleHealthAnyFile(
  content: string,
  fileName: string
): AppleHealthNormalizedBundle {
  const lower = fileName.toLowerCase();
  if (
    lower.endsWith('.xml') ||
    content.trimStart().startsWith('<?xml') ||
    content.includes('<HealthData')
  ) {
    return parseAppleHealthFullXml(content);
  }
  if (lower.endsWith('.json') || content.trimStart().startsWith('{')) {
    return normalizeAppleHealthInbox(JSON.parse(content));
  }
  const weightEntries = parseWeightCsv(content);
  return {
    updatedAt: new Date().toISOString(),
    weightEntries,
    sleepEntries: [],
    healthActivity: {},
    summaryCount: {
      weights: weightEntries.length,
      bodyFats: 0,
      sleeps: 0,
      activityDays: 0,
    },
  };
}

function dedupeWeight(entries: WeightEntry[]): WeightEntry[] {
  const byDay = new Map<string, WeightEntry>();
  for (const e of entries.sort((a, b) => a.timestamp - b.timestamp)) {
    const d = new Date(e.timestamp);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    byDay.set(key, e);
  }
  return Array.from(byDay.values()).sort((a, b) => a.timestamp - b.timestamp);
}

export function mergeWeightEntries(
  existing: WeightEntry[],
  incoming: WeightEntry[]
): WeightEntry[] {
  const map = new Map<string, WeightEntry>();
  const dayKey = (e: WeightEntry) => {
    const d = new Date(e.timestamp);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  };
  for (const e of existing) map.set(dayKey(e), e);

  const sortedExisting = [...existing].sort((a, b) => a.timestamp - b.timestamp);
  const latestKnownWeight =
    sortedExisting.length > 0 ? sortedExisting[sortedExisting.length - 1].weight : 0;

  for (const e of incoming) {
    const k = dayKey(e);
    const prev = map.get(k);
    const resolvedWeight = e.weight > 0 ? e.weight : prev?.weight || latestKnownWeight;
    if (resolvedWeight <= 0) continue;
    const resolvedFat = e.bodyFat != null ? e.bodyFat : prev?.bodyFat;
    map.set(k, {
      id: prev?.id || e.id,
      timestamp: e.timestamp >= (prev?.timestamp || 0) ? e.timestamp : prev!.timestamp,
      weight: resolvedWeight,
      ...(resolvedFat != null ? { bodyFat: resolvedFat } : {}),
    });
  }
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
}

export function mergeSleepEntries(existing: SleepEntry[], incoming: SleepEntry[]): SleepEntry[] {
  const map = new Map<string, SleepEntry>();
  const dayKey = (e: SleepEntry) => {
    const d = new Date(e.timestamp);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  };
  for (const e of existing) map.set(dayKey(e), e);
  for (const e of incoming) {
    if (!e.hours || e.hours <= 0) continue;
    const k = dayKey(e);
    const prev = map.get(k);
    map.set(k, {
      ...(prev || {}),
      ...e,
      id: prev?.id || e.id,
    });
  }
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
}

export function mergeHealthActivity(
  existing: Record<string, DailyHealthActivity>,
  incoming: Record<string, DailyHealthActivity>
): Record<string, DailyHealthActivity> {
  const next: Record<string, DailyHealthActivity> = { ...(existing || {}) };
  for (const [dk, inc] of Object.entries(incoming || {})) {
    if (!inc) continue;
    const cur = next[dk] || { date: dk };
    next[dk] = {
      ...cur,
      date: dk,
      ...(inc.steps != null && inc.steps > 0
        ? { steps: Math.max(cur.steps || 0, inc.steps) }
        : {}),
      ...(inc.activeCalories != null && inc.activeCalories > 0
        ? { activeCalories: Math.max(cur.activeCalories || 0, inc.activeCalories) }
        : {}),
      ...(inc.restingCalories != null && inc.restingCalories > 0
        ? { restingCalories: Math.max(cur.restingCalories || 0, inc.restingCalories) }
        : {}),
      ...(inc.exerciseMinutes != null && inc.exerciseMinutes > 0
        ? { exerciseMinutes: Math.max(cur.exerciseMinutes || 0, inc.exerciseMinutes) }
        : {}),
      ...(inc.workoutsSummary ? { workoutsSummary: inc.workoutsSummary } : {}),
      updatedAt: inc.updatedAt || cur.updatedAt || new Date().toISOString(),
    };
  }
  return next;
}
