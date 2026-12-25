'use strict';

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { constants } from '../src/constants.js';
import { Itrans } from '../src/Itrans.js';

const defaultTsv = fs.readFileSync(new URL('../data/DEFAULT.tsv', import.meta.url), 'utf8');
const itrans = new Itrans();
itrans.load(defaultTsv);

describe('Manual test cases (Rri R^i)', () => {
  const input = 'Rri R^i';

  it('converts to unicodeNames', () => {
    const out = itrans.convert(input, {
      language: '#sanskrit',
      outputFormat: constants.OUTPUT_FORMAT.unicodeNames,
    });
    assert.equal(out, '{rra}{consonants-joiner}{ra}{dv-i} {vocalic-r}');
  });

  it('converts to html7', () => {
    const out = itrans.convert(input, {
      language: '#sanskrit',
      outputFormat: constants.OUTPUT_FORMAT.html7,
    });
    assert.equal(out, '&#x0931;&#x094D;&#x0930;&#x093F; &#x090B;');
  });

  it('converts to utf8', () => {
    const out = itrans.convert(input, {
      language: '#sanskrit',
      outputFormat: constants.OUTPUT_FORMAT.utf8,
    });
    assert.equal(out, 'ऱ्रि ऋ');
  });
});
