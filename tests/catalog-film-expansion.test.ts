import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCatalog } from '../src/catalog/catalog-schema.js';

const catalog = parseCatalog(
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'data/catalog/film.json'), 'utf8'),
  ),
);

describe('horror and 2026 expansion', () => {
  it('contains at least 100 additional horror films', () => {
    const horror = catalog.records.filter(
      (record) =>
        record.provenance.importedAt === '2026-11-27T00:00:00.000Z' &&
        record.genres.includes('Horror'),
    );
    expect(horror.length).toBeGreaterThanOrEqual(100);
    expect(horror.every((record) => Boolean(record.attributes.imdbUrl))).toBe(
      true,
    );
  });

  it('distinguishes calendar entries from scheduled releases', () => {
    const entries = catalog.records.filter((record) => record.year === 2026);
    expect(entries.length).toBeGreaterThanOrEqual(100);
    expect(
      entries.some((record) => record.attributes.releaseStatus === 'scheduled'),
    ).toBe(true);
    expect(entries.every((record) => Boolean(record.attributes.imdbUrl))).toBe(
      true,
    );
  });
});

describe('1998–2025 film expansion', () => {
  it('covers every year with at least 25 new films', () => {
    const additions = catalog.records.filter(
      (record) => record.provenance.importedAt === '2026-11-27T01:00:00.000Z',
    );
    for (let year = 1998; year <= 2025; year++) {
      const entries = additions.filter((record) => record.year === year);
      expect(entries.length, String(year)).toBeGreaterThanOrEqual(25);
      expect(entries.every((record) => record.attributes.imdbUrl)).toBe(true);
    }
  });
});

describe('December 2026 film expansion', () => {
  const additions = catalog.records.filter(
    (record) => record.provenance.importedAt === '2026-12-23T00:00:00.000Z',
  );

  it('ships 1,000 additional non-horror titles and the source horror selection', () => {
    const sourceRecords = additions.filter((record) =>
      record.provenance.source.includes('Genre2Movies'),
    );
    expect(
      sourceRecords.filter((record) => !record.genres.includes('Horror')),
    ).toHaveLength(1000);
    expect(
      sourceRecords.filter((record) => record.genres.includes('Horror')),
    ).toHaveLength(2770);
    expect(
      sourceRecords.every((record) =>
        record.provenance.license.includes('CC BY 4.0'),
      ),
    ).toBe(true);
    expect(
      additions.every((record) => Boolean(record.attributes.imdbUrl)),
    ).toBe(true);
    expect(new Set(catalog.records.map((record) => record.id)).size).toBe(
      catalog.records.length,
    );
  });

  it('retains the released John Wick and Sinister films without duplicate IDs', () => {
    const wick = catalog.records.filter(
      (record) => record.attributes.franchise === 'John Wick',
    );
    expect(wick.map((record) => record.id)).toEqual([
      'john-wick-2014',
      'john-wick-chapter-2-2017',
      'john-wick-chapter-3-parabellum-2019',
      'john-wick-chapter-4-2023',
      'ballerina-2025',
      'wick-is-pain-2025',
    ]);
    const sinister = catalog.records.filter(
      (record) => record.attributes.franchise === 'Sinister',
    );
    expect(sinister.map((record) => record.id)).toEqual([
      'sinister-2012',
      'sinister-2-2015',
    ]);
    expect(sinister.every((record) => record.genres.includes('Horror'))).toBe(
      true,
    );
  });
});
