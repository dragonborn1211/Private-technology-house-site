// Shared with the Pages workflow, which checks out the site without node_modules.
export const SITE = 'https://privatechouse.ru';
export function fileOf(url) {
  return url.slice(1) + (url.endsWith('/') ? 'index.html' : '.html');
}
