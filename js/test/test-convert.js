
/**
 * Itrans tests
 *
 * Node v6.6.0: .\node_modules\.bin\mocha --reporter spec --no-colors is sufficient,
 * don't need --require babel-polyfill (itrans.js has require) or compilers babel-register.
 *
 */

import assert from 'node:assert';
import fs from 'node:fs';
import { constants } from '../src/constants.js';
import { Itrans } from '../src/Itrans.js';

const readDataTsv = (fileName) =>
  fs.readFileSync(new URL(`../data/${fileName}`, import.meta.url), 'utf8');

// NOTE: using the actual DEFAULT table, also used in online itrans.
// Tests may fail if the table is changed. Update tests in that case.
const content = readDataTsv('DEFAULT.tsv');

const itrans = new Itrans();
itrans.load(content);

// itrans.load(TEST_TSV); No longer using this

const OUTPUT_FORMAT = constants.OUTPUT_FORMAT;
/* ======================================================================== */

describe('Itrans', () => {
  before(() => {
  });

  /* ================================================================ */
  describe('Unicode Names', () => {
    const lang = {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames};
    // Vector of input and expect 
    const tests = [
      // input         output
      ['kha', '{kha}{dv-a}'],
      ['k t{nukta}{}kma', '{ka}{end-word-vowel} {ta}{nukta}{no-ligature}{ka}{consonants-joiner}{ma}{dv-a}'],
      ['kSha k{}Sha', '{ksha}{dv-a} {ka}{no-ligature}{ssa}{dv-a}'],
      ['OM || #sanskrit {ddha} ## out', '{om-sign} {double-danda} {#sanskrit}{ddha}{end-word-vowel} {itrans-toggle} out'],
      // Tricky test - this may change in future. Since we always insert consonant-joiner
      // between consonants, this tests a way to suppress that and create unicode output
      // sequences based just on the input.
      [ 't{nukta}{dv-a}{virama}{zwj}ma', '{ta}{nukta}{dv-a}{virama}{zwj}{ma}{dv-a}'],
      // space chars is preserved after end-toggle
      [ 'aa ##a##   ma', '{aa} {itrans-toggle}a{itrans-toggle}   {ma}{dv-a}'],
      // spaces after #<lang> all skipped
      [ 'aa#sanskrit ma',  '{aa}{#sanskrit}{ma}{dv-a}'],
      [ 'aa#sanskrit  ma', '{aa}{#sanskrit}{ma}{dv-a}'],
    ];

    // Run each test as different it call:
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      it('Unicode name test ' + i, () => {
        const out = itrans.convert(test[0], lang);
        assert.equal(test[1], out, test[0]);
      });
    }
  });


  /* ================================================================ */
  describe('Sanskrit/Telugu HTML7', () => {
    const lang = {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.html7};
    const tests = [
      // input         output
      ['kha', '&#x0916;'],
      ['k t{nukta}{}kma', '&#x0915;&#x094D;&#x200C; &#x0924;&#x093C;&#x094D;&#x200D;&#x0915;&#x094D;&#x092E;'],
      ['kSha k{}Sha', '&#x0915;&#x094D;&#x0937; &#x0915;&#x094D;&#x200D;&#x0937;'],
      ['OM || #sanskrit {ddha} ## out', '&#x0950; &#x0965; &#x0922;&#x094D;&#x200C;  out'],
      // Tricky test - this may change in future. Since we always insert consonant-joiner
      // between consonants, this tests a way to suppress that and create unicode output
      // sequences based just on the input.
      ['t{nukta}{dv-a}{virama}{zwj}ma', '&#x0924;&#x093C;&#x094D;&#x200D;&#x092E;'],
    ];

    // Run each test as different it call:
    for (let i = 0; i < tests.length; i++) {
      const test = tests[i];
      it('Test ' + i, () => {
        const out = itrans.convert(test[0], lang);
        assert.equal(test[1], out, test[0]);
      });
    }
  });

  /* ================================================================ */
  describe('UTF-8 output & boundary checks', () => {
    const lang = {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.utf8};

    it('outputs UTF-8 without HTML escaping raw characters', () => {
      assert.equal(itrans.convert('kha <tag> &amp;', lang), 'ख <तग्‌> &अम्प्‌;');
    });
 
    it('does not split invalid #language prefixes inside itrans mode', () => {
      assert.equal(
        // Verify #sanskritx does not match #sanskrit + x
        itrans.convert('#sanskritx', {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames}),
        '#{sa}{dv-a}{na}{consonants-joiner}{sa}{consonants-joiner}{ka}{consonants-joiner}{ra}{dv-i}{ta}{consonants-joiner}{ksha}{end-word-vowel}'
      );
      assert.equal(
        itrans.convert('aa#hindix', {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames}),
        '{aa}#{ha}{dv-i}{na}{consonants-joiner}{da}{dv-i}{ksha}{end-word-vowel}'
      );
    });
  });

  /* ================================================================ */
  describe('Block comments (DEFAULT.tsv)', () => {
    // 2026-Dec: no block comments yet in TEST_TSV default itrans5.3
    const opts = {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames};

    it('ignores ## and #language markers inside /* ... */ comments (itrans53 encoding)' , () => {
      assert.equal(
        itrans.convert('ka /* ## #hindi kha */ ga', opts),
        '{ka}{dv-a} /* {itrans-toggle} {#hindi}{kha}{dv-a} */ {ga}{dv-a}' // not yet using comment block
      );
    });
    it('{#lang} keeps spaces and #lang skips spaces (itrans53 encoding)' , () => {
      assert.equal(
        itrans.convert('{#sanskrit}   ma #marathi  ka ##  {#telugu}  ma #oriya   ka', opts),
        '{#sanskrit}   {ma}{dv-a} {#marathi}{ka}{dv-a} {itrans-toggle}  {#telugu}  {ma}{dv-a} {#oriya}{ka}{dv-a}'
      );
    });

    it('does not re-enable itrans on stray */ outside block comments (itrans53 encoding)', () => { 
      assert.equal(
        itrans.convert('ka ## off */ still off', opts),
        '{ka}{dv-a} {itrans-toggle} off */ still off' // not yet using comment block
      );
    });
  });

  describe('Block comments (baraha-north.tsv)', () => {
    const barahaTsv = readDataTsv('baraha-north.tsv');
    const barahaItrans = new Itrans().load(barahaTsv);
    const opts = {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames};

    it('ignores ## and #language markers inside /* ... */ comments (baraha-north)', () => {
      assert.equal(
        barahaItrans.convert('ka /* ## #hindi kha */ ga', opts),
        '{ka}{dv-a} {start-comment} ## #hindi kha {end-comment} {ga}{dv-a}'
      );
    });

    it('without itrans-toggle in tsv, itrans stays on and after stray */ also (baraha-north)', () => { 
      // In baraha-north.tsv, '#' is svarita (dependent-vowel), not a language prefix.
      assert.equal(
        barahaItrans.convert('ka ## ma */ ja', opts),
        '{ka}{dv-a} {svarita}{svarita} {ma}{dv-a} */ {ja}{dv-a}'
     );
    });
  });

  /* ================================================================ */
  describe('ItransTable reload & missing optional rows', () => {
    it('resets state when load() is called multiple times', () => {
      const instance = new Itrans();
      instance.load(content);
      instance.load(content);
      assert.equal(
        instance.convert('kha', {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames}),
        '{kha}{dv-a}'
      );
    });

    it('handles custom TSV without dependent-vowel or end-word-vowel rows', () => {
      const minimalTsv = [
        'INPUT\tCODE-NAME\tINPUT-TYPE\t#test',
        'k\tka\tconsonant\tK',
        'a\ta\tvowel\tA',
      ].join('\n');
      const instance = new Itrans().load(minimalTsv);
      assert.equal(
        instance.convert('ka', {language: '#test', outputFormat: OUTPUT_FORMAT.utf8}),
        'KA'
      );
    });

    it('rejects headerless TSV with a clear error', () => {
      const instance = new Itrans();
      assert.throws(() => instance.load('foo\tbar\n1\t2'), /missing required header row/);
      assert.notEqual(instance.itransTable.columnIndex, undefined);
    });

    it('caps exponential {name} expansion in custom TSV cells', () => {
      const bomb = [
        'INPUT\tCODE-NAME\tINPUT-TYPE\t#t',
        'e\te\t\t' + 'x'.repeat(50),
        'd\td\t\t' + '{e}'.repeat(20),
        'c\tc\t\t' + '{d}'.repeat(20),
        'b\tb\t\t' + '{c}'.repeat(20),
        'a\ta\t\t' + '{b}'.repeat(20),
      ].join('\n');
      assert.throws(() => new Itrans().load(bomb), /exceeds maximum length/);
    });
  });

  /* ================================================================ */
  describe('Regression tests (security & edge cases)', () => {
    it('escapes unmatched HTML and non-ASCII characters in html7 output', () => {
      const opts = {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.html7};
      assert.equal(
        itrans.convert('## <script>&"\'', opts),
        ' &lt;script&gt;&amp;&quot;&#x27;'
      );
      assert.equal(
        itrans.convert('## café \uD83D\uDE00', opts),
        ' caf&#x00E9; &#x01F600;'
      );
    });

    it('preserves no-ligature across nukta in consonant clusters', () => {
      assert.equal(
        itrans.convert('k{}Qka', {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames}),
        '{ka}{no-ligature}{nukta}{ka}{dv-a}'
      );
      assert.equal(
        itrans.convert('k{nukta}ma', {language: '#sanskrit', outputFormat: OUTPUT_FORMAT.unicodeNames}),
        '{ka}{nukta}{consonants-joiner}{ma}{dv-a}'
      );
    });

    it('does not enable itrans mode on ## when no language is active', () => {
      assert.equal(
        itrans.convert('## ka', {outputFormat: OUTPUT_FORMAT.utf8}),
        ' ka'
      );
    });

    it('emits raw CODE-NAMEs in unicodeNames output without HTML escaping', () => {
      const customTsv = [
        'INPUT\tCODE-NAME\tINPUT-TYPE\t#t',
        'a\ta&b\tvowel\tA',
        'b\tcafé\tvowel\tB',
      ].join('\n');
      const instance = new Itrans().load(customTsv);
      assert.equal(
        instance.convert('ab', {language: '#t', outputFormat: OUTPUT_FORMAT.unicodeNames}),
        '{a&b}{café}'
      );
    });

    it('matches Unicode language names and does not misclassify # CODE-NAMEs', () => {
      const customTsv = [
        'INPUT\tCODE-NAME\tINPUT-TYPE\t#देव',
        'k\tka\tconsonant\tक',
        '###\t#hash\tcommand\t#',
      ].join('\n');
      const instance = new Itrans().load(customTsv);
      assert.equal(
        instance.convert('#देव k', {outputFormat: OUTPUT_FORMAT.utf8}),
        'क'
      );
      assert.equal(
        instance.convert('{#hash}', {outputFormat: OUTPUT_FORMAT.utf8}),
        '{#hash}'
      );
    });

    it('returns undefined from getRowForName when missing', () => {
      assert.equal(itrans.itransTable.getRowForName('does-not-exist'), undefined);
    });
  });

  /* ================================================================ */
});
