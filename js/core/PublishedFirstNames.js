import {
    createFirstNameCompleter,
    generateBuiltName,
    generateFirstNameOfKind,
    getFirstNameTabs
} from "./builtNames.js?v=4.6.0";
import { generateEditedName } from "./joiningLetters.js?v=4.6.0";
import { selectRandom } from "./random.js?v=4.6.0";
import { createPublishedLookup, isSmallPool } from "./nameRolls.js?v=4.6.0";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.6.0";
import { SplitComponents } from "./splitComponents.js?v=4.6.0";
import { SEX, SEX_BY_STYLE, UNISEX } from "./species.js?v=4.6.0";
import { NAME_TYPE } from "./speciesData.js?v=4.6.0";
import {
    formatSectionText,
    GIVEN_SLOT,
    KIND,
    METHOD,
    publishedPart,
    SECTION,
    slotKey
} from "./nameStructure.js?v=4.6.0";

export const GIVEN_KEY = "given";
const SLOTS = "g";
// Chosen: with no name table, a built name joins an opening and an ending of published names
const BUILT_SHAPE = [KIND.PREFIX, KIND.SUFFIX];
const BUILT_KEYS = BUILT_SHAPE.map((_, index) => slotKey(SLOTS, index));
const BUILT_SECTION = { ...GIVEN_SLOT, keyPrefix: SLOTS };
// Chosen: no source gives these species joining letters, so components join only where their consonants meet inside a
// published name
const JOINING_LETTERS = [];
// Chosen: with Wild Magic, half of rolls build a first name, as for dwarves
const BUILT_NAME_SHARE = 0.5;

/**
 * The first name of a species with no name table: a published name, or with Wild Magic one built from an opening and
 * an ending of published names. A generator keeps a first name's parts under the keys this class gives them.
 */
export class PublishedFirstNames {
    /**
     * @param {{ names: Object[], split: Object, sources: Object[] }} data - a species' data as a rule set reads it
     * @param {import("./spelling.js?v=4.6.0").SpellingRules} spelling - a built name's limits
     */
    constructor({ names, split, sources }, spelling) {
        const given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        this.given = given;
        this.spelling = spelling;
        this.pools = givenPools(given);
        this.findPublished = createPublishedLookup(given);
        this.split = new SplitComponents(split.given, { names: given, sources });
        this.joinRules = {
            letters: JOINING_LETTERS,
            clusters: this.split.clusters,
            keyPrefix: SLOTS,
            section: SECTION.GIVEN
        };
        this.keys = new Set([GIVEN_KEY, ...BUILT_KEYS]);
    }

    isBuiltKey = (key) => BUILT_KEYS.includes(key);

    /** Whether the published names for a style are few enough that they repeat often. */
    hasSmallPool(style) {
        return isSmallPool(this.pools[SEX_BY_STYLE[style]]);
    }

    /**
     * A rolled first name's parts, or null when the roll must be tried again.
     * @param {{ locks: Object, expanded: boolean, random: function(): number,
     *   instead?: function(string, function): (Object[]|null|undefined) }} roll - the roll's locks, whether Wild Magic
     *   is on, its randomness, and `instead`: parts to use in place of a free built name (a derived female name), or
     *   undefined to build one
     */
    generate(sex, { locks, expanded, random, instead = () => undefined }) {
        if (locks[GIVEN_KEY]) return [locks[GIVEN_KEY]];
        const keepsSlot = BUILT_KEYS.some((key) => locks[key]);
        if (keepsSlot || (expanded && random() < BUILT_NAME_SHARE)) {
            const other = keepsSlot ? undefined : instead(sex, random);
            return other === undefined ? this._generateBuilt(sex, locks, random) : other;
        }
        const pool = this.pools[sex];
        return pool.length ? [publishedGiven(selectRandom(pool, random))] : null;
    }

    _generateBuilt(sex, locks, random, keepsLength = keepsLengthOnRoll(this.spelling, random)) {
        const built = generateBuiltName(
            {
                shape: BUILT_SHAPE,
                locks,
                section: BUILT_SECTION,
                splitsFor: (slot) => this.split.availableFor(slot, sex),
                hasTable: () => false,
                joinRules: this.joinRules,
                spell: (parts) => validateBuiltName(parts, this.spelling, keepsLength)
            },
            random
        );
        return built && built.parts;
    }

    /** The first name with a built slot changed to `choice`, or null when it cannot join or spell. */
    generateEdit(given, key, choice) {
        return generateEditedName(given, key, choice, this.joinRules, this.spelling);
    }

    /** The first name for a choice from its other picker tab, published or built from an opening. */
    generateOfKind(sex, choice, random) {
        const draw = (locks) => this._generateBuilt(sex, locks, random, keepsEveryLength);
        return generateFirstNameOfKind(choice, GIVEN_KEY, { draw, complete: this._completer(sex) });
    }

    // with Wild Magic a first name is published or built; the other kind offers nothing when switching drops a lock
    getTabs(result, key, locked, { expanded, own }) {
        if (!expanded || !this.split.isAvailable) return [];
        return getFirstNameTabs(
            { key, locked, wholeKey: GIVEN_KEY, builtKeys: BUILT_KEYS },
            {
                own,
                published: () => this.getPublishedParts(result.sex),
                openings: () => this._slotParts(BUILT_KEYS[0], KIND.PREFIX, result.sex),
                complete: this._completer(result.sex)
            }
        );
    }

    getPublishedParts(sex) {
        return this.pools[sex].map(publishedGiven);
    }

    /** A built slot's candidates: every split component for its kind. */
    getSlotCandidates(result, key) {
        const part = result.parts.find((p) => p.key === key);
        return this._slotParts(key, part.kind, result.sex);
    }

    /** The first name's text, with the result fields it gives: a built name's shape, and `published` on a match. */
    formatFirstName(given) {
        const text = formatSectionText(given);
        const isPublished = given[0].method === METHOD.PUBLISHED;
        const isBuilt = this.isBuiltKey(given[0].key);
        return {
            text,
            fields: { ...(isBuilt ? { shape: BUILT_SHAPE } : {}), ...(isPublished ? {} : this.findPublished(text)) }
        };
    }

    // a part change builds from every split component for a free slot, and keeps every length
    _completer(sex) {
        return createFirstNameCompleter({
            shape: BUILT_SHAPE,
            section: BUILT_SECTION,
            candidatesFor: ({ key, slot }) => this._slotParts(key, slot, sex),
            joinRules: this.joinRules,
            spelling: this.spelling
        });
    }

    _slotParts(key, slot, sex) {
        return this.split.getSlotParts(key, slot, sex, GIVEN_SLOT);
    }
}

// Chosen: a female or male name draws names recorded with that sex or with both; a unisex name draws the names printed
// with no sex, or with both
const givenPools = (given) => ({
    [SEX.FEMALE]: given.filter((n) => n.sex === SEX.FEMALE || n.sex === UNISEX),
    [SEX.MALE]: given.filter((n) => n.sex === SEX.MALE || n.sex === UNISEX),
    [SEX.NEUTRAL]: given.filter((n) => !n.sex || n.sex === UNISEX)
});

const publishedGiven = (n) => ({ ...publishedPart(n, GIVEN_KEY, "first name", SECTION.GIVEN), form: n.form });
