/**
 * dictationProcessor.js
 * NLP processing pipeline for dictated medical text.
 * Eden Melodies — AI Medical Dictation Assistant
 *
 * This module is pure logic — no Firebase imports, no side effects.
 * It transforms raw speech-to-text output into clean, formatted clinical text.
 */

// ─── Voice Commands ───────────────────────────────────────────────────────────

/**
 * Map of spoken voice commands → replacement strings / actions.
 * Keys are lowercase for case-insensitive matching.
 */
const VOICE_COMMANDS = {
  'new paragraph': '\n\n',
  'next paragraph': '\n\n',
  'new line': '\n',
  'next line': '\n',
  'period': '.',
  'full stop': '.',
  'comma': ',',
  'colon': ':',
  'semicolon': ';',
  'question mark': '?',
  'exclamation mark': '!',
  'exclamation point': '!',
  'open parenthesis': '(',
  'close parenthesis': ')',
  'open bracket': '[',
  'close bracket': ']',
  'hyphen': '-',
  'dash': ' — ',
  'forward slash': '/',
  'percent sign': '%',
  'number sign': '#',
  'at sign': '@',
  'ampersand': '&',
  'plus sign': '+',
  'equals sign': '=',
  'open quote': '"',
  'close quote': '"',
  'apostrophe': "'",
};

// ─── Levenshtein Distance ─────────────────────────────────────────────────────

/**
 * Compute the Levenshtein edit distance between two strings.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function levenshteinDistance(a, b) {
  const la = a.length;
  const lb = b.length;

  if (la === 0) return lb;
  if (lb === 0) return la;

  // Use two-row optimization to save memory
  let prev = new Array(lb + 1);
  let curr = new Array(lb + 1);

  for (let j = 0; j <= lb; j++) {
    prev[j] = j;
  }

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,       // deletion
        curr[j - 1] + 1,   // insertion
        prev[j - 1] + cost  // substitution
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[lb];
}

// ─── Fuzzy Matching ───────────────────────────────────────────────────────────

/**
 * Fuzzy-match a word/phrase against all dictionary entries and their aliases.
 * Returns the canonical term if the best match exceeds the similarity threshold.
 *
 * @param {string} word — input word or phrase to match
 * @param {Array<Object>} dictionary — array of { term, aliases: string[] }
 * @param {number} [threshold=0.75] — minimum similarity (0–1) to accept a match
 * @returns {{ match: string|null, similarity: number, original: string }}
 */
export function fuzzyMatch(word, dictionary, threshold = 0.75) {
  if (!word || !dictionary || dictionary.length === 0) {
    return { match: null, similarity: 0, original: word };
  }

  const input = word.toLowerCase().trim();
  let bestMatch = null;
  let bestSimilarity = 0;

  for (const entry of dictionary) {
    // Build a list of candidate strings: the canonical term + all aliases
    const candidates = [entry.term, ...(entry.aliases || [])];

    for (const candidate of candidates) {
      if (!candidate) continue;
      const cLower = candidate.toLowerCase().trim();

      // Exact match short-circuit
      if (input === cLower) {
        return { match: entry.term, similarity: 1, original: word };
      }

      const maxLen = Math.max(input.length, cLower.length);
      if (maxLen === 0) continue;

      const distance = levenshteinDistance(input, cLower);
      const similarity = 1 - distance / maxLen;

      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestMatch = entry.term;
      }
    }
  }

  if (bestSimilarity >= threshold) {
    return { match: bestMatch, similarity: bestSimilarity, original: word };
  }

  return { match: null, similarity: bestSimilarity, original: word };
}

// ─── Voice Command Processor ──────────────────────────────────────────────────

/**
 * Apply a single voice command to the text.
 * @param {string} text — current text buffer
 * @param {string} command — the voice command key (e.g. 'new paragraph')
 * @returns {string} — text with command applied
 */
export function applyVoiceCommand(text, command) {
  const key = command.toLowerCase().trim();
  const replacement = VOICE_COMMANDS[key];

  if (replacement === undefined) {
    // Unknown command — return text unchanged
    return text;
  }

  // For punctuation, attach directly to the last word (remove trailing space)
  const isPunctuation = ['.', ',', ':', ';', '?', '!', ')', ']', '"', "'"].includes(replacement);

  if (isPunctuation) {
    return text.trimEnd() + replacement;
  }

  return text + replacement;
}

/**
 * Process all voice commands found in a raw text string.
 * Scans for known command phrases and replaces them inline.
 * @param {string} text
 * @returns {string}
 */
function processVoiceCommands(text) {
  let result = text;

  // Sort commands by length descending so longer phrases match first
  // (e.g. "exclamation point" before "point")
  const sortedCommands = Object.keys(VOICE_COMMANDS).sort(
    (a, b) => b.length - a.length
  );

  for (const command of sortedCommands) {
    // Build a regex that matches the command as a whole word/phrase (case-insensitive)
    const escaped = command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');

    result = result.replace(regex, (match) => {
      const replacement = VOICE_COMMANDS[command];
      const isPunctuation = ['.', ',', ':', ';', '?', '!', ')', ']', '"', "'"].includes(replacement);

      if (isPunctuation) {
        // Will be cleaned up later by whitespace normalization
        return replacement;
      }
      return replacement;
    });
  }

  // Clean up spaces before punctuation that voice commands may have left
  result = result.replace(/\s+([.,;:!?)\]"'])/g, '$1');

  return result;
}

// ─── Lab Value Formatter ──────────────────────────────────────────────────────

/**
 * Common lab units for pattern matching.
 */
const LAB_UNITS = [
  'mg/dL', 'mg/dl', 'mg/L', 'mg/l',
  'g/dL', 'g/dl', 'g/L', 'g/l',
  'mEq/L', 'mEq/l', 'meq/L', 'meq/l',
  'mmol/L', 'mmol/l',
  'µmol/L', 'umol/L', 'umol/l',
  'ng/mL', 'ng/ml', 'ng/dL', 'ng/dl',
  'pg/mL', 'pg/ml',
  'µg/dL', 'ug/dL', 'ug/dl', 'mcg/dL', 'mcg/dl',
  'IU/L', 'IU/l', 'U/L', 'U/l',
  'mL/min', 'ml/min',
  'cells/µL', 'cells/uL',
  'mm/hr', 'mm/h',
  'mmHg', 'mmhg',
  'mL', 'ml', 'dL', 'dl', 'µL', 'uL',
  'mg', 'g', 'kg', 'mcg', 'µg', 'ug',
  'mm', 'cm', 'nm',
  '%',
  'K/uL', 'K/µL', 'k/uL',
  'M/uL', 'M/µL',
  'x10^3/uL', 'x10^6/uL',
  'x10^9/L', 'x10^12/L',
  'fL', 'fl', 'pg',
  'sec', 'seconds', 's',
  'INR',
];

/**
 * Format lab values in text — ensures consistent spacing between numbers and units.
 * Patterns like "5.2mg/dl" become "5.2 mg/dL", and normalizes unit casing.
 *
 * @param {string} text
 * @returns {string}
 */
export function formatLabValue(text) {
  let result = text;

  // Canonical casing map for common units
  const canonicalUnit = {
    'mg/dl': 'mg/dL', 'mg/l': 'mg/L',
    'g/dl': 'g/dL', 'g/l': 'g/L',
    'meq/l': 'mEq/L',
    'mmol/l': 'mmol/L',
    'umol/l': 'µmol/L', 'µmol/l': 'µmol/L',
    'ng/ml': 'ng/mL', 'ng/dl': 'ng/dL',
    'pg/ml': 'pg/mL',
    'ug/dl': 'µg/dL', 'µg/dl': 'µg/dL', 'mcg/dl': 'mcg/dL',
    'iu/l': 'IU/L', 'u/l': 'U/L',
    'ml/min': 'mL/min',
    'cells/ul': 'cells/µL', 'cells/µl': 'cells/µL',
    'mm/hr': 'mm/hr', 'mm/h': 'mm/hr',
    'mmhg': 'mmHg',
    'ml': 'mL', 'dl': 'dL', 'ul': 'µL', 'µl': 'µL',
    'fl': 'fL',
    'k/ul': 'K/µL', 'k/µl': 'K/µL',
    'm/ul': 'M/µL', 'm/µl': 'M/µL',
  };

  // Sort units by length descending to match longest first
  const sortedUnits = [...LAB_UNITS].sort((a, b) => b.length - a.length);

  for (const unit of sortedUnits) {
    // Match: number (optional decimal) followed by optional space, then the unit (case-insensitive)
    const escaped = unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(
      `(\\d+\\.?\\d*)\\s*(?:${escaped})(?=\\s|[,;.!?)]|$)`,
      'gi'
    );

    result = result.replace(regex, (fullMatch, number, offset) => {
      // Find which unit actually matched for canonical casing
      const matchedUnit = fullMatch.slice(number.length).trim();
      const canonical = canonicalUnit[matchedUnit.toLowerCase()] || matchedUnit;
      return `${number} ${canonical}`;
    });
  }

  return result;
}

// ─── Sentence Capitalizer ─────────────────────────────────────────────────────

/**
 * Capitalize the first letter of each sentence.
 * @param {string} text
 * @returns {string}
 */
function capitalizeSentences(text) {
  // Capitalize after sentence-ending punctuation followed by whitespace
  let result = text.replace(
    /([.!?])\s+([a-z])/g,
    (match, punct, letter) => `${punct} ${letter.toUpperCase()}`
  );

  // Capitalize after newlines
  result = result.replace(
    /(\n\s*)([a-z])/g,
    (match, newline, letter) => `${newline}${letter.toUpperCase()}`
  );

  // Capitalize the very first character
  if (result.length > 0 && /[a-z]/.test(result[0])) {
    result = result[0].toUpperCase() + result.slice(1);
  }

  return result;
}

// ─── Whitespace Normalizer ────────────────────────────────────────────────────

/**
 * Normalize whitespace: collapse multiple spaces, trim lines, clean up blank lines.
 * @param {string} text
 * @returns {string}
 */
function normalizeWhitespace(text) {
  let result = text;

  // Replace tabs with spaces
  result = result.replace(/\t/g, ' ');

  // Collapse multiple spaces into one (but preserve newlines)
  result = result.replace(/[^\S\n]+/g, ' ');

  // Collapse 3+ consecutive newlines into 2
  result = result.replace(/\n{3,}/g, '\n\n');

  // Trim each line
  result = result
    .split('\n')
    .map((line) => line.trim())
    .join('\n');

  // Trim the whole string
  result = result.trim();

  return result;
}

// ─── Medical Term Replacement ─────────────────────────────────────────────────

/**
 * Scan text and replace mis-recognized medical terms using fuzzy matching.
 * Tries single words first, then bigrams and trigrams for multi-word terms.
 *
 * @param {string} text
 * @param {Array<Object>} dictionary — [{ term, aliases }]
 * @param {number} [threshold=0.75]
 * @returns {{ text: string, corrections: Array<{original: string, corrected: string, position: number}> }}
 */
function replaceMedicalTerms(text, dictionary, threshold = 0.75) {
  if (!dictionary || dictionary.length === 0) {
    return { text, corrections: [] };
  }

  const corrections = [];

  // Determine the max number of words in any term / alias for n-gram window sizing
  let maxNgramSize = 1;
  for (const entry of dictionary) {
    const candidates = [entry.term, ...(entry.aliases || [])];
    for (const c of candidates) {
      if (!c) continue;
      const wordCount = c.trim().split(/\s+/).length;
      if (wordCount > maxNgramSize) maxNgramSize = wordCount;
    }
  }
  // Cap at trigrams for performance
  maxNgramSize = Math.min(maxNgramSize, 3);

  // Split text into segments (words and whitespace / punctuation)
  const segments = [];
  const segRegex = /(\s+|[^\s]+)/g;
  let m;
  while ((m = segRegex.exec(text)) !== null) {
    segments.push(m[0]);
  }

  // Identify word-only indices
  const wordIndices = [];
  for (let i = 0; i < segments.length; i++) {
    if (/[^\s]/.test(segments[i])) {
      wordIndices.push(i);
    }
  }

  // Track which word positions have been replaced (so we don't double-replace)
  const replaced = new Set();

  // Try n-grams from largest to smallest
  for (let n = maxNgramSize; n >= 1; n--) {
    for (let wi = 0; wi <= wordIndices.length - n; wi++) {
      // Skip if any word in this window is already replaced
      const windowWordIdxs = wordIndices.slice(wi, wi + n);
      if (windowWordIdxs.some((idx) => replaced.has(idx))) continue;

      // Build the candidate phrase from word segments (strip trailing punctuation for matching)
      const phraseSegments = [];
      for (let k = 0; k < windowWordIdxs.length; k++) {
        phraseSegments.push(segments[windowWordIdxs[k]]);
      }
      const phrase = phraseSegments.join(' ');

      // Strip common trailing punctuation for the matching attempt
      const stripped = phrase.replace(/[.,;:!?)\]]+$/, '');
      const trailingPunct = phrase.slice(stripped.length);

      if (stripped.length < 2) continue; // Skip single-char words

      const result = fuzzyMatch(stripped, dictionary, threshold);

      if (result.match && result.match.toLowerCase() !== stripped.toLowerCase()) {
        // Calculate character position of the first word
        let charPos = 0;
        for (let s = 0; s < windowWordIdxs[0]; s++) {
          charPos += segments[s].length;
        }

        corrections.push({
          original: stripped,
          corrected: result.match,
          position: charPos,
        });

        // Replace the first word segment with the corrected term + trailing punct
        segments[windowWordIdxs[0]] = result.match + trailingPunct;

        // Blank out the remaining word segments and the whitespace between them
        for (let k = 1; k < windowWordIdxs.length; k++) {
          segments[windowWordIdxs[k]] = '';
          // Also blank the whitespace segment between words
          const prevIdx = windowWordIdxs[k - 1];
          for (let s = prevIdx + 1; s < windowWordIdxs[k]; s++) {
            segments[s] = '';
          }
        }

        // Mark all word positions as replaced
        windowWordIdxs.forEach((idx) => replaced.add(idx));
      }
    }
  }

  return { text: segments.join(''), corrections };
}

// ─── Main Pipeline ────────────────────────────────────────────────────────────

/**
 * Process raw dictation text through the full NLP pipeline.
 *
 * Pipeline steps:
 *   1. Normalize whitespace
 *   2. Process voice commands (spoken punctuation / formatting)
 *   3. Medical term replacement via fuzzy matching
 *   4. Capitalize sentences
 *   5. Format lab values
 *
 * @param {string} rawText — raw speech-to-text output
 * @param {Array<Object>} [dictionary=[]] — array of { term, aliases }
 * @returns {{ processedText: string, corrections: Array<{original: string, corrected: string, position: number}> }}
 */
export function processDictation(rawText, dictionary = []) {
  if (!rawText || typeof rawText !== 'string') {
    return { processedText: '', corrections: [] };
  }

  // Step 1: Normalize whitespace
  let text = normalizeWhitespace(rawText);

  // Step 2: Process voice commands
  text = processVoiceCommands(text);

  // Clean up whitespace again after voice command processing
  text = normalizeWhitespace(text);

  // Step 3: Medical term replacement with fuzzy matching
  const { text: correctedText, corrections } = replaceMedicalTerms(
    text,
    dictionary,
    0.75
  );
  text = correctedText;

  // Step 4: Capitalize sentences
  text = capitalizeSentences(text);

  // Step 5: Format lab values
  text = formatLabValue(text);

  // Final whitespace cleanup
  text = normalizeWhitespace(text);

  return {
    processedText: text,
    corrections,
  };
}
