/**
 * Scrapea un chat individual: click, scroll, extracción, guardado.
 */

const { CHAT_ROW_SELECTOR } = require('./chatList');
const { scrollToLimit } = require('./scroller');
const { extractMessagesFromPanel } = require('./messages');
const { getLimitDate } = require('../utils/dateUtils');
const { saveChatJson, sanitizeFileName } = require('../utils/fileUtils');
const logger = require('../utils/logger');

/**
 * Scrapea un chat completo.
 * @param {import('puppeteer').Page} page
 * @param {object} chat - { id, contactName, phone, element }
 * @param {number} chatIndex - Índice del chat en la lista (para click)
 * @param {object} config
 * @param {string} exportDirPath
 * @param {number} index - Para logs (ej: 4)
 * @param {number} total - Para logs (ej: 68)
 * @returns {Promise<{ success: boolean, messageCount: number }>}
 */
async function scrapeChat(page, chat, chatIndex, config, exportDirPath, index, total) {
  logger.info(`Procesando chat ${index}/${total}: ${chat.contactName}`);

  try {
    const rows = await page.$$(CHAT_ROW_SELECTOR);
    await rows[chatIndex].click();

    await page.waitForSelector('[data-testid="conversation-panel-wrapper"]', { timeout: 10000 }).catch(() => null);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const limitDate = getLimitDate(config.monthsBack || 6);
    await scrollToLimit(page, config, limitDate);

    const messages = await extractMessagesFromPanel(page, limitDate);
    logger.dim(`   [DEBUG] Encontrados ${messages.length} mensajes`);

    const fileName = `chat_${sanitizeFileName(chat.phone || chat.contactName)}.json`;
    const chatData = {
      phone: chat.phone || chat.contactName,
      contactName: chat.contactName,
      messages,
    };
    await saveChatJson(exportDirPath, fileName, chatData);
    logger.dim(`   Guardado: ${fileName} (${messages.length} mensajes)`);

    return { success: true, messageCount: messages.length };
  } catch (err) {
    logger.error(`   Error procesando chat "${chat.contactName}":`, err.message);
    return { success: false, messageCount: 0 };
  }
}

module.exports = { scrapeChat };
