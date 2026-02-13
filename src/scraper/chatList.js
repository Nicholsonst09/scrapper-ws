/**
 * Obtiene la lista de chats del panel izquierdo de WhatsApp Web.
 */

const logger = require('../utils/logger');
const { sanitizeFilename } = require('../utils/stringUtils');

const CHAT_ROW_SELECTOR = '#pane-side div[role="row"]';

/**
 * Extrae el nombre del chat desde el elemento (span[title]).
 * @param {import('puppeteer').ElementHandle} chatEl
 * @returns {Promise<string>}
 */
async function extractChatName(chatEl) {
  try {
    const nameEl = await chatEl.$('span[title]');
    if (nameEl) {
      const title = await nameEl.evaluate((el) => el.getAttribute('title'));
      if (title) return title.trim();
    }
    const textEl = await chatEl.$('span[dir="auto"]');
    if (textEl) {
      const text = await textEl.evaluate((el) => el.textContent);
      if (text) return text.trim();
    }
    return 'Unknown Chat';
  } catch (err) {
    return 'Unknown Chat';
  }
}

/**
 * Intenta extraer número de teléfono del elemento (enlaces wa.me, tel:, etc.).
 * @param {import('puppeteer').ElementHandle} chatEl
 * @returns {Promise<string|null>}
 */
async function extractPhoneFromChat(chatEl) {
  try {
    const href = await chatEl.evaluate((el) => {
      const a = el.querySelector('a[href*="wa.me"], a[href^="tel:"]');
      return a ? a.getAttribute('href') || '' : '';
    });
    const match = href.match(/(\d{8,})/);
    return match ? match[1] : null;
  } catch (_) {
    return null;
  }
}

/**
 * Obtiene la lista de chats visibles en el panel izquierdo.
 * @param {import('puppeteer').Page} page
 * @returns {Promise<Array<{ id: string, contactName: string, phone: string, element: ElementHandle }>>}
 */
async function getChatList(page) {
  try {
    const chatElements = await page.$$(CHAT_ROW_SELECTOR);
    if (chatElements.length === 0) {
      logger.warn('No se encontró el panel de chats. ¿Está la sesión cargada?');
      return [];
    }
    const chats = [];
    for (let i = 0; i < chatElements.length; i++) {
      const element = chatElements[i];
      const contactName = await extractChatName(element);
      const phone = await extractPhoneFromChat(element);
      const id = (phone || sanitizeFilename(contactName) || `chat_${i}`).replace(/\s+/g, '_');
      chats.push({
        id,
        contactName,
        phone: phone || contactName,
        element,
      });
    }
    return chats;
  } catch (err) {
    logger.error('Error obteniendo lista de chats:', err.message);
    return [];
  }
}

module.exports = {
  CHAT_ROW_SELECTOR,
  getChatList,
  extractChatName,
};
