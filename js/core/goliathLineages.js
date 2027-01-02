// Goliaths have one lineage. Keep its rules here as data anyway, as every other species does.
import { SEX } from "./species.js?v=4.13.0";

/**
 * How many syllables a built name takes, and whether it must end in a vowel.
 * @typedef {{ min: number, max: number, endsInVowel?: boolean }} SyllableRules
 */

/**
 * @typedef {Object} GoliathLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {{ birthName: SyllableRules, clanName: SyllableRules }} syllables
 * @property {Object<string, string>} sexOfWord - the nickname table's words that name a sex
 */

/** @type {Object<string, GoliathLineageRules>} */
export const GOLIATH_LINEAGE_RULES = {
    goliath: {
        lineage: "goliath",
        // Sourced: Races of Stone (3.5e p71) rolls 2-4 syllables for a birth name and 4-7 for a clan name. Volo's Guide
        // to Monsters (5e p108), the newer book, allows "up to three" and "five syllables or more"; keep to both.
        syllables: {
            birthName: { min: 2, max: 3 },
            clanName: { min: 5, max: 7, endsInVowel: true }
        },
        // Chosen: such a word suits only names of its sex, and so never a unisex one, as for orc epithets
        sexOfWord: { Father: SEX.MALE, Mother: SEX.FEMALE }
    }
};
