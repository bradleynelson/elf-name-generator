// What makes each dwarf lineage's names differ, as data the dwarf generator reads in place of knowing the lineage.
// Which records a lineage gets is its rule set's `reads` in generators.js, not repeated here.
import { OWN_LINEAGE_WEIGHT } from "./nameRolls.js?v=4.6.1";
import { DWARF_LINEAGES as D, SPECIES } from "./species.js?v=4.6.1";

/**
 * @typedef {Object} LineageRules
 * @property {string} lineage - the stored lineage value, used only to tell a lineage's own records from untagged ones
 * @property {number} ownWeight - how much likelier names and clans tied to this lineage are than untagged ones
 * @property {string[]} sexes - the sexes its names can be asked for
 * @property {boolean} hasFamily - false: no clan name
 * @property {{ form: string, weight: number }[]} phrases - the phrase forms it may take (the forms are in the generator)
 * @property {number} phraseCount - the most phrase forms one name may carry
 * @property {import("./spelling.js?v=4.6.1").SpellingRules} spelling - a built first name's limits and keep chance
 */

const SEXES = SPECIES.dwarf.sexes;
// Inferred: published first names run 3-14 letters and 0-6 syllables (1,984 names, measured 2026-12-08; Ddnmth has no
// vowel); one range for the species, as its lineages share the name tables
const SPELLING = {
    minLetters: 3,
    maxLetters: 14,
    minSyllables: 0,
    maxSyllables: 6,
    longSyllables: 4,
    longLetters: 10,
    // Inferred: so long built names (Chosen: 10 letters or 4 syllables) are about as common as long published ones, 3%
    // (tuned on shield and gold dwarves, 40 seeds of 3,000 rolls, 2026-12-08: built/published 1.04 and 1.02)
    longKeep: 0.17
};
// Sourced forms (FR11 p2). Inferred weights from published dwarf names: ~10 qualifiers, ~5 places, 3 "blood
// of" (FR11 p2: only the most famous); chosen: parentage kept with qualifiers, the formal self-introduction rarely printed.
const CLAN_DWARF_PHRASES = [
    { form: "qualifier", weight: 4 },
    { form: "parentage", weight: 4 },
    { form: "place", weight: 3 },
    { form: "blood", weight: 1 }
];

/** @type {Object<string, LineageRules>} */
export const DWARF_LINEAGE_RULES = {
    [D.SHIELD]: {
        lineage: D.SHIELD,
        ownWeight: OWN_LINEAGE_WEIGHT,
        sexes: SEXES,
        hasFamily: true,
        phrases: CLAN_DWARF_PHRASES,
        phraseCount: 1,
        spelling: SPELLING
    },
    [D.GOLD]: {
        lineage: D.GOLD,
        ownWeight: OWN_LINEAGE_WEIGHT,
        sexes: SEXES,
        hasFamily: true,
        phrases: CLAN_DWARF_PHRASES,
        // Sourced: gold dwarves' full names are longer and more elaborate (FR11 p10). Chosen: up to two forms
        phraseCount: 2,
        spelling: SPELLING
    },
    [D.WILD]: {
        lineage: D.WILD,
        ownWeight: 1,
        sexes: SEXES,
        // Sourced: wild dwarves have no clans (FR11 p15)
        hasFamily: false,
        // Chosen: no source gives wild-dwarf phrases, and with no clan a phrase reads wrong, so none
        phrases: [],
        phraseCount: 0,
        // Inferred: their few published names are seldom long (3.9%), so a long built one is kept less often (tuned on
        // 6,000 rolls, 2026-12-03)
        spelling: { ...SPELLING, longKeep: 0.08 }
    },
    [D.DUERGAR]: {
        lineage: D.DUERGAR,
        ownWeight: 1,
        sexes: SEXES,
        hasFamily: true,
        // Sourced: "Than" (child of) and the father's name (Dragon #281 p46)
        phrases: [{ form: "than", weight: 1 }],
        phraseCount: 1,
        // Inferred: their published names are seldom long (1.1%), so a long built one is kept less often (tuned on
        // 6,000 rolls, 2026-12-03)
        spelling: { ...SPELLING, longKeep: 0.05 }
    }
};
