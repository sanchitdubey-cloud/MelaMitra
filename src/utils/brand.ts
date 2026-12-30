export const BRAND_NAME = 'MelaMitra';
export const TOKEN_KEY = 'melamitra_token';
export const LEGACY_TOKEN_KEY = 'utsavhaat_token';

export function exportFilename(type: string): string {
  return `${BRAND_NAME.toLowerCase()}-${type}.csv`;
}
