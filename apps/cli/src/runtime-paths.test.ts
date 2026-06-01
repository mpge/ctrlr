import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ipcEndpoint, pidFile, runtimeDir } from './runtime-paths.js';

describe('runtime paths', () => {
  it('keeps Unix IPC sockets inside the project runtime directory', () => {
    const cwd = path.join('tmp', 'ctrlr-project');

    expect(ipcEndpoint(cwd, 'linux')).toBe(path.join(runtimeDir(cwd), 'control.sock'));
  });

  it('uses full resolved paths to avoid Windows named pipe collisions', () => {
    const first = path.join('tmp', 'alpha', 'ctrlr-project');
    const second = path.join('tmp', 'beta', 'ctrlr-project');

    const firstEndpoint = ipcEndpoint(first, 'win32');
    const secondEndpoint = ipcEndpoint(second, 'win32');

    expect(firstEndpoint).toMatch(/^\\\\\.\\pipe\\ctrlr-ctrlr-project-[a-f0-9]{12}$/);
    expect(secondEndpoint).toMatch(/^\\\\\.\\pipe\\ctrlr-ctrlr-project-[a-f0-9]{12}$/);
    expect(firstEndpoint).not.toBe(secondEndpoint);
  });

  it('sanitizes Windows pipe names while retaining a stable path hash', () => {
    const endpoint = ipcEndpoint(path.join('tmp', 'ctrlr project!'), 'win32');

    expect(endpoint).toMatch(/^\\\\\.\\pipe\\ctrlr-ctrlr_project_-[a-f0-9]{12}$/);
  });

  it('stores the pid file in the project runtime directory', () => {
    const cwd = path.join('tmp', 'ctrlr-project');

    expect(pidFile(cwd)).toBe(path.join(runtimeDir(cwd), 'session.pid'));
  });
});
