interface Lock { packages: Record<string, unknown>; [key: string]: unknown }
export const DIR: string;
export function closed(lock: Lock, wanted?: string[]): Lock;
export function expected(source?: string): { version: string; lock: string; files: Map<string, string> };
export function problems(files: Map<string, string>, dir?: string): string[];
export function licenses(dir?: string): { name: string; version: string; texts: string[] }[];
