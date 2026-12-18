import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');

describe('memory cap', () => {
  it('keeps every MEMORY.md under its word cap', () => {
    const result = spawnSync(process.execPath, [resolve(root, 'scripts/check-memory-cap.mjs'), root], { encoding: 'utf8' });
    expect(result.stdout + result.stderr).toBe('');
    expect(result.status).toBe(0);
  });
});
