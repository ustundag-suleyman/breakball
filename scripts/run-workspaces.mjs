import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const scriptName = process.argv[2];
if (!scriptName) {
  console.error('Usage: node scripts/run-workspaces.mjs <script>');
  process.exit(1);
}

const rootDir = resolve(import.meta.dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const orderedWorkspaces = ['shared', 'backend', 'frontend'];

let ranAny = false;

for (const ws of orderedWorkspaces) {
  const pkgPath = resolve(rootDir, ws, 'package.json');
  if (!existsSync(pkgPath)) continue;

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  if (!pkg.scripts || !pkg.scripts[scriptName]) continue;

  ranAny = true;
  console.log(`\n==> Running "${scriptName}" in ${pkg.name ?? ws}`);
  const result = spawnSync(npmCmd, ['run', scriptName, `--workspace=${ws}`], {
    cwd: rootDir,
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (!ranAny) {
  console.log(`No workspace defines script "${scriptName}".`);
}
