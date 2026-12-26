// 314 millimeters, as a person would say it.
export type Unit = 'cm' | 'in';
export const unitFor = (language: string): Unit => (language.toLowerCase() === 'en-us' ? 'in' : 'cm');
export const sizeText = (mm: number, unit: Unit): string => (unit === 'in' ? `${(mm / 25.4).toFixed(1)} in` : `${(mm / 10).toFixed(1)} cm`);
