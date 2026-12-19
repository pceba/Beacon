import { formatNumber } from './format';

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const asDate = (value: string | Date) => {
  if (value instanceof Date) return value;
  return new Date(`${value.slice(0, 10)}T12:00:00`);
};

export const weekdayName = (date: Date) => WEEKDAYS[date.getDay()];

export const monthDay = (date: Date) => `${formatNumber(date.getDate())} de ${MONTHS[date.getMonth()]}`;

export const shortDay = (value: string | Date) => {
  const date = asDate(value);
  return `${formatNumber(date.getDate())} ${MONTHS_SHORT[date.getMonth()]}`;
};
