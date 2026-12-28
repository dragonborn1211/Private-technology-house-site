// Shared with the Pages workflow, which checks out the site without node_modules.
export const SITE = 'https://privatechouse.ru';
// The launch URLs were already shared before article routes were shortened.
export const legacyArticles = new Map([
  ['blog/gde-teryaetsya-zayavka/index.html', '/blog/crm'],
  ['blog/chto-takoe-sait/index.html', '/blog/website'],
  ['blog/chto-takoe-avtomatizatsiya/index.html', '/blog/automation'],
  ['blog/chto-takoe-integratsiya/index.html', '/blog/integration'],
]);
export function fileOf(url) {
  return url.slice(1) + (url.endsWith('/') ? 'index.html' : '.html');
}
