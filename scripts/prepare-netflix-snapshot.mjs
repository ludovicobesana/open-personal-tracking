import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { parseCatalog } from '../src/catalog/catalog-schema.ts';

const text = z.string().trim().min(1);
function isHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

const httpsUrl = z.string().url().refine(isHttpsUrl);
const Snapshot = z
  .object({
    provider: z.literal('Netflix'),
    territory: z.string().regex(/^[A-Z]{2}$/),
    observedAt: z.string().datetime(),
    importedAt: z.string().datetime(),
    source: httpsUrl,
    license: text,
    permissionReference: text,
    approvedBy: text,
    attribution: text,
    films: z
      .array(
        z
          .object({
            netflixId: z.string().regex(/^[1-9][0-9]*$/),
            title: text,
            year: z.number().int().min(1888).max(3000).optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

function prepareSnapshot(seed, input) {
  parseCatalog(seed);
  if (seed.category !== 'film') {
    throw new Error('Expected film seed');
  }
  const snapshot = Snapshot.parse(input);
  if (Date.parse(snapshot.observedAt) > Date.parse(snapshot.importedAt)) {
    throw new Error('Observation cannot follow import');
  }
  const knownIds = new Set(seed.records.map((record) => record.id));
  const seen = new Set();
  const records = [];
  const observedDate = snapshot.observedAt.slice(0, 10);
  const territory = snapshot.territory.toLowerCase();
  for (const film of snapshot.films) {
    if (seen.has(film.netflixId)) {
      throw new Error(`Duplicate Netflix ID: ${film.netflixId}`);
    }
    seen.add(film.netflixId);
    const id = `netflix-${territory}-${film.netflixId}`;
    if (knownIds.has(id)) {
      throw new Error(`Protected record already exists: ${id}`);
    }
    records.push({
      id,
      title: film.title,
      category: 'Film',
      ...(film.year === undefined ? {} : { year: film.year }),
      genres: [],
      provenance: {
        source: snapshot.source,
        license: snapshot.license,
        importedAt: snapshot.importedAt,
        permissionReference: snapshot.permissionReference,
        approvedBy: snapshot.approvedBy,
        attribution: snapshot.attribution,
      },
      attributes: {
        availabilityProvider: 'Netflix',
        availabilityTerritory: snapshot.territory,
        availabilityObservedAt: snapshot.observedAt,
        availabilityNotice: `Netflix ${snapshot.territory}: observed ${observedDate}; not current availability`,
        netflixId: film.netflixId,
      },
    });
  }
  records.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const catalog = {
    ...seed,
    generatedAt: snapshot.importedAt,
    records: [...seed.records, ...records],
  };
  parseCatalog(catalog);
  return catalog;
}

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  const usage = 'npm run catalog:netflix -- <snapshot.json> <review.json>';
  console.error(`Usage: ${usage}`);
  process.exitCode = 1;
} else {
  try {
    const seed = JSON.parse(readFileSync('data/catalog/film.json', 'utf8'));
    const input = JSON.parse(readFileSync(inputPath, 'utf8'));
    const catalog = prepareSnapshot(seed, input);
    const content = JSON.stringify(catalog, null, 2) + '\n';
    writeFileSync(resolve(outputPath), content, { flag: 'wx' });
    console.log('Review output written.');
    console.log('Verify permission before publication.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
