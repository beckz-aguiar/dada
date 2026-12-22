export interface Platform {
  load(): Promise<{ text: string | null; recovered: boolean }>;
  save(text: string): Promise<void>;
  saveNow(text: string): boolean;
  quarantine(): Promise<string | null>;
  exportFile(text: string): Promise<boolean>;
  importFile(): Promise<string | null>;
  info(): Promise<{ version: string; portable: boolean; dataDir: string }>;
  openDataDir(): Promise<unknown>;
}

declare global {
  interface Window {
    dada?: Platform;
  }
}

/** Fora do Electron (vite no navegador) guarda no localStorage, só para desenvolver a interface. */
const KEY = 'dada';
const browser: Platform = {
  load: async () => ({ text: localStorage.getItem(KEY), recovered: false }),
  save: async (text) => localStorage.setItem(KEY, text),
  saveNow: (text) => (localStorage.setItem(KEY, text), true),
  quarantine: async () => (localStorage.removeItem(KEY), null),
  exportFile: async () => false,
  importFile: async () => null,
  info: async () => ({ version: 'dev', portable: false, dataDir: 'localStorage' }),
  openDataDir: async () => undefined,
};

export const platform: Platform = window.dada ?? browser;
