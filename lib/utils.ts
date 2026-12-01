import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCredits(n: number): string {
  return n.toLocaleString();
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function generateId(): string {
  return Math.random().toString(36).slice(2, 11);
}
