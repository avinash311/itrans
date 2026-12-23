/**
 * @fileoverview Browser code for itrans input and output.
 * @author Avinash Chopde <avinash@aczoom.com>
 * @version 0.7.1
 * @since 2021-02-20
 *
 * http://www.aczoom.com/itrans/online/
 */

'use strict';

// Application entry point, so for all the .js files used by this app, transpile.
// Coded using JavaScript ES6

// Load the itrans converter. This is loaded with the default itrans conversion tables.
import { constants } from './src/constants.js';
import { Itrans } from './src/Itrans.js';
const TSV_TABLES = constants.TSV_TABLES;
const OUTPUT_FORMAT = constants.OUTPUT_FORMAT; // utf8, html7, or unicodeNames

// Web page uses these id/class names
const INPUT_FORM_ID = 'i-input-form'; // id of form containing textarea and buttons for itrans input
const INPUT_ID = 'i-input-text'; // id of text area for entering itrans input
const INPUT_FILE_ID = 'i-input-file'; // id of button to load file into input textarea
const INPUT_CLEAR_ID = 'i-input-clear'; // id of button to clear input textarea
const OUTPUT_CLASS = 'c-output'; // class containing select and  textarea to show output
const COPY_BUTTON_CLASS = 'copy-button'; // child of c-output used for copy to clipboard
const MAX_OUTPUT_CLASS = 3; // by default (without s= scripts) show these many outputs

// Tab-Separated-Value spreadsheet contains the itrans tables 
// Web form for loading custom spreadsheet data from user's local filesystem
const TSV_FORM_ID = 'i-data'; // form containing the load spreadsheet input
const TSV_INPUT_ID = 'i-data-input'; // load new spreadsheet TSV from this file name
const TSV_INPUT_DEFAULT_ID = 'i-data-input-default'; // load default spreadsheet TSV
const TSV_INPUT_ISO_ID = 'i-data-input-iso'; // load iso based input spreadsheet TSV
const TSV_INPUT_MESSAGE_ID = 'i-data-msg'; // error or success messages on loading data
const MAX_INPUT_SIZE = 5 * 1024 * 1024; // input text limit in bytes 5MB
// maximum size of TSV spreadsheet data to be loaded
const MAX_TSV_SIZE = 100 * 1024; // in bytes. DEFAULT tsv data is under 20k.

// scripts URL param can be used to load specific languages in output textareas
// More names here than actual output textareas on web page will be ignored.
// Names are same as itrans spreadsheet column names, without the # leading character.
// Example: aczoom.com/itrans/online/?s=hindi,bengali,unicode-names
const URL_PARAM_SCRIPTS = 's';

// tsv= URL param can be used to load itrans conversion spreadsheet in TSV tab-separated format.
// Example for the default spreadsheet: tsv=DEFAULT  [other values iso]
const URL_PARAM_TSV = 'tsv';

// Web page elements and data used by all the functions and callbacks.

/**
 * @typedef {Object} OutputDiv
 * @property {HTMLSelectElement} selectElem - dropdown with all the script names
 * @property {HTMLTextAreaElement} textElem - displays itrans converted output
 */

/**
 * Store all the web page input and output elements along with objects to be
 * used for loading itrans TSV spreadsheet data and converting itrans input
 * to Indic script output.
 * Fields are setup when DOM has been loaded and then listener callbacks
 * read and update these fields.
 *
 * @typedef {Object} Page
 * @property {HTMLTextAreaElement} inputTextElem - INPUT_ID for itrans input
 * @property {HTMLElement} tsvLoadedMessage - for TSV load status messages
 * @property {OutputDiv[]} outputDivs - for itrans converted output
 *     Each output section has two controls: one where user selects a default
 *     language, and another where the converted itrans text is output.
 *     The control elements are collected in this array.
 * @property {Itrans} itrans - for storing itrans spreadsheet TSV tables and
 *     will be used to convert itrans encoded text to Indic script output
 */
/** @type {Page} */
const page = {
  inputTextElem: null,  // getElementById(INPUT_ID)
  tsvLoadedMessage: null, // getElementById(TSV_INPUT_MESSAGE_ID)

  outputDivs: [], // getElementsByClassName(OUTPUT_CLASS) child elements
  itrans: null,
};

// Track output containers that already have event listeners attached across TSV reloads
const initializedOutputs = new WeakSet();
// Track whether ?s= URL scripts have already been applied (initial load only)
let hasAppliedUrlScripts = false;
let urlOutputCount = null;
// Track active TSV table load to prevent race conditions / stale overwrites
let tsvLoadSeq = 0;
let activeTsvAbortController = null;
// Debounce timer identifier for interactive input conversion
let typingTimer = null;

// select element drop-down elements are synced with the spreadsheet languages
// and some custom names and additions made
const UNICODE_NAMES_OPTION = {text: 'Unicode names', value: 'unicode-names'};


/**
 * Runs itrans to convert input text into one output script.
 *
 * @param {string} inputText - itrans input text to convert.
 * @param {OutputDiv} outputDiv - specifies language and output textarea
 *     to display the output.
 */
function runItrans(inputText, outputDiv) {
  const options = {
    // defaults
    language: '#sanskrit',
    outputFormat: OUTPUT_FORMAT.utf8
  };
  const outputScript = outputDiv.selectElem.value;
  if (outputScript === UNICODE_NAMES_OPTION.value) {
    options.outputFormat = OUTPUT_FORMAT.unicodeNames;
  } else {
    options.language = outputScript;
  }
  const converted = page.itrans.convert(inputText, options);
  if ('value' in outputDiv.textElem) {
    outputDiv.textElem.value = converted;
  } else {
    outputDiv.textElem.textContent = converted;
  }
}

/**
 * Runs itrans to convert input text into all output textareas.
 * Uses outputDivs array from outer scope.
 */
function runAllItrans () {
  if (!page.inputTextElem || !page.itrans) {
    return;
  }
  page.outputDivs.forEach((outputDiv) => {
    runItrans(page.inputTextElem.value, outputDiv);
  });
}

/**
 * Check whether a selected local file is an allowed text or TSV file.
 * When the browser omits MIME type, require a .tsv or .txt extension.
 *
 * @param {File} file - File object from an <input type="file"> element.
 * @returns {boolean} True if the file is allowed.
 */
function isAllowedTextFile(file) {
  const {name, type} = file;
  if (type && type.startsWith('text/')) {
    return true;
  }
  const lowerName = (name || '').toLowerCase();
  return lowerName.endsWith('.tsv') || lowerName.endsWith('.txt');
}

/**
 * Validate and read a local text file selected via an <input type="file"> element.
 * Clears fileInput.value after reading so re-selecting the same edited file works.
 *
 * @param {HTMLInputElement} fileInput - <input type="file"> element.
 * @param {number} maxSize - maximum allowed file size in bytes.
 * @param {function(string, string): void} onLoad - callback receiving (data, filename).
 */
function readLocalTextFile(fileInput, maxSize, onLoad) {
  if (!fileInput || !fileInput.files || !fileInput.files.length) {
    return;
  }

  const resetFileInput = () => {
    fileInput.value = '';
  };

  const file = fileInput.files[0];
  const {name, size} = file;
  if (!isAllowedTextFile(file)) {
    resetFileInput();
    reportUserError('Error: File "' + name + '" is not a text file.');
    return;
  }
  if (size > maxSize) {
    resetFileInput();
    reportUserError('Error: File "' + name + '" is too large. Over ' + (maxSize / 1024) + ' KB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = (event) => {
    resetFileInput();
    onLoad(event.target.result, name);
  };
  reader.onerror = () => {
    resetFileInput();
    reportUserError('Error: Failed to read file "' + name + '".');
  };
  reader.readAsText(file, 'utf-8');
}

/**
 * Load itrans input text into page.inputTextElem from a file.
 * After it is loaded runs itrans conversions to update all page.outputDivs.
 *
 * @param {HTMLInputElement} fileInput - <input type="file"> element which contains local
 *     file data loaded from user's browser.
 */
function loadInputFile(fileInput) {
  readLocalTextFile(fileInput, MAX_INPUT_SIZE, (data) => {
    clearTimeout(typingTimer);
    page.inputTextElem.value = data;
    // Code modified page.inputTextElem does not fire on the events, so
    // have to do it here.
    runAllItrans();
  });
}

/**
 * Setup the select dropdown options list with all the language script names
 * available for itrans conversion output.
 *
 * @param {HTMLSelectElement} selectElem - dropdown list to fill in.
 * @param {string[]} languages - array of language script names, usually comes
 *     from currently loaded page.itrans.itransTable.languages value.
 */
function setupLanguagesList(selectElem, languages) {
  const selected = selectElem.value;

  // Remove all existing options
  selectElem.length = 0;

  // Add all currently loaded languages
  languages.forEach((language) => {
    const isSelected = selected === language;
    const option = new Option(language, language, isSelected, isSelected);
    selectElem.add(option);
  });

  // Add in Unicode names language option
  const option = new Option(UNICODE_NAMES_OPTION.text, UNICODE_NAMES_OPTION.value);
  option.selected = selected === UNICODE_NAMES_OPTION.value;
  selectElem.add(option);
}

/**
 * Setup all output web elements and collect OutputDiv object data.
 * Fills in the outer scope page.outputDivs array.
 * Uses itrans object which has the itrans spreadsheet data loaded in.
 *
 * Sets the web select element options with list of script names using
 * {@link setupLanguagesList}.
 * URL parameters (if any) used to setup the default language script names.
 * Sets up listeners to update the output textarea and the copy button.
 *
 */
function setupOutputDivs() {
  /** @type {HTMLCollection} */
  const outputs = document.getElementsByClassName(OUTPUT_CLASS);
  if (!outputs || !outputs.length) {
    reportUserError('Page invalid: required output elements missing: class: ' + OUTPUT_CLASS);
    return;
  }
  if (!page.itrans) {
    // Probably an internal error since default tables should always load.
    reportUserError('Failed to load itrans conversion tables');
    return;
  }

  page.outputDivs = [];

  let scriptsIn = null;
  let scripts = [];
  if (!hasAppliedUrlScripts) {
    hasAppliedUrlScripts = true;
    const urlParams = new URLSearchParams(window.location.search);
    scriptsIn = urlParams.get(URL_PARAM_SCRIPTS);
    scripts = scriptsIn
      ? scriptsIn.split(',').map((s) => s.trim()).filter((s) => s !== '')
      : [];
    // Script name args omit # character constants.LANGUAGE_PREFIX, add it back.
    scripts = scripts.map((s) => {
      if (s !== UNICODE_NAMES_OPTION.value) {
        s = constants.LANGUAGE_PREFIX + s;
      }
      return s;
    });

    // Remove invalid script names.
    const table = page.itrans.itransTable;
    const invalidScripts = [];
    scripts = scripts.filter((script) => {
      const pass = table.isLanguage(script) ||
        script === UNICODE_NAMES_OPTION.value;
      if (!pass) {
        invalidScripts.push(script);
      }
      return pass;
    });
    if (invalidScripts.length > 0) {
      const displayList = truncateText(invalidScripts.join(', '), 80);
      const help = 'Valid names are in default page dropdown list. ' +
        'Omit any first # character. ' +
        '"' + UNICODE_NAMES_OPTION.value + '" is also a valid name.';
      const msg = 'Warning: Invalid language script name(s) in URL: "' +
        displayList + '". ' + help;
      console.warn(msg);
      appendTsvLoadedMessage(msg);
    }
    if (scriptsIn && scripts.length > 0) {
      urlOutputCount = scripts.length;
    }
  }

  // number of output textareas sections to use
  let useCount = outputs.length; // index.html defined c-output div count
  if (urlOutputCount !== null) {
    useCount = Math.min(useCount, urlOutputCount);
  } else {
    useCount = Math.min(useCount, MAX_OUTPUT_CLASS);
  }
  // Hide any extra output sections instead of removing them permanently
  for (let i = 0; i < outputs.length; i++) {
    outputs[i].hidden = i >= useCount;
  }

  for (let i = 0; i < useCount; i++) {
    const output = outputs[i];
    const select = output.getElementsByTagName('select')[0]; // only 1 descendant of this type expected
    const outputText = output.getElementsByTagName('textarea')[0];

    // Adds all the languages available in the spreadsheet.
    setupLanguagesList(select, page.itrans.itransTable.languages);
    const selectValue = scripts[i] || select.value;
    select.value = selectValue; // update selected item

    page.outputDivs.push({selectElem: select, textElem: outputText});

    if (!initializedOutputs.has(output)) {
      initializedOutputs.add(output);

      // For each selector, run the conversion when new language is chosen.
      select.addEventListener('change', () => {
        runAllItrans();
      });

      // Add copy to clipboard button for this output textarea
      const copyButton = output.querySelector('.' + COPY_BUTTON_CLASS);
      if (copyButton) {
        const defaultLabel = copyButton.getAttribute('aria-label') || 'Copy output to clipboard';
        let copyFeedbackTimer = null;
        const showCopyFeedback = (message) => {
          clearTimeout(copyFeedbackTimer);
          copyButton.setAttribute('aria-label', message);
          copyButton.setAttribute('title', message);
          copyFeedbackTimer = setTimeout(() => {
            copyButton.setAttribute('aria-label', defaultLabel);
            copyButton.setAttribute('title', 'Copy');
          }, 1500);
        };
        const fallbackCopy = () => {
          outputText.select();
          const ok = document.execCommand('copy');
          outputText.setSelectionRange(0, 0);
          outputText.blur();
          showCopyFeedback(ok ? 'Copied!' : 'Copy failed');
        };
        copyButton.addEventListener('click', () => {
          const text = 'value' in outputText ? outputText.value : outputText.textContent;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text)
              .then(() => showCopyFeedback('Copied!'))
              .catch(() => fallbackCopy());
          } else {
            fallbackCopy();
          }
        }, false);
      }
    }
  }

  // Since we can be called when new TSV file is loaded, update all outputs
  runAllItrans();
}

/**
 * Truncate a string for safe inline status display.
 *
 * @param {string} text - value to display.
 * @param {number} [maxLen=60] - maximum length before appending ellipsis.
 * @returns {string}
 */
function truncateText(text, maxLen = 60) {
  const str = String(text);
  return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
}

/**
 * Display a message in the output text element TSV_INPUT_MESSAGE_ID
 * stored in page.tsvLoadedMessage.
 * Provides status regarding the loading of itrans tsv data file.
 *
 * @param {string} message - show this string.
 * @param {Itrans} [tempItrans] - used to print more stats about loaded table.
 */
function showTsvLoadedMessage(message, tempItrans) {
  // itrans spreadsheet loaded file status messages shown in this web element
  page.tsvLoadedMessage = document.getElementById(TSV_INPUT_MESSAGE_ID);
  if (!page.tsvLoadedMessage) {
    console.warn('Missing output message element', TSV_INPUT_MESSAGE_ID);
    return;
  }
  if (tempItrans) {
    const table = tempItrans.itransTable;
    const langs = table.languages.length;
    const rows = table.itransRows.length;
    page.tsvLoadedMessage.textContent =
      `${message}\n${langs} languages/scripts, ${rows} rows.`;
  } else {
    page.tsvLoadedMessage.textContent = message;
  }
}

/**
 * Report a user-facing error inline in TSV_INPUT_MESSAGE_ID (or console if missing).
 *
 * @param {string} message - error message to display.
 */
function reportUserError(message) {
  console.error(message);
  showTsvLoadedMessage(message, undefined);
}

/**
 * Append a warning or note line to TSV_INPUT_MESSAGE_ID without clearing
 * any existing loaded-table status message.
 *
 * @param {string} message - warning or note string to append.
 */
function appendTsvLoadedMessage(message) {
  page.tsvLoadedMessage = document.getElementById(TSV_INPUT_MESSAGE_ID);
  if (!page.tsvLoadedMessage) {
    console.warn('Missing output message element', TSV_INPUT_MESSAGE_ID);
    return;
  }
  const existing = page.tsvLoadedMessage.textContent;
  page.tsvLoadedMessage.textContent = existing ? `${existing}\n${message}` : message;
}

/**
 * Load the tab-separated-values spreadsheet string itrans data.
 * Then, update all required output web elements such as new dropdown select
 * element with the new script names.
 * Assigns to page.itrans object on success otherwise it is left unchanged.
 *
 * @param {string} tsvString - Tab-Separated-Values representing the table.
 * @param {string} name - file name or tag used to print success/fail messages.
 * @param {HTMLFormElement} [formElem] - web form containing the TSV file input.
 *     If an error occurs, reset() will be called on it.
 * @returns {boolean} True if loaded successfully.
 */
function loadItransTsvTable(tsvString, name, formElem) {
  // Create a temp itrans object and if it loads correctly, start using it.
  const tempItrans = new Itrans();
  try {
    tempItrans.load(tsvString);
    page.itrans = tempItrans;
    showTsvLoadedMessage('Loaded: ' + name, page.itrans);
    return true;
  } catch(err) {
    const errMsg = err?.message || String(err);
    const message = 'Error: ' + name + ' has invalid itrans data: ' + errMsg;
    if (formElem) {
      formElem.reset();
    }
    reportUserError(message);
    return false;
  }
}

/**
 * Load the tab-separated-values spreadsheet string itrans data.
 * Then, update all required output web elements such as new dropdown select
 * element with the new script names.
 *
 * @see {@link loadItransTsvTable}
 * @see {@link setupOutputDivs}
 * @param {string} tsvString - Tab-Separated-Values representing the table.
 * @param {string} name - file name or tag used to print success/fail messages.
 * @param {HTMLFormElement} [formElem] - web form containing the TSV file input.
 *     If an error occurs, reset() will be called on it.
 */
function loadTableAndSetupOutputDivs(tsvString, name, formElem) {
  if (!loadItransTsvTable(tsvString, name, formElem)) {
    return;
  }
  // All data now available, including ItransTable
  // Prepare the language output script textareas
  // Also fill the select scripts dropdown with the supported script names
  setupOutputDivs();
}

/**
 * Cancel any in-flight TSV fetch so a stale response cannot overwrite newer data.
 */
function cancelActiveTsvFetch() {
  tsvLoadSeq += 1;
  if (activeTsvAbortController) {
    activeTsvAbortController.abort();
    activeTsvAbortController = null;
  }
}

/**
 * Load custom itrans tables from a tab-separated-values local data file.
 * Then setup the page.outputDivs with new languages and rerun itrans on
 * input text.
 *
 * @see {@link loadTableAndSetupOutputDivs} is called after TSV loaded.
 * @param {HTMLInputElement} fileInput - <input type="file"> element which contains local
 *     file with TSV itrans spreadsheet data, loaded from user's browser.
 * @param {HTMLFormElement} formElem - web form that includes the fileInput element.
 */
function loadCustomTsvFile(fileInput, formElem) {
  cancelActiveTsvFetch();
  const loadSeq = tsvLoadSeq;
  readLocalTextFile(fileInput, MAX_TSV_SIZE, (data, name) => {
    if (loadSeq !== tsvLoadSeq) {
      return;
    }
    loadTableAndSetupOutputDivs(data, `${name} (local custom data)`, formElem);
  });
}

/**
 * Read a Fetch response body as UTF-8 text while enforcing a maximum byte limit.
 *
 * @param {Response} response - Fetch response object.
 * @param {number} maxBytes - Maximum allowed uncompressed byte length.
 * @returns {Promise<string>}
 */
async function readTextWithLimit(response, maxBytes) {
  const limitMsg = 'TSV exceeds maximum size of ' + (maxBytes / 1024) + ' KB.';
  const contentLength = response.headers && response.headers.get('content-length');
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      if (response.body && typeof response.body.cancel === 'function') {
        response.body.cancel().catch(() => {});
      }
      throw Error(limitMsg);
    }
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    if (new Blob([text]).size > maxBytes) {
      throw Error(limitMsg);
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
        throw Error(limitMsg);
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
 * Handle tsv= URL fetch and return text on success or throw error.
 */
function handleFetch(response) {
  if (!response.ok) {
    throw Error(`HTTP ${response.status} ${response.statusText}`.trim());
  }
  return readTextWithLimit(response, MAX_TSV_SIZE);
}

/**
 * Load custom itrans tables given the id of the table.
 * TSV_TABLES has valid ids and the TSV data files for each id.
 * Then setup the page.outputDivs with new languages and rerun itrans on
 * input text.
 * This is the main entry point to load any new tables. Since 2026-Dec we no
 * longer embed the table data in the bundled JS code. Instead we load
 * data files from data/ folder when needed.
 * Keywords DEFAULT and iso will load the built-in tables.
 * Enforces size limit MAX_TSV_SIZE for each data file.
 * Only loads data files from constants.js TSV_TABLES and only on demand.
 *
 * @see {@link loadTableAndSetupOutputDivs} is called after TSV loaded.
 */
function loadTsvId(tsvId) {
  if (!Object.prototype.hasOwnProperty.call(TSV_TABLES, tsvId)) {
    const msg = 'Invalid TSV table "' + truncateText(tsvId, 60) + '".\nAllowed values: ' +
      Object.keys(TSV_TABLES).join(', ');
    console.warn(msg);
    showTsvLoadedMessage(msg);
    return;
  }

  const entry = TSV_TABLES[tsvId];
  let targetUrl;
  try {
    targetUrl = new URL(entry.file, window.location.href).href;
  } catch (e) {
    const msg = 'Invalid table file path configured for ' + tsvId;
    reportUserError(msg);
    return;
  }

  cancelActiveTsvFetch();
  const loadSeq = tsvLoadSeq;
  const controller = new AbortController();
  activeTsvAbortController = controller;

  fetch(targetUrl, {
    mode: 'same-origin',
    credentials: 'omit',
    signal: controller.signal,
    // Uncomment the next line only if you want live updates when editing Google Sheets,
    // noting it triggers a CORS preflight OPTIONS request:
    // cache: 'no-cache',
    }).then(response => handleFetch(response))
    .then(tsvString => {
      if (loadSeq !== tsvLoadSeq) {
        return;
      }
      loadTableAndSetupOutputDivs(tsvString, `${entry.id} (${entry.name})`, null);
    })
    .catch(error => {
      if (loadSeq !== tsvLoadSeq || (error && error.name === 'AbortError')) {
        return;
      }
      const errMsg = error?.message || String(error);
      const msg = `${entry.id} (${entry.name}) load failed: ${errMsg}`;
      reportUserError(msg);
    })
    .finally(() => {
      if (activeTsvAbortController === controller) {
        activeTsvAbortController = null;
      }
    });
}

/**
 * Setup the input text area web element.
 * Listeners on events invoke itrans conversion on input in the text area.
 * Sets up the buttons to load from a file and clear the input text area.
 *
 * Sets the page.inputTextElem variable.
 * Safe to call before page.itrans finishes loading (runAllItrans guards null state).
 *
 * @see {@link runAllItrans} is called to convert input text to Indic scripts.
 * @see {@link loadInputFile} is called to load input file and run itrans.
 *
 */
function setupInputText() {
  // itrans input text is entered here by the user
  page.inputTextElem = document.getElementById(INPUT_ID);

  if (!page.inputTextElem) {
    reportUserError('Page invalid: required input element missing: id: ' + INPUT_ID);
    return;
  }

  // Wait briefly for pauses between keypresses before running conversion.
  // On paste, run immediately once and skip the follow-up input event.
  const doneTypingInterval = 200; // time in ms
  let justPasted = false;
  page.inputTextElem.addEventListener('input', () => {
    if (justPasted) {
      justPasted = false;
      return;
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      runAllItrans();
    }, doneTypingInterval);
  });
  page.inputTextElem.addEventListener('paste', () => {
    justPasted = true;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      justPasted = false;
      runAllItrans();
    }, 0);
  });

  const inputForm = document.getElementById(INPUT_FORM_ID);
  const clearButton = document.getElementById(INPUT_CLEAR_ID);
  if (clearButton) {
    clearButton.addEventListener('click', () => {
      clearTimeout(typingTimer);
      if (inputForm) {
        inputForm.reset();
      }
      page.inputTextElem.value = '';
      runAllItrans();
   });
  }
  // Load file into itrans input area
  const fileInput = document.getElementById(INPUT_FILE_ID);
  if (fileInput) {
    fileInput.addEventListener('change', () => {
      loadInputFile(fileInput);
    }, false);
  }
}

/**
 * Setup the entire web page interaction.
 * This function runs when the DOM is ready.
 * It loads itrans tsv data and sets up the input and output web page elements.
 */
function setupWebPage() {

  setupInputText();

  // Setup listener to load custom spreadsheet TSV text data file
  const dataFileInput = document.getElementById(TSV_INPUT_ID);
  if (dataFileInput) {
    // dataFileForm is form with input field to load custom data file
    const dataFileForm = document.getElementById(TSV_FORM_ID);
    if (!dataFileForm) {
      reportUserError('Page invalid: required form missing : id: ' + TSV_FORM_ID);
      return;
    }

    dataFileInput.addEventListener('change', () => {
      loadCustomTsvFile(dataFileInput, dataFileForm);
    }, false);

  }

  // Setup listener for reset button to reload default itrans TSV data.
  const dataFileDefault = document.getElementById(TSV_INPUT_DEFAULT_ID);
  if (dataFileDefault) {
    dataFileDefault.addEventListener('click', () => {
      const entry = TSV_TABLES['DEFAULT'];
      loadTsvId(entry.id);
    }, false);
  }
  const dataFileIso = document.getElementById(TSV_INPUT_ISO_ID);
  if (dataFileIso) {
    dataFileIso.addEventListener('click', () => {
      const entry = TSV_TABLES['iso'];
      loadTsvId(entry.id);
    }, false);
  }

  // If provided, start with the table provided in tsv= url file.
  const urlParams = new URLSearchParams(window.location.search);
  const tsvId = urlParams.get(URL_PARAM_TSV);
  if (tsvId) {
    loadTsvId(tsvId);
  } else {
    // Load the built-in default itrans conversion table data.
    const entry = TSV_TABLES['DEFAULT'];
    loadTsvId(entry.id);
  }
}

// Run the function to setup the web interaction.
document.addEventListener('DOMContentLoaded', setupWebPage);

// Nothing to export here, esbuild this browser.js file, and just load it in the web page.
