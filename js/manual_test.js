'use strict';

/**
THIS IS for manual testing
run using
node manual_test.js
*/

import fs from 'node:fs';
import { constants } from './src/constants.js';
import { Itrans } from './src/Itrans.js';

const defaultTsv = fs.readFileSync(new URL('./data/DEFAULT.tsv', import.meta.url), 'utf8');
// Load the default itrans conversion table
const itrans = new Itrans();
itrans.load(defaultTsv);

const s = 'Rri R^i';

let o = itrans.convert(s, {language: '#sanskrit', outputFormat: constants.OUTPUT_FORMAT.unicodeNames});
console.log('\n*** Converted Unicode! ' + s + ' = (' + o + ')');

o = itrans.convert(s, {language: '#sanskrit', outputFormat: constants.OUTPUT_FORMAT.html7});
console.log('\n*** Converted HTML7! ' + s + ' = (' + o + ')');

o = itrans.convert(s, {language: '#sanskrit', outputFormat: constants.OUTPUT_FORMAT.utf8});
console.log('\n*** Converted UTF-8! ' + s + ' = (' + o + ')');
