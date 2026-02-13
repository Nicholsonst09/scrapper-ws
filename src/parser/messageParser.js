/**
 * Parsea elementos DOM de mensajes de WhatsApp Web a estructura de datos.
 * Incluye detección de dirección (sent/received), texto, timestamp y marcadores de adjuntos.
 */

const { parseMessageDate, toISOString, isBeforeOrEqualLimit } = require('../utils/dateUtils');

// Marcadores para adjuntos (RF-03): no descargar, solo marcar en el texto
const ATTACHMENT_MARKERS = {
  image: '[IMAGEN]',
  audio: '[AUDIO]',
  video: '[VIDEO]',
  document: '[DOCUMENTO]',
  sticker: '[STICKER]',
};

/**
 * Detecta el tipo de adjunto según clases/atributos del mensaje en el DOM.
 * WhatsApp Web usa clases como ._1BOF7 (imagen), etc. Alternativa: data-testid o íconos.
 * @param {import('puppeteer').ElementHandle} messageEl - Elemento del mensaje
 * @returns {Promise<string|null>} Clave del marcador (image, audio, ...) o null
 */
async function detectAttachmentType(messageEl) {
  if (!messageEl) return null;
  const selectors = [
    { sel: '[data-testid="image"]', type: 'image' },
    { sel: 'img[src*="blob"]', type: 'image' },
    { sel: '[data-testid="audio"]', type: 'audio' },
    { sel: 'audio', type: 'audio' },
    { sel: '[data-testid="video"]', type: 'video' },
    { sel: 'video', type: 'video' },
    { sel: '[data-testid="document"]', type: 'document' },
    { sel: '[data-testid="sticker"]', type: 'sticker' },
    { sel: '[aria-label*="sticker"]', type: 'sticker' },
  ];
  for (const { sel, type } of selectors) {
    const found = await messageEl.$(sel).then(Boolean);
    if (found) return type;
  }
  return null;
}

/**
 * Extrae el texto visible del mensaje (incluyendo marcadores de adjuntos).
 * @param {import('puppeteer').ElementHandle} messageEl
 * @param {string|null} attachmentMarker - Marcador a añadir si hay adjunto
 * @returns {Promise<string>}
 */
async function getMessageText(messageEl, attachmentMarker) {
  // Selector típico del contenido de texto del mensaje en WhatsApp Web
  const spanSelector = '[data-testid="msg-container"] span.selectable-text, .copyable-text span, [dir="ltr"] span';
  let text = '';
  try {
    const span = await messageEl.$(spanSelector);
    if (span) {
      text = await span.evaluate((el) => el?.innerText?.trim() || '');
    }
  } catch (_) {
    text = '';
  }
  if (attachmentMarker) {
    text = text ? `${text} ${attachmentMarker}` : attachmentMarker;
  }
  return text || '';
}

/**
 * Detecta si el mensaje es enviado por el usuario (sent) o recibido (received).
 * @param {import('puppeteer').ElementHandle} messageEl
 * @returns {Promise<'sent'|'received'>}
 */
async function getMessageDirection(messageEl) {
  const outSelector = '[data-testid="msg-container"].message-out, .message-out, [data-id*="true"]';
  const isOut = await messageEl.$(outSelector).then(Boolean);
  if (isOut) return 'sent';
  // Alternativa: buscar clase message-in o mensaje que no sea message-out
  const inSelector = '.message-in';
  const isIn = await messageEl.$(inSelector).then(Boolean);
  if (isIn) return 'received';
  // Por defecto intentar por data-id (algunos clientes usan "true" = enviado)
  try {
    const dataId = await messageEl.evaluate((el) => el.getAttribute('data-id') || '');
    if (dataId.includes('true')) return 'sent';
  } catch (_) {}
  return 'received';
}

/**
 * Extrae timestamp del mensaje desde el DOM (tooltip o span de hora).
 * @param {import('puppeteer').ElementHandle} messageEl
 * @returns {Promise<Date|null>}
 */
async function getMessageTimestamp(messageEl) {
  // WhatsApp muestra hora en un span con título completo o data-pre-plain-text
  const selectors = [
    '[data-testid="msg-meta"]',
    'span[title]',
    '.copyable-text [data-pre-plain-text]',
  ];
  for (const sel of selectors) {
    try {
      const el = await messageEl.$(sel);
      if (!el) continue;
      const title = await el.evaluate((e) => e.getAttribute('title') || e.getAttribute('data-pre-plain-text') || '');
      if (title) {
        // title suele ser "15/08/2024, 10:23:45" o similar
        const parsed = parseMessageDate(title.replace(/,?\s+/, ' '));
        if (parsed) return parsed;
      }
      const inner = await el.evaluate((e) => e.innerText.trim());
      if (inner) {
        const parsed = parseMessageDate(inner);
        if (parsed) return parsed;
      }
    } catch (_) {}
  }
  return null;
}

/**
 * Parsea un elemento de mensaje a objeto { id, direction, text, timestamp }.
 * @param {import('puppeteer').ElementHandle} messageEl
 * @param {number} index - Índice para id único
 * @returns {Promise<object|null>}
 */
async function parseMessageElement(messageEl, index) {
  try {
    const dataId = await messageEl.evaluate((el) => el.getAttribute('data-id') || '');
    const id = dataId || `msg_${String(index).padStart(3, '0')}`;

    const attachmentType = await detectAttachmentType(messageEl);
    const attachmentMarker = attachmentType ? ATTACHMENT_MARKERS[attachmentType] || null : null;
    const text = await getMessageText(messageEl, attachmentMarker);
    const direction = await getMessageDirection(messageEl);
    const timestamp = await getMessageTimestamp(messageEl);

    return {
      id,
      direction,
      text,
      timestamp: timestamp ? toISOString(timestamp) : null,
      _date: timestamp, // para comparar con límite sin parsear de nuevo
    };
  } catch (err) {
    return null;
  }
}

/**
 * Filtra mensajes que están dentro del rango de fecha (limitDate) y normaliza salida.
 * @param {Array<object>} messages - Lista con _date
 * @param {Date} limitDate
 * @returns {Array<object>} Mensajes sin _date, solo timestamp ISO
 */
function filterByDateAndNormalize(messages, limitDate) {
  return messages
    .filter((m) => m && m._date && !isBeforeOrEqualLimit(m._date, limitDate))
    .map(({ _date, ...rest }) => rest)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

module.exports = {
  parseMessageElement,
  filterByDateAndNormalize,
  ATTACHMENT_MARKERS,
};
