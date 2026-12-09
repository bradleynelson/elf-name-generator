import {
    createFirstNameCompleter,
    generateBuiltName,
    generateFirstNameOfKind,
    getFirstNameTabs
} from "./builtNames.js?v=4.5.0";
import { generateEditedName } from "./joiningLetters.js?v=4.5.0";
import { RecentNames, selectRandom, selectWeighted } from "./random.js?v=4.5.0";
import { createPublishedLookup, generateName, getPartOptions, isSmallPool } from "./nameRolls.js?v=4.5.0";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.5.0";
import { SplitComponents } from "./splitComponents.js?v=4.5.0";
import { SEX, SEX_BY_STYLE, UNISEX } from "./species.js?v=4.5.0";
import { NAME_TYPE } from "./speciesData.js?v=4.5.0";
import {
    formatSectionText,
    generateWithPart,
    getOfferedStructureControls,
    GIVEN_SLOT,
    KIND,
    METHOD,
    NAME_STRUCTURE_CONTROL,
    publishedPart,
    SECTION,
    slotKey,
    slotPart,
    structurePart
} from "./nameStructure.js?v=4.5.0";

const GIVEN_KEY = "given";
const SLOTS = "g";
// Chosen: no book gives orcs a name table, so a built name joins an opening and an ending of published orc names
const BUILT_SHAPE = [KIND.PREFIX, KIND.SUFFIX];
const BUILT_KEYS = BUILT_SHAPE.map((_, index) => slotKey(SLOTS, index));
const BUILT_SECTION = { ...GIVEN_SLOT, keyPrefix: SLOTS };
// Chosen: no source gives orcs joining letters, so components join only where their consonants meet inside a published name
const JOINING_LETTERS = [];
// Chosen: with Wild Magic, half of rolls build a first name, as for dwarves
const BUILT_NAME_SHARE = 0.5;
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
const PART_KEYS = new Set([GIVEN_KEY, ...BUILT_KEYS, ...SECOND_KINDS]);

/**
 * Orc names (a NameGenerator, generators.js): one first name and at most one second name, a surname or an epithet.
 */
export class OrcNameGenerator {
    /** @param {import("./orcLineages.js?v=4.5.0").OrcLineageRules} rules */
    constructor({ names, words, split, sources }, rules) {
        this.rules = rules;
        this.given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        this.pools = givenPools(this.given);
        this.findPublished = createPublishedLookup(this.given);
        // the female names Wild Magic can derive, each from a published male name, within the spelling limits; a name
        // the books print is not among them, so it stays published
        this.derived = this.given
            .filter(isDerivable)
            .map(deriveFemale)
            .filter((part) => validateBuiltName([part], rules.spelling, keepsEveryLength))
            .filter((part) => !this.findPublished(part.text).published);
        this.secondNames = secondPools({
            surname: names.filter((n) => n.type === NAME_TYPE.FAMILY),
            epithet: words.filter((w) => w.use === "epithet")
        });
        this.split = new SplitComponents(split.given, { names: this.given, sources });
        this.joinRules = {
            letters: JOINING_LETTERS,
            clusters: this.split.clusters,
            keyPrefix: SLOTS,
            section: SECTION.GIVEN
        };
        this.structureControls = STRUCTURE_CONTROLS;
        this.recent = new RecentNames();
    }

    /** Whether the published names for this style are few enough that they repeat often. */
    hasSmallPool(style) {
        return isSmallPool(this.pools[SEX_BY_STYLE[style]]);
    }

    generate({ style, expanded = false, locks = {}, random = Math.random } = {}) {
        const sex = SEX_BY_STYLE[style];
        const unknown = Object.values(locks).find((part) => part.key && !PART_KEYS.has(part.key));
        if (unknown) throw new Error("Orc names have no such part. Unlock it.");
        return generateName(
            () => {
                const given = this._rollGiven(sex, locks, expanded, random);
                const second = SECOND_KINDS.map((kind) => locks[kind]).find(Boolean) || this._rollSecond(sex, random);
                return given && this._assemble({ given, second, sex });
            },
            this.recent,
            "an orc name"
        );
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () => {
            const sections = orcPartsOf(result);
            if (key === GIVEN_KEY) return this._assemble({ ...sections, given: [choice] });
            if (BUILT_KEYS.includes(key)) {
                const built = generateEditedName(sections.given, key, choice, this.joinRules, this.rules.spelling);
                return built && this._assemble({ ...sections, given: built });
            }
            return this._assemble({ ...sections, second: choice });
        });
    }

    optionsFor = getPartOptions;

    getPartTabs(result, key, locked = new Set(), options = {}) {
        return SECOND_KINDS.includes(key)
            ? this._secondNameTabs(result, key, locked)
            : this._firstNameTabs(result, key, locked, options);
    }

    // a second name and a first name of the other kind fill the part's place; the other parts stay
    generateKindChange(result, key, choice, { random = Math.random } = {}) {
        if (SECOND_KINDS.includes(key)) return this.generatePartChange(result, key, choice);
        const draw = (locks) => this._build(result.sex, locks, random, keepsEveryLength);
        const given = generateFirstNameOfKind(choice, GIVEN_KEY, { draw, complete: this._completer(result.sex) });
        return given && this._assemble({ ...orcPartsOf(result), given });
    }

    // with Wild Magic a first name is published or built; the other kind offers nothing when switching drops a lock
    _firstNameTabs(result, key, locked, options) {
        if (!options.expanded || !this.split.isAvailable) return [];
        return getFirstNameTabs(
            { key, locked, wholeKey: GIVEN_KEY, builtKeys: BUILT_KEYS },
            {
                own: () => this.optionsFor(result, key),
                published: () => this.pools[result.sex].map(publishedGiven),
                openings: () => this._openings(result.sex),
                complete: this._completer(result.sex)
            }
        );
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

    _rollGiven(sex, locks, expanded, random) {
        if (locks[GIVEN_KEY]) return [locks[GIVEN_KEY]];
        const keepsSlot = BUILT_KEYS.some((key) => locks[key]);
        // a refused build (null) has the whole roll tried again, as every generator does
        if (keepsSlot || (expanded && random() < BUILT_NAME_SHARE)) {
            const isDerived = !keepsSlot && sex === SEX.FEMALE && random() < DERIVED_SHARE;
            return isDerived ? this._derive(random) : this._build(sex, locks, random);
        }
        const pool = this.pools[sex];
        return pool.length ? [publishedGiven(selectRandom(pool, random))] : null;
    }

    _rollSecond(sex, random) {
        const choices = [
            { entries: [], weight: NO_SECOND_WEIGHT },
            ...SECOND_KINDS.map((kind) => ({ entries: this.secondNames[sex][kind], weight: SECOND_WEIGHT }))
        ].filter((choice) => choice.weight === NO_SECOND_WEIGHT || choice.entries.length);
        const { entries } = selectWeighted(choices, (choice) => choice.weight, random);
        return entries.length ? selectRandom(entries, random) : null;
    }

    _build(sex, locks, random, keepsLength = keepsLengthOnRoll(this.rules.spelling, random)) {
        const built = generateBuiltName(
            {
                shape: BUILT_SHAPE,
                locks,
                section: BUILT_SECTION,
                splitsFor: (slot) => this._splitFor(slot, sex),
                hasTable: () => false,
                joinRules: this.joinRules,
                spell: (parts) => validateBuiltName(parts, this.rules.spelling, keepsLength)
            },
            random
        );
        return built && built.parts;
    }

    // a part change builds from every split component for a free slot, and keeps every length
    _completer(sex) {
        return createFirstNameCompleter({
            shape: BUILT_SHAPE,
            section: BUILT_SECTION,
            candidatesFor: ({ key, slot }) => this._slotParts(key, slot, sex),
            joinRules: this.joinRules,
            spelling: this.rules.spelling
        });
    }

    // a long derived name is kept at the roll's chance, as a built one is; a refused one has the whole roll tried again
    _derive(random) {
        if (!this.derived.length) return null;
        const part = selectRandom(this.derived, random);
        return keepsLengthOnRoll(this.rules.spelling, random)(part.text) ? [part] : null;
    }

    _slotParts(key, slot, sex) {
        return this._splitFor(slot, sex).map((c) => slotPart(c, key, slot, GIVEN_SLOT));
    }

    _openings(sex) {
        return this._slotParts(BUILT_KEYS[0], KIND.PREFIX, sex);
    }

    _splitFor(slot, sex) {
        return this.split.hasComponentsFor(slot, sex) ? this.split.componentsFor(slot, sex) : [];
    }

    _candidatesFor(result, key) {
        const part = result.parts.find((p) => p.key === key);
        if (key === GIVEN_KEY) {
            const published = this.pools[result.sex].map(publishedGiven);
            return part?.method === METHOD.DERIVED ? [...published, ...this.derived] : published;
        }
        if (SECOND_KINDS.includes(key)) return this.secondNames[result.sex][key];
        if (!BUILT_KEYS.includes(key)) return [];
        return this._slotParts(key, part.kind, result.sex);
    }

    _assemble({ given, second, sex }) {
        const parts = second ? [...given, structurePart(" ", given.length), second] : [...given];
        const givenText = formatSectionText(given);
        const isPublished = given[0].method === METHOD.PUBLISHED;
        const isSplit = BUILT_KEYS.includes(given[0].key);
        return {
            name: second ? `${givenText} ${second.text}` : givenText,
            sex,
            subrace: this.rules.lineage,
            ...(isSplit ? { shape: BUILT_SHAPE } : {}),
            parts,
            ...(isPublished ? {} : this.findPublished(givenText))
        };
    }
}

// Chosen: a female or male name draws names recorded with that sex or with both; a unisex name draws the names printed
// with no sex, or with both
const givenPools = (given) => ({
    [SEX.FEMALE]: given.filter((n) => n.sex === SEX.FEMALE || n.sex === UNISEX),
    [SEX.MALE]: given.filter((n) => n.sex === SEX.MALE || n.sex === UNISEX),
    [SEX.NEUTRAL]: given.filter((n) => !n.sex || n.sex === UNISEX)
});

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
    const given = result.parts.filter((p) => p.section === SECTION.GIVEN && p.role !== "space");
    const second = result.parts.find((p) => SECOND_KINDS.includes(p.key)) || null;
    return { given, second, sex: result.sex };
}

const publishedGiven = (n) => ({ ...publishedPart(n, GIVEN_KEY, "first name", SECTION.GIVEN), form: n.form });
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
