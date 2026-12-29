export const str = (v: unknown) => (v == null ? "" : String(v));
export const object = (v: unknown) => (v ?? {}) as Record<string, unknown>;
export function value(form: FormData, key: string) {
  return str(form.get(key)).trim();
}
