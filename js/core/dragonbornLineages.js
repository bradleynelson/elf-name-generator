// Lineage differences go here as data, so the generator never has to ask which lineage it's building.

/**
 * @typedef {Object} DragonbornLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./spelling.js?v=4.11.0").SpellingRules} [spelling] - a built first name's limits
 */

/** @type {Object<string, DragonbornLineageRules>} */
export const DRAGONBORN_LINEAGE_RULES = {
    tymanther: {
        lineage: "tymanther",
        // Inferred: published first names run 3-11 letters and 1-4 syllables (201 names)
        spelling: {
            minLetters: 3,
            maxLetters: 11,
            minSyllables: 1,
            maxSyllables: 4,
            // Chosen: 9 letters or more is long (16 of the 201 published names); no syllable count is, as 66 have 3
            longLetters: 9,
            // Inferred: with this, long built names are about as common as long published ones, 8%
            longKeep: 0.4
        }
    },
    bahamut: { lineage: "bahamut" }
};
