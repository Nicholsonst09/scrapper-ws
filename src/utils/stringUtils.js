/**
 * Utilidades para manipulación de strings.
 */

/**
 * Sanitiza un nombre para usarlo como filename (quita caracteres inválidos).
 * @param {string} name
 * @returns {string}
 */
function sanitizeFilename(name) {
    if (!name || typeof name !== 'string') return 'unknown';
    
    return name
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') // Reemplazar caracteres inválidos
      .replace(/\s+/g, '_') // Reemplazar espacios por guiones bajos
      .replace(/_{2,}/g, '_') // Evitar guiones bajos múltiples
      .replace(/^_|_$/g, '') // Quitar guiones bajos al inicio/final
      .slice(0, 200) || 'unknown'; // Limitar longitud
  }
  
  module.exports = {
    sanitizeFilename,
  };