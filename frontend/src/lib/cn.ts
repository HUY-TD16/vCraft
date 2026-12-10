import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Gộp danh sách class Tailwind có điều kiện và loại bỏ class xung đột.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
