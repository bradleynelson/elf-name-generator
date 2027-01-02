import { GIVEN_KEY, FirstNames } from "./FirstNames.js?v=4.13.0";
import { selectRandom } from "./random.js?v=4.13.0";
import {
    getFirstNameOpenChoices,
    getFirstNamePartTabs,
    getPartOptions,
    LockedNameRolls
} from "./nameRolls.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import { generateWithPart } from "./nameEditing.js?v=4.13.0";
import { givenPartsOf, publishedNamePart, SECTION, structurePart } from "./nameParts.js?v=4.13.0";

const CLAN_KEY = "clan";

/**
 * Dragonborn names of the Player's Handbook (a NameGenerator, generators.js): the clan name, then a first name. Sourced:
 * the clan name comes first, as a mark of honor (Player's Handbook 5e p33).
 */
export class DragonbornNameGenerator {
    hasSmallPool = (style) => this.firstNames.hasSmallPool(style);

    /** @param {import("./dragonbornLineages.js?v=4.13.0").DragonbornLineageRules} rules */
    constructor({ names, split, sources }, rules) {
        this.rules = rules;
        this.firstNames = new FirstNames({ names, split, sources }, rules);
        this.clans = names.filter((n) => n.type === NAME_TYPE.FAMILY).map(publishedClan);
        this.rolls = new LockedNameRolls(new Set([...this.firstNames.keys, CLAN_KEY]), {
            names: "Dragonborn names",
            what: "a dragonborn name"
        });
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        return this.rolls.generate(style, locks, (sex) => {
            const clan = locks[CLAN_KEY] || selectRandom(this.clans, random);
            const given = this.firstNames.generate(sex, { locks, expanded, random });
            return clan && given && this._assemble({ clan, given, sex });
        });
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = dragonbornPartsOf(result);
            if (key === CLAN_KEY) return this._assemble({ ...sections, clan: choice });
            const given = this.firstNames.generateChange(sections.given, key, choice);
            return given && this._assemble({ ...sections, given });
        });
    }

    optionsFor = getPartOptions;

    getPartTabs = getFirstNamePartTabs;

    getOpenChoices = getFirstNameOpenChoices;

    generateKindChange(result, key, choice, { expanded, random = Math.random } = {}) {
        const given = this.firstNames.generateOfKind(result.sex, choice, { expanded, random });
        return given && this._assemble({ ...dragonbornPartsOf(result), given });
    }

    // Offer no + / -: every dragonborn name has its clan, so there's nothing to add or take away.
    getStructureControls() {
        return [];
    }

    generateStructureChange() {
        return null;
    }

    _candidatesFor(result, key, options) {
        if (key === CLAN_KEY) return this.clans;
        if (key === GIVEN_KEY) return this.firstNames.getPublishedChoices(result, options);
        return this.firstNames.getSlotCandidates(result, key, options);
    }

    _assemble({ clan, given, sex }) {
        const { text, fields } = this.firstNames.formatFirstName(given);
        return {
            name: `${clan.text} ${text}`,
            sex,
            subrace: this.rules.lineage,
            ...fields,
            parts: [clan, structurePart(" ", 1), ...given]
        };
    }
}

const dragonbornPartsOf = (result) => ({
    clan: result.parts[0],
    given: givenPartsOf(result),
    sex: result.sex
});

// Sourced: a meaning Erin M. Evans gave a clan on her blog (Kepeshkmolik, Verthisathurgiesh); other clans have none
const publishedClan = (c) => publishedNamePart(c, CLAN_KEY, "clan name", SECTION.FAMILY);
