import { chmod, lstat, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RUNTIME_DIR_MODE, ensurePrivateDirectory } from './runtime-security.js';

let tmpDir: string | undefined;

afterEach(async () => {
  if (tmpDir) {
    await rm(tmpDir, { recursive: true, force: true });
    tmpDir = undefined;
  }
});

describe('runtime security', () => {
  it('creates owner-only runtime directories on POSIX', async () => {
    if (process.platform === 'win32') return;

    const dir = await runtimeDirPath();

    await ensurePrivateDirectory(dir);

    const stat = await lstat(dir);
    expect(stat.mode & 0o777).toBe(RUNTIME_DIR_MODE);
  });

  it('tightens permissions on existing runtime directories on POSIX', async () => {
    if (process.platform === 'win32') return;

    const dir = await runtimeDirPath();
    await mkdir(dir, { recursive: true });
    await chmod(dir, 0o777);

    await ensurePrivateDirectory(dir);

    const stat = await lstat(dir);
    expect(stat.mode & 0o777).toBe(RUNTIME_DIR_MODE);
  });

  it('rejects symlinked runtime directories on POSIX', async () => {
    if (process.platform === 'win32') return;

    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'ctrlr-runtime-'));
    const target = path.join(tmpDir, 'target');
    const link = path.join(tmpDir, '.ctrlr');
    await mkdir(target);
    await symlink(target, link, 'dir');

    await expect(ensurePrivateDirectory(link)).rejects.toThrow(
      `runtime path is not a private directory: ${link}`,
    );
  });
});

async function runtimeDirPath(): Promise<string> {
  tmpDir = await mkdtemp(path.join(os.tmpdir(), 'ctrlr-runtime-'));
  return path.join(tmpDir, 'project', '.ctrlr');
}
