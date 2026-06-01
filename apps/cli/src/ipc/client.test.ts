import { mkdtemp, rm } from 'node:fs/promises';
import net, { type Socket } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ipcCall } from './client.js';

let tmpDir: string | undefined;

afterEach(async () => {
  if (tmpDir) {
    await rm(tmpDir, { recursive: true, force: true });
    tmpDir = undefined;
  }
});

describe('ipcCall', () => {
  it('rejects when an IPC server accepts a request but never responds', async () => {
    const sockets = new Set<Socket>();
    const server = net.createServer((socket) => {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
    });
    const endpoint = await listenEndpoint(server);

    try {
      await expect(ipcCall(endpoint, { kind: 'ping' }, { timeoutMs: 25 })).rejects.toThrow(
        'IPC request timed out after 25ms',
      );
    } finally {
      for (const socket of sockets) {
        socket.destroy();
      }
      await closeServer(server);
      if (process.platform !== 'win32') {
        await rm(endpoint, { force: true });
      }
    }
  });
});

async function listenEndpoint(server: net.Server): Promise<string> {
  const endpoint = await makeEndpoint();

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(endpoint, () => {
      server.off('error', reject);
      resolve();
    });
  });

  return endpoint;
}

async function makeEndpoint(): Promise<string> {
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\ctrlr-test-${process.pid}-${Date.now()}-${Math.random()
      .toString(16)
      .slice(2)}`;
  }

  tmpDir = await mkdtemp(path.join(os.tmpdir(), 'ctrlr-ipc-'));

  return path.join(tmpDir, 'control.sock');
}

async function closeServer(server: net.Server): Promise<void> {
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
