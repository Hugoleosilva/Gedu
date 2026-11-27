import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/bandeiras');

// ~200 bandeiras reais de países e territórios (ISO 3166-1 alpha-2)
const COUNTRY_CODES = [
  'ad','ae','af','ag','al','am','ao','ar','at','au','az',
  'ba','bb','bd','be','bf','bg','bh','bi','bj','bn','bo','br','bs','bt','bw','by','bz',
  'ca','cd','cf','cg','ch','ci','cl','cm','cn','co','cr','cu','cv','cy','cz',
  'de','dj','dk','dm','do','dz',
  'ec','ee','eg','er','es','et',
  'fi','fj','fm','fr',
  'ga','gb','gd','ge','gh','gm','gn','gq','gr','gt','gw','gy',
  'hn','hr','ht','hu',
  'id','ie','il','in','iq','ir','is','it',
  'jm','jo','jp',
  'ke','kg','kh','ki','km','kn','kp','kr','kw','kz',
  'la','lb','lc','li','lk','lr','ls','lt','lu','lv','ly',
  'ma','mc','md','me','mg','mh','mk','ml','mm','mn','mr','mt','mu','mv','mw','mx','my','mz',
  'na','ne','ng','ni','nl','no','np','nr','nz',
  'om',
  'pa','pe','pg','ph','pk','pl','pr','ps','pt','pw','py',
  'qa',
  'ro','rs','ru','rw',
  'sa','sb','sc','sd','se','sg','si','sk','sl','sm','sn','so','sr','ss','st','sv','sy','sz',
  'td','tg','th','tj','tl','tm','tn','to','tr','tt','tv','tw','tz',
  'ua','ug','us','uy','uz',
  'va','vc','ve','vn','vu',
  'ws',
  'xk',
  'ye',
  'za','zm','zw',
  'hk','mo','gl','fo','bm','ky','aw','cw'
];

async function downloadFlag(code) {
  const dest = path.join(OUT_DIR, `${code}.png`);
  try {
    const st = await fs.stat(dest);
    if (st.size > 200) return { code, status: 'cached' };
  } catch {
    // not downloaded yet
  }

  const url = `https://flagcdn.com/w320/${code}.png`;
  const res = await fetch(url);
  if (!res.ok) {
    return { code, status: 'error', http: res.status };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(dest, buf);
  return { code, status: 'ok', bytes: buf.length };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const unique = Array.from(new Set(COUNTRY_CODES));
  let ok = 0;
  let cached = 0;
  let failed = [];

  const BATCH = 18;
  for (let i = 0; i < unique.length; i += BATCH) {
    const slice = unique.slice(i, i + BATCH);
    const results = await Promise.all(
      slice.map((c) => downloadFlag(c).catch((err) => ({ code: c, status: 'error', err: err.message })))
    );
    for (const r of results) {
      if (r.status === 'ok') ok++;
      else if (r.status === 'cached') cached++;
      else failed.push(r.code);
    }
  }

  console.log(`Bandeiras prontas em public/bandeiras/: ${ok} baixadas, ${cached} em cache, ${failed.length} falhas (total=${ok + cached}).`);
  if (failed.length) {
    console.log('Falhas:', failed.join(', '));
  }
}

main();
