import {
    createFirstNameCompleter,
    generateBuiltName,
    generateFirstNameOfKind,
    getFirstNameTabs
} from "./builtNames.js?v=4.7.0";
import { generateEditedName } from "./joiningLetters.js?v=4.7.0";
import { selectRandom } from "./random.js?v=4.7.0";
import { FirstNamePools } from "./FirstNamePools.js?v=4.7.0";
import { createPublishedLookup, isSmallPool } from "./nameRolls.js?v=4.7.0";
import { keepsEveryLength, keepsLengthOnRoll, validateBuiltName } from "./spelling.js?v=4.7.0";
import { cutIntoWords, SplitComponents } from "./splitComponents.js?v=4.7.0";
import { SEX_BY_STYLE } from "./species.js?v=4.7.0";
import { NAME_TYPE } from "./speciesData.js?v=4.7.0";
import {
    formatSectionText,
    GIVEN_SLOT,
    KIND,
    METHOD,
    publishedNamePart,
    SECTION,
    slotKey,
    structurePart
} from "./nameStructure.js?v=4.7.0";

export const GIVEN_KEY = "given";
const SLOTS = "g";
// Chosen: with no name table, a built name joins an opening and an ending of published names, or pairs two whole words
// of them where the lineage's rules say so
const JOINED = { shape: [KIND.PREFIX, KIND.SUFFIX], place: GIVEN_SLOT };
const WORD_PAIR = {
    shape: [KIND.PREFIX, " ", KIND.SUFFIX],
    place: { ...GIVEN_SLOT, roles: { [KIND.PREFIX]: "first word", [KIND.SUFFIX]: "second word" } }
};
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
     * @param {import("./spelling.js?v=4.7.0").SpellingRules} [spelling] - a built name's limits
     * @param {{ pairsWords?: boolean }} [options] - `pairsWords`: a built name is two whole words of published names
     */
    constructor({ names, split, sources }, spelling = {}, { pairsWords = false } = {}) {
        const given = names.filter((n) => n.type === NAME_TYPE.GIVEN);
        this.given = given;
        this.spelling = spelling;
        this.pools = new FirstNamePools(given);
        this.findPublished = createPublishedLookup(given);
        const { shape, place } = pairsWords ? WORD_PAIR : JOINED;
        this.shape = shape;
        this.place = place;
        this.builtKeys = shape.flatMap((slot, index) => (structurePart(slot, index) ? [] : [slotKey(SLOTS, index)]));
        this.split = new SplitComponents(pairsWords ? cutIntoWords(given) : split.given, {
            names: given,
            sources
        });
        this.joinRules = {
            letters: JOINING_LETTERS,
            clusters: this.split.clusters,
            keyPrefix: SLOTS,
            section: SECTION.GIVEN
        };
        this.keys = new Set([GIVEN_KEY, ...this.builtKeys]);
    }

    isBuiltKey = (key) => this.builtKeys.includes(key);

    /** Whether the published names for a style are few enough that they repeat often. */
    hasSmallPool(style) {
        return isSmallPool(this.pools.getNames(SEX_BY_STYLE[style]));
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
        if (this.takesBuiltName({ locks, expanded, random })) {
            const other = this._keepsSlot(locks) ? undefined : instead(sex, random);
            return other === undefined ? this.generateBuilt(sex, locks, random) : other;
        }
        const pool = this.pools.getNames(sex, { expanded });
        return pool.length ? [publishedGiven(selectRandom(pool, random))] : null;
    }

    /** Whether a roll builds the first name: always around a locked component, else at Wild Magic's share. */
    takesBuiltName = ({ locks, expanded, random }) =>
        this._keepsSlot(locks) || (expanded && random() < BUILT_NAME_SHARE);

    _keepsSlot = (locks) => this.builtKeys.some((key) => locks[key]);

    /** Whether any built name can end for the sex. */
    canBuild = (sex) => this.split.hasComponentsFor(KIND.SUFFIX, sex);

    /** A built first name's parts around the locked ones, or null when the draw cannot join or spell. */
    generateBuilt(sex, locks, random, keepsLength = keepsLengthOnRoll(this.spelling, random)) {
        const built = generateBuiltName(
            {
                shape: this.shape,
                locks,
                section: { ...this.place, keyPrefix: SLOTS },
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
        return this.isBuiltKey(key) ? generateEditedName(given, key, choice, this.joinRules, this.spelling) : null;
    }

    /** The first name for a choice from its other picker tab, published or built from an opening. */
    generateOfKind(sex, choice, random) {
        const draw = (locks) => this.generateBuilt(sex, locks, random, keepsEveryLength);
        return generateFirstNameOfKind(choice, GIVEN_KEY, { draw, complete: this._completer(sex) });
    }

    // with Wild Magic a first name is published or built; the other kind offers nothing when switching drops a lock
    getTabs(result, key, locked, { expanded, own }) {
        if (!expanded || !this.split.isAvailable) return [];
        return getFirstNameTabs(
            { key, locked, wholeKey: GIVEN_KEY, builtKeys: this.builtKeys },
            {
                own,
                published: () => this.pools.getNames(result.sex, { expanded }).map(publishedGiven),
                openings: () => this._slotParts(this.builtKeys[0], KIND.PREFIX, result.sex),
                complete: this._completer(result.sex)
            }
        );
    }

    /** The published names to pick from for the first name shown, as parts. */
    getPublishedChoices(result, options) {
        return this.pools.getChoices(result, GIVEN_KEY, options).map(publishedGiven);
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
            fields: { ...(isBuilt ? { shape: this.shape } : {}), ...(isPublished ? {} : this.findPublished(text)) }
        };
    }

    // a part change builds from every split component for a free slot, and keeps every length
    _completer(sex) {
        return createFirstNameCompleter({
            shape: this.shape,
            section: { ...this.place, keyPrefix: SLOTS },
            candidatesFor: ({ key, slot }) => this._slotParts(key, slot, sex),
            joinRules: this.joinRules,
            spelling: this.spelling
        });
    }

    _slotParts(key, slot, sex) {
        return this.split.getSlotParts(key, slot, sex, this.place);
    }
}

export const publishedGiven = (name) => publishedNamePart(name, GIVEN_KEY, "first name", SECTION.GIVEN);
