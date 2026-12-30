// Confirma que um site ligado responde como deve. Uso: npm run verificar [-- https://endereço]
const base = process.argv[2] || 'http://localhost:3000';
const falhas = [];
const get = async (path, options) => fetch(new URL(path, base), options);
const confirmar = (ok, texto) => { if (!ok) falhas.push(texto); };

for (const path of ['/', '/inicio', '/galeria', '/sobre', '/contato', '/privacidade', '/termos', '/area-cliente', '/admin', '/robots.txt', '/sitemap.xml', '/api/health']) {
  const response = await get(path);
  confirmar(response.ok, `${path} respondeu ${response.status}`);
  for (const header of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy']) confirmar(response.headers.has(header), `${path} sem ${header}`);
  if (['/admin', '/area-cliente'].includes(path)) confirmar(/name="robots" content="noindex, nofollow"/.test(await response.text()), `${path} pode ser indexado`);
}

/* Segue tudo o que o Admin e a Área do Cliente carregam: nenhum ficheiro pode faltar. */
const vistos = new Set();
const fila = ['/legacy/admin-v2.html', '/legacy/area-cliente.html', '/legacy/js/main.js'];
while (fila.length) {
  const path = fila.pop();
  if (vistos.has(path)) continue;
  vistos.add(path);
  const response = await get(path);
  confirmar(response.ok, `${path} respondeu ${response.status}`);
  if (!response.ok || !/\.(html|js)$/.test(path)) continue;
  const source = await response.text();
  for (const [, file] of source.matchAll(/(?:from\s*|import\s*\(?\s*|(?:src|href)=)["']([^"'${}]+\.(?:js|css))["']/g)) {
    const url = new URL(file, new URL(path, base));
    if (url.origin === new URL(base).origin) fila.push(url.pathname);
  }
}

/* Fotografias de reserva, usadas quando o Admin não tem nenhuma escolhida. */
for (const path of ['/images/hero-bg.jpg', '/legacy/images/hero-bg.jpg', '/legacy/images/hero-bg-mobile.jpg', '/legacy/images/retrato-01.jpg', '/legacy/images/sobre-retrato.jpg']) confirmar((await get(path)).ok, `${path} em falta`);

for (const page of ['galeria', 'sobre', 'contato', 'privacidade', 'termos', 'index']) {
  const response = await get(`/legacy/${page}.html`, { redirect: 'manual' });
  confirmar([307, 308].includes(response.status), `/legacy/${page}.html respondeu ${response.status}`);
}

if (falhas.length) { console.error(falhas.join('\n')); process.exit(1); }
console.log(`Tudo certo: 12 páginas e ${vistos.size} ficheiros do Admin e da Área do Cliente.`);
