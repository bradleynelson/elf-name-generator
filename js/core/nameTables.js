import { GIVEN_SLOT, KIND, tablePart } from "./nameParts.js?v=4.10.0";
import { selectRandom } from "./random.js?v=4.10.0";
import { SEX } from "./species.js?v=4.10.0";

/**
 * A table entry as every generator reads it.
 * @typedef {Object} TableEntry
 * @property {string[]} female - its spellings for a female name, the main one first; empty when it is only for males
 * @property {string[]} male - likewise for a male name; an entry printed with one form has the same list in both
 * @property {string} [meaning]
 * @property {Object[]} sources - the table's
 */

// A table prints an entry's `female` and `male` forms when the sexes differ, otherwise its `text`; any of them may be a
// list of alternate spellings.
const spellingsFor = (entry, sex) => [entry[sex] ?? entry.text ?? []].flat();

export function readTable(table) {
    const read = (entry) => ({
        female: spellingsFor(entry, SEX.FEMALE),
        male: spellingsFor(entry, SEX.MALE),
        meaning: entry.meaning,
        sources: table.sources
    });
    return { prefixes: table.prefixes.map(read), suffixes: table.suffixes.map(read) };
}

/** In lower case. Split components leave these spellings out. */
export function tableTextsOf({ prefixes, suffixes }) {
    const spellings = (entries) =>
        new Set(entries.flatMap((e) => [...e.female, ...e.male]).map((t) => t.toLowerCase()));
    return { prefix: spellings(prefixes), suffix: spellings(suffixes) };
}

export const hasSameForms = (entry) => entry.female.join() === entry.male.join();

/** A unisex name takes the male side, which is the same as the female for every entry it uses. */
export const formsFor = (entry, sex) => (sex === SEX.FEMALE ? entry.female : entry.male);

/** Only for an entry printed with one form for both sexes, such as a prefix. */
export const mainSpelling = (entry) => entry.male[0];

// Chosen: a unisex name uses only entries whose female and male forms are the same; a female or male name, every entry
// with a form for that sex (a sexed table's suffix gives the sex).
export const filterEntriesFor = (entries, sex) =>
    sex === SEX.UNISEX ? entries.filter(hasSameForms) : entries.filter((entry) => formsFor(entry, sex).length);

export class FirstNameTable {
    /** @param {Object} [table] - a data file's name table */
    constructor(table = { prefixes: [], suffixes: [] }) {
        const { prefixes, suffixes } = readTable(table);
        this.isEmpty = !prefixes.length;
        this.texts = tableTextsOf({ prefixes, suffixes });
        this.entries = Object.fromEntries(
            Object.values(SEX).map((sex) => [
                sex,
                { [KIND.PREFIX]: filterEntriesFor(prefixes, sex), [KIND.SUFFIX]: filterEntriesFor(suffixes, sex) }
            ])
        );
    }

    has(slot, sex) {
        return this.entries[sex][slot].length > 0;
    }

    getParts({ key, slot }, sex) {
        return this.entries[sex][slot].flatMap((entry) =>
            formsFor(entry, sex).map((form) => tablePart(entry, form, key, slot, GIVEN_SLOT))
        );
    }

    /** Draw the row first: its spellings are the same component, so having more mustn't make it likelier. */
    draw({ key, slot }, sex, random) {
        const entry = selectRandom(this.entries[sex][slot], random);
        return tablePart(entry, selectRandom(formsFor(entry, sex), random), key, slot, GIVEN_SLOT);
    }
}
