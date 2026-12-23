/**
 * @fileoverview Shared constants and names of external Itrans table data.
 * @author Avinash Chopde <avinash@aczoom.com>
 * @version 0.7.1
 * @since 2016-10-10
 *
 * http://www.aczoom.com/itrans/
 */

'use strict';

/*jshint esversion: 6 */
/*jshint node: true */

/* ========================================================================== */
const TITLES_MAP = Object.freeze({
  input: 'INPUT', // itrans input code, column contents: a aa .h
  type: 'INPUT-TYPE', // Input type: consonant, vowel, command, etc.
  unicodeName: 'CODE-NAME', // Unicode character name, column contents:  A AA VIRAMA
});
/* ========================================================================== */

export const constants = Object.freeze({

  // RegExp for blank lines in the input that will be skipped
  BLANK_RE: /^\s*$/,

  // INPUT column can have multiple input codes, separated by ' | '
  SPLIT_INPUT_RE: / \| /,

  /*
   * Itrans input codes may include Unicode names such as {KA}{AA}, wrapped around Braces.
   * And when the Unicode names are output, we wrap them in these characters too.
   * Use util.js BracesPair to handle that.
   */

  /**
   * Reserved title row data in the input Itrans Table spreadsheet.
   * These are all required columns, in addition to any additional language columns
   * that use prefix LANGUAGE_PREFIX.
   * All other columns in the input will be skipped.
   */
  TITLES: TITLES_MAP,

  /**
   * The table title row contains all these columns at a minimum.
   */
  REQUIRED_TITLES: Object.freeze(Object.values(TITLES_MAP)),

  /** Each language name starts with this character */
  LANGUAGE_PREFIX: '#',

  /**
   * Both full vowels and dependent vowels use same input code (a, aa, etc).
   * But the Unicode output characters are different, so we need to distinguish dependent vowel
   * rows. To do that, each dependent vowel has same unicodeName as vowel prefixed with this:
   */
  DEPENDENT_VOWEL_PREFIX: 'dv-',

  /** Reserved words: Values used in the TITLES.type column data describing row data */
  ROW_TYPE: Object.freeze({
    consonant: 'consonant', // consecutive consonants have to be treated specially
    vowel: 'vowel', // vowel input code (a, aa, i)
    dependentVowel: 'dependent-vowel', // uses same input code as full vowels
    command: 'command', // for itrans commands such as _ {} #sanskrit ## etc
    normal: '', // all other types, require no special processing
  }),

  /**
    * Reserved words: Values used in the TITLES.unicodeName column. These rows are used
    * for special processing, such as handling C1 + C2 + C2 + V consonant ligature creation,
    * turning itrans on/off, etc.
    * Regarding END-WORD-VOWEL: The schwa (vowel A) is not deleted in languages such as Sanskrit.
    * In Hindi, pronunciation suppresses schwa at end of words. Words like "dil" in Hindi need
    * to written with a virama at the end in Sanskrit to match the Hindi pronunciation.
    * END-WORD-VOWEL is the row that is applied when a sequence of consonants is missing its
    * ending vowel (ending dependent-vowel). For Sanskrit, the table usually defines it as the
    * virama, for hindi it is defined as the schwa (dv-a).
    */
  RESERVED_NAMES: Object.freeze({
    consonantsJoiner: 'consonants-joiner',
    endWordVowel: 'end-word-vowel',
    noLigature: 'no-ligature',
    noOutput: 'no-output',
    itransToggle: 'itrans-toggle',
    startComment: 'start-comment',
    endComment: 'end-comment',
    nukta: 'nukta', // this is considered a consonant-modifier for the previous consonant
  }),

  /** Supported output format types */
  OUTPUT_FORMAT: Object.freeze({
    utf8: 'UTF-8',
    unicodeNames: 'UNICODE-NAMES', // output as names, so k -> {KA}
    html7 : 'HTML7', // output as HTML code &#xNNNN; for non-ASCII Unicode code points
  }),

  /**
    * Built-in TSV table identifiers supported via ?tsv=<id>
    * id is used to select the TSV data. Also used as file name.
    * name is a descriptive string for the id table
    * file is the actual file available in the folder for browser.js to load
    */
  TSV_TABLES: Object.freeze({
    'DEFAULT': Object.freeze({
      id: 'DEFAULT',
      name: 'Default itrans 5.3 encoding table',
      file: './data/DEFAULT.tsv',
    }),
    'iso': Object.freeze({
      id: 'iso',
      name: 'Default ISO based encoding table',
      file: './data/iso.tsv',
    }),
    'baraha-north': Object.freeze({
       id: 'baraha-north',
       name: 'Baraha North encoding table',
       file: './data/baraha-north.tsv',
     }),
    'baraha-south': Object.freeze({
       id: 'baraha-south',
       name: 'Baraha South encoding table',
       file: './data/baraha-south.tsv',
     }),
  }),
});

/* ========================================================================== */
