import {
    createFirstNameCompleter,
    generateBuiltName,
    generateFirstNameOfKind,
    filterOpenings,
    getFirstNameTabs,
    keepsLengthUnderLocks
} from "./builtNames.js?v=4.13.0";
import { generateEditedName } from "./joiningLetters.js?v=4.13.0";
import { FirstNameTable } from "./nameTables.js?v=4.13.0";
import { selectWeighted } from "./random.js?v=4.13.0";
import { FirstNamePools } from "./FirstNamePools.js?v=4.13.0";
import { createPublishedLookup, isSmallPool } from "./nameRolls.js?v=4.13.0";
import { keepsEveryLength, validateBuiltName } from "./spelling.js?v=4.13.0";
import { cutIntoWords, SplitComponents } from "./splitComponents.js?v=4.13.0";
import { SEX_BY_STYLE } from "./species.js?v=4.13.0";
import { NAME_TYPE } from "./speciesData.js?v=4.13.0";
import {
    formatSectionText,
    getComponentKeys,
    GIVEN_SLOT,
    KIND,
    METHOD,
    publishedNamePart,
    SECTION
} from "./nameParts.js?v=4.13.0";

export const GIVEN_KEY = "given";
const SLOTS = "g";
const JOINED = { shape: [KIND.PREFIX, KIND.SUFFIX], place: GIVEN_SLOT };
const WORD_PAIR = {
    shape: [KIND.PREFIX, " ", KIND.SUFFIX],
    place: { ...GIVEN_SLOT, roles: { [KIND.PREFIX]: "first word", [KIND.SUFFIX]: "second word" } }
};
// Chosen: half of rolls build a first name, from the printed table or, with Wild Magic, from split components too
const BUILT_NAME_SHARE = 0.5;

/**
 * A lineage's first names: published, or built from its name table (if it has one) and, with Wild Magic, from openings
 * and endings of published names. A generator keeps a first name's parts under the keys this class gives them.
 */
export class FirstNames {
    /**
     * @param {{ names: Object[], split: Object, sources: Object[] }} data - a species' data as a rule set reads it
     * @param {{ spelling?: import("./spelling.js?v=4.13.0").SpellingRules, pairsWords?: boolean, table?: FirstNameTable,
     *   joiningLetters?: { letters: string[], basis: string }, weightOf?: function(Object): number }} [rules] -
     *   `spelling`: a built name's limits; `pairsWords`: a built name is two whole words of published names;
     *   `joiningLetters`: letters an awkward join may take (without them, only clean joins); `weightOf`: how likely a
     *   published name is to be drawn
     */
    constructor(
        { names, split, sources },
        { spelling = {}, pairsWords = false, table = new FirstNameTable(), joiningLetters, weightOf = () => 1 } = {}
    ) {
        const given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        this.given = given;
        this.spelling = spelling;
        this.table = table;
        this.weightOf = weightOf;
        this.pools = new FirstNamePools(given);
        this.openings = new Map();
        this.findPublished = createPublishedLookup(given);
        const { shape, place } = pairsWords ? WORD_PAIR : JOINED;
        this.shape = shape;
        this.place = place;
        this.builtKeys = getComponentKeys(shape, SLOTS);
        this.split = new SplitComponents(pairsWords ? cutIntoWords(given) : split.given, {
            names: given,
            tableTexts: table.texts,
            sources
        });
        this.joinRules = {
            ...joiningLetters,
            clusters: this.split.clusters,
            keyPrefix: SLOTS,
            section: SECTION.GIVEN
        };
        this.keys = new Set([GIVEN_KEY, ...this.builtKeys]);
    }

    isBuiltKey = (key) => this.builtKeys.includes(key);

    hasSmallPool(style) {
        return this.table.isEmpty && isSmallPool(this.pools.getNames(SEX_BY_STYLE[style]));
    }

    /**
     * Null when the roll must be tried again.
     * @param {{ locks: Object, expanded: boolean, random: function(): number }} roll - `expanded`: Wild Magic is on
     */
    generate(sex, roll) {
        if (roll.locks[GIVEN_KEY]) return [roll.locks[GIVEN_KEY]];
        return this.takesBuiltName(roll) ? this.generateBuilt(sex, roll) : this.selectPublished(sex, roll);
    }

    selectPublished(sex, { expanded, random }) {
        const pool = this.pools.getNames(sex, { expanded });
        return pool.length ? [publishedGiven(selectWeighted(pool, this.weightOf, random))] : null;
    }

    takesBuiltName = ({ locks, expanded, random }) =>
        this.keepsComponent(locks) || ((expanded || !this.table.isEmpty) && random() < BUILT_NAME_SHARE);

    keepsComponent = (locks) => this.builtKeys.some((key) => locks[key]);

    /** Only endings depend on the sex, so they decide whether a name can be built for it. */
    canBuild = (sex) => this.split.hasComponentsFor(KIND.SUFFIX, sex);

    /** Null when the draw can't join or spell. */
    generateBuilt(sex, { locks, expanded, random }, keepsLength = this._keepsLengthOnRoll(locks, random)) {
        const hasTable = (slot) => this.table.has(slot, sex);
        const built = generateBuiltName(
            {
                shape: this.shape,
                locks,
                section: { ...this.place, keyPrefix: SLOTS },
                // A lock can ask for a built name with Wild Magic off; with no table, split components are all there is.
                splitsFor: (slot) => (expanded || !hasTable(slot) ? this.split.availableFor(slot, sex) : []),
                hasTable,
                drawTable: (place) => this.table.draw(place, sex, random),
                joinRules: this.joinRules,
                spell: (parts) => validateBuiltName(parts, this.spelling, keepsLength)
            },
            random
        );
        return built && built.parts;
    }

    _keepsLengthOnRoll = (locks, random) =>
        keepsLengthUnderLocks({ shape: this.shape, locks, keyPrefix: SLOTS }, this.spelling, random);

    generateChange(given, key, choice) {
        return key === GIVEN_KEY ? [choice] : generateEditedName(given, key, choice, this.joinRules, this.spelling);
    }

    generateOfKind(sex, choice, { expanded, random }) {
        // Only split components may follow a split opening when the lineage has no table, so keep them with Wild Magic off.
        const options = { expanded: expanded || choice.method === METHOD.SPLIT };
        const draw = (locks) => this.generateBuilt(sex, { locks, ...options, random }, keepsEveryLength);
        return generateFirstNameOfKind(choice, GIVEN_KEY, { draw, complete: this._completer(sex, options) });
    }

    getTabs(result, key, locked, { expanded = false, own }) {
        const mayBuild = !this.table.isEmpty || (expanded && this.split.isAvailable);
        if (key === GIVEN_KEY && !mayBuild) return [];
        return getFirstNameTabs(
            { key, locked, wholeKey: GIVEN_KEY, builtKeys: this.builtKeys },
            {
                own,
                published: () => this.pools.getNames(result.sex, { expanded }).map(publishedGiven),
                openings: () => this.getOpenings(result.sex, { expanded })
            }
        );
    }

    getPublishedChoices(result, options) {
        return this.pools.getChoices(result, GIVEN_KEY, options).map(publishedGiven);
    }

    getSlotCandidates(result, key, { expanded = false } = {}) {
        const part = result.parts.find((p) => p.key === key);
        if (!part || !this.isBuiltKey(key)) return [];
        const place = { key, slot: part.kind };
        const isOpening = key === this.builtKeys[0];
        const takesSplits = part.method === METHOD.SPLIT || (isOpening && expanded);
        return this._slotParts(place, result.sex, { expanded: takesSplits });
    }

    formatFirstName(given) {
        const text = formatSectionText(given);
        const isPublished = given[0].method === METHOD.PUBLISHED;
        const isBuilt = this.isBuiltKey(given[0].key);
        return {
            text,
            fields: { ...(isBuilt ? { shape: this.shape } : {}), ...(isPublished ? {} : this.findPublished(text)) }
        };
    }

    // Unlike a roll, a part change tries every component and keeps every length.
    _completer(sex, options) {
        return createFirstNameCompleter({
            shape: this.shape,
            section: { ...this.place, keyPrefix: SLOTS },
            candidatesFor: (place) => this._slotParts(place, sex, options),
            joinRules: this.joinRules,
            spelling: this.spelling
        });
    }

    // Keep them: checking every opening is slow, and the picker asks each time it opens.
    getOpenings(sex, options) {
        const id = `${sex} ${options.expanded}`;
        if (!this.openings.has(id)) {
            const openings = this._slotParts({ key: this.builtKeys[0], slot: KIND.PREFIX }, sex, options);
            this.openings.set(id, filterOpenings(openings, this._completer(sex, options)));
        }
        return this.openings.get(id);
    }

    _slotParts(place, sex, { expanded }) {
        const splits = expanded ? this.split.getSlotParts(place.key, place.slot, sex, this.place) : [];
        return [...this.table.getParts(place, sex), ...splits];
    }
}

export const publishedGiven = (name) => publishedNamePart(name, GIVEN_KEY, "first name", SECTION.GIVEN);
