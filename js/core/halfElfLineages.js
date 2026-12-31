// Half-elves have one lineage. Keep its rules here as data anyway, as every other species does.

/** @type {Object<string, import("./HalfSpeciesNameGenerator.js?v=4.12.1").HalfSpeciesLineageRules>} */
export const HALF_ELF_LINEAGE_RULES = {
    "half-elf": {
        lineage: "half-elf",
        kind: { names: "Half-elf names", what: "a half-elf name" },
        // Inferred: about 64% of the published half-elves' first names are printed with a surname
        familyShare: 2 / 3,
        // Inferred: published first names run 2-12 letters and 1-5 syllables (about 1,330 names), but for one of
        // 16 letters and one of three words (Chosen: no built name is as long)
        spelling: {
            minLetters: 2,
            maxLetters: 12,
            minSyllables: 1,
            maxSyllables: 5,
            longSyllables: 4,
            longLetters: 10,
            // Inferred: so long built names (Chosen: 10 letters or 4 syllables) are about as common as long published
            // ones, 7%
            longKeep: 0.18
        }
    }
};
