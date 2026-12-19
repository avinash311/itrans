'use strict';

/**
THIS IS for manual testing
run using
node manual_test.js
*/

const fs = require('fs');
const path = require('path');

// Load the itrans converter. This is loaded with the default itrans conversion tables.
const constants = require('./src/constants');
const Itrans = require('./src/Itrans');
const defaultTsv = fs.readFileSync(path.join(__dirname, 'data', 'DEFAULT.tsv'), 'utf8');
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
