import { lstat, mkdtemp, rm } from 'node:fs/promises';
import type { Server } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { Engine } from '@ctrlr/core';
import { afterEach, describe, expect, it } from 'vitest';
import { RUNTIME_FILE_MODE } from '../runtime-security.js';
import { startIpcServer } from './server.js';

let tmpDir: string | undefined;

afterEach(async () => {
  if (tmpDir) {
    await rm(tmpDir, { recursive: true, force: true });
    tmpDir = undefined;
  }
});

describe('startIpcServer', () => {
  it('creates owner-only Unix sockets on POSIX', async () => {
    if (process.platform === 'win32') return;

    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'ctrlr-ipc-'));
    const endpoint = path.join(tmpDir, 'control.sock');
    const server = await startIpcServer({
      endpoint,
      engine: {} as Engine,
    });

    try {
      const stat = await lstat(endpoint);
      expect(stat.mode & 0o777).toBe(RUNTIME_FILE_MODE);
    } finally {
      await closeServer(server);
    }
  });
});

async function closeServer(server: Server): Promise<void> {
  if (!server.listening) return;

  await new Promise<void>((resolve, reject) => {
    server.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}
