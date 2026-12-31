// Lineage differences go here as data, so the generator never has to ask which lineage it's building.

/**
 * @typedef {Object} HumanLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {string[][]} peoples - the data's words for the peoples it covers; a built first name keeps to one list
 * @property {import("./spelling.js?v=4.12.1").SpellingRules} [spelling] - a built first name's limits
 * @property {boolean} [pairsWords] - a built first name is two whole words of published names
 * @property {boolean} [isFamilyFirst] - the family name comes first, in every name
 * @property {Object<string, number>} [familyShares] - by people, the share of its first names a roll gives a family
 *   name; every roll does for a people not listed
 * @property {{ share: number, childOf: Object<string, string>, ofFamily: string[] }} [parentage] - the longer form with
 *   a parent: the share of rolls that take it, the particle before the parent by the name's sex, and those before
 *   the family name
 * @property {string[]} [neededWords] - the words the data must give once each
 */

// Sourced: "yr" and the mother for a daughter, "yn" and the father for a son, "el" or "al" before the family (Empires of
// the Shining Sea 2e p56)
const CALISHITE_PARTICLES = { childOf: { female: "yr", male: "yn" }, ofFamily: ["el", "al"] };

// Inferred: each spelling's limits are the range of the lineage's published first names. Chosen: what counts as
// long, about the longest 1 in 6 to 1 in 28; Inferred: `longKeep`, so long built names are as common as long published ones
const spelling = ({ letters: [minLetters, maxLetters], syllables: [minSyllables, maxSyllables], long, longKeep }) => ({
    minLetters,
    maxLetters,
    minSyllables,
    maxSyllables,
    longLetters: long.letters,
    longSyllables: long.syllables,
    longKeep
});

/** @type {Object<string, HumanLineageRules>} */
export const HUMAN_LINEAGE_RULES = {
    faerunian: {
        lineage: "faerunian",
        peoples: [["faerunian"]],
        spelling: spelling({
            letters: [2, 16],
            syllables: [1, 6],
            long: { letters: 10, syllables: 4 },
            longKeep: 0.085
        })
    },
    aglarondan: {
        lineage: "aglarondan",
        peoples: [["aglarondan"]],
        spelling: spelling({ letters: [4, 10], syllables: [2, 4], long: { letters: 9, syllables: 4 }, longKeep: 0.35 })
    },
    arkaiun: {
        lineage: "arkaiun",
        peoples: [["arkaiun"]],
        spelling: spelling({ letters: [4, 9], syllables: [1, 3], long: { letters: 9 }, longKeep: 0.65 })
    },
    bedine: {
        // Sourced: Bedine do not use surnames (FR13 Anauroch 2e), so their data holds none
        lineage: "bedine",
        peoples: [["bedine"]],
        spelling: spelling({ letters: [2, 10], syllables: [1, 4], long: { letters: 9, syllables: 4 }, longKeep: 0.28 })
    },
    calishite: {
        lineage: "calishite",
        peoples: [["calishite"]],
        spelling: spelling({
            letters: [3, 12],
            syllables: [1, 4],
            long: { letters: 10, syllables: 4 },
            longKeep: 0.28
        }),
        // Chosen: 1 name in 4, since nearly every Calishite with a printed full name goes by the short form
        parentage: { ...CALISHITE_PARTICLES, share: 0.25 },
        neededWords: [...Object.values(CALISHITE_PARTICLES.childOf), ...CALISHITE_PARTICLES.ofFamily]
    },
    chondathan: {
        lineage: "chondathan",
        // Sourced: Tethyrians mainly use Chondathan names (Basic Rules 5e p22), so the two count as one people
        peoples: [["chondathan", "tethyrian"]],
        spelling: spelling({ letters: [3, 11], syllables: [1, 4], long: { letters: 10, syllables: 4 }, longKeep: 0.18 })
    },
    chultan: {
        lineage: "chultan",
        peoples: [["chultan"]],
        spelling: spelling({ letters: [2, 10], syllables: [1, 5], long: { letters: 9, syllables: 4 }, longKeep: 0.39 }),
        // Sourced: some Chultans take an old dynastic name as a surname (Tomb of Annihilation 5e p13), and earlier none did
        // (Forgotten Realms Campaign Setting 3e p13). Inferred: 18 of the 59 Chultans met in the books have one
        familyShares: { chultan: 0.3 }
    },
    damaran: {
        lineage: "damaran",
        peoples: [["damaran"], ["nar"]],
        spelling: spelling({ letters: [3, 11], syllables: [1, 4], long: { letters: 10, syllables: 4 }, longKeep: 0.23 })
    },
    "deep-imaskari": {
        lineage: "deep-imaskari",
        peoples: [["deep_imaskari"]],
        spelling: spelling({ letters: [4, 11], syllables: [1, 4], long: { letters: 10, syllables: 4 }, longKeep: 0.67 })
    },
    durpari: {
        lineage: "durpari",
        // Sourced: the books give the Imaskari the names they give the Durpari language (Sword Coast Adventurer's Guide 5e
        // p112, Forgotten Realms Campaign Setting 3e p13), so the two count as one people
        peoples: [["durpari", "imaskari"]],
        spelling: spelling({ letters: [3, 10], syllables: [1, 4], long: { letters: 9, syllables: 4 }, longKeep: 0.3 })
    },
    ffolk: {
        lineage: "ffolk",
        peoples: [["ffolk"]],
        spelling: spelling({ letters: [4, 11], syllables: [1, 3], long: { letters: 9 }, longKeep: 0.44 })
    },
    halruaan: {
        lineage: "halruaan",
        peoples: [["halruaan"]],
        spelling: spelling({ letters: [3, 12], syllables: [1, 4], long: { letters: 10, syllables: 4 }, longKeep: 0.43 })
    },
    illuskan: {
        lineage: "illuskan",
        peoples: [["illuskan"], ["northlander"]],
        spelling: spelling({ letters: [3, 13], syllables: [1, 4], long: { letters: 10, syllables: 4 }, longKeep: 0.19 })
    },
    kozakuran: {
        // Sourced: the family name comes first in Kara-Tur (Oriental Adventures 1e p33). Chosen: always, as for Shou
        lineage: "kozakuran",
        peoples: [["kozakuran"]],
        isFamilyFirst: true,
        spelling: spelling({ letters: [2, 11], syllables: [1, 5], long: { letters: 9, syllables: 5 }, longKeep: 0.15 })
    },
    lantanese: {
        lineage: "lantanese",
        peoples: [["lantanese"]],
        spelling: spelling({ letters: [4, 11], syllables: [1, 3], long: { letters: 9 }, longKeep: 0.58 })
    },
    mulan: {
        lineage: "mulan",
        peoples: [["mulan"], ["chessentan"], ["untheric"]],
        spelling: spelling({
            letters: [3, 12],
            syllables: [1, 5],
            long: { letters: 10, syllables: 5 },
            longKeep: 0.44
        }),
        // Sourced: Untherites seldom use surnames (Forgotten Realms Campaign Setting 3e p13). Chosen: 1 in 10
        familyShares: { untheric: 0.1 }
    },
    netherese: {
        lineage: "netherese",
        peoples: [["netherese"]],
        spelling: spelling({ letters: [3, 14], syllables: [1, 5], long: { letters: 10, syllables: 5 }, longKeep: 0.37 })
    },
    rashemi: {
        lineage: "rashemi",
        peoples: [["rashemi"], ["gur"]],
        spelling: spelling({ letters: [3, 9], syllables: [1, 4], long: { letters: 9, syllables: 4 }, longKeep: 0.47 })
    },
    reghed: {
        lineage: "reghed",
        peoples: [["reghed"]],
        spelling: spelling({ letters: [4, 12], syllables: [1, 3], long: { letters: 9 }, longKeep: 0.95 })
    },
    shaaran: {
        lineage: "shaaran",
        peoples: [["shaaran"]],
        spelling: spelling({ letters: [3, 8], syllables: [1, 3], long: { letters: 8 }, longKeep: 0.62 })
    },
    // Sourced: the family name first (OA3 Ochimo p8; Basic Rules 5e p22). Chosen: always, and built names pair two short
    // words as printed ones do (Lei, Lei Minh), since most given names are one syllable and cannot be cut
    shou: { lineage: "shou", peoples: [["shou"]], isFamilyFirst: true, pairsWords: true },
    tashalan: {
        lineage: "tashalan",
        peoples: [["tashalan"]],
        spelling: spelling({ letters: [3, 10], syllables: [1, 4], long: { letters: 8 }, longKeep: 0.32 })
    },
    turami: {
        lineage: "turami",
        peoples: [["turami"]],
        spelling: spelling({ letters: [4, 14], syllables: [1, 4], long: { letters: 8 }, longKeep: 0.35 })
    },
    ulutiun: {
        // Sourced: Ulutiuns have one name and no surname (Sword Coast Adventurer's Guide 5e p113)
        lineage: "ulutiun",
        peoples: [["ulutiun"]],
        spelling: spelling({ letters: [3, 9], syllables: [1, 4], long: { letters: 9, syllables: 4 }, longKeep: 0.74 })
    },
    uthgardt: {
        lineage: "uthgardt",
        peoples: [["uthgardt"]],
        spelling: spelling({ letters: [4, 12], syllables: [1, 4], long: { letters: 9, syllables: 4 }, longKeep: 0.69 }),
        // Sourced: the books name many Uthgardt with one name and others with two. Chosen: a last name on half the rolls
        familyShares: { uthgardt: 0.5 }
    }
};
