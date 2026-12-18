import fs from 'node:fs';
for (const dir of ['docs', 'www']) {
  const html = fs.readFileSync(`${dir}/index.html`, 'utf8');
  console.log(dir, html.match(/<title>(.*?)<\/title>/)[1]);
  const manifest = JSON.parse(fs.readFileSync(`${dir}/manifest.webmanifest`, 'utf8'));
  console.log('  manifest:', manifest.name, '|', manifest.short_name, '| start_url:', manifest.start_url);
  const files = fs.readdirSync(`${dir}/assets`);
  console.log('  assets:', files.length, files.filter((f) => f.endsWith('.wasm') || f.endsWith('.js') || f.endsWith('.css')).join(', '));
}
