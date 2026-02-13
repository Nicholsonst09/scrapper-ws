/**
 * Entry point: WhatsApp Web Scraper.
 * Flujo: cargar config → CLI override → iniciar browser → login si hace falta → lista de chats → scrapear cada chat → metadata y cierre.
 */

const path = require('path');
const fs = require('fs').promises;
const { launchBrowser, openWhatsAppAndWait } = require('./browser/setup');
const { getChatList } = require('./scraper/chatList');
const { scrapeChat } = require('./scraper/chatScraper');
const { createExportDir, saveMetadata } = require('./utils/fileUtils');
const logger = require('./utils/logger');

const CONFIG_PATH = path.join(process.cwd(), 'config.json');

/**
 * Carga config.json y aplica overrides desde argumentos CLI.
 * --months=N sobrescribe config.monthsBack
 */
async function loadConfig() {
  let config = {};
  try {
    const raw = await fs.readFile(CONFIG_PATH, 'utf8');
    config = JSON.parse(raw);
  } catch (err) {
    logger.warn('No se pudo cargar config.json, usando valores por defecto.');
    config = {
      monthsBack: 6,
      scrollDelay: 2000,
      maxScrollAttempts: 200,
      userDataDir: './chrome-session',
      browserPath: null,
      headless: false,
    };
  }

  const monthsArg = process.argv.find((arg) => arg.startsWith('--months='));
  if (monthsArg) {
    const value = monthsArg.split('=')[1];
    const num = parseInt(value, 10);
    if (!Number.isNaN(num) && num > 0) {
      config.monthsBack = num;
      logger.info(`Parámetro CLI: monthsBack = ${num}`);
    }
  }

  return config;
}

async function main() {
  const config = await loadConfig();
  let browser = null;

  try {
    logger.info('Iniciando navegador...');
    browser = await launchBrowser(config);
    const page = await browser.newPage();

    const status = await openWhatsAppAndWait(page, 60000);
    if (status === 'qr_pending') {
      logger.info('Esperando escaneo de QR. Cuando la lista de chats aparezca, el scraper continuará.');
      await page.waitForSelector('#pane-side', { timeout: 120000 });
      logger.success('Sesión detectada. Continuando.');
    }

    logger.info('Obteniendo lista de chats...');
    const chats = await getChatList(page);
    if (chats.length === 0) {
      logger.warn('No se encontraron chats. Verifica que la sesión esté cargada y que haya conversaciones.');
      await browser.close();
      return;
    }
    logger.success(`Encontrados ${chats.length} chats.`);

    const exportDirPath = await createExportDir();
    logger.info(`Carpeta de export: ${exportDirPath}`);

    let totalMessages = 0;
    let processedChats = 0;

    for (let i = 0; i < chats.length; i++) {
      const result = await scrapeChat(page, chats[i], i, config, exportDirPath, i + 1, chats.length);
      totalMessages += result.messageCount;
      if (result.success) processedChats++;
    }

    const metadata = {
      exportDate: new Date().toISOString(),
      monthsBack: config.monthsBack,
      totalChats: chats.length,
      totalMessages,
    };
    await saveMetadata(exportDirPath, metadata);

    logger.success('Exportación finalizada.');
    logger.info(`Chats procesados: ${processedChats}/${chats.length}`);
    logger.info(`Total mensajes: ${totalMessages}`);
    logger.info(`Salida: ${exportDirPath}`);
  } catch (err) {
    logger.error('Error fatal:', err.message);
    if (err.stack) logger.dim(err.stack);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
}

main();
