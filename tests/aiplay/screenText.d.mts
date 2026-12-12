// Types for screenText.mjs (the harness is plain Node ESM; the unit test is TypeScript).
export interface ScreenRead {
  text: { id: string; parts: string[] }[];
  rings: string[];
  controls: { region: string; name: string; flags: string[] }[];
  title: string;
}
export function readScreen(): ScreenRead;
export function formatScreen(head: string, s: ScreenRead, mode?: string): string;
export function keyName(k: string): string | null;
export function parseKeys(s: string | undefined | boolean): string[];
export function parsePoint(s: string): [number, number];
