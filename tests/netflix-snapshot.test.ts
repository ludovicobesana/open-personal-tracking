import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const fixture = {
  provider: 'Netflix',
  territory: 'IT',
  observedAt: '2026-01-01T00:00:00.000Z',
  importedAt: '2026-01-02T00:00:00.000Z',
  source: 'https://example.invalid/synthetic',
  license: 'Synthetic test only',
  permissionReference: 'Synthetic fixture, no real availability',
  approvedBy: 'Fixture',
  attribution: 'Fixture',
  films: [{ netflixId: '999999999999', title: 'Synthetic film' }],
};

function run(input: unknown) {
  const directory = mkdtempSync(join(tmpdir(), 'netflix-snapshot-'));
  try {
    const source = join(directory, 'input.json');
    const output = join(directory, 'output.json');
    writeFileSync(source, JSON.stringify(input));
    const result = spawnSync(
      process.execPath,
      ['scripts/prepare-netflix-snapshot.mjs', source, output],
      { encoding: 'utf8' },
    );
    const catalog =
      result.status === 0
        ? JSON.parse(readFileSync(output, 'utf8'))
        : undefined;
    return { status: result.status, catalog, stderr: result.stderr };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

describe('authorized Netflix snapshot preparation', () => {
  it('preserves existing records and produces deterministic output', () => {
    const first = run(fixture);
    const second = run(fixture);
    expect(first.status, first.stderr).toBe(0);
    expect(first.catalog).toEqual(second.catalog);
    const seed = JSON.parse(readFileSync('data/catalog/film.json', 'utf8'));
    expect(first.catalog.records.slice(0, seed.records.length)).toEqual(
      seed.records,
    );
    expect(first.catalog.records.at(-1)).toMatchObject({
      id: 'netflix-it-999999999999',
      attributes: {
        availabilityTerritory: 'IT',
        availabilityObservedAt: fixture.observedAt,
      },
    });
  });

  it('rejects missing approval, duplicate IDs and extra content', () => {
    expect(run({ ...fixture, approvedBy: '' }).status).toBe(1);
    expect(
      run({ ...fixture, films: [...fixture.films, ...fixture.films] }).status,
    ).toBe(1);
    expect(
      run({
        ...fixture,
        films: [{ ...fixture.films[0], poster: 'unapproved' }],
      }).status,
    ).toBe(1);
  });

  it('rejects observations dated after import', () => {
    expect(
      run({ ...fixture, observedAt: '2027-01-01T00:00:00.000Z' }).status,
    ).toBe(1);
  });
});
