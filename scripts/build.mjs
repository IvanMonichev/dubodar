import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// GitHub Pages may serve the site under /repository-name rather than /.
const basePath = (process.env.SITE_BASE_PATH || '').replace(/\/$/, '');
if (!/^(?:\/[A-Za-z0-9._~-]+)*$/.test(basePath)
  || basePath.split('/').some(segment => segment === '.' || segment === '..')) {
  throw new Error('SITE_BASE_PATH должен быть пустым или путём вида /dubodar.');
}
const files = ['index.html', '404.html', 'css', 'js', 'img', 'fonts', 'icon.svg', 'site.webmanifest', 'robots.txt'];
for (const path of ['js/products.js', 'js/app.js', 'js/snow.js']) {
  new Script(await readFile(resolve(root, path), 'utf8'), { filename: path });
}
const html = await readFile(resolve(root, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)]
  .map(match => ({ from: 'index.html', path: match[1] }));
const stylesheets = (await readdir(resolve(root, 'css'), { recursive: true }))
  .filter(path => path.endsWith('.css'));
for (const path of stylesheets) {
  const from = 'css/' + path;
  const css = await readFile(resolve(root, from), 'utf8');
  const imports = [...css.matchAll(/@import\s+["']([^"']+)["']/g)].map(match => match[1]);
  const urls = [...css.matchAll(/url\(\s*(["'])(.*?)\1\s*\)|url\(\s*([^'"\s)]+)\s*\)/g)]
    .map(match => match[2] || match[3]);
  assets.push(...[...imports, ...urls].map(path => ({ from, path })));
}
for (const asset of assets) {
  if (/^(?:https?:|data:|#)/.test(asset.path)) continue;
  const path = resolve(root, dirname(asset.from), asset.path);
  if (!(await stat(path)).isFile()) {
    throw new Error(`Отсутствует ресурс ${asset.path}, подключённый из ${asset.from}`);
  }
}
await rm(resolve(root, 'dist'), { recursive: true, force: true });
await mkdir(resolve(root, 'dist'), { recursive: true });
for (const file of files) await cp(resolve(root, file), resolve(root, 'dist', file), { recursive: true });
// A 404 response can be requested at any depth, so its URLs must be absolute
// with respect to the configured site root, including a Pages repository path.
const notFoundPage = await readFile(resolve(root, '404.html'), 'utf8');
await writeFile(resolve(root, 'dist/404.html'), notFoundPage.replace(
  /\b(href|src)="\/(?!\/)/g,
  (_, attribute) => `${attribute}="${basePath}/`,
));
console.log(`Готово: dist/. Проверены JavaScript, ${stylesheets.length} CSS-файлов, импорты и локальные ресурсы.`);
