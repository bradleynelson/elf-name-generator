import { FirstNamePools } from "./FirstNamePools.js?v=4.12.2";
import { GIVEN_KEY } from "./FirstNames.js?v=4.12.2";
import { NameSection, nicknamePool, samePool, SectionedNames } from "./SectionedNames.js?v=4.12.2";
import { SEX } from "./species.js?v=4.12.2";
import { NAME_TYPE, TABLE_TYPE } from "./speciesData.js?v=4.12.2";
import { SyllableBuilder, WordPairBuilder } from "./tableBuilders.js?v=4.12.2";
import { KIND, SECTION } from "./nameParts.js?v=4.12.2";

const rolesOf = (first, second = first) => ({ [KIND.PREFIX]: first, [KIND.SUFFIX]: second });

/**
 * Goliath names (a NameGenerator, generators.js). Sourced: "Every goliath has three names", given in the order birth
 * name, nickname, clan name (Volo's Guide to Monsters 5e p108-109; Races of Stone 3.5e p55), so none can be dropped.
 */
export class GoliathNameGenerator extends SectionedNames {
    /** @param {import("./goliathLineages.js?v=4.12.2").GoliathLineageRules} rules */
    constructor({ names, tables, words }, { lineage, syllables, sexOfWord }) {
        const syllableTable = tables.find((table) => table.type === TABLE_TYPE.SYLLABLE);
        const nicknameTable = tables.find((table) => table.type === TABLE_TYPE.NICKNAME);
        const given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        const syllablePlace = (keyPrefix, section, role) => ({ keyPrefix, section, roles: rolesOf(role) });
        const birthName = new NameSection(
            { key: GIVEN_KEY, role: "birth name", section: SECTION.GIVEN, shapeField: "shape" },
            new BirthNamePools(given),
            new SyllableBuilder(
                syllableTable,
                syllablePlace("g", SECTION.GIVEN, "birth name syllable"),
                syllables.birthName
            )
        );
        const nickname = new NameSection(
            { key: "nickname", role: "nickname", section: SECTION.PHRASE },
            nicknamePool(words),
            new WordPairBuilder(
                nicknameTable,
                {
                    keyPrefix: "k",
                    section: SECTION.PHRASE,
                    roles: rolesOf("nickname’s first word", "nickname’s second word")
                },
                sexOfWord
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
            sections: [birthName, nickname, clanName],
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
