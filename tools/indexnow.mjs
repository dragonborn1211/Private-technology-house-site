// No network. The workflow supplies only filenames, including nested destinations.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SITE, fileOf } from './public-url.mjs';

export function changedUrls(xml,files) {
  const routes=new Map();
  for(const [,url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
    if(!url.startsWith(SITE+'/') || /[?#]/.test(url))continue;
    routes.set(fileOf(new URL(url).pathname),url);
  }
  return [...new Set(files.map(f=>routes.get(f)).filter(Boolean))].sort();
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const files=readFileSync(0,'utf8').split('\0');
  for(const u of changedUrls(readFileSync('sitemap.xml','utf8'),files))console.log(u);
}
