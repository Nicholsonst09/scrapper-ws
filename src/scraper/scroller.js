/**
 * Lógica de scroll ascendente en el panel de mensajes.
 * Carga mensajes antiguos hasta alcanzar fecha límite, fin del chat o maxScrollAttempts.
 */

const logger = require('../utils/logger');
const { isBeforeOrEqualLimit } = require('../utils/dateUtils');

// Selector del contenedor de mensajes donde hacemos scroll (panel derecho en WhatsApp Web)
const MESSAGE_PANEL_SELECTOR = '[data-testid="conversation-panel-messages"], ._2aBzC, [role="application"]';

/**
 * Ejecuta un scroll hacia arriba en el contenedor de mensajes.
 * @param {import('puppeteer').Page} page
 * @returns {Promise<boolean>} true si se pudo hacer scroll (puede haber más contenido)
 */
async function scrollUp(page) {
  const scrolled = await page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    if (!panel) return false;
    const before = panel.scrollTop;
    panel.scrollTop = 0;
    const after = panel.scrollTop;
    return after !== before || panel.scrollHeight > panel.clientHeight;
  }, MESSAGE_PANEL_SELECTOR);
  return !!scrolled;
}

/**
 * Obtiene la fecha del mensaje más antiguo visible en el DOM (primer mensaje del panel).
 * Se usa para decidir si seguimos haciendo scroll o ya pasamos el límite.
 * @param {import('puppeteer').Page} page
 * @returns {Promise<Date|null>}
 */
async function getOldestVisibleMessageDate(page) {
  const messageSelector = 'div[role="row"][data-id]';
  const dateStr = await page.evaluate((sel) => {
    const messages = document.querySelectorAll(sel);
    const first = messages[0];
    if (!first) return null;
    const meta = first.querySelector('[data-pre-plain-text]');
    return meta ? meta.getAttribute('data-pre-plain-text') : null;
  }, messageSelector);
  if (!dateStr) return null;
  const { parseMessageDate } = require('../utils/dateUtils');
  return parseMessageDate(dateStr);
}

/**
 * Hace scroll ascendente repetidamente hasta:
 * - Alcanzar fecha límite (mensaje más antiguo visible >= limitDate)
 * - No cargar más mensajes (scroll no cambia el contenido)
 * - Alcanzar maxScrollAttempts
 * @param {import('puppeteer').Page} page
 * @param {object} config - { scrollDelay, maxScrollAttempts }
 * @param {Date} limitDate - Fecha límite (monthsBack)
 */
async function scrollToLimit(page, config, limitDate) {
  const { scrollDelay = 2000, maxScrollAttempts = 200 } = config;
  let attempts = 0;
  let noChangeCount = 0;
  const maxNoChange = 3; // Si 3 scrolls seguidos no cambian nada, considerar fin del chat

  while (attempts < maxScrollAttempts) {
    attempts++;
    const scrollResult = await scrollUp(page);
    await new Promise((r) => setTimeout(r, scrollDelay));

    const oldestDate = await getOldestVisibleMessageDate(page);
    if (oldestDate && isBeforeOrEqualLimit(oldestDate, limitDate)) {
      logger.dim(`  Límite de fecha alcanzado (mensaje más antiguo: ${oldestDate.toISOString()}).`);
      break;
    }

    if (!scrollResult) noChangeCount++;
    else noChangeCount = 0;

    if (noChangeCount >= maxNoChange) {
      logger.dim('  No se cargan más mensajes (fin del chat).');
      break;
    }
  }

  if (attempts >= maxScrollAttempts) {
    logger.warn(`  Alcanzado maxScrollAttempts (${maxScrollAttempts}).`);
  }
}

module.exports = {
  scrollUp,
  getOldestVisibleMessageDate,
  scrollToLimit,
  MESSAGE_PANEL_SELECTOR,
};
