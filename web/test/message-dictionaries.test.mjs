import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

async function readDictionary(locale) {
  const contents = await readFile(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8');
  return JSON.parse(contents);
}

function leafKeys(value, prefix = '') {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child !== null && typeof child === 'object' && !Array.isArray(child)
      ? leafKeys(child, path)
      : [path];
  });
}

test('English and Vietnamese message dictionaries expose the same keys', async () => {
  const [english, vietnamese] = await Promise.all([
    readDictionary('en'),
    readDictionary('vi'),
  ]);
  const englishKeys = new Set(leafKeys(english));
  const vietnameseKeys = new Set(leafKeys(vietnamese));

  assert.deepEqual(
    [...englishKeys].filter((key) => !vietnameseKeys.has(key)),
    [],
    'Vietnamese dictionary is missing English keys',
  );
  assert.deepEqual(
    [...vietnameseKeys].filter((key) => !englishKeys.has(key)),
    [],
    'English dictionary is missing Vietnamese keys',
  );
});
