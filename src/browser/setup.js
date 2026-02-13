/**
 * Configuración e inicio de Puppeteer con persistencia de sesión (userDataDir).
 */

const puppeteer = require('puppeteer');
const logger = require('../utils/logger');

const WHATSAPP_URL = 'https://web.whatsapp.com';

/**
 * Inicia el navegador con la configuración indicada.
 * @param {object} config - { userDataDir, browserPath, headless }
 * @returns {Promise<import('puppeteer').Browser>}
 */
async function launchBrowser(config) {
  const options = {
    headless: config.headless !== false ? 'new' : false,
    defaultViewport: { width: 1280, height: 800 },
    protocolTimeout: 180000, // 3 minutos para evitar timeouts cuando WhatsApp Web tarda en cargar
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
    ],
    userDataDir: config.userDataDir || './chrome-session',
    ignoreDefaultArgs: ['--enable-automation'],
  };

  if (config.browserPath) {
    options.executablePath = config.browserPath;
  }

  const browser = await puppeteer.launch(options);
  return browser;
}

/**
 * Navega a WhatsApp Web y espera a que esté listo (lista de chats o QR).
 * Si hay sesión guardada, la lista de chats cargará; si no, se muestra el QR.
 * @param {import('puppeteer').Page} page
 * @param {number} timeoutMs - Timeout para esperar lista de chats (QR tiene tiempo ilimitado)
 * @returns {Promise<'logged_in'|'qr_pending'>}
 */
async function openWhatsAppAndWait(page, timeoutMs = 60000) {
  await page.goto(WHATSAPP_URL, { waitUntil: 'networkidle2', timeout: timeoutMs }).catch(() => {});

  // Selector que indica que la app está cargada: panel de chats o QR
  // WhatsApp Web: el panel izquierdo con chats tiene [data-testid="chat-list"] o similar
  const chatListSelector = '[data-testid="chat-list"], [data-testid="default-user"], ._2UaNw';
  const qrSelector = '[data-testid="qrcode"], canvas[aria-label*="qr"], ._2EZ_m';

  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const hasChatList = await page.$(chatListSelector).then(Boolean);
    const hasQR = await page.$(qrSelector).then(Boolean);

    if (hasChatList) {
      logger.success('Sesión activa detectada. Lista de chats cargada.');
      return 'logged_in';
    }
    if (hasQR) {
      logger.info('Escanea el código QR de WhatsApp Web en el navegador...');
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  // Si salimos por timeout, asumir que puede ser QR pendiente
  const hasQR = await page.$(qrSelector).then(Boolean);
  if (hasQR) {
    logger.warn('Timeout esperando login. Por favor escanea el QR si aún no lo hiciste.');
    return 'qr_pending';
  }
  logger.warn('Timeout esperando carga de WhatsApp Web.');
  return 'qr_pending';
}

module.exports = {
  launchBrowser,
  openWhatsAppAndWait,
  WHATSAPP_URL,
};
