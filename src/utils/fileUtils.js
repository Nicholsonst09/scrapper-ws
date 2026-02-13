/**
 * Utilidades de archivos: crear carpetas, guardar JSON, generar nombre de export.
 */
const fs = require('fs').promises;
const path = require('path');

const OUTPUT_BASE = 'output';

/**
 * Genera el nombre de carpeta de export con timestamp.
 * Formato: export_YYYY-MM-DD_HHhMMmSSs
 */
function getExportFolderName() {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 8);
  const time = timeStr.replace(':', 'h').replace(':', 'm') + 's';
  return `export_${date}_${time}`;
}

/**
 * Asegura que exista la carpeta (y output base). Crea si no existe.
 * @param {string} dirPath - Ruta absoluta o relativa
 * @returns {Promise<string>} Ruta absoluta creada
 */
async function ensureDir(dirPath) {
  const absolute = path.isAbsolute(dirPath) ? dirPath : path.join(process.cwd(), dirPath);
  await fs.mkdir(absolute, { recursive: true });
  return absolute;
}

/**
 * Crea la carpeta de export y devuelve su ruta absoluta.
 * @returns {Promise<string>}
 */
async function createExportDir() {
  const folderName = getExportFolderName();
  const exportPath = path.join(process.cwd(), OUTPUT_BASE, folderName);
  await fs.mkdir(exportPath, { recursive: true });
  return exportPath;
}

/**
 * Sanitiza un identificador para nombre de archivo (quitar caracteres no seguros).
 * @param {string} id - Ej: número de teléfono o nombre
 * @returns {string}
 */
function sanitizeFileName(id) {
  if (!id || typeof id !== 'string') return 'unknown';
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 64) || 'unknown';
}

/**
 * Guarda un objeto como JSON en la ruta indicada (chat export).
 * @param {string} dirPath - Carpeta de export (absoluta)
 * @param {string} fileName - Nombre del archivo (ej: chat_Porti.json)
 * @param {object} data - Objeto { phone, contactName, messages }
 */
async function saveChatJson(dirPath, fileName, data) {
  const filePath = path.join(dirPath, fileName);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
  return filePath;
}

/**
 * Guarda metadata.json en la carpeta de export.
 */
async function saveMetadata(dirPath, metadata) {
  const filePath = path.join(dirPath, 'metadata.json');
  await fs.writeFile(filePath, JSON.stringify(metadata, null, 2), 'utf8');
  return filePath;
}

module.exports = {
  OUTPUT_BASE,
  getExportFolderName,
  ensureDir,
  createExportDir,
  sanitizeFileName,
  saveChatJson,
  saveMetadata,
};