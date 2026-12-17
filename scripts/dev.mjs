import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function hasWorkspaceScript(dirName, scriptName) {
  const pkgPath = resolve(rootDir, dirName, 'package.json');
  if (!existsSync(pkgPath)) return false;
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    return Boolean(pkg.scripts && pkg.scripts[scriptName]);
  } catch {
    return false;
  }
}

// 1. Build shared package first so backend & frontend have fresh types/exports
if (hasWorkspaceScript('shared', 'build')) {
  console.log('[dev] Building @breakball/shared...');
  const buildResult = spawnSync(npmCmd, ['run', 'build', '--workspace=shared'], {
    cwd: rootDir,
    stdio: 'inherit',
  });
  if (buildResult.status !== 0) {
    process.exit(buildResult.status ?? 1);
  }
}

// 2. Launch available dev workspaces concurrently
const targets = ['shared', 'backend', 'frontend'].filter((ws) =>
  hasWorkspaceScript(ws, 'dev')
);

if (targets.length === 0) {
  console.error('[dev] No workspace defines a "dev" script.');
  process.exit(1);
}

const children = [];
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(exitCode), 150);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const ws of targets) {
  console.log(`[dev] Starting workspace: ${ws}`);
  const child = spawn(npmCmd, ['run', 'dev', `--workspace=${ws}`], {
    cwd: rootDir,
    stdio: 'inherit',
    env: process.env,
  });

  child.on('exit', (code) => {
    if (!shuttingDown && code && code !== 0) {
      console.error(`[dev] Workspace "${ws}" exited with code ${code}`);
      shutdown(code);
    }
  });

  children.push(child);
}
