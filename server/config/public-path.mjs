export function publicBasePath(value = '') {
  const path = String(value).trim().replace(/\/+$/, '');
  if (!path) return '';
  if (!/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) {
    throw new Error('APP_BASE_PATH debe ser una ruta como /cyberescuela o quedar vacío.');
  }
  return path;
}
