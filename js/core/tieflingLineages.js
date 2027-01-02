// Lineage differences go here as data, so the generator never has to ask which lineage it's building.
import { FEMALE_AND_MALE, UNISEX_ONLY } from "./species.js?v=4.13.0";

/**
 * @typedef {Object} TieflingLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {string[]} sexes - the sexes its names are offered in
 * @property {boolean} buildsNames - whether Wild Magic builds names from components
 * @property {import("./spelling.js?v=4.13.0").SpellingRules} [spelling] - a built name's limits
 */

/** @type {Object<string, TieflingLineageRules>} */
export const TIEFLING_LINEAGE_RULES = {
    infernal: {
        lineage: "infernal",
        sexes: FEMALE_AND_MALE,
        buildsNames: true,
        // Inferred: published Infernal names run 2-12 letters and 1-4 syllables (about 570 names)
        spelling: {
            minLetters: 2,
            maxLetters: 12,
            minSyllables: 1,
            maxSyllables: 4,
            // Chosen: 9 letters or more is long (33 of the 569); no syllable count is, as 162 have 3
            longLetters: 9,
            // Inferred: with this, long built names are about as common as long published ones, 6%
            longKeep: 0.2
        }
    },
    // Sourced: the lists give virtue names no gender (Player's Handbook 5e p38). Chosen: Wild Magic builds none, as
    // they are English words
    virtue: {
        lineage: "virtue",
        sexes: UNISEX_ONLY,
        buildsNames: false
    }
};
