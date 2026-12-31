// Each gnome lineage's rules, as data. Svirfneblin have their own name table and clans; every other gnome shares one
// lineage, because no source names rock and forest gnomes differently.
import { SEX } from "./species.js?v=4.12.3";

/**
 * @typedef {Object} GnomeLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {import("./JoinedTableBuilder.js?v=4.12.3").JoiningRules} joining
 * @property {number[]} lengthShares - how often a built first name has one component, two, or three
 * @property {number} nicknameShare - how often a roll gives a nickname
 * @property {Object<string, string>} sexOfWord - the nickname table's words that name a sex
 */

/** @type {Object<string, GnomeLineageRules>} */
export const GNOME_LINEAGE_RULES = {
    "surface-gnome": {
        lineage: "surface-gnome",
        // Sourced: Races of Stone (3.5e p49) "frequently" adds "a" or "e" between two fragments, also before a vowel
        // (Wannearum). Chosen: half the time where none is needed
        joining: {
            letters: ["a", "e"],
            basis: "Races of Stone (3.5e)",
            letterShare: 0.5,
            beforeVowels: true,
            // Sourced: the endings, "often" for one fragment and "usually" for a longer female name (the same page).
            // Chosen: half and three quarters of the time
            endings: {
                single: {
                    [SEX.MALE]: { texts: ["l", "el"], share: 0.5 },
                    [SEX.FEMALE]: { texts: ["al", "a", "anna"], share: 0.5 }
                },
                compound: { [SEX.FEMALE]: { texts: ["a", "ae"], share: 0.75 } }
            }
        },
        // Sourced: Races of Stone table 2-1 (3.5e p49) rolls one fragment on 1-4, two on 5-9 and three on 10
        lengthShares: [0.4, 0.5, 0.1],
        // Sourced: rolls 8 and 9 of the same table add a nickname
        nicknameShare: 0.2,
        // Chosen: such a word suits only names of its sex, as for halflings
        sexOfWord: { Man: SEX.MALE, Lady: SEX.FEMALE }
    },
    svirfneblin: {
        lineage: "svirfneblin",
        // Sourced: Dragon #281 (3e p49) joins the segments "in any order pleasing to the ear" and gives no joining
        // letters. Inferred: only consonants that a published svirfneblin name runs together please it
        joining: { letters: [] },
        // Sourced: Dragon #281 table 10 (3e p49) rolls one segment on 1-3, two on 4-7 and three on 8-10
        lengthShares: [0.3, 0.4, 0.3],
        // Chosen: rare. A few are published, but svirfneblin prefer "less flamboyant names" (Elemental Evil Player's
        // Companion 5e p6)
        nicknameShare: 0.05,
        sexOfWord: {}
    }
};
