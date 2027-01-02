import { generateWithRetries, selectRandom } from "./random.js?v=4.13.0";
import { createPublishedLookup, getPartOptions, LockedNameRolls } from "./nameRolls.js?v=4.13.0";
import {
    generateWithPart,
    getKindTabs,
    getAvailableControls,
    NAME_STRUCTURE_CONTROL,
    PART_KIND
} from "./nameEditing.js?v=4.13.0";
import { formatSectionText, isStructurePart, joinSections, KIND, publishedNamePart } from "./nameParts.js?v=4.13.0";

// Chosen: half of each name's rolls build it, as for every other species' first names
const BUILT_SHARE = 0.5;
const { OPTIONAL_PART } = NAME_STRUCTURE_CONTROL;

/**
 * A name made of whole names in a fixed order (first name, nickname, clan name), each a NameSection: everything a
 * NameGenerator (generators.js) does except choosing the sections.
 */
export class SectionedNames {
    /**
     * @param {Object} options
     * @param {string} options.lineage
     * @param {NameSection[]} options.sections - in name order, the first name first; at most one of them optional
     * @param {Object[]} options.given - the published first names
     * @param {{ names: string, what: string, sexes?: string[] }} options.kind - as LockedNameRolls takes it
     */
    constructor({ lineage, sections, given, kind }) {
        this.lineage = lineage;
        this.sections = sections;
        this.findPublished = createPublishedLookup(given);
        this.rolls = new LockedNameRolls({ has: (key) => sections.some((section) => section.hasKey(key)) }, kind);
        this.optional = sections.find((section) => section.optional);
    }

    generate({ style, expanded = false, reshape = false, locks = {}, random = Math.random } = {}) {
        const shapes = reshape ? {} : locks;
        return this.rolls.generate(style, locks, (sex) =>
            this._assemble(
                this.sections.map((section) => {
                    const count = shapes[section.place.shapeField]?.length;
                    return section.roll({ sex, locks, expanded, count, random });
                }),
                sex
            )
        );
    }

    generatePartChange(result, key, choice) {
        return generateWithPart(result, key, choice, () =>
            this._changeSection(result, this._sectionOf(key), (section) =>
                section.generateChange(section.partsOf(result), key, choice, result.sex)
            )
        );
    }

    optionsFor = getPartOptions;

    getPartTabs(result, key, locked = new Set(), { expanded = false } = {}) {
        const section = this._sectionOf(key);
        const own = () => this.optionsFor(result, key, { expanded });
        return section.getTabs(result, key, locked, { expanded, own });
    }

    generateKindChange(result, key, choice, { expanded, random = Math.random, locked = new Set() } = {}) {
        return this._changeSection(result, this._sectionOf(key), (section) =>
            section.generateKindChange(result, choice, { expanded, random, locked })
        );
    }

    getOpenChoices(result, key, options) {
        return this._sectionOf(key).getOpenChoices(result, key, options);
    }

    getStructureControls(result, locked = new Set(), options = {}) {
        if (!this.optional) return [];
        const controls = this.optional.optional.kinds.map((kind) => [
            kind.control,
            { isOn: (r) => this._optionalKindIn(r) === kind, words: kind.words }
        ]);
        return getAvailableControls(Object.fromEntries(controls), result, this, locked, options);
    }

    // A name has only one kind at a time: take that away before adding another.
    generateStructureChange(result, control, { locked = new Set(), expanded = false, random = Math.random } = {}) {
        const kind = this.optional?.optional.kinds.find((k) => k.control === control);
        if (!kind) return null;
        const current = this._optionalKindIn(result);
        if (current) {
            const isKept = current !== kind || [...locked].some(this.optional.hasKey);
            return isKept ? null : this._changeSection(result, this.optional, () => []);
        }
        return this._changeSection(result, this.optional, (section) =>
            generateWithRetries(() => {
                const own = section.generate({ sex: result.sex, locks: {}, expanded, random });
                return own && section.kindOf(own) === kind ? own : null;
            })
        );
    }

    _optionalKindIn = (result) => this.optional.kindOf(this.optional.partsOf(result));

    _candidatesFor(result, key, options) {
        const own = this.sections.filter((section) => section.hasKey(key));
        return own.flatMap((section) => section.getCandidates(result, key, options));
    }

    _sectionOf = (key) => this.sections.find((section) => section.hasKey(key));

    _changeSection(result, changed, change) {
        return this._assemble(
            this.sections.map((section) => (section === changed ? change(section) : section.partsOf(result))),
            result.sex
        );
    }

    // Null parts (a refused build) stay null, so the roll is tried again.
    _assemble(sections, sex) {
        if (sections.some((parts) => !parts)) return null;
        const shapes = {};
        sections.forEach((own, index) => {
            const { shapeField } = this.sections[index].place;
            if (shapeField && isBuilt(own)) shapes[shapeField] = shapeOf(own);
        });
        const goesLast = (own, index) => this.sections[index].kindOf(own)?.control === OPTIONAL_PART;
        const { name, parts } = joinSections([
            ...sections.filter((own, index) => !goesLast(own, index)),
            ...sections.filter(goesLast)
        ]);
        return {
            name,
            sex,
            subrace: this.lineage,
            ...shapes,
            ...(isBuilt(sections[0]) ? this.findPublished(formatSectionText(sections[0])) : {}),
            parts
        };
    }
}

const isBuilt = ([first]) => Boolean(first) && first.kind !== KIND.WHOLE;
const shapeOf = (parts) => parts.filter((part) => part.kind !== KIND.JOINT).map((part) => part.kind);

/**
 * Builds a name from components. A method returns null when the draw breaks a rule: try again.
 * @typedef {Object} SectionBuilder
 * @property {boolean} [needsWildMagic] - true: no book gives its components, so only Wild Magic draws them
 * @property {function(string): boolean} isOwnKey
 * @property {function({ sex: string, locks: Object, expanded: boolean, count?: number, random: function(): number }):
 *   (Part[]|null)} generate - `expanded`: Wild Magic is on; `count`: the number of components to keep to
 * @property {function(Part[], string, Part, string): (Part[]|null)} generateChange - the parts, the changed part's key,
 *   what replaces it, and the sex
 * @property {function(Part[], string, { sex: string, expanded: boolean }): Part[]} getCandidates - the parts and the
 *   changed part's key
 * @property {function(string, { expanded: boolean }): Part[]} getOpenings - the first components a name of that sex can
 *   start with
 * @property {function(Part[], string, { sex: string, locked: Set<string> }): Part[]} [getOpenChoices] - as a
 *   NameGenerator's; only a builder of names with more than two components needs it
 * @property {function(Part[], string, Part, { sex: string, locked: Set<string>, random: function(): number }):
 *   (Part[]|null)} [generateFrom] - goes with getOpenChoices: the parts with one of them at that key
 */

/**
 * What an optional name can be, each with its own + and - (a nickname, or an epithet at the end).
 * @typedef {Object} OptionalKind
 * @property {string} control - its NAME_STRUCTURE_CONTROL, which also says where it goes in the name
 * @property {import("./nameEditing.js?v=4.13.0").StructureWords} words
 * @property {string} role
 * @property {function(string): boolean} fits - whether a name that starts with this text is of this kind
 */

/** One name of several: whole as published, or built. */
export class NameSection {
    /**
     * @param {{ key: string, role?: string, section: string, shapeField?: string }} place - a published name's key, role
     *   (an optional name's kind gives its own) and section, and the result's field for a built name's shape
     * @param {{ getNames: Function, getChoices: Function }} pools - the published names, as FirstNamePools gives them
     * @param {SectionBuilder} [builder] - without one, only published names
     * @param {{ share: number, kinds: OptionalKind[] }} [optional] - for a name not everyone has: how often a roll
     *   gives it, and what it can be
     */
    constructor(place, pools, builder, optional) {
        this.place = place;
        this.pools = pools;
        this.builder = builder;
        this.optional = optional;
    }

    /** Whether a roll may build this name, with Wild Magic on or off. */
    mayBuild = (expanded) => Boolean(this.builder) && (expanded || !this.builder.needsWildMagic);

    /** The kind of an optional name's parts; undefined for a name without one, or a section everyone has. */
    kindOf = ([first]) => first && this.optional?.kinds.find((kind) => kind.fits(first.text));

    hasKey = (key) => key === this.place.key || this._isBuilderKey(key);

    partsOf = (result) => result.parts.filter((p) => p.section === this.place.section && !isStructurePart(p));

    roll(options) {
        const { locks, random } = options;
        const isLeftOut = this.optional && !Object.keys(locks).some(this.hasKey) && random() >= this.optional.share;
        return isLeftOut ? [] : this.generate(options);
    }

    /** Null when the roll must be tried again. */
    generate({ sex, locks, expanded, count, random }) {
        const whole = locks[this.place.key];
        if (whole) return [whole];
        const keepsComponent = Object.keys(locks).some(this._isBuilderKey);
        if (keepsComponent) return this.builder.generate({ sex, locks, expanded, count, random });
        if (this.mayBuild(expanded) && random() < BUILT_SHARE)
            return this.builder.generate({ sex, locks, expanded, random });
        const published = selectRandom(this.pools.getNames(sex, { expanded }), random);
        return published && [this._publishedPart(published)];
    }

    generateChange = (parts, key, choice, sex) =>
        key === this.place.key ? [choice] : this.builder.generateChange(parts, key, choice, sex);

    generateKindChange(result, choice, { expanded, random, locked }) {
        const parts = this.partsOf(result);
        const { sex } = result;
        if (!isBuilt(parts)) return this.generateOfKind(sex, choice, { expanded, random });
        if (this._isBuilderKey(choice.key) && this.builder.generateFrom)
            return this.builder.generateFrom(parts, choice.key, choice, { sex, locked, random });
        return this.generateOfKind(sex, choice, { expanded, random, count: shapeOf(parts).length });
    }

    generateOfKind(sex, choice, { expanded, random, count }) {
        if (choice.key === this.place.key) return [choice];
        const locks = { [choice.key]: choice };
        return generateWithRetries(() => this.builder.generate({ sex, locks, expanded, count, random }));
    }

    getOpenChoices(result, key, { expanded, locked }) {
        const { sex } = result;
        const choices = this.builder.getOpenChoices
            ? this.builder.getOpenChoices(this.partsOf(result), key, { sex, locked })
            : this.builder.getOpenings(sex, { expanded });
        return this._sameKind(result, choices);
    }

    getCandidates(result, key, options) {
        if (key !== this.place.key) {
            const { expanded } = options;
            return this.builder.getCandidates(this.partsOf(result), key, { sex: result.sex, expanded });
        }
        return this._sameKind(result, this.pools.getChoices(result, key, options).map(this._publishedPart));
    }

    getTabs(result, key, locked, { expanded, own }) {
        const { sex } = result;
        const unlessLocked = (list) => () => ([...locked].some(this.hasKey) ? [] : list);
        if (this._isBuilderKey(key)) {
            const published = this.pools.getNames(sex, { expanded }).map(this._publishedPart);
            return getKindTabs(PART_KIND.CONSTRUCTED, own(), unlessLocked(this._sameKind(result, published)));
        }
        const openings = this.mayBuild(expanded)
            ? this._sameKind(result, this.builder.getOpenings(sex, { expanded }))
            : [];
        return openings.length ? getKindTabs(PART_KIND.PUBLISHED, own(), unlessLocked(openings)) : [];
    }

    _isBuilderKey = (key) => Boolean(this.builder?.isOwnKey(key));

    // Each kind has its own place and button, so a picker never swaps one for another.
    _sameKind(result, choices) {
        const kind = this.kindOf(this.partsOf(result));
        return choices.filter((choice) => this.kindOf([choice]) === kind);
    }

    _publishedPart = (name) =>
        publishedNamePart(name, this.place.key, this.kindOf([name])?.role ?? this.place.role, this.place.section);
}

/** The pools of names that suit every sex, but for one whose own words name a sex. */
export function samePool(names) {
    const getNames = (sex) => names.filter((name) => !name.sex || name.sex === sex);
    return { getNames, getChoices: ({ sex }) => getNames(sex) };
}

/** Nicknames as names: an epithet with no form of its own is printed in English. */
export const nicknamePool = (words) =>
    samePool(words.filter((w) => w.use === "epithet").map((w) => ({ form: "common", ...w })));
