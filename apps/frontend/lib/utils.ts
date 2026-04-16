import { twMerge as twMergeFn } from 'tailwind-merge';
import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return twMergeFn(clsx(inputs));
}

// Export twMerge para uso direto quando necessário
export { twMergeFn as twMerge };

/** Normaliza valores vindos da API (bool, 1/0, "true", camelCase vs snake). */
export function coerceBooleanish(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value == null) return false
  if (typeof value === "string") {
    const s = value.trim().toLowerCase()
    return s === "true" || s === "1" || s === "yes" || s === "on"
  }
  return false
}
