import { expect, it } from "vitest";
import { createNicknameSection, NICKNAME_OR_EPITHET } from "../../js/core/nicknameSection.js";

it("takes only what starts with the or of for an epithet", () => {
    const rules = { nicknameShare: 0.5, sexOfWord: {} };
    const section = createNicknameSection({ words: [], tables: [] }, rules, NICKNAME_OR_EPITHET);
    const roleOf = (text) => section.kindOf([{ text }]).role;
    expect(["the Wary", "of the Discerning Eye"].map(roleOf)).toEqual(["epithet", "epithet"]);
    expect(["Stone", "Master of Locks", "Bathe the Goat"].map(roleOf)).toEqual(["nickname", "nickname", "nickname"]);
    expect(section.kindOf([])).toBeUndefined();
});
