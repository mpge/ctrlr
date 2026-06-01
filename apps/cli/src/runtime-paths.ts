import { createHash } from 'node:crypto';
import path from 'node:path';

const RUNTIME_DIR = '.ctrlr';

export function runtimeDir(cwd: string = process.cwd()): string {
  return path.join(cwd, RUNTIME_DIR);
}

/**
 * Cross-platform IPC endpoint:
 *   - On Unix-like systems we use a Unix domain socket inside `.ctrlr/`.
 *   - On Windows we use a named pipe under `\\.\pipe\` (Node's net.connect
 *     accepts that path verbatim).
 */
export function ipcEndpoint(
  cwd: string = process.cwd(),
  platform: NodeJS.Platform = process.platform,
): string {
  if (platform === 'win32') {
    return `\\\\.\\pipe\\ctrlr-${windowsPipeTag(cwd)}`;
  }
  return path.join(runtimeDir(cwd), 'control.sock');
}

export function pidFile(cwd: string = process.cwd()): string {
  return path.join(runtimeDir(cwd), 'session.pid');
}

function windowsPipeTag(cwd: string): string {
  const name = path.basename(cwd).replace(/[^a-zA-Z0-9_-]/g, '_') || 'root';
  const resolved = path.resolve(cwd).toLowerCase();
  const hash = createHash('sha256').update(resolved).digest('hex').slice(0, 12);
  return `${name}-${hash}`;
}
