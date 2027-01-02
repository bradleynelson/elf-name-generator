import { GIVEN_KEY, FirstNames } from "./FirstNames.js?v=4.13.0";
import {
    getFirstNameOpenChoices,
    getFirstNamePartTabs,
    getPartOptions,
    LockedNameRolls
} from "./nameRolls.js?v=4.13.0";
import { SEX } from "./species.js?v=4.13.0";
import { generateWithPart } from "./nameEditing.js?v=4.13.0";
import { givenPartsOf } from "./nameParts.js?v=4.13.0";

/**
 * Tiefling names (a NameGenerator, generators.js): one name, Infernal or a virtue. Chosen: no family name, following
 * the single names the Player's Handbook (5e p38) lists; it doesn't say tieflings never have one.
 */
export class TieflingNameGenerator {
    /** @param {import("./tieflingLineages.js?v=4.13.0").TieflingLineageRules} rules */
    constructor({ names, split, sources }, rules) {
        this.rules = rules;
        const given = rules.sexes.includes(SEX.UNISEX) ? names.map((n) => ({ ...n, sex: SEX.UNISEX })) : names;
        this.firstNames = new FirstNames({ names: given, split, sources }, rules);
        this.rolls = new LockedNameRolls(this.firstNames.keys, {
            names: "Tiefling names",
            what: "a tiefling name",
            sexes: rules.sexes
        });
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        const roll = { locks, expanded: this._builds(expanded), random };
        return this.rolls.generate(style, locks, (sex) => this._assemble(this.firstNames.generate(sex, roll), sex));
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () =>
            this._assemble(this.firstNames.generateChange(givenPartsOf(result), key, choice), result.sex)
        );
    }

    optionsFor = getPartOptions;

    getOpenChoices = getFirstNameOpenChoices;

    _firstNameTabs = getFirstNamePartTabs;

    getPartTabs(result, key, locked = new Set(), options = {}) {
        return this._firstNameTabs(result, key, locked, { ...options, expanded: this._builds(options.expanded) });
    }

    generateKindChange(result, key, choice, { expanded, random = Math.random } = {}) {
        return this._assemble(this.firstNames.generateOfKind(result.sex, choice, { expanded, random }), result.sex);
    }

    // Offer no + / -: these are single names, so there's nothing to add or take away.
    getStructureControls() {
        return [];
    }

    generateStructureChange() {
        return null;
    }

    _builds = (expanded) => Boolean(expanded) && this.rules.buildsNames;

    _candidatesFor(result, key, options) {
        return key === GIVEN_KEY
            ? this.firstNames.getPublishedChoices(result, options)
            : this.firstNames.getSlotCandidates(result, key, options);
    }

    // Null parts (a refused build) stay null, so the roll is tried again.
    _assemble(parts, sex) {
        if (!parts) return null;
        const { text, fields } = this.firstNames.formatFirstName(parts);
        return { name: text, sex, subrace: this.rules.lineage, ...fields, parts };
    }
}
