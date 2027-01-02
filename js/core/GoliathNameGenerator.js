import { FirstNamePools } from "./FirstNamePools.js?v=4.13.0";
import { GIVEN_KEY } from "./FirstNames.js?v=4.13.0";
import { createNicknameSection } from "./nicknameSection.js?v=4.13.0";
import { NameSection, samePool, SectionedNames } from "./SectionedNames.js?v=4.13.0";
import { SEX } from "./species.js?v=4.13.0";
import { NAME_TYPE, TABLE_TYPE } from "./speciesData.js?v=4.13.0";
import { SyllableBuilder } from "./tableBuilders.js?v=4.13.0";
import { KIND, SECTION } from "./nameParts.js?v=4.13.0";

const sameRole = (role) => ({ [KIND.PREFIX]: role, [KIND.SUFFIX]: role });

/**
 * Goliath names (a NameGenerator, generators.js). Sourced: "Every goliath has three names", given in the order birth
 * name, nickname, clan name (Volo's Guide to Monsters 5e p108-109; Races of Stone 3.5e p55), so none can be dropped.
 */
export class GoliathNameGenerator extends SectionedNames {
    /** @param {import("./goliathLineages.js?v=4.13.0").GoliathLineageRules} rules */
    constructor(data, rules) {
        const { names, tables } = data;
        const { lineage, syllables } = rules;
        const syllableTable = tables.find((table) => table.type === TABLE_TYPE.SYLLABLE);
        const given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        const syllablePlace = (keyPrefix, section, role) => ({ keyPrefix, section, roles: sameRole(role) });
        const birthName = new NameSection(
            { key: GIVEN_KEY, role: "birth name", section: SECTION.GIVEN, shapeField: "shape" },
            new BirthNamePools(given),
            new SyllableBuilder(
                syllableTable,
                syllablePlace("g", SECTION.GIVEN, "birth name syllable"),
                syllables.birthName
            )
        );
        const clanName = new NameSection(
            { key: "clan", role: "clan name", section: SECTION.FAMILY, shapeField: "familyShape" },
            samePool(names.filter((n) => n.type === NAME_TYPE.FAMILY)),
            new SyllableBuilder(
                syllableTable,
                syllablePlace("c", SECTION.FAMILY, "clan name syllable"),
                syllables.clanName
            )
        );
        super({
            lineage,
            sections: [birthName, createNicknameSection(data, rules), clanName],
            given,
            kind: { names: "Goliath names", what: "a goliath name", sexes: Object.values(SEX) }
        });
    }
}

// Sourced: birth names are "rarely linked to gender" (Volo's Guide to Monsters 5e p109), so unisex draws every one.
// Female and male keep to the names Races of Stone lists by sex, and to the sex of published characters.
class BirthNamePools extends FirstNamePools {
    constructor(given) {
        super(given);
        this.stated[SEX.UNISEX] = given;
        this.withUnstated[SEX.UNISEX] = given;
    }
}
