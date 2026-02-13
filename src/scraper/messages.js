/**
 * Extracción de mensajes del panel de chat de WhatsApp Web.
 * Usa selector div[role="row"][data-id], data-pre-plain-text y detección de tipo (texto/audio/PDF/imagen).
 * No se hace click en nada; solo lectura del DOM.
 */

const { parseMessageDate, toISOString, isBeforeOrEqualLimit } = require('../utils/dateUtils');

const MESSAGE_SELECTOR = 'div[role="row"][data-id]';

// Marcadores para tipos no-texto (no descargamos, solo marcamos en el texto)
const TYPE_MARKERS = {
  text: null,
  audio: '[AUDIO]',
  document: '[DOCUMENTO]',
  image: '[IMAGEN]',
};

/**
 * Extrae el número de teléfono del data-id (entre el primer _ y @c.us).
 * Ej: "true_5491112345678@c.us_ABC123" -> "5491112345678"
 * @param {string} dataId
 * @returns {string|null}
 */
function extractPhoneFromDataId(dataId) {
  if (!dataId || typeof dataId !== 'string') return null;
  const firstUnderscore = dataId.indexOf('_');
  const atCUs = dataId.indexOf('@c.us');
  if (firstUnderscore === -1 || atCUs === -1 || atCUs <= firstUnderscore) return null;
  const phone = dataId.slice(firstUnderscore + 1, atCUs).trim();
  return phone.length >= 8 ? phone : null;
}

/**
 * Parsea data-pre-plain-text con formato "[HH:MM, DD/MM/YYYY] Nombre: "
 * @param {string} raw
 * @returns {{ timestamp: Date|null, sender: string }}
 */
function parsePrePlainText(raw) {
  const result = { timestamp: null, sender: '' };
  if (!raw || typeof raw !== 'string') return result;
  const match = raw.match(/\[(\d{1,2}:\d{2}),\s*(\d{1,2}\/\d{1,2}\/\d{2,4})\]\s*(.+?):\s*$/);
  if (!match) return result;
  const [, time, date, sender] = match;
  result.sender = (sender || '').trim();
  const dateTimeStr = `${date} ${time}`;
  result.timestamp = parseMessageDate(dateTimeStr);
  return result;
}

/**
 * Detecta el tipo de mensaje: texto, audio, PDF o imagen.
 * @param {import('puppeteer').ElementHandle} msgEl
 * @returns {Promise<'text'|'audio'|'document'|'image'>}
 */
async function detectMessageType(msgEl) {
  const hasCopyable = await msgEl.$('.copyable-text').then(Boolean);
  if (hasCopyable) {
    const hasImg = await msgEl.$('img').then(Boolean);
    if (hasImg) return 'image';
    return 'text';
  }
  const hasAudio = await msgEl.$('[data-icon="audio-play"]').then(Boolean);
  if (hasAudio) return 'audio';
  const hasPdf = await msgEl.$('[data-icon="document-PDF-icon"]').then(Boolean);
  if (hasPdf) return 'document';
  const hasImg = await msgEl.$('img').then(Boolean);
  if (hasImg) return 'image';
  return 'text';
}

/**
 * Extrae datos de un solo mensaje (elemento div[role="row"][data-id]).
 * @param {import('puppeteer').ElementHandle} msgEl
 * @param {number} index
 * @returns {Promise<object|null>} { id, direction, text, timestamp, _date, phone? }
 */
async function extractMessageData(msgEl, index) {
  try {
    const dataId = await msgEl.evaluate((el) => el.getAttribute('data-id'));
    if (!dataId) return null;

    const phone = extractPhoneFromDataId(dataId);

    let content = '';
    try {
      content = await msgEl.$eval('.copyable-text', (el) => el.textContent || '');
      content = (content || '').trim();
    } catch (_) {
      content = '';
    }

    let timestamp = null;
    let sender = '';
    try {
      const prePlain = await msgEl.$eval('[data-pre-plain-text]', (el) => el.getAttribute('data-pre-plain-text') || '');
      const parsed = parsePrePlainText(prePlain);
      timestamp = parsed.timestamp;
      sender = parsed.sender;
    } catch (_) {}

    const msgType = await detectMessageType(msgEl);
    const marker = TYPE_MARKERS[msgType];
    const text = marker ? (content ? `${content} ${marker}` : marker) : content;

    // Dirección: en WhatsApp Web, data-id suele contener "true" para enviados
    const direction = dataId.includes('true') ? 'sent' : 'received';

    return {
      id: dataId || `msg_${String(index).padStart(3, '0')}`,
      direction,
      text,
      timestamp: timestamp ? toISOString(timestamp) : null,
      _date: timestamp,
      phone: phone || undefined,
    };
  } catch (err) {
    return null;
  }
}

/**
 * Filtra mensajes por fecha límite y normaliza (quita _date, ordena por tiempo).
 * @param {Array<object>} messages
 * @param {Date} limitDate
 * @returns {Array<object>}
 */
function filterByDateAndNormalize(messages, limitDate) {
  return messages
    .filter((m) => m && m._date && !isBeforeOrEqualLimit(m._date, limitDate))
    .map(({ _date, ...rest }) => rest)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

/**
 * Obtiene todos los mensajes visibles en el panel usando div[role="row"][data-id].
 * No hace click en nada; solo lee el DOM.
 * @param {import('puppeteer').Page} page
 * @param {Date} limitDate - Fecha límite (monthsBack)
 * @returns {Promise<Array<object>>} Mensajes con id, direction, text, timestamp
 */
async function extractMessagesFromPanel(page, limitDate) {
  const messageElements = await page.$$('div[role="row"][data-id]');
  const messages = [];
  for (let i = 0; i < messageElements.length; i++) {
    const parsed = await extractMessageData(messageElements[i], i);
    if (parsed) messages.push(parsed);
  }
  return filterByDateAndNormalize(messages, limitDate);
}

module.exports = {
  MESSAGE_SELECTOR,
  extractMessagesFromPanel,
  extractMessageData,
  extractPhoneFromDataId,
  parsePrePlainText,
  detectMessageType,
};
