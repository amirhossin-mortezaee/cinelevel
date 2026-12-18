// Build the app into a chosen output dir with a chosen base path.
// Usage: node scripts/build-target.mjs <outDir> <base>
//   www  ./         -> offline bundle for the Windows launcher and Android APK
//   docs /cinelevel/ -> GitHub Pages (project site at /cinelevel/)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outDir = process.argv[2];
const base = process.argv[3];
if (!outDir || !base) {
  console.error('Usage: node scripts/build-target.mjs <outDir> <base>');
  process.exit(1);
}

// Vite's --emptyOutDir can silently keep stale hashed assets; wipe the target ourselves.
const outPath = path.resolve(process.cwd(), outDir);
if (outPath !== path.resolve(process.cwd())) {
  fs.rmSync(outPath, { recursive: true, force: true });
  fs.mkdirSync(outPath, { recursive: true });
}

const run = (cmd, args, env) => {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
};

run('npx', ['tsc', '--noEmit'], {});
run('npx', ['vite', 'build', '--outDir', outDir, '--emptyOutDir'], {
  BASE_PATH: base,
  // vite-plugin-pwa generates sw.js / manifest; make sure the output dir is clean.
});
console.log(`\nBuilt ${outDir} with base ${base}`);
