import { takesSplitComponent } from "./nameRolls.js?v=4.13.0";
import { NameSection, nicknamePool } from "./SectionedNames.js?v=4.13.0";
import { NAME_STRUCTURE_CONTROL } from "./nameEditing.js?v=4.13.0";
import { selectRandom } from "./random.js?v=4.13.0";
import { RejoinedWordsBuilder, validateWordPair } from "./RejoinedWordsBuilder.js?v=4.13.0";
import { TABLE_TYPE } from "./speciesData.js?v=4.13.0";
import { WordPairBuilder } from "./tableBuilders.js?v=4.13.0";
import { getSlotNumber, isEpithet, isSamePart, KIND, METHOD, SECTION, slotKey } from "./nameParts.js?v=4.13.0";

const { OPTIONAL_PART, OPTIONAL_PART_BEFORE_FAMILY } = NAME_STRUCTURE_CONTROL;
// Inferred from published gnomes: a nickname goes before the clan name (Merrival "Twobutton" Glenth), an epithet after
// it (Wysdor Sandminer, of the Sandminers of Arabel)
const NICKNAME_OR_EPITHET = [
    {
        role: "nickname",
        control: OPTIONAL_PART_BEFORE_FAMILY,
        words: { analytics: "nickname", addLabel: "Add a nickname", removeLabel: "Remove the nickname" },
        fits: (text) => !isEpithet(text)
    },
    {
        role: "epithet",
        control: OPTIONAL_PART,
        words: { analytics: "epithet", addLabel: "Add an epithet", removeLabel: "Remove the epithet" },
        fits: isEpithet
    }
];
const WORDS = {
    keyPrefix: "k",
    section: SECTION.PHRASE,
    roles: { [KIND.PREFIX]: "nickname’s first word", [KIND.SUFFIX]: "nickname’s second word" }
};
const CUT_WORDS = ["nickname-first", "nickname-second"];

/**
 * A nickname: published, two words of a printed table when the data has one or, with Wild Magic, words cut from
 * published nicknames.
 * @param {{ words: Object[], tables: Object[], sources: Object[] }} data
 * @param {{ nicknameShare?: number, sexOfWord: Object<string, string> }} rules - how often a roll gives a nickname (left
 *   out where everyone has one), and the table's words that name a sex
 */
export function createNicknameSection(data, { nicknameShare, sexOfWord }) {
    const table = data.tables.find(({ type }) => type === TABLE_TYPE.NICKNAME);
    const fromTable = table && new WordPairBuilder(table, WORDS, sexOfWord);
    const published = data.words.filter((word) => word.use === "epithet");
    const fromNicknames =
        data.words.some((word) => CUT_WORDS.includes(word.use)) &&
        new RejoinedWordsBuilder({ ...data, published }, WORDS, { uses: CUT_WORDS, keepsCase: true });
    return new NameSection(
        { key: "nickname", role: "nickname", section: SECTION.PHRASE },
        nicknamePool(data.words),
        fromNicknames ? new NicknameBuilder(fromTable, fromNicknames) : fromTable,
        nicknameShare && { share: nicknameShare, kinds: NICKNAME_OR_EPITHET }
    );
}

const isCut = (part) => part?.method === METHOD.SPLIT;
const hasText = (text) => (part) => part.text.toLowerCase() === text.toLowerCase();

/** Each word once; of two with the same text, the one shown, or else the first. */
const withoutRepeats = (words, shown) =>
    words.filter((word, index) => {
        const isOneToKeep = hasText(shown.text)(word) ? (own) => isSamePart(own, shown) : hasText(word.text);
        return words.findIndex(isOneToKeep) === index;
    });

/** A nickname's two words, each from the printed table or, with Wild Magic, from a published nickname (a SectionBuilder). */
class NicknameBuilder {
    // `fromTable` is undefined when the data has no table (svirfneblin).
    constructor(fromTable, fromNicknames) {
        this.fromTable = fromTable;
        this.fromNicknames = fromNicknames;
        this.needsWildMagic = !fromTable;
        this.isOwnKey = fromNicknames.isOwnKey;
    }

    generate(roll) {
        const { sex, locks, expanded, random } = roll;
        const kept = [0, 1].map((index) => locks[slotKey(WORDS.keyPrefix, index)]);
        if (!expanded) return (kept.some(isCut) ? this.fromNicknames : this.fromTable).generate(roll);
        const sides = kept.map((part) => (part ? isCut(part) : !this.fromTable || takesSplitComponent(random)));
        if (!sides.some(Boolean)) return this.fromTable.generate(roll);
        return validateWordPair(
            kept.map((part, index) => {
                if (part) return part;
                const words = sides[index] ? this._cutWords(index, sex) : this._tableWords(index, sex);
                return selectRandom(words, random);
            })
        );
    }

    generateChange(parts, key, choice, sex) {
        const changed = parts.map((part) => (part.key === key ? choice : part));
        const builder = changed.some(isCut) ? this.fromNicknames : this.fromTable;
        return builder ? builder.generateChange(parts, key, choice, sex) : null;
    }

    /** Without Wild Magic, a cut word takes only a word it is published with. */
    getCandidates(parts, key, { sex, expanded }) {
        const index = getSlotNumber(key, WORDS.keyPrefix);
        const shown = parts[index];
        if (expanded) return withoutRepeats([...this._tableWords(index, sex), ...this._allCutWords(index)], shown);
        if (!parts.some(isCut)) return this._tableWords(index, sex);
        return withoutRepeats([shown, ...this.fromNicknames.getCandidates(parts, key)], shown);
    }

    getOpenings = (sex, { expanded }) =>
        expanded ? [...this._tableWords(0, sex), ...this._cutWords(0, sex)] : this._tableWords(0, sex);

    _tableWords = (index, sex) => this.fromTable?.wordsAt(index, sex) ?? [];

    _allCutWords = (index) => this.fromNicknames.wordsAt(index);

    /** Those the table does not have. */
    _cutWords(index, sex) {
        const inTable = this._tableWords(index, sex);
        return this._allCutWords(index).filter((word) => !inTable.some(hasText(word.text)));
    }
}
