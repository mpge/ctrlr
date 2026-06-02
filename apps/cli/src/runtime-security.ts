import { chmod, lstat, mkdir } from 'node:fs/promises';

export const RUNTIME_DIR_MODE = 0o700;
export const RUNTIME_FILE_MODE = 0o600;

export async function ensurePrivateDirectory(
  dir: string,
  platform: NodeJS.Platform = process.platform,
): Promise<void> {
  await mkdir(dir, { recursive: true, mode: RUNTIME_DIR_MODE });

  const stat = await lstat(dir);
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw new Error(`runtime path is not a private directory: ${dir}`);
  }

  if (platform !== 'win32') {
    await chmod(dir, RUNTIME_DIR_MODE);
  }
}

export async function setPrivateFileMode(
  file: string,
  platform: NodeJS.Platform = process.platform,
): Promise<void> {
  if (platform !== 'win32') {
    await chmod(file, RUNTIME_FILE_MODE);
  }
}
