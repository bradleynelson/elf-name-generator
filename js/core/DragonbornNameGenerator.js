import { GIVEN_KEY, PublishedFirstNames } from "./PublishedFirstNames.js?v=4.6.1";
import { selectRandom } from "./random.js?v=4.6.1";
import { getPartOptions, LockedNameRolls } from "./nameRolls.js?v=4.6.1";
import { NAME_TYPE } from "./speciesData.js?v=4.6.1";
import {
    generateWithPart,
    givenPartsOf,
    publishedMeanings,
    publishedPart,
    SECTION,
    structurePart
} from "./nameStructure.js?v=4.6.1";

const CLAN_KEY = "clan";

/**
 * Dragonborn names of the Player's Handbook (a NameGenerator, generators.js): the clan name, then a first name. Sourced:
 * the clan name comes first, as a mark of honor (Player's Handbook 5e p33).
 */
export class DragonbornNameGenerator {
    /** Whether the published names for this style are few enough that they repeat often. */
    hasSmallPool = (style) => this.firstNames.hasSmallPool(style);

    /** @param {import("./dragonbornLineages.js?v=4.6.1").DragonbornLineageRules} rules */
    constructor({ names, split, sources }, rules) {
        this.rules = rules;
        this.firstNames = new PublishedFirstNames({ names, split, sources }, rules.spelling);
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
            if (key === GIVEN_KEY) return this._assemble({ ...sections, given: [choice] });
            const built = this.firstNames.generateEdit(sections.given, key, choice);
            return built && this._assemble({ ...sections, given: built });
        });
    }

    optionsFor = getPartOptions;

    getPartTabs(result, key, locked = new Set(), options = {}) {
        return this.firstNames.getTabs(result, key, locked, { ...options, own: () => this.optionsFor(result, key) });
    }

    generateKindChange(result, key, choice, { random = Math.random } = {}) {
        const given = this.firstNames.generateOfKind(result.sex, choice, random);
        return given && this._assemble({ ...dragonbornPartsOf(result), given });
    }

    // every dragonborn name has its clan, so nothing is added or taken away
    getStructureControls() {
        return [];
    }

    generateStructureChange() {
        return null;
    }

    _candidatesFor(result, key) {
        if (key === CLAN_KEY) return this.clans;
        if (key === GIVEN_KEY) return this.firstNames.getPublishedParts(result.sex);
        return this.firstNames.isBuiltKey(key) ? this.firstNames.getSlotCandidates(result, key) : [];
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
    clan: result.parts.find((p) => p.key === CLAN_KEY),
    given: givenPartsOf(result),
    sex: result.sex
});

// Sourced: a meaning Erin M. Evans gave a clan on her blog (Kepeshkmolik, Verthisathurgiesh); other clans have none
const publishedClan = (c) => ({
    ...publishedPart(c, CLAN_KEY, "clan name", SECTION.FAMILY),
    form: c.form,
    ...publishedMeanings(c)
});
