/**
 * Utilidades de fecha: cálculo de límite temporal, comparaciones, formato ISO.
 */

/**
 * Obtiene la fecha límite (N meses atrás desde hoy).
 * @param {number} monthsBack - Cantidad de meses hacia atrás
 * @returns {Date} Fecha límite (inicio del día en UTC)
 */
function getLimitDate(monthsBack) {
  const limit = new Date();
  limit.setUTCMonth(limit.getUTCMonth() - monthsBack);
  limit.setUTCHours(0, 0, 0, 0);
  return limit;
}

/**
 * Parsea una fecha desde el DOM de WhatsApp (puede ser relativa o absoluta).
 * @param {string} dateStr - Texto de fecha (ej: "15/08/24", "Ayer", "10:23")
 * @param {Date} [contextDate] - Fecha de contexto para relativas (default: hoy)
 * @returns {Date|null} Fecha en objeto Date o null si no se pudo parsear
 */
function parseMessageDate(dateStr, contextDate = new Date()) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  // Formato DD/MM/YYYY, HH:MM:SS o DD/MM/YY HH:MM
  const dateTimeMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (dateTimeMatch) {
    const [, day, month, year, h, m, s] = dateTimeMatch;
    const y = year.length === 2 ? 2000 + parseInt(year, 10) : parseInt(year, 10);
    const d = new Date(y, parseInt(month, 10) - 1, parseInt(day, 10), parseInt(h, 10), parseInt(m, 10), parseInt(s || '0', 10), 0);
    return isNaN(d.getTime()) ? null : d;
  }

  // Formato DD/MM/YY o DD/MM/YYYY (solo fecha)
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slashMatch) {
    const [, day, month, year] = slashMatch;
    const y = year.length === 2 ? 2000 + parseInt(year, 10) : parseInt(year, 10);
    const d = new Date(y, parseInt(month, 10) - 1, parseInt(day, 10));
    return isNaN(d.getTime()) ? null : d;
  }

  // Solo hora HH:MM o HH:MM AM/PM (mensaje de hoy)
  const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(?:AM|PM|am|pm))?$/);
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = parseInt(timeMatch[2], 10);
    if (trimmed.toLowerCase().includes('pm') && h < 12) h += 12;
    if (trimmed.toLowerCase().includes('am') && h === 12) h = 0;
    const d = new Date(contextDate);
    d.setHours(h, m, 0, 0);
    return d;
  }

  // "Ayer" -> día anterior
  if (/ayer/i.test(trimmed)) {
    const d = new Date(contextDate);
    d.setDate(d.getDate() - 1);
    return d;
  }

  // Fallback: intentar Date nativo
  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Convierte Date a string ISO 8601 (UTC).
 * @param {Date} date
 * @returns {string}
 */
function toISOString(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return null;
  return date.toISOString();
}

/**
 * Indica si una fecha es anterior (o igual) a la fecha límite.
 * @param {Date} messageDate - Fecha del mensaje
 * @param {Date} limitDate - Fecha límite (monthsBack)
 * @returns {boolean}
 */
function isBeforeOrEqualLimit(messageDate, limitDate) {
  if (!messageDate || !limitDate) return false;
  return messageDate.getTime() <= limitDate.getTime();
}

module.exports = {
  getLimitDate,
  parseMessageDate,
  toISOString,
  isBeforeOrEqualLimit,
};
