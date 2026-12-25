import { GIVEN_KEY, PublishedFirstNames } from "./PublishedFirstNames.js?v=4.7.0";
import { selectRandom, selectWeighted } from "./random.js?v=4.7.0";
import { getFirstNamePartTabs, getPartOptions, LockedNameRolls } from "./nameRolls.js?v=4.7.0";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.7.0";
import { SEX, UNISEX } from "./species.js?v=4.7.0";
import { NAME_TYPE } from "./speciesData.js?v=4.7.0";
import {
    generateWithPart,
    getOfferedStructureControls,
    givenPartsOf,
    KIND,
    METHOD,
    NAME_STRUCTURE_CONTROL,
    publishedPart,
    SECTION,
    structurePart
} from "./nameStructure.js?v=4.7.0";

// Chosen: half of built female names are derived from a published male name, the rest join split components
const DERIVED_SHARE = 0.5;
// Inferred: 28 of the 30 male and female pairs Sons of Gruumsh p14 prints follow the male name's ending (one book,
// the rule unstated); the last entry, any other ending, adds -a
const FEMALE_ENDINGS = [
    ["g", "gwa"],
    ["th", "thora"],
    ["or", "orda"],
    ["ar", "arna"],
    ["ok", "ix"],
    ["ûk", "il"],
    ["", "a"]
];
const FEMALE_ENDING_BASIS = "Sons of Gruumsh (3.5e)";

// Sourced kinds: surnames (FRCS 3e p12) and epithets given by tribe mates (Volo's Guide to Monsters p89). Chosen: the
// tab words, and an epithet sits in the phrase section as a dwarf's personal qualifier does.
const SECOND_NAMES = {
    surname: { role: "surname", tab: "Surname", section: SECTION.FAMILY },
    epithet: { role: "epithet", tab: "Epithet", section: SECTION.PHRASE }
};
const SECOND_KINDS = Object.keys(SECOND_NAMES);
// Chosen: orcs use proper names only when they must (FRCS 2e p26), so half of rolls carry no second name; reconsider if
// names feel bare or cluttered
const NO_SECOND_WEIGHT = 2;
const SECOND_WEIGHT = 1;
const STRUCTURE_CONTROLS = {
    [NAME_STRUCTURE_CONTROL.OPTIONAL_PART]: {
        isOn: (r) => r.parts.some((p) => SECOND_KINDS.includes(p.key)),
        words: {
            analytics: "second_name",
            addLabel: "Add a surname or epithet",
            removeLabel: "Remove the surname or epithet"
        }
    }
};

/**
 * Orc names (a NameGenerator, generators.js): one first name and at most one second name, a surname or an epithet.
 */
export class OrcNameGenerator {
    /** Whether the published names for this style are few enough that they repeat often. */
    hasSmallPool = (style) => this.firstNames.hasSmallPool(style);

    /** @param {import("./orcLineages.js?v=4.7.0").OrcLineageRules} rules */
    constructor({ names, words, split, sources }, rules) {
        this.rules = rules;
        this.firstNames = new PublishedFirstNames({ names, split, sources }, rules.spelling);
        // the female names Wild Magic can derive, each from a published male name, within the spelling limits; a name
        // the books print is not among them, so it stays published
        this.derived = this.firstNames.given
            .filter(isDerivable)
            .map(deriveFemale)
            .filter((part) => validateBuiltName([part], rules.spelling, keepsEveryLength))
            .filter((part) => !this.firstNames.findPublished(part.text).published);
        this.secondNames = secondPools({
            surname: names.filter((n) => n.type === NAME_TYPE.FAMILY),
            epithet: words.filter((w) => w.use === "epithet")
        });
        this.structureControls = STRUCTURE_CONTROLS;
        this.rolls = new LockedNameRolls(new Set([...this.firstNames.keys, ...SECOND_KINDS]), {
            names: "Orc names",
            what: "an orc name"
        });
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        return this.rolls.generate(style, locks, (sex) => {
            // a refused build (null) has the whole roll tried again, as every generator does
            const given = this.firstNames.generate(sex, { locks, expanded, random, instead: this._deriveInstead });
            const second = SECOND_KINDS.map((kind) => locks[kind]).find(Boolean) || this._rollSecond(sex, random);
            return given && this._assemble({ given, second, sex });
        });
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = orcPartsOf(result);
            if (key === GIVEN_KEY) return this._assemble({ ...sections, given: [choice] });
            if (this.firstNames.isBuiltKey(key)) {
                const built = this.firstNames.generateEdit(sections.given, key, choice);
                return built && this._assemble({ ...sections, given: built });
            }
            return this._assemble({ ...sections, second: choice });
        });
    }

    optionsFor = getPartOptions;

    _firstNameTabs = getFirstNamePartTabs;

    getPartTabs(result, key, locked = new Set(), options = {}) {
        return SECOND_KINDS.includes(key)
            ? this._secondNameTabs(result, key, locked)
            : this._firstNameTabs(result, key, locked, options);
    }

    // a second name and a first name of the other kind fill the part's place; the other parts stay
    generateKindChange(result, key, choice, { random = Math.random } = {}) {
        if (SECOND_KINDS.includes(key)) return this.generatePartChange(result, key, choice);
        const given = this.firstNames.generateOfKind(result.sex, choice, random);
        return given && this._assemble({ ...orcPartsOf(result), given });
    }

    // the second name's tabs are its kinds that have records; a locked part keeps its own
    _secondNameTabs(result, key, locked) {
        const pools = this.secondNames[result.sex];
        const kinds = SECOND_KINDS.filter((kind) => kind === key || pools[kind].length);
        if (kinds.length < 2) return [];
        return kinds.map((kind) => {
            const tab = { kind, label: SECOND_NAMES[kind].tab };
            if (kind === key) return { ...tab, options: this.optionsFor(result, key), isCurrent: true };
            return { ...tab, options: locked.has(key) ? [] : pools[kind] };
        });
    }

    getStructureControls = getOfferedStructureControls;

    // takes the second name away (unless it is locked), or adds a surname or an epithet
    generateStructureChange(result, control, { locked = new Set(), random = Math.random } = {}) {
        if (!STRUCTURE_CONTROLS[control]) return null;
        const sections = orcPartsOf(result);
        if (sections.second)
            return locked.has(sections.second.key) ? null : this._assemble({ ...sections, second: null });
        const pools = this.secondNames[sections.sex];
        const kinds = SECOND_KINDS.filter((kind) => pools[kind].length);
        if (!kinds.length) return null;
        const kind = selectRandom(kinds, random);
        return this._assemble({ ...sections, second: selectRandom(pools[kind], random) });
    }

    // in place of a free built female name, at the derived share; undefined builds one
    _deriveInstead = (sex, random) =>
        sex === SEX.FEMALE && random() < DERIVED_SHARE ? this._derive(random) : undefined;

    _rollSecond(sex, random) {
        const choices = [
            { entries: [], weight: NO_SECOND_WEIGHT },
            ...SECOND_KINDS.map((kind) => ({ entries: this.secondNames[sex][kind], weight: SECOND_WEIGHT }))
        ].filter((choice) => choice.weight === NO_SECOND_WEIGHT || choice.entries.length);
        const { entries } = selectWeighted(choices, (choice) => choice.weight, random);
        return entries.length ? selectRandom(entries, random) : null;
    }

    // a long derived name is kept at the roll's chance, as a built one is; a refused one has the whole roll tried again
    _derive(random) {
        if (!this.derived.length) return null;
        const part = selectRandom(this.derived, random);
        return keepsLengthOnRoll(this.rules.spelling, random)(part.text) ? [part] : null;
    }

    _candidatesFor(result, key, options) {
        const part = result.parts.find((p) => p.key === key);
        if (key === GIVEN_KEY) {
            const published = this.firstNames.getPublishedChoices(result, options);
            return part?.method === METHOD.DERIVED ? [...published, ...this.derived] : published;
        }
        if (SECOND_KINDS.includes(key)) return this.secondNames[result.sex][key];
        if (!this.firstNames.isBuiltKey(key)) return [];
        return this.firstNames.getSlotCandidates(result, key);
    }

    _assemble({ given, second, sex }) {
        const parts = second ? [...given, structurePart(" ", given.length), second] : [...given];
        const { text, fields } = this.firstNames.formatFirstName(given);
        return {
            name: second ? `${text} ${second.text}` : text,
            sex,
            subrace: this.rules.lineage,
            ...fields,
            parts
        };
    }
}

// Chosen: a second name with no sex suits any name; one whose words name a sex ("the Boy Who Speaks to Lightning")
// suits only names of that sex, and so never a unisex one
const secondPools = (entriesByKind) =>
    Object.fromEntries(
        [SEX.FEMALE, SEX.MALE, SEX.NEUTRAL].map((sex) => [
            sex,
            Object.fromEntries(
                SECOND_KINDS.map((kind) => [
                    kind,
                    entriesByKind[kind]
                        .filter((e) => !e.sex || e.sex === sex || e.sex === UNISEX)
                        .map((e) => secondPart(e, kind))
                ])
            )
        ])
    );

function orcPartsOf(result) {
    const second = result.parts.find((p) => SECOND_KINDS.includes(p.key)) || null;
    return { given: givenPartsOf(result), second, sex: result.sex };
}

// an epithet with no form of its own is printed in English ("the Brutal")
const secondPart = (entry, kind) => ({
    ...publishedPart(entry, kind, SECOND_NAMES[kind].role, SECOND_NAMES[kind].section),
    form: entry.form || "common"
});
// Chosen: a female name is derived only from an Orcish-form male name (an English one, Graytooth,
// would gain an Orcish ending) that does not end in -a (no pair in the book does, so the rule says nothing for one)
const isDerivable = (n) => n.sex === SEX.MALE && n.form !== "common" && !n.text.endsWith("a");

// one whole part, so it locks and is picked whole; it carries the published male name it was made from
function deriveFemale(male) {
    const [ending, femaleEnding] = FEMALE_ENDINGS.find(([end]) => male.text.endsWith(end));
    const text = male.text.slice(0, male.text.length - ending.length) + femaleEnding;
    return derivedGiven(male, text, ending ? `-${ending} becomes -${femaleEnding}` : `-${femaleEnding} added`);
}

const derivedGiven = (male, text, rule) => ({
    key: GIVEN_KEY,
    role: "first name",
    text,
    method: METHOD.DERIVED,
    from: male.text,
    rule,
    basis: FEMALE_ENDING_BASIS,
    sources: male.sources,
    section: SECTION.GIVEN,
    kind: KIND.WHOLE,
    form: male.form
});
