// What makes each dwarf lineage's names differ, as data the dwarf generator reads in place of knowing the lineage.
// Which records a lineage gets is its rule set's `reads` in generators.js, not repeated here.
import { OWN_LINEAGE_WEIGHT } from "./nameRolls.js?v=4.7.0";
import { DWARF_LINEAGES as D, SEX, SPECIES, UNISEX_FEMALE_AND_MALE } from "./species.js?v=4.7.0";

/**
 * @typedef {Object} LineageRules
 * @property {string} lineage - the stored lineage value, used only to tell a lineage's own records from untagged ones
 * @property {number} ownWeight - how much likelier names and clans tied to this lineage are than untagged ones
 * @property {string[]} sexes - the sexes its names can be asked for
 * @property {string} [unisexSource] - the title of a source that says the lineage's names do not differ by sex: a first
 *   name only it gives, or one with no recorded sex, serves both and unisex; without it, one with no recorded sex is
 *   drawn only with Wild Magic
 * @property {boolean} hasFamily - false: no clan name
 * @property {{ word: string, meanings: Object<string, string>, tab: string, share: number }} [parentSurname] - a
 *   parent's first name after `word` in the clan's place, on `share` of the rolls; `meanings` gives the word's meaning
 *   for the bearer's sex, and `tab` names it in the part picker
 * @property {{ form: string, weight: number }[]} phrases - the phrase forms it may take (the forms are in the generator)
 * @property {number} phraseCount - the most phrase forms one name may carry
 * @property {string[]} [neededWords] - the words the data must give once each
 * @property {import("./spelling.js?v=4.7.0").SpellingRules} spelling - a built first name's limits and keep chance
 */

const SEXES = SPECIES.dwarf.sexes;
// Inferred: published first names run 3-12 letters and 1-5 syllables (2,394 names, measured 2026-12-24); one range for
// the species, as its lineages share the name tables
const SPELLING = {
    minLetters: 3,
    maxLetters: 12,
    minSyllables: 1,
    maxSyllables: 5,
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
const CLAN_DWARF_WORDS = ["daul of"];
// Sourced: a dwarf of Earthfast bears a father's or mother's name after "mac" (FR11 p64; Boltsmelter's Book p15), and its
// mountains are home to shield dwarves (Champions of Valor p89). Chosen: the share, few for one city
const EARTHFAST_SURNAME = {
    word: "mac",
    meanings: { [SEX.FEMALE]: "daughter of", [SEX.MALE]: "son of" }, // the book's "son or daughter of", for the bearer
    tab: "Earthfast",
    share: 0.03
};

/** @type {Object<string, LineageRules>} */
export const DWARF_LINEAGE_RULES = {
    [D.SHIELD]: {
        lineage: D.SHIELD,
        ownWeight: OWN_LINEAGE_WEIGHT,
        sexes: SEXES,
        hasFamily: true,
        parentSurname: EARTHFAST_SURNAME,
        phrases: CLAN_DWARF_PHRASES,
        phraseCount: 1,
        neededWords: [...CLAN_DWARF_WORDS, EARTHFAST_SURNAME.word],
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
        neededWords: CLAN_DWARF_WORDS,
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
        sexes: UNISEX_FEMALE_AND_MALE,
        // Sourced: no difference between male and female names (Dragon #281 p46, setting-neutral). Chosen: a sex another
        // book records still holds, as Realms names do differ (-a ends 32 of 42 female names, 0 of 84 male)
        unisexSource: "Dragon #281",
        hasFamily: true,
        // Sourced: "Than" (child of) and the father's name (Dragon #281 p46)
        phrases: [{ form: "than", weight: 1 }],
        phraseCount: 1,
        neededWords: ["Than"],
        // Inferred: their published names are seldom long (1.1%), so a long built one is kept less often (tuned on
        // 6,000 rolls, 2026-12-03)
        spelling: { ...SPELLING, longKeep: 0.05 }
    }
};
