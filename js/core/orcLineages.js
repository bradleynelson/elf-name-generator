// What makes orc names differ, as data the orc generator reads in place of knowing the lineage. Orcs have one lineage.

/**
 * @typedef {Object} OrcLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./spelling.js?v=4.6.0").SpellingRules} spelling - a built or derived first name's limits
 */

/** @type {Object<string, OrcLineageRules>} */
export const ORC_LINEAGE_RULES = {
    orc: {
        lineage: "orc",
        // Inferred: published first names run 2-12 letters and 1-4 syllables (550 names, measured 2026-12-03)
        spelling: {
            minLetters: 2,
            maxLetters: 12,
            minSyllables: 1,
            maxSyllables: 4,
            longSyllables: 4,
            longLetters: 10,
            // Inferred: so long built names (Chosen: 10 letters or 4 syllables) are about as common as long published
            // ones, 3% (tuned on 6,000 rolls, 2026-12-03)
            longKeep: 0.27
        }
    }
};
