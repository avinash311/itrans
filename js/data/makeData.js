/**
 * @fileoverview Download a TSV tab-separated Itrans Table Spreadsheet
 * @author Avinash Chopde <avinash@aczoom.com>
 * @version 0.7.1
 * @since 2026-12-14
 *
 * http://www.aczoom.com/itrans/
 */

'use strict';

// JavaScript ES6 required.

import fs from 'node:fs';
import { constants } from '../src/constants.js';
import { ItransTable } from  '../src/ItransTable.js';

const TSV_TABLES = constants.TSV_TABLES;

/* ========================================================================== */

/**
 * Command line tool to download a TSV tab-separated Itrans Table Spreadsheet and
 * store it as a text file. Does some rudimentary check on the data to make sure it
 * will at least load correctly in ItransTable.
 * NOTE: If using Google Docs Spreadsheets URL, then it has a delay in providing
 * latest version of the spreadsheet to the output=tsv URL, so may need to check
 * the data manually. Or, just use the Google Docs manual Download As command on
 * the spreadsheet, and save the file locally and pass that file name to this
 * program.
 *
 * node makedata  save-name  [optional URL of TSV data|optional local file name]
 * example:   node makeData DEFAULT
 * will create a file named DEFAULT.tsv with the downloaded data.
 * By default, the URL fetches from URL_DEFAULT (link in the code below).
 * 
 * See ../DEV.md for using node, npm, etc to update DEFAULT.tsv.
 */

const USAGE = `
Usage:
node makeData [DEFAULT|iso|ALL|<id>]
  will download tsv data from TSV_TABLES given id DEFAULT, iso, <id>, or ALL
node makeData CUSTOM url
  will download tsv data from url and create CUSTOM.tsv
node makeData
  this help message`;

// All input arguments save-name words are suffixed with this to create the full file name.
const FILE_SUFFIX = '.tsv';
const SAFE_NAME_RE = /^[A-Za-z0-9_-]+$/;
const MAX_FETCH_BYTES = 100 * 1024 ; // safety limit for downloaded TSV data, typically < 21k.

/**
 * The default table is this spreadsheet which contains all the Indic itrans coversions.
 * /pub? link is copied after using Share -> Publish to web at Google Docs site to make
 * const URL_DEFAULT = 'https://docs.google.com/spreadsheets/d/14wZl8zCa4khZV3El2VGoqurKBLGx21mbS-yORi4w7Qo/pub?gid=0&output=tsv';

 * this table available in TSV format at /export URL also when sharing is set to Viewable by all. 
 * const URL_DEFAULT = 'https://docs.google.com/spreadsheets/d/14wZl8zCa4khZV3El2VGoqurKBLGx21mbS-yORi4w7Qo/export?format=tsv&gid=886490097';
 *
 * gid= is not needed if the first sheet is the one to be downloaded.
 */

const TSV_TABLES_FETCH = {
  'DEFAULT': {
    // https://docs.google.com/spreadsheets/d/14wZl8zCa4khZV3El2VGoqurKBLGx21mbS-yORi4w7Qo/edit?usp=sharing
    // fetch: 'https://docs.google.com/spreadsheets/d/14wZl8zCa4khZV3El2VGoqurKBLGx21mbS-yORi4w7Qo/export?format=tsv&gid=886490097',
    fetch: 'https://docs.google.com/spreadsheets/d/14wZl8zCa4khZV3El2VGoqurKBLGx21mbS-yORi4w7Qo/export?format=tsv',
  },
  'iso': {
    // https://docs.google.com/spreadsheets/d/1PHC3EJ69PZ4U39LSWtjMJhOL7aVE5qdW8qANaPTKDW8/edit?usp=sharing
    // fetch: 'https://docs.google.com/spreadsheets/d/1PHC3EJ69PZ4U39LSWtjMJhOL7aVE5qdW8qANaPTKDW8/export?format=tsv&gid=2092594052',
    fetch: 'https://docs.google.com/spreadsheets/d/1PHC3EJ69PZ4U39LSWtjMJhOL7aVE5qdW8qANaPTKDW8/export?format=tsv',
  },
  'baraha-north': {
    // https://docs.google.com/spreadsheets/d/1i9Gc25IeN441I51eMWJ2D1jNtKY2p8_GeskkU2wGwTE/edit?usp=sharing
    // fetch: 'https://docs.google.com/spreadsheets/d/1i9Gc25IeN441I51eMWJ2D1jNtKY2p8_GeskkU2wGwTE/export?format=tsv&gid=874303115',
    fetch: 'https://docs.google.com/spreadsheets/d/1i9Gc25IeN441I51eMWJ2D1jNtKY2p8_GeskkU2wGwTE/export?format=tsv',
  },
  'baraha-south': {
    // https://docs.google.com/spreadsheets/d/1FYe4XioYbTgx7ZX4IFullph4QjAA7moG8ujXYPT6W6E/edit?usp=sharing
    // gid=197484316 
    fetch: 'https://docs.google.com/spreadsheets/d/1FYe4XioYbTgx7ZX4IFullph4QjAA7moG8ujXYPT6W6E/export?format=tsv',
  },
};

/* ========================================================================== */

/**
 * Load the string to verify it is valid spreadsheet data for itrans.
 *
 * @param {string} tsvBody string that is the tsv data
 * @returns {string} Returns the string suitable to use in ` ` quotes.
 */
function load(tsvBody) {
  // Load the TSV data into itransTable, this is to validate the data.
  // This will thow an error if the data is bad.
  const itransTable = new ItransTable();
  // Note that this is unparsed string, so the \u1234 hex character codes
  // will not be converted to the actual character. But that is fine for the
  // purposes of checking the validity of the data - column headers and such.
  // This will throw and exit on a serious error.
  itransTable.load(tsvBody); // throws error on failure
}

/**
 * Save the TSV spreadsheet data to given file.
 *
 * @param {string} saveName Creates this file name, adding a .tsv suffix.
 * @param {string} saveString The data to store in the file.
 */
function save(saveName, saveString) {
  if (!SAFE_NAME_RE.test(saveName)) {
    throw new Error('Invalid save name "' + saveName + '": only letters, digits, "_" and "-" are allowed.');
  }
  const fileUrl = new URL(`../data/${saveName}${FILE_SUFFIX}`, import.meta.url);

  // NOTE: using the actual DEFAULT table, also used in online itrans.
  // Tests may fail if the table is changed. Update tests in that case.
  console.log('...Writing to file', fileUrl.pathname);
  fs.writeFileSync(fileUrl, saveString, {encoding: 'utf8'});
}

/**
 * Call load and save on the string that contains tab-separated values.
 *
 * @param {string} saveName Creates this file name, with .tsv suffix.
 * @param {string} tsvBody Writes this string to file.
 */
function loadAndSave(saveName, tsvBody) {
  load(tsvBody); // validate tsvBody string, throws on failure
  save(saveName, tsvBody);
  console.log('...Load and Save Done.');
}

/**
 * Read a Fetch response body as UTF-8 text while enforcing a maximum byte limit.
 *
 * @param {Response} response - Fetch response object.
 * @param {number} maxBytes - Maximum allowed uncompressed byte length.
 * @returns {Promise<string>}
 */
async function readTextWithLimit(response, maxBytes) {
  const contentLength = response.headers && response.headers.get('content-length');
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      if (response.body && typeof response.body.cancel === 'function') {
        response.body.cancel().catch(() => {});
      }
      throw new Error('Downloaded TSV exceeds maximum size of ' + maxBytes + ' bytes.');
    }
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    const length = Buffer.byteLength(text, 'utf8');
    if (length > maxBytes) {
      throw new Error('Downloaded TSV ' + length + ' exceeds maximum size of ' + maxBytes + ' bytes.');
    }
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let totalBytes = 0;
  let text = '';
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) {
        break;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        throw new Error('Downloaded TSV exceeds maximum size of ' + maxBytes + ' bytes.');
      }
      text += decoder.decode(value, {stream: true});
    }
    text += decoder.decode();
    return text;
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  }
}

/**
 * The main function. Downloads a TSV file from the url and saves it to saveName.
 *
 * @param {string} saveName Creates this file name, with .tsv suffix.
 * @param {string} url Download TSV data from this URL.
 */
function makeData(saveName, url) {
  if (!SAFE_NAME_RE.test(saveName)) {
    console.error('Invalid save name "' + saveName + '": only letters, digits, "_" and "-" are allowed.');
    process.exitCode = 1;
    return;
  }

  if (/^https?:\/\//i.test(url)) {
    console.log('...Downloading file at', url);

    function doFetch(tsvBody) {
      console.log('...Download done.');
      loadAndSave(saveName, tsvBody);
    }

    const fetchOptions = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout)
      ? { signal: AbortSignal.timeout(30000) }
      : undefined;

    fetch(url, fetchOptions) // use standard Node.js function available in 2025+ nodejs
      .then(res => {
        if (!res.ok) {
          throw new Error(('HTTP ' + res.status + ' ' + res.statusText).trim());
        }
        return readTextWithLimit(res, MAX_FETCH_BYTES);
      })
      .then(doFetch) // doFetch(tsvBody)
      .catch((err) => {
        // Handle error here
        console.error('Unable to fetch ' + saveName + ' -', err);
        process.exitCode = 1;
      });

  } else {
    // This is likely not useful - since it will just rename an existing disk file.
    // But it is partly helpful - to validate the spreadsheet data.
    console.log('...Reading local file at', url);
    const tsvBody = fs.readFileSync(url, 'utf8');
    loadAndSave(saveName, tsvBody);
  }
}

// argv[0] is node, argv[1] is this script name, and rest are my args
const saveName = process.argv[2]; // name the file ${saveName}.tsv
if (saveName === 'ALL') {
  for (let [key, value] of Object.entries(TSV_TABLES_FETCH)) {
    const entry = TSV_TABLES[key];
    console.log('entry id', entry.id, 'value.fetch', value.fetch);
    makeData(entry.id, value.fetch);
  }
} else if (Object.prototype.hasOwnProperty.call(TSV_TABLES_FETCH, saveName)) {
  const entry = TSV_TABLES[saveName];
  makeData(entry.id, TSV_TABLES_FETCH[saveName].fetch);
} else if (saveName && process.argv[3]) {
  makeData(saveName, process.argv[3]);
} else {
  console.log(USAGE);
}
/* ========================================================================== */
