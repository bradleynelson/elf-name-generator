import { FirstNames, GIVEN_KEY } from "./FirstNames.js?v=4.12.2";
import { NameSection } from "./SectionedNames.js?v=4.12.2";
import { SECTION } from "./nameParts.js?v=4.12.2";

// Published, or built from the opening of one published name and the ending of another.
class SplitFirstNameSection extends NameSection {
    constructor(firstNames) {
        super(
            { key: GIVEN_KEY, role: "first name", section: SECTION.GIVEN, shapeField: "shape" },
            firstNames.pools,
            createBuilder(firstNames)
        );
        this.firstNames = firstNames;
    }

    // A roll seldom keeps a long name, so a long opening may need the first name that fits.
    generateOfKind = (sex, choice, { random }) =>
        this.firstNames.generateOfKind(sex, choice, { expanded: true, random });
}

/** @returns {import("./SectionedNames.js?v=4.12.2").SectionBuilder} */
const createBuilder = (firstNames) => ({
    needsWildMagic: true,
    isOwnKey: firstNames.isBuiltKey,
    generate: ({ sex, locks, random }) => firstNames.generateBuilt(sex, { locks, expanded: true, random }),
    generateChange: (parts, key, choice) => firstNames.generateChange(parts, key, choice),
    getCandidates: (parts, key, { sex }) => firstNames.getSlotCandidates({ parts, sex }, key),
    getOpenings: (sex, options) => firstNames.getOpenings(sex, options)
});

/**
 * The first name of a lineage that has no name table.
 * @param {{ names: Object[], split: Object, sources: Object[] }} data - as generators.js gives it
 * @param {import("./spelling.js?v=4.12.2").SpellingRules} spelling - a built name's limits
 * @returns {{ section: NameSection, given: Object[] }} the section, and the published first names
 */
export function createSplitFirstName(data, spelling) {
    const firstNames = new FirstNames(data, { spelling });
    return { section: new SplitFirstNameSection(firstNames), given: firstNames.given };
}
