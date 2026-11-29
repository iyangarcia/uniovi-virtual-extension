// The student's settings (chrome.storage.local `settings`), without any chrome.* call so the tests can
// load it. messages.ts re-exports all of it and reads the stored value (getSettings).

export interface Settings {
  courseScope: "inprogress" | "all";
  autoSync: boolean;
  autoSyncHours: number;
  downloadFiles: boolean;
  maxFileMB: number;
  replyWindowDays: number;
  notify: boolean;
  /** Sync the student's own grades so the AI can read them. */
  syncGrades: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  courseScope: "inprogress",
  autoSync: true,
  autoSyncHours: 6,
  downloadFiles: true,
  maxFileMB: 40,
  replyWindowDays: 120,
  notify: true,
  syncGrades: true,
};

/**
 * Options no longer shown in «Ajustes» (SPEC 4.3): always these values, whatever an older version
 * saved. «Asignaturas: todas las que aparezcan» (SPEC 3.2) includes past years; sync every 6 h.
 */
export const FIXED_SETTINGS = {
  courseScope: "all",
  autoSync: true,
  autoSyncHours: 6,
  downloadFiles: true,
  replyWindowDays: 120,
} as const satisfies Partial<Settings>;

/**
 * «Tamaño máximo de archivo» as typed in «Ajustes»: a number of MB from 1 up (SPEC 4.3), or null
 * when it isn't one (empty, 0, negative, text). Accepts a comma as the decimal mark.
 */
export function parseMaxFileMB(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw.trim().replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/** The settings in effect: defaults, then what the student saved, then the fixed ones. */
export function settingsFrom(stored: unknown): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS, ...(stored as Partial<Settings> | undefined), ...FIXED_SETTINGS };
  // A size saved by an older version without this check (0, -5…) would stop every download.
  return { ...s, maxFileMB: parseMaxFileMB(s.maxFileMB) ?? DEFAULT_SETTINGS.maxFileMB };
}
