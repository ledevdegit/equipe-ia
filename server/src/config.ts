import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export function rootDir(): string {
  return process.env.ROOT_DIR ?? path.resolve(here, '../..');
}

export function dataDir(): string {
  return process.env.DATA_DIR ?? path.join(rootDir(), 'data');
}

export function port(): number {
  return Number(process.env.PORT ?? 3001);
}

export function host(): string {
  return process.env.HOST ?? '127.0.0.1';
}

export function accessToken(): string | null {
  return process.env.ACCESS_TOKEN || null;
}

export function allowMockProvider(): boolean {
  return ['1', 'true'].includes((process.env.ALLOW_MOCK_PROVIDER ?? '').toLowerCase());
}
