// Halflings have one lineage. Keep its rules here as data anyway, as every other species does.
import { SEX } from "./species.js?v=4.12.0";

/**
 * @typedef {Object} HalflingLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./JoinedTableBuilder.js?v=4.12.0").JoiningRules} joining - for first names
 * @property {import("./JoinedTableBuilder.js?v=4.12.0").JoiningRules} familyJoining
 * @property {{ first: number[], family: number[] }} lengthShares - how often a built name has one component, two, ...
 * @property {number} nicknameShare - how often a roll gives a nickname
 * @property {Object<string, string>} sexOfWord - the nickname table's words that name a sex
 */

// Sourced: "o" or "ee" is "frequently" added between two name fragments (Races of the Wild 3.5e pp60-61). Chosen: half
// the time where none is needed
const JOINING = { letters: ["o", "ee"], basis: "Races of the Wild (3.5e)", letterShare: 0.5 };
// Sourced: female names "sometimes" double the last consonant and add "-a" (the same pages). Chosen: half the time
const FEMALE_ENDING = { texts: ["a"], doublesConsonant: true, share: 0.5 };

/** @type {Object<string, HalflingLineageRules>} */
export const HALFLING_LINEAGE_RULES = {
    halfling: {
        lineage: "halfling",
        joining: {
            ...JOINING,
            endings: { single: { [SEX.FEMALE]: FEMALE_ENDING }, compound: { [SEX.FEMALE]: FEMALE_ENDING } }
        },
        familyJoining: JOINING,
        // Sourced: 7 of the 20 rolls of Races of the Wild table 2-1 (3.5e p60) give a first name of one fragment
        lengthShares: { first: [0.35, 0.65], family: [0, 1] },
        // Sourced that it's optional ("possibly a nickname", Player's Handbook 5e). Chosen: a tenth of names, as rolls 19
        // and 20 of table 2-1 give an earned name
        nicknameShare: 0.1,
        // Chosen: such a word suits only names of its sex, as for goliaths
        sexOfWord: { Man: SEX.MALE, Lady: SEX.FEMALE }
    }
};
