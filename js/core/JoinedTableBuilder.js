import { formsFor, readTable } from "./nameTables.js?v=4.13.0";
import { selectRandom } from "./random.js?v=4.13.0";
import { joinsCleanly, VOWELS } from "./splitComponents.js?v=4.13.0";
import { LongNameBuilder } from "./tableBuilders.js?v=4.13.0";
import { getSlotNumber, joiningLetter, jointKey, KIND, tablePart } from "./nameParts.js?v=4.13.0";

/**
 * How the components of a printed table join into one name.
 * @typedef {Object} JoiningRules
 * @property {string[]} letters - what may go between two consonants; with none, only consonants that a published name
 *   runs together may meet
 * @property {string} [basis] - the source of that, shown with the letter
 * @property {number} [letterShare] - how often a join that needs no letter takes one
 * @property {boolean} [beforeVowels] - whether a letter may also go before a vowel (Wannearum)
 * @property {{ single: Object<string, EndingRules>, compound: Object<string, EndingRules> }} [endings] - by sex, for a
 *   name of one component and for the last component of a longer name
 */

/**
 * The endings the last component of a name may take.
 * @typedef {Object} EndingRules
 * @property {string[]} texts
 * @property {boolean} [doublesConsonant] - whether a lone last consonant doubles before the ending (Furgren, Furgrenna)
 * @property {number} share - how often a component that can take an ending does
 */

const isVowel = (letter) => VOWELS.includes(letter);
const endsInVowel = (text) => isVowel(text.at(-1));
const NO_ENDINGS = { single: {}, compound: {} };

/** The text with each ending it can take. Chosen: none after a vowel, and one that starts with a consonant only after r. */
function endedForms(text, { texts, doublesConsonant = false }) {
    if (endsInVowel(text)) return [];
    const stem = doublesConsonant && isVowel(text.at(-2)) ? text + text.at(-1) : text;
    return texts.filter((ending) => isVowel(ending[0]) || text.endsWith("r")).map((ending) => stem + ending);
}

/** Builds names from components of a printed table that gives their meanings (a SectionBuilder). */
export class JoinedTableBuilder extends LongNameBuilder {
    /**
     * @param {Object} table - a data file's name table
     * @param {Object} place - as TableBuilder takes it
     * @param {Object} rules
     * @param {JoiningRules} rules.joining
     * @param {Set<string>} rules.clusters - the consonants that meet without a letter
     * @param {number[]} rules.lengthShares - how often a name has one component, two, and so on; they add up to 1
     */
    constructor(table, place, { joining, clusters, lengthShares }) {
        super(table.sources, place);
        const { prefixes, suffixes } = readTable(table);
        this.entries = [prefixes, suffixes];
        this.joining = { letterShare: 0, beforeVowels: false, endings: NO_ENDINGS, ...joining };
        this.clusters = clusters;
        this.lengthShares = lengthShares;
    }

    /** @param {{ sex: string, locks: Object, count?: number, random: function(): number }} roll */
    generate({ sex, locks, count, random }) {
        const length = count ?? this._rollLength(locks, random);
        const components = [];
        for (let index = 0; index < length; index++) {
            const component = locks[this.keyAt(index)] ?? this._draw(components, length, sex, random);
            if (!component) return null;
            components.push(component);
        }
        return this._join(components, sex, (index, letters, isNeeded) =>
            isNeeded || random() < this.joining.letterShare ? selectRandom(letters, random) : null
        );
    }

    generateChange(parts, key, choice, sex) {
        const components = componentsOf(parts).map((part) => (part.key === key ? choice : part));
        return this.join(parts, components, sex);
    }

    join(parts, components, sex) {
        const letterAt = new Map(parts.map((part) => [part.key, part.text]));
        return this._join(components, sex, (index, letters, isNeeded) => {
            const kept = letterAt.get(jointKey(this.keyPrefix, index));
            if (letters.includes(kept)) return kept;
            return isNeeded ? letters[0] : null;
        });
    }

    getCandidates(parts, key, { sex }) {
        const { length } = componentsOf(parts);
        const index = getSlotNumber(key, this.keyPrefix);
        const rules = this._endingRulesFor(index, length, sex);
        return this._entriesAt(index).flatMap((entry) => {
            const [text] = formsFor(entry, sex);
            const forms = [text, ...(rules ? endedForms(text, rules) : [])];
            return forms.map((form) => this._partOf(entry, form, index));
        });
    }

    getOpenings = (sex) => this.entries[0].map((entry) => this._partOf(entry, formsFor(entry, sex)[0], 0));

    // Draw only what can follow the component before it: refusing whole names instead would leave too few long ones.
    _draw(before, length, sex, random) {
        const index = before.length;
        const fitting = this._entriesAt(index).filter((entry) => this._canFollow(before, entry, sex));
        if (!fitting.length) return null;
        const entry = selectRandom(fitting, random);
        const [text] = formsFor(entry, sex);
        const rules = this._endingRulesFor(index, length, sex);
        const ended = rules ? endedForms(text, rules) : [];
        const takesEnding = ended.length > 0 && random() < rules.share;
        return this._partOf(entry, takesEnding ? selectRandom(ended, random) : text, index);
    }

    _entriesAt = (index) => this.entries[Math.min(index, 1)];

    _partOf = (entry, text, index) => tablePart(entry, text, this.keyAt(index), this.kindAt(index), this.place);

    _endingRulesFor(index, length, sex) {
        if (index < length - 1) return undefined;
        const { single, compound } = this.joining.endings;
        return (length === 1 ? single : compound)[sex];
    }

    _canFollow(before, entry, sex) {
        const previous = before.at(-1);
        if (!previous) return true;
        const [text] = formsFor(entry, sex);
        return (
            before.every((part) => part.meaning !== entry.meaning) && this._joinBetween(previous.text, text) !== null
        );
    }

    // Chosen: two vowels never meet, nor a component and itself, and only the last component takes an ending
    _join(components, sex, chooseLetter) {
        const joined = [components[0]];
        for (let index = 1; index < components.length; index++) {
            const [previous, next] = [components[index - 1], components[index]];
            const isRepeat = components.slice(0, index).some((part) => part.meaning === next.meaning);
            const join = this._joinBetween(previous.text, next.text);
            if (isRepeat || !join || !this._isPlain(previous, index - 1, sex)) return null;
            const letter = chooseLetter(index, join.letters, join.isNeeded);
            if (letter) {
                const joint = joiningLetter(this.keyPrefix, index, letter, this.place.section);
                joined.push({ ...joint, basis: this.joining.basis });
            }
            joined.push(next);
        }
        return joined;
    }

    /** The letters that may go between two components, and whether one must; null when they can't meet at all. */
    _joinBetween(left, right) {
        if (endsInVowel(left)) return isVowel(right[0]) ? null : { letters: [] };
        if (isVowel(right[0])) return { letters: this._lettersBeforeVowel(right), isNeeded: false };
        const { letters } = this.joining;
        const isNeeded = !joinsCleanly(left, right, this.clusters);
        return isNeeded && !letters.length ? null : { letters, isNeeded };
    }

    // Chosen: never beside the same vowel or beside two, which would leave a run of vowels nobody could say
    _lettersBeforeVowel(right) {
        if (!this.joining.beforeVowels || isVowel(right[1])) return [];
        return this.joining.letters.filter((letter) => letter !== right[0]);
    }

    // Never shorter than its locked components need.
    _rollLength(locks, random) {
        const kept = Object.keys(locks).filter(this.isOwnKey);
        const needed = Math.max(0, ...kept.map((key) => getSlotNumber(key, this.keyPrefix) + 1));
        const roll = random();
        let reached = 0;
        const drawn = this.lengthShares.findIndex((share) => roll < (reached += share)) + 1;
        return Math.max(needed, drawn || this.lengthShares.length);
    }

    _isPlain = (part, index, sex) => this._entriesAt(index).some((entry) => formsFor(entry, sex)[0] === part.text);
}

const componentsOf = (parts) => parts.filter((part) => part.kind !== KIND.JOINT);
