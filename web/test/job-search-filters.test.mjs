import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseJobSearchFilters } from '../src/lib/job-search-filters.ts';

test('job filters omit blank and all-valued controls while retaining active filters', () => {
  assert.deepEqual(
    parseJobSearchFilters({
      q: ' Developer ',
      location: 'all',
      skill: '   ',
      category: 'all',
      amountMin: '',
      amountMax: '   ',
    }),
    { q: 'Developer' },
  );
});

test('submitting an entirely empty job filter form produces no active filters', () => {
  assert.deepEqual(
    parseJobSearchFilters({
      q: '',
      location: 'all',
      skill: '',
      category: 'all',
      employmentType: 'all',
      type: 'all',
      workArrangement: 'all',
      currency: 'all',
      amountMin: '',
      amountMax: '',
    }),
    {},
  );
});
