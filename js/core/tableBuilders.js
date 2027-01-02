// Builds names from printed tables whose entries carry no meaning. A builder's methods return null when the draw breaks
// a rule: try again.
import { selectRandom, shuffle } from "./random.js?v=4.13.0";
import { hasTripleLetter } from "./spelling.js?v=4.13.0";
import { SEX } from "./species.js?v=4.13.0";
import { VOWELS } from "./splitComponents.js?v=4.13.0";
import { getSlotNumber, isSlotComponent, KIND, METHOD, slotKey, slotPart } from "./nameParts.js?v=4.13.0";

const endsInVowel = (text) => VOWELS.includes(text.at(-1).toLowerCase());
const uniqueTexts = (texts) => [...new Set(texts)];
// Chosen: no letter three times in a row, as for every built word (spelling.js)
const joinsCleanly = (parts) => !hasTripleLetter(parts.map((p) => p.text).join(""));

/** What every table builder shares: components in numbered slots, each one lockable. */
class TableBuilder {
    /** @param {{ keyPrefix: string, section: string, roles: Object<string, string> }} place - as a SlotPlace */
    constructor(sources, { keyPrefix, ...place }) {
        this.sources = sources;
        this.keyPrefix = keyPrefix;
        this.place = place;
    }

    isOwnKey = (key) => getSlotNumber(key, this.keyPrefix) !== undefined;

    keyAt = (index) => slotKey(this.keyPrefix, index);

    kindAt = (index) => (index ? KIND.SUFFIX : KIND.PREFIX);

    partAt = (index, text) =>
        slotPart(
            { text, method: METHOD.TABLE, sources: this.sources },
            this.keyAt(index),
            this.kindAt(index),
            this.place
        );

    generateChange(parts, key, choice) {
        const changed = parts.map((part) => (part.key === key ? choice : part));
        return this.isAllowed(changed) ? changed : null;
    }
}

/**
 * Builds names of any length. Each needs `join(parts, components, sex)`: the parts with these components instead, or null
 * when they can't meet; fewer components than the parts have are the start of a name.
 */
export class LongNameBuilder extends TableBuilder {
    getOpenChoices(parts, key, place) {
        return this.getCandidates(parts, key, place).filter((choice) => this.generateFrom(parts, key, choice, place));
    }

    /**
     * The parts with another component at `key`. Each one after it is kept if it still fits, or else replaced.
     * @param {{ sex: string, locked: Set<string>, random?: function(): number }} options - `locked`: keys never
     *   replaced; `random`: without it, the first that fits is taken
     */
    generateFrom(parts, key, choice, { sex, locked, random }) {
        const own = parts.filter(isSlotComponent);
        const changedAt = own.findIndex((part) => part.key === key);
        const choicesAfter = (done) => {
            const index = done.length;
            const kept = own[index];
            if (index === changedAt) return [choice];
            if (locked.has(kept.key)) return [kept];
            const others = this.getCandidates([...done, ...own.slice(index)], kept.key, { sex });
            return [kept, ...(random ? shuffle(others, random) : others)];
        };
        const complete = (done) => {
            const joined = this.join(parts, done, sex);
            if (!joined || done.length === own.length) return joined;
            for (const component of choicesAfter(done)) {
                const found = complete([...done, component]);
                if (found) return found;
            }
            return null;
        };
        return complete(own.slice(0, changedAt));
    }
}

export class SyllableBuilder extends LongNameBuilder {
    /**
     * @param {{ syllables: { text: string, afterConsonant: string }[], sources: Object[] }} table - `afterConsonant`
     *   replaces `text` when the syllable before it ends in a consonant
     * @param {Object} place - as TableBuilder takes it
     * @param {import("./goliathLineages.js?v=4.13.0").SyllableRules} rules
     */
    constructor({ syllables, sources }, place, rules) {
        super(sources, place);
        this.rules = rules;
        // Keep the second column's repeats: they are the printed table's odds.
        this.columns = { first: syllables.map((s) => s.text), second: syllables.map((s) => s.afterConsonant) };
    }

    /** @param {{ locks: Object, count?: number, random: function(): number }} roll - `count`: the length to keep */
    generate({ locks, count, random }) {
        const length = count ?? this._rollLength(locks, random);
        const parts = [];
        for (let index = 0; index < length; index++) {
            const column = this._columnAfter(parts.at(-1));
            // Refusing a whole draw for its last letter would leave fewer built names than the share asks for.
            const needsVowel = this.rules.endsInVowel && index === length - 1;
            const drawn = selectRandom(needsVowel ? column.filter(endsInVowel) : column, random);
            parts.push(locks[this.keyAt(index)] ?? this.partAt(index, drawn));
        }
        return this.isAllowed(parts) ? parts : null;
    }

    getCandidates(parts, key) {
        const index = getSlotNumber(key, this.keyPrefix);
        return uniqueTexts(this._columnAfter(parts[index - 1])).map((text) => this.partAt(index, text));
    }

    getOpenings = () => this.columns.first.map((text) => this.partAt(0, text));

    isAllowed = (parts) => this._canStart(parts) && (!this.rules.endsInVowel || endsInVowel(parts.at(-1).text));

    join(parts, components) {
        const isWhole = components.length === parts.length;
        return (isWhole ? this.isAllowed(components) : this._canStart(components)) ? components : null;
    }

    _canStart = (parts) =>
        parts.every((part, index) => this._columnAfter(parts[index - 1]).includes(part.text)) && joinsCleanly(parts);

    _columnAfter = (previous) => (!previous || endsInVowel(previous.text) ? this.columns.first : this.columns.second);

    // Never shorter than its locked syllables need.
    _rollLength(locks, random) {
        const { min, max } = this.rules;
        const locked = Object.keys(locks).filter(this.isOwnKey);
        const needed = Math.max(0, ...locked.map((key) => getSlotNumber(key, this.keyPrefix) + 1));
        return Math.max(needed, min + Math.floor(random() * (max - min + 1)));
    }
}

export class WordPairBuilder extends TableBuilder {
    /**
     * @param {{ sets: { first: string[], second: string[] }[], sources: Object[] }} table - both words of a pair come
     *   from one set
     * @param {Object} place - as TableBuilder takes it
     * @param {Object<string, string>} sexOfWord - the words that suit only one sex
     */
    constructor({ sets, sources }, place, sexOfWord) {
        super(sources, place);
        const suits = (sex) => (word) => !sexOfWord[word] || sexOfWord[word] === sex;
        // The second word is in lower case: a pair is written as one word (Silentbear).
        this.setsFor = Object.fromEntries(
            Object.values(SEX).map((sex) => [
                sex,
                sets.map(({ first, second }) => [
                    first.filter(suits(sex)),
                    second.filter(suits(sex)).map((word) => word.toLowerCase())
                ])
            ])
        );
        this.allSets = sets.map(({ first, second }) => [first, second.map((word) => word.toLowerCase())]);
    }

    generate({ sex, locks, random }) {
        const kept = [0, 1].map((index) => locks[this.keyAt(index)]);
        const fitting = this.setsFor[sex].filter((_, n) =>
            kept.every((part, index) => !part || this.allSets[n][index].includes(part.text))
        );
        const set = selectRandom(fitting, random);
        if (!set) return null;
        const parts = kept.map((part, index) => part ?? this.partAt(index, selectRandom(set[index], random)));
        return this.isAllowed(parts) ? parts : null;
    }

    getCandidates(parts, key, { sex }) {
        return this.wordsAt(getSlotNumber(key, this.keyPrefix), sex);
    }

    wordsAt = (index, sex) =>
        uniqueTexts(this.setsFor[sex].flatMap((set) => set[index])).map((text) => this.partAt(index, text));

    getOpenings = (sex) => this.setsFor[sex].flatMap(([first]) => first).map((text) => this.partAt(0, text));

    isAllowed = (parts) =>
        this.allSets.some((set) => parts.every((part, index) => set[index].includes(part.text))) &&
        parts[0].text.toLowerCase() !== parts[1].text &&
        joinsCleanly(parts);
}
