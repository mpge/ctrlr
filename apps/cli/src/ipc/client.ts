import net from 'node:net';
import { type IpcRequest, type IpcResponse, ipcResponse } from './messages.js';

const DEFAULT_IPC_TIMEOUT_MS = 5_000;

export interface IpcCallOptions {
  timeoutMs?: number;
}

export async function ipcCall(
  endpoint: string,
  request: IpcRequest,
  options: IpcCallOptions = {},
): Promise<IpcResponse> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_IPC_TIMEOUT_MS;

  return await new Promise((resolve, reject) => {
    let settled = false;
    const socket = net.createConnection(endpoint, () => {
      socket.write(`${JSON.stringify(request)}\n`);
    });

    const fail = (err: Error): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      reject(err);
    };

    const succeed = (response: IpcResponse): void => {
      if (settled) return;
      settled = true;
      socket.end();
      resolve(response);
    };

    let buffer = '';
    socket.setEncoding('utf8');
    socket.setTimeout(timeoutMs);
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      const idx = buffer.indexOf('\n');
      if (idx < 0) return;
      const line = buffer.slice(0, idx);
      try {
        const json = JSON.parse(line);
        const parsed = ipcResponse.parse(json);
        succeed(parsed);
      } catch (err) {
        fail(err instanceof Error ? err : new Error(String(err)));
      }
    });
    socket.on('timeout', () => {
      fail(new Error(`IPC request timed out after ${timeoutMs}ms`));
    });
    socket.on('error', fail);
  });
}
