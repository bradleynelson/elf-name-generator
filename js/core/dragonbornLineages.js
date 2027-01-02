// Lineage differences go here as data, so the generator never has to ask which lineage it's building.

/**
 * @typedef {Object} DragonbornLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./spelling.js?v=4.13.0").SpellingRules} [spelling] - a built first name's limits
 */

/** @type {Object<string, DragonbornLineageRules>} */
export const DRAGONBORN_LINEAGE_RULES = {
    tymanther: {
        lineage: "tymanther",
        // Inferred: published first names run 3-12 letters and 1-4 syllables (277 names)
        spelling: {
            minLetters: 3,
            maxLetters: 12,
            minSyllables: 1,
            maxSyllables: 4,
            // Chosen: 9 letters or more is long (29 of the 277 published names); no syllable count is, as 98 have 3
            longLetters: 9,
            // Inferred: with this, long built names are about as common as long published ones, 11%
            longKeep: 0.4
        }
    },
    bahamut: { lineage: "bahamut" }
};
