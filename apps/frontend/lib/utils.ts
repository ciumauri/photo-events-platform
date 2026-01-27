import { twMerge as twMergeFn } from 'tailwind-merge';
import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return twMergeFn(clsx(inputs));
}

// Export twMerge para uso direto quando necessário
export { twMergeFn as twMerge };
