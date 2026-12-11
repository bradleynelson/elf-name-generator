// What makes each dragonborn lineage's names differ, as data its generator reads in place of knowing the lineage.

/**
 * @typedef {Object} DragonbornLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./spelling.js?v=4.6.0").SpellingRules} [spelling] - a built first name's limits
 */

/** @type {Object<string, DragonbornLineageRules>} */
export const DRAGONBORN_LINEAGE_RULES = {
    tymanther: {
        lineage: "tymanther",
        // Inferred: published first names run 3-11 letters and 1-3 syllables (133 names, measured 2026-12-11)
        spelling: {
            minLetters: 3,
            maxLetters: 11,
            minSyllables: 1,
            maxSyllables: 3,
            // Chosen: 9 letters or more is long (4 of the 133 published names); no syllable count is, as 43 have 3
            longLetters: 9,
            // Inferred: so long built names are about as common as long published ones, 3% (tuned on 3,000 rolls,
            // 2026-12-11)
            longKeep: 0.28
        }
    },
    bahamut: { lineage: "bahamut" }
};
