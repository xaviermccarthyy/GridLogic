const STORAGE_KEY = "uas-pilot-storage";

export function readProfiles(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function writeProfiles(value: string) {
  window.localStorage.setItem(STORAGE_KEY, value);
}
