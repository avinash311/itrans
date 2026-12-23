/**
 * @fileoverview Shared functions for the itrans package.
 * @author Avinash Chopde <avinash@aczoom.com>
 * @version 0.7.1
 * @since 2016-10-10
 *
 * http://www.aczoom.com/itrans/
 */

'use strict';

/* ========================================================================== */

/**
 * Escape for RegExp so that string is treated as a literal string.
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_Expressions
 * @param {string} string String to escape.
 */
export function escapeRegExp(string){
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means whole matched string
}

/* ========================================================================== */
/**
  * Unicode code point identifiers are U+ or u+ followed by 4 to 6 hex digits
  * 0 hex to 10FFFF hex are valid Unicode values, but we match all 6 hex digits below
  * to catch any misadvertently entered Unicode values.
  */
const UNICODE_CODE_POINT_RE = /[Uu]\+([0-9A-Fa-f]{4,6})/g;
// if needed, exact RegExp for Unicode: /([Uu]\+(?:01|0[\dA-Fa-f])[\dA-Fa-f]{4}/;

/**
 * Convert any Unicode code point identifiers in the input string to Javascript
 * unicode characters.
 *
 * @param {string} string String to un-escape, i.e, convert all U+n codes to \u codes.
 */
export function expandUnicodeIds(string) {
  return string.replace(UNICODE_CODE_POINT_RE, (match, hex) => {
    const code = parseInt(hex, 16);
    return code <= 0x10FFFF ? String.fromCodePoint(code) : match;
  });
}
/* ========================================================================== */

/**
 * Create regex such as ^(str1|str2|str3)suffix for all the strings in the input.
 * Strings are returned in sorted order, such that longest string comes
 * earlier in the RegExp, since the RegExp match functions return on first match.
 * The created RegExp exec() will return the whole match in [0] and the str1 etc at
 * the [1] index.
 *
 * @param {array} strings All the literal strings to add to the RegExp.
 * @param {boolean} escapeString If true: call escapeRegExp on each string.
 * @param {string} suffix Add this non matching RE to end of string.
 * @param {string} flags Optional RegExp flags (e.g., 'y' for sticky matching; omits leading '^').
 * @returns {RegExp} Returns the regexp in the form ^(str1|str2|...)suffix (or /(?!)/ when empty)
 */
export function createLiteralsRegExp(strings, escapeString = true, suffix = '', flags = '') {
  const isSticky = flags.includes('y');
  if (!strings || strings.length === 0) {
    return isSticky ? /(?!)/y : /(?!)/; // always fails (matches nothing)
  }

  // sort in descending order, so longer length strings come earlier
  let sorted = [...strings].sort((a, b) => b.length - a.length);

  if (escapeString) {
    sorted = sorted.map(escapeRegExp);
  }

  const anchor = isSticky ? '' : '^';
  return new RegExp(anchor + '(' + sorted.join('|') + ')' + suffix, flags);
}

/* ========================================================================== */

/**
 * Convert string non-ASCII characters to Unicode &#xNNNN; or &#xNNNNNN; HTML codes.
 * Handles Javascript surrogate pairs by using codePointAt calls and correctly moving
 * 2 characters when needed.
 *
 * @param {string} input String to convert.
 * @returns {string} HTML-coded string
 */

export function toHtmlCodes(input) {
  let output = '';
  let count = 1;
  for (let i = 0; i < input.length; i += count) {
    const u = input.codePointAt(i);
    count = 1; // default, one character consumed
    if (u < 128) {
      output += input.charAt(i);
    } else if (u < 65536) {
      // integer in base-16 encoding, padded to 4 hex digits
      output += '&#x' + u.toString(16).padStart(4, '0').toUpperCase() + ';';
    } else {
      // Unicode surrogate pairs, uses 2 characters in the input.
      // Output a single &#x 6 digit hex code.
      output += '&#x' + u.toString(16).padStart(6, '0').toUpperCase() + ';';
      count = 2;
    }
  }
  return output;
}

/**
 * Convert string \uNNNN sequences to the corresponding Javascript characters.
 * Converts 4 hex digits, as well as 1-6 digit hex \u{n...n} forms.
 * Needed for escape sequences loaded dynamically from TSV files at runtime.
 *
 * A JavaScript string is a sequence of UTF-16 code units.
 *
 * @param {string} input String to convert.
 * @returns {string} Javascript string
 */

const JS_UNICODE_RE = /\\u(?:([0-9A-Fa-f]{4})|\{([0-9A-Fa-f]{1,6})\})/g;

export function toJSString(input) {
  return input.replace(JS_UNICODE_RE, (match, fixedHex, bracedHex) => {
    const code = parseInt(bracedHex || fixedHex, 16);
    return code <= 0x10FFFF ? String.fromCodePoint(code) : match;
  });
}

/* ========================================================================== */

/**
 * Static helpers for wrapping and unwrapping `{...}` brace tokens.
 * Usage:
 * Import BracesPair from ./util
 * const wrapped = BracesPair.wrap(name)
 * const unwrapped = BracesPair.unwrap(key)
 * input.includes(BracesPair.prefix)
 */
export class BracesPair {
  static get prefix() {
    return '{';
  }

  static get suffix() {
    return '}';
  }

  /**
   * Wrap braces around a word.
   * @param {string} word
   * @returns {string}
   */
  static wrap(word) {
    return `${this.prefix}${word}${this.suffix}`;
  }

  /**
   * Unwrap braces from a word if it starts with `{` and ends with `}`.
   * @param {string} word
   * @returns {string}|undefined
   */
  static unwrap(word) {
    if (!word.startsWith(this.prefix) || !word.endsWith(this.suffix)) {
      return undefined;
    }
    const start = this.prefix.length;
    const end = word.length - this.suffix.length;
    return word.slice(start, end);
  }
}

/* ========================================================================== */
const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;',
    '`': '&#x60;',
    '=': '&#x3D;'
};

export function toSafeHtml (string) {
  return String(string).replace(/[&<>"'`=\/]/g, (s) => {
    return HTML_ESCAPE_MAP[s];
  });
}

/* ========================================================================== */
