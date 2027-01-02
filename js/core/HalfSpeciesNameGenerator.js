import { RejoinedWordsBuilder } from "./RejoinedWordsBuilder.js?v=4.13.0";
import { NameSection, samePool, SectionedNames } from "./SectionedNames.js?v=4.13.0";
import { NAME_STRUCTURE_CONTROL } from "./nameEditing.js?v=4.13.0";
import { SECTION } from "./nameParts.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import { createSplitFirstName } from "./splitFirstName.js?v=4.13.0";

const SURNAME_SLOT = { keyPrefix: "n", section: SECTION.FAMILY, rolePrefix: "surname " };
const SURNAME = {
    role: "surname",
    control: NAME_STRUCTURE_CONTROL.OPTIONAL_PART,
    words: { analytics: "family_name", addLabel: "Add a surname", removeLabel: "Remove the surname" },
    fits: () => true
};

/**
 * @typedef {Object} HalfSpeciesLineageRules
 * @property {string} lineage - the stored lineage value
 * @property {{ names: string, what: string }} kind - what the errors call these names
 * @property {number} familyShare - how often a roll gives a surname
 * @property {import("./spelling.js?v=4.13.0").SpellingRules} spelling - a built first name's limits
 */

/**
 * Half-elf and half-orc names (a NameGenerator, generators.js): a first name and sometimes a surname. No source gives a
 * rule for building them, so Wild Magic only recombines published names.
 */
export class HalfSpeciesNameGenerator extends SectionedNames {
    /** @param {HalfSpeciesLineageRules} rules */
    constructor(data, { lineage, kind, familyShare, spelling }) {
        const firstName = createSplitFirstName(data, spelling);
        const families = data.names.filter((name) => name.type === NAME_TYPE.FAMILY);
        const surname = new NameSection(
            { key: "family", section: SECTION.FAMILY, shapeField: "familyShape" },
            samePool(families),
            new RejoinedWordsBuilder({ ...data, published: families }, SURNAME_SLOT),
            { share: familyShare, kinds: [SURNAME] }
        );
        super({ lineage, kind, sections: [firstName.section, surname], given: firstName.given });
    }
}
