export const normalizeEmail = (raw: string) => raw.trim().toLowerCase();

export const isEmail = (value: string) =>
  value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
