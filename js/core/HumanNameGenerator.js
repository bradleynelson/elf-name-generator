import { PeoplesFirstNames, uniqueTexts } from "./PeoplesFirstNames.js?v=4.7.0";
import { GIVEN_KEY } from "./PublishedFirstNames.js?v=4.7.0";
import { generateWithRetries, selectRandom } from "./random.js?v=4.7.0";
import { getFirstNamePartTabs, getPartOptions, LockedNameRolls } from "./nameRolls.js?v=4.7.0";
import { SEX, UNISEX } from "./species.js?v=4.7.0";
import { NAME_TYPE } from "./speciesData.js?v=4.7.0";
import { sourcesInOrder } from "./splitComponents.js?v=4.7.0";
import {
    generateWithPart,
    getOfferedStructureControls,
    givenPartsOf,
    isPhraseLocked,
    NAME_STRUCTURE_CONTROL,
    phraseJointKey,
    phraseWord,
    phraseWordKey,
    publishedNamePart,
    SECTION,
    structurePart
} from "./nameStructure.js?v=4.7.0";

const FAMILY_KEY = "family";
const PARENT_KEY = "parent";
const { OPTIONAL_PART, OPTIONAL_PART_BEFORE_FAMILY } = NAME_STRUCTURE_CONTROL;
const has = (key) => (result) => result.parts.some((p) => p.key === key);
const FAMILY_CONTROL = {
    isOn: has(FAMILY_KEY),
    words: { analytics: "family_name", addLabel: "Add a family name", removeLabel: "Remove the family name" }
};
const PARENT_CONTROL = {
    isOn: has(PARENT_KEY),
    words: { analytics: "parent_name", addLabel: "Add a parent’s name", removeLabel: "Remove the parent’s name" }
};

/**
 * Human names (a NameGenerator, generators.js): a first name and usually a family name, which may come from different
 * peoples of the lineage. The lineage's rules say which comes first and whether a parent can stand between them.
 */
export class HumanNameGenerator {
    /** Whether the published names for this style are few enough that they repeat often. */
    hasSmallPool = (style) => this.firstNames.hasSmallPool(style);

    /** @param {import("./humanLineages.js?v=4.7.0").HumanLineageRules} rules */
    constructor({ names, words, split, sources }, rules) {
        this.rules = rules;
        const ofType = (type) =>
            mergeByText(
                names.filter((n) => n.type === type),
                sources
            );
        const given = ofType(NAME_TYPE.GIVEN);
        this.firstNames = new PeoplesFirstNames({ names: given, split, sources }, rules);
        this.families = ofType(NAME_TYPE.FAMILY).map((n) =>
            publishedNamePart(n, FAMILY_KEY, "family name", SECTION.FAMILY)
        );
        const familyKeys = this.families.length ? [FAMILY_KEY] : [];
        const parentKeys = rules.parentage ? [PARENT_KEY, phraseWordKey(PARENT_KEY)] : [];
        this.rolls = new LockedNameRolls(new Set([...this.firstNames.keys, ...familyKeys, ...parentKeys]), {
            names: "Human names",
            what: "a human name"
        });
        // Sourced: a mother for a daughter and a father for a son (humanLineages.js)
        const parentsOf = (sex) =>
            given
                .filter((n) => n.sex === sex || n.sex === UNISEX)
                .map((n) => publishedNamePart(n, PARENT_KEY, "parent's name", SECTION.PHRASE));
        this.parents = rules.parentage ? { [SEX.FEMALE]: parentsOf(SEX.FEMALE), [SEX.MALE]: parentsOf(SEX.MALE) } : {};
        this.particles = new Map(words.map((word) => [word.text, word]));
        // every name of a family-first lineage has both parts, so nothing is added or taken away
        this.structureControls = {
            ...(rules.isFamilyFirst ? {} : { [OPTIONAL_PART]: FAMILY_CONTROL }),
            ...(rules.parentage ? { [OPTIONAL_PART_BEFORE_FAMILY]: PARENT_CONTROL } : {})
        };
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        return this.rolls.generate(style, locks, (sex) => this._roll(sex, { locks, expanded, random }));
    }

    /** One try at a name, null when its first name is refused. */
    _roll(sex, { locks, expanded, random }) {
        const given = this.firstNames.generate(sex, { locks, expanded, random });
        if (!given) return null;
        const parent = locks[PARENT_KEY] || this._rollParent({ given, sex }, locks, random);
        const takesFamily = locks[FAMILY_KEY] || parent || this._takesFamily(given, random);
        const family = takesFamily ? locks[FAMILY_KEY] || selectRandom(this.families, random) : null;
        const ofFamily = parent ? selectRandom(this.rules.parentage.ofFamily, random) : null;
        return this._assemble({ given, parent, ofFamily, family, sex });
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = humanPartsOf(result);
            if (key === FAMILY_KEY) return this._assemble({ ...sections, family: choice });
            if (key === PARENT_KEY) return this._assemble({ ...sections, parent: choice });
            const given = key === GIVEN_KEY ? [choice] : this.firstNames.generateEdit(sections.given, key, choice);
            return given && this._assemble({ ...sections, given });
        });
    }

    _fittingOptions = getPartOptions;

    optionsFor(result, key, options) {
        return uniqueTexts(this._fittingOptions(result, key, options));
    }

    _firstNameTabs = getFirstNamePartTabs;

    getPartTabs(result, key, locked, options) {
        const parent = humanPartsOf(result).parent?.text;
        return this._firstNameTabs(result, key, locked, options).map((tab) => ({
            ...tab,
            options: tab.options.filter((option) => option.text !== parent)
        }));
    }

    generateKindChange(result, key, choice, { random = Math.random } = {}) {
        const sections = humanPartsOf(result);
        // tried again should a built name match the parent's
        return generateWithRetries(() => {
            const given = this.firstNames.generateOfKind(result.sex, choice, random);
            return given && this._assemble({ ...sections, given });
        });
    }

    getStructureControls = getOfferedStructureControls;

    generateStructureChange(result, control, { locked = new Set(), random = Math.random } = {}) {
        if (!this.structureControls[control]) return null;
        const sections = humanPartsOf(result);
        return control === OPTIONAL_PART
            ? this._changeFamily(sections, locked, random)
            : this._changeParent(sections, locked, random);
    }

    // Chosen: a name with a parent keeps its family name, as the source's form has both
    _changeFamily(sections, locked, random) {
        if (sections.family) {
            return locked.has(FAMILY_KEY) || sections.parent ? null : this._assemble({ ...sections, family: null });
        }
        const family = selectRandom(this.families, random);
        return family && this._assemble({ ...sections, family });
    }

    _changeParent(sections, locked, random) {
        if (sections.parent) {
            return isPhraseLocked(locked, PARENT_KEY)
                ? null
                : this._assemble({ ...sections, parent: null, ofFamily: null });
        }
        const parent = sections.family && selectRandom(this._parentsFor(sections), random);
        const ofFamily = selectRandom(this.rules.parentage.ofFamily, random);
        return parent && this._assemble({ ...sections, parent, ofFamily });
    }

    // a people whose names seldom take a family name gets one at its share; a name other peoples share always does
    _takesFamily(given, random) {
        const { familyShares = {} } = this.rules;
        const shares = this.firstNames.getPeoplesOf(given).map((people) => familyShares[people] ?? 1);
        const share = shares.length ? Math.max(...shares) : 1;
        return share === 1 || random() < share;
    }

    _rollParent({ given, sex }, locks, random) {
        const { parentage } = this.rules;
        const takesParent = locks[phraseWordKey(PARENT_KEY)] || (parentage && random() < parentage.share);
        if (!takesParent) return null;
        return selectRandom(this._parentsFor({ given, sex }), random);
    }

    // never the child's own name; a name saved as unisex has no parents, as no particle fits it
    _parentsFor({ given, sex }) {
        const { text } = this.firstNames.formatFirstName(given);
        return (this.parents[sex] ?? []).filter((parent) => parent.text !== text);
    }

    _candidatesFor(result, key, options) {
        if (key === FAMILY_KEY) return this.families;
        if (key === PARENT_KEY) return this._parentsFor(humanPartsOf(result));
        if (key === GIVEN_KEY) return this.firstNames.getPublishedChoices(result, options);
        return this.firstNames.isBuiltKey(key) ? this.firstNames.getSlotCandidates(result, key) : [];
    }

    _assemble({ given, parent, ofFamily, family, sex }) {
        const { isFamilyFirst, lineage, parentage } = this.rules;
        const { text, fields } = this.firstNames.formatFirstName(given);
        if ((isFamilyFirst && !family) || parent?.text === text) return null;
        // the space takes a number no space inside the first name has
        if (isFamilyFirst) {
            const parts = [family, structurePart(" ", given.length), ...given];
            return { name: `${family.text} ${text}`, sex, subrace: lineage, ...fields, parts };
        }
        const parts = [...given];
        const add = (part) => parts.push(structurePart(" ", parts.length), part);
        const addParticle = (particle, key) => {
            const { meaning, sources } = this.particles.get(particle);
            add(phraseWord(particle, key, { meaning, sources }));
        };
        if (parent) {
            addParticle(parentage.childOf[sex], phraseWordKey(PARENT_KEY));
            add(parent);
            addParticle(ofFamily, phraseJointKey(parts.length + 1));
        }
        if (family) add(family);
        const rest = parts.slice(given.length).map((p) => p.text);
        return { name: [text, ...rest].join(""), sex, subrace: lineage, ...fields, parts };
    }
}

function humanPartsOf(result) {
    const partAt = (key) => result.parts.find((p) => p.key === key) || null;
    const parent = partAt(PARENT_KEY);
    // the particle before the family name follows the parent
    const ofFamily = parent && result.parts.findLast((p) => p.role === "phrase word").text;
    return { given: givenPartsOf(result), parent, ofFamily, family: partAt(FAMILY_KEY), sex: result.sex };
}

/** One entry per text: a name two peoples of the lineage share keeps the books and peoples of both. */
function mergeByText(names, sources) {
    const position = new Map(sources.map((source, index) => [source, index]));
    const byText = new Map();
    for (const name of names) {
        const known = byText.get(name.text);
        byText.set(name.text, known ? mergeNames(known, name, position) : name);
    }
    return [...byText.values()];
}

// a sex only one people records holds; two different ones make the name unisex
const mergeSexes = (a, b) => (a && b && a !== b ? UNISEX : (a ?? b));

const mergeNames = (a, b, sourceOrder) => ({
    ...b,
    ...a,
    sex: mergeSexes(a.sex, b.sex),
    peoples: [...new Set([...a.peoples, ...b.peoples])],
    sources: sourcesInOrder([a, b], sourceOrder)
});
