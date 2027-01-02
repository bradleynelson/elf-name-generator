import { createNicknameSection } from "./nicknameSection.js?v=4.13.0";
import { RejoinedWordsBuilder } from "./RejoinedWordsBuilder.js?v=4.13.0";
import { NameSection, samePool, SectionedNames } from "./SectionedNames.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import { createTableFirstName } from "./tableFirstName.js?v=4.13.0";
import { SECTION } from "./nameParts.js?v=4.13.0";

const CLAN_SLOT = { keyPrefix: "c", section: SECTION.FAMILY, rolePrefix: "clan name " };

/**
 * Gnome names (a NameGenerator, generators.js). Sourced: a personal name, a clan name and a nickname (Player's Handbook
 * 5e), the nickname before the clan name (Races of Stone 3.5e p49). Inferred: only the nickname can be left out. Chosen:
 * a name has a nickname or an epithet, never both.
 */
export class GnomeNameGenerator extends SectionedNames {
    /** @param {import("./gnomeLineages.js?v=4.13.0").GnomeLineageRules} rules */
    constructor(data, rules) {
        const firstName = createTableFirstName(data, rules);
        const families = data.names.filter((n) => n.type === NAME_TYPE.FAMILY);
        const clanName = new NameSection(
            { key: "clan", role: "clan name", section: SECTION.FAMILY, shapeField: "familyShape" },
            samePool(families),
            new RejoinedWordsBuilder({ ...data, published: families }, CLAN_SLOT)
        );
        super({
            lineage: rules.lineage,
            sections: [firstName.section, createNicknameSection(data, rules), clanName],
            given: firstName.given,
            kind: { names: "Gnome names", what: "a gnome name" }
        });
    }
}
