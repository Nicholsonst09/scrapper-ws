/**
 * Logger con colores para consola.
 * Niveles: INFO (cyan), WARN (yellow), ERROR (red), SUCCESS (green)
 */

const COLORS = {
  reset: '\x1b[0m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  dim: '\x1b[2m',
};

function format(level, color, ...args) {
  const prefix = `${color}[${level}]${COLORS.reset}`;
  return [prefix, ...args];
}

function info(...args) {
  console.log(...format('INFO', COLORS.cyan, ...args));
}

function warn(...args) {
  console.warn(...format('WARN', COLORS.yellow, ...args));
}

function error(...args) {
  console.error(...format('ERROR', COLORS.red, ...args));
}

function success(...args) {
  console.log(...format('SUCCESS', COLORS.green, ...args));
}

function dim(...args) {
  console.log(COLORS.dim, ...args, COLORS.reset);
}

module.exports = {
  info,
  warn,
  error,
  success,
  dim,
};
