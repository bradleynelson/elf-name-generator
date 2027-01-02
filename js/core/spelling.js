// Keep every check on built words here. A lineage gives only its own limits and keep chance (`SpellingRules`).
import { VOWELS } from "./splitComponents.js?v=4.13.0";

const VOWEL_GROUP = new RegExp(`[${VOWELS}]+`, "gi");
// Inferred: doubled letters are published (Barendd, Torunn), a letter three times in a row almost never is.
const TRIPLE_LETTER = /(.)\1\1/i;

/**
 * A lineage's spelling rules. The limits are required; the keep chance is a preference, applied only to rolls.
 * @typedef {Object} SpellingRules
 * @property {number} [minLetters] - a limit left out holds a word to nothing
 * @property {number} [maxLetters]
 * @property {number} [minSyllables]
 * @property {number} [maxSyllables]
 * @property {number} [longSyllables] - a word with this many syllables or more is long
 * @property {number} [longLetters] - and one with this many letters or more; left out, letters do not make a word long
 * @property {number} [longKeep] - the chance a roll keeps a long word
 */

export const countSyllables = (word) => word.match(VOWEL_GROUP)?.length ?? 0;

export const hasTripleLetter = (text) => TRIPLE_LETTER.test(text);

// Chosen: two words built into one name differ ("Lei Lei" is no name the books print)
const hasRepeatedWord = (text) => {
    const words = text.split(" ");
    return new Set(words).size < words.length;
};

export function validateSpelling(word, rules) {
    const { minLetters = 0, maxLetters = Infinity, minSyllables = 0, maxSyllables = Infinity } = rules;
    if (word.length < minLetters || word.length > maxLetters) return false;
    const syllables = countSyllables(word);
    return syllables >= minSyllables && syllables <= maxSyllables;
}

/** Whether a word can still take what is left of it: each component's text, or undefined for one not chosen yet. */
export const hasRoomFor = (word = "", textsLeft, { maxLetters = Infinity }) =>
    // One not chosen yet adds a letter at least.
    textsLeft.reduce((length, text) => length + (text?.length ?? 1), word.length) <= maxLetters;

export const isLongWord = (word, { longSyllables, longLetters = Infinity }) =>
    countSyllables(word) >= longSyllables || word.length >= longLetters;

export const keepsLengthOnRoll = (rules, random) => (word) => !isLongWord(word, rules) || random() < rules.longKeep;

/** For an edit or structure change: it isn't a roll, so the length preference doesn't apply. */
export const keepsEveryLength = () => true;

/**
 * Null when the text has an apostrophe, triple letter or repeated word, is outside the limits or fails the length
 * preference.
 */
export function validateBuiltName(parts, rules, keepsLength) {
    const text = parts.map((p) => p.text).join("");
    const isAcceptable =
        !text.includes("'") &&
        !hasTripleLetter(text) &&
        !hasRepeatedWord(text) &&
        validateSpelling(text, rules) &&
        keepsLength(text);
    return isAcceptable ? text : null;
}
