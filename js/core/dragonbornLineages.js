// Lineage differences go here as data, so the generator never has to ask which lineage it's building.

/**
 * @typedef {Object} DragonbornLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./spelling.js?v=4.7.1").SpellingRules} [spelling] - a built first name's limits
 */

/** @type {Object<string, DragonbornLineageRules>} */
export const DRAGONBORN_LINEAGE_RULES = {
    tymanther: {
        lineage: "tymanther",
        // Inferred: published first names run 3-11 letters and 1-3 syllables (167 names)
        spelling: {
            minLetters: 3,
            maxLetters: 11,
            minSyllables: 1,
            maxSyllables: 3,
            // Chosen: 9 letters or more is long (12 of the 167 published names); no syllable count is, as 60 have 3
            longLetters: 9,
            // Inferred: with this, long built names are about as common as long published ones, 7%
            longKeep: 0.4
        }
    },
    bahamut: { lineage: "bahamut" }
};
