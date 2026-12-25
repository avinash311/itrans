
/**
 * Itrans tests - util
 *
 */

import assert from 'node:assert/strict';
import {
  createLiteralsRegExp,
  expandUnicodeIds,
  toHtmlCodes,
  toJSString,
  toSafeHtml,
} from '../src/util.js';
import { describe, it } from 'node:test';

/* ======================================================================== */

describe('util', () => {
  /* ================================================================ */
  describe('Expand Unicode Ids', () => {
    const tests = [
      // input,        expected-output
      ['{face-grin}', '{face-grin}'], 
      ['0U+0066', '0f'], 
      ['U+110000', 'U+110000'],  // over max unicode char, should remain unchanged
      ['U+0FFFFF', '\uDBBF\uDFFF'],
      ['0U+103456UUU', '0\uDBCD\uDC56UUU'],  // surrogate pairs
      ['U+01F600', '\uD83D\uDE00'], // face-grin emoji, surrogate pairs
    ];

    // Run each test as different it call:
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      it('Unicode id test ' + i, () => {
        const out = expandUnicodeIds(test[0]);
        // console.log('test unicode ids', test[0], out.charCodeAt(0).toString(16), out.charCodeAt(1).toString(16));
        assert.equal(out, test[1], test[0]);
      });
    }
  });

  /* ================================================================ */
  describe('To HTML Codes', () => {
    const tests = [
      // input,        expected-output
      ['abc', 'abc'], 
      ['a\uD83D\uDE00', 'a&#x01F600;'],  // surrogate pairs combined
      ['\u09CA\u0ACF', '&#x09CA;&#x0ACF;'],  // no surrogate pairs
    ];

    // Run each test as different it call:
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      it('To HTML Codes Test ' + i, () => {
        const out = toHtmlCodes(test[0]);
        assert.equal(out, test[1], test[0]);
      });
    }
  });

  /* ================================================================ */
  describe('To Javascript Characters', () => {
    const tests = [
      // input,        expected-output
      ['abc', 'abc'], 
      ['a\\uD83D\\uDE00', 'a\uD83D\uDE00'],
      ['\\u{1F600}', '\uD83D\uDE00'], // surrogate pair
      ['\\u09CA\\u0ACF', '\u09CA\u0ACF'],
    ];

    // Run each test as different it call:
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      it('From \\u codes to Javascript strings Test ' + i, () => {
        const out = toJSString(test[0]);
        assert.equal(out, test[1], test[0]);
      });
    }
  });

  /* ================================================================ */
  describe('Escape To Safe HTML', () => {
    const tests = [
      // input,        expected-output
      ['<abc\'>', '&lt;abc&#x27;&gt;'], 
      ['<a=c>', '&lt;a&#x3D;c&gt;'], 
      ['a bc', 'a bc'], 
    ];

    // Run each test as different it call:
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      it('Escape HTML ' + i, () => {
        const out = toSafeHtml(test[0]);
        assert.equal(out, test[1], test[0]);
      });
    }
  });

  /* ================================================================ */
  describe('Create Literals RegExp', () => {
    it('handles empty array without matching empty string', () => {
      const re = createLiteralsRegExp([]);
      assert.equal(re.test('abc'), false);
      assert.equal(re.test(''), false);
    });

    it('does not mutate input array and matches longest literal first', () => {
      const input = ['k', 'kh', 'kSh'];
      const re = createLiteralsRegExp(input);
      assert.deepStrictEqual(input, ['k', 'kh', 'kSh']);
      assert.equal(re.exec('kha')[1], 'kh');
      assert.equal(re.exec('kSha')[1], 'kSh');
    });

    it('supports sticky matching at a given lastIndex without ^ anchor', () => {
      const re = createLiteralsRegExp(['k', 'kh'], true, '', 'y');
      re.lastIndex = 2;
      assert.equal(re.exec('xxkha')[1], 'kh');
      const empty = createLiteralsRegExp([], true, '', 'y');
      assert.equal(empty.sticky, true);
      assert.equal(empty.test('abc'), false);
    });
  });

  /* ================================================================ */
  describe('To Javascript Characters edge cases', () => {
    it('leaves out-of-range unicode escape unchanged', () => {
      assert.equal(toJSString('\\u{110000}'), '\\u{110000}');
    });

    it('expands 1-4 hex digit braced unicode escapes', () => {
      assert.equal(toJSString('\\u{41}\\u{915}\\u{1F600}'), 'A\u0915\uD83D\uDE00');
    });
  });

  /* ================================================================ */
});
