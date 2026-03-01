export const RINGTONES = [
  { filename: "ring_1.mp3", label: "着信音 1" },
  { filename: "ring_2.mp3", label: "着信音 2" },
  { filename: "ring_3.mp3", label: "着信音 3" },
] as const;

export type RingtoneFilename = (typeof RINGTONES)[number]["filename"];
export const DEFAULT_RINGTONE: RingtoneFilename = "ring_1.mp3";

const RINGTONE_KEY = "call_ringtone";

export function getSavedRingtone(): RingtoneFilename {
  if (typeof window === "undefined") return DEFAULT_RINGTONE;
  const saved = localStorage.getItem(RINGTONE_KEY);
  if (RINGTONES.some((r) => r.filename === saved)) return saved as RingtoneFilename;
  return DEFAULT_RINGTONE;
}

export function saveRingtone(filename: RingtoneFilename): void {
  localStorage.setItem(RINGTONE_KEY, filename);
}
