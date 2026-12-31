// Half-orcs have one lineage. Keep its rules here as data anyway, as every other species does.

/** @type {Object<string, import("./HalfSpeciesNameGenerator.js?v=4.12.0").HalfSpeciesLineageRules>} */
export const HALF_ORC_LINEAGE_RULES = {
    "half-orc": {
        lineage: "half-orc",
        kind: { names: "Half-orc names", what: "a half-orc name" },
        // Inferred: about 23% of the published half-orcs are printed with a surname
        familyShare: 1 / 4,
        // Inferred: published first names run 2-11 letters, counted after an apostrophe (Oagla'ta), and
        // 1-4 syllables (about 570 names)
        spelling: {
            minLetters: 2,
            maxLetters: 11,
            minSyllables: 1,
            maxSyllables: 4,
            longSyllables: 4,
            longLetters: 9,
            // Inferred: so long built names (Chosen: 9 letters or 4 syllables) are about as common as long published
            // ones, 3%
            longKeep: 0.23
        }
    }
};
