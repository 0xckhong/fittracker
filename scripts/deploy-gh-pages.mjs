import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');

if (!existsSync(distDir)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const remoteUrl = execFileSync('git', ['remote', 'get-url', 'origin'], {
  cwd: root,
  encoding: 'utf8',
}).trim();

const headSha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
  cwd: root,
  encoding: 'utf8',
}).trim();

const workDir = mkdtempSync(path.join(tmpdir(), 'fittracker-gh-pages-'));
try {
  cpSync(distDir, workDir, { recursive: true });
  writeFileSync(path.join(workDir, '.nojekyll'), '');

  execFileSync('git', ['init', '-b', 'gh-pages'], { cwd: workDir, stdio: 'inherit' });
  execFileSync('git', ['add', '-A'], { cwd: workDir, stdio: 'inherit' });
  execFileSync('git', ['commit', '-m', `Deploy FitTracker (${headSha})`], {
    cwd: workDir,
    stdio: 'inherit',
  });
  execFileSync('git', ['push', '--force', remoteUrl, 'gh-pages:gh-pages'], {
    cwd: workDir,
    stdio: 'inherit',
  });
  console.log('Published dist/ to origin/gh-pages -> https://0xckhong.github.io/fittracker/');
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
