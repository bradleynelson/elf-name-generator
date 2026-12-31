import { JoinedTableBuilder } from "./JoinedTableBuilder.js?v=4.12.2";
import { createNicknameSection, NICKNAME_AT_END } from "./nicknameSection.js?v=4.12.2";
import { RejoinedWordsBuilder } from "./RejoinedWordsBuilder.js?v=4.12.2";
import { NameSection, samePool, SectionedNames } from "./SectionedNames.js?v=4.12.2";
import { NAME_TYPE } from "./speciesData.js?v=4.12.2";
import { createTableFirstName } from "./tableFirstName.js?v=4.12.2";
import { METHOD, SECTION } from "./nameParts.js?v=4.12.2";

const FAMILY_SLOT = { keyPrefix: "n", section: SECTION.FAMILY, rolePrefix: "family " };
// Chosen: half of built family names rejoin English words, half are in Halfling
const ENGLISH_SHARE = 0.5;

/**
 * Halfling names (a NameGenerator, generators.js). Sourced: "a given name, a family name, and possibly a nickname"
 * (Player's Handbook 5e), so only the nickname can be left out.
 */
export class HalflingNameGenerator extends SectionedNames {
    /** @param {import("./halflingLineages.js?v=4.12.2").HalflingLineageRules} rules */
    constructor(data, rules) {
        const { joining, familyJoining, lengthShares } = rules;
        const firstName = createTableFirstName(data, { joining, lengthShares: lengthShares.first });
        const families = data.names.filter((n) => n.type === NAME_TYPE.FAMILY);
        const inHalfling = new JoinedTableBuilder(firstName.table, FAMILY_SLOT, {
            joining: familyJoining,
            clusters: firstName.clusters,
            lengthShares: lengthShares.family
        });
        const inEnglish = new RejoinedWordsBuilder({ ...data, families }, FAMILY_SLOT);
        const familyName = new NameSection(
            { key: "family", role: "family name", section: SECTION.FAMILY, shapeField: "familyShape" },
            samePool(families),
            new FamilyNameBuilder(inHalfling, inEnglish)
        );
        super({
            lineage: rules.lineage,
            sections: [firstName.section, familyName, createNicknameSection(data, rules, NICKNAME_AT_END)],
            given: firstName.given,
            kind: { names: "Halfling names", what: "a halfling name" }
        });
    }
}

/** A built family name is in Halfling or, with Wild Magic, in English, never half of each (a SectionBuilder). */
class FamilyNameBuilder {
    constructor(halfling, english) {
        this.halfling = halfling;
        this.english = english;
        this.isOwnKey = english.isOwnKey;
    }

    generate(roll) {
        const kept = Object.values(roll.locks).find((part) => this.isOwnKey(part.key ?? ""));
        const drawn = () => (roll.expanded && roll.random() < ENGLISH_SHARE ? this.english : this.halfling);
        return (kept ? this._builderOf(kept) : drawn()).generate(roll);
    }

    generateChange = (parts, ...change) => this._builderOf(parts[0]).generateChange(parts, ...change);

    getCandidates = (parts, ...place) => this._builderOf(parts[0]).getCandidates(parts, ...place);

    getOpenings = (sex, { expanded }) => [
        ...this.halfling.getOpenings(sex),
        ...(expanded ? this.english.getOpenings() : [])
    ];

    _builderOf = (part) => (part.method === METHOD.SPLIT ? this.english : this.halfling);
}
