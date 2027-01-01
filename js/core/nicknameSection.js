import { NameSection, nicknamePool } from "./SectionedNames.js?v=4.12.3";
import { NAME_STRUCTURE_CONTROL } from "./nameEditing.js?v=4.12.3";
import { TABLE_TYPE } from "./speciesData.js?v=4.12.3";
import { WordPairBuilder } from "./tableBuilders.js?v=4.12.3";
import { KIND, SECTION } from "./nameParts.js?v=4.12.3";

const { OPTIONAL_PART, OPTIONAL_PART_BEFORE_FAMILY } = NAME_STRUCTURE_CONTROL;
const NICKNAME = {
    role: "nickname",
    words: { analytics: "nickname", addLabel: "Add a nickname", removeLabel: "Remove the nickname" }
};
const EPITHET = {
    role: "epithet",
    words: { analytics: "epithet", addLabel: "Add an epithet", removeLabel: "Remove the epithet" }
};
const isEpithet = (text) => /^(the|of) /i.test(text);

export const NICKNAME_AT_END = [{ ...NICKNAME, control: OPTIONAL_PART, fits: () => true }];
// Inferred from published gnomes: a nickname goes before the clan name (Merrival "Twobutton" Glenth), an epithet after
// it (Wysdor Sandminer, of the Sandminers of Arabel)
export const NICKNAME_OR_EPITHET = [
    { ...NICKNAME, control: OPTIONAL_PART_BEFORE_FAMILY, fits: (text) => !isEpithet(text) },
    { ...EPITHET, control: OPTIONAL_PART, fits: isEpithet }
];

/**
 * A nickname that not everyone has: published, or two words of a printed table when the data has one.
 * @param {{ words: Object[], tables: Object[] }} data
 * @param {{ nicknameShare: number, sexOfWord: Object<string, string> }} rules - how often a roll gives a nickname, and
 *   the table's words that name a sex
 * @param {import("./SectionedNames.js?v=4.12.3").OptionalKind[]} kinds
 */
export function createNicknameSection({ words, tables }, { nicknameShare, sexOfWord }, kinds) {
    const table = tables.find(({ type }) => type === TABLE_TYPE.NICKNAME);
    const place = {
        keyPrefix: "k",
        section: SECTION.PHRASE,
        roles: { [KIND.PREFIX]: "nickname’s first word", [KIND.SUFFIX]: "nickname’s second word" }
    };
    return new NameSection(
        { key: "nickname", section: SECTION.PHRASE },
        nicknamePool(words),
        table && new WordPairBuilder(table, place, sexOfWord),
        { share: nicknameShare, kinds }
    );
}
