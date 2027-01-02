import { describe, expect, it } from "vitest";
import {
    countSyllables,
    hasRoomFor,
    hasTripleLetter,
    keepsEveryLength,
    keepsLengthOnRoll,
    validateBuiltName,
    validateSpelling
} from "../../js/core/spelling.js";

const limits = { minLetters: 4, maxLetters: 8, minSyllables: 2, maxSyllables: 4 };
const always = (value) => () => value;

describe("countSyllables", () => {
    it("counts each run of vowels once, y and accented vowels included", () => {
        expect(countSyllables("dorn")).toBe(1);
        expect(countSyllables("aelar")).toBe(2);
        expect(countSyllables("lyra")).toBe(2);
        expect(countSyllables("fëlinor")).toBe(3);
        expect(countSyllables("crakådåh")).toBe(3);
        expect(countSyllables("kelærede")).toBe(4);
    });

    it("counts a capital vowel like a small one", () => {
        expect(countSyllables("Abzugwa")).toBe(3);
        expect(countSyllables("ABZUGWA")).toBe(3);
        expect(countSyllables("Åbzug")).toBe(2);
    });

    it("counts none in a word with no vowel", () => {
        expect(countSyllables("grth")).toBe(0);
    });
});

describe("hasTripleLetter", () => {
    it("finds a letter three times in a row, and only then", () => {
        expect(hasTripleLetter("garddd")).toBe(true);
        expect(hasTripleLetter("barendd")).toBe(false);
        expect(hasTripleLetter("dada")).toBe(false);
    });

    it("finds it whatever the case, but not a letter that only changes case", () => {
        expect(hasTripleLetter("Aaa")).toBe(true);
        expect(hasTripleLetter("gARRRd")).toBe(true);
        expect(hasTripleLetter("Aaba")).toBe(false);
    });
});

describe("validateSpelling", () => {
    it("accepts the shortest and longest words the limits allow, and refuses one letter past either", () => {
        expect(validateSpelling("dora", limits)).toBe(true);
        expect(validateSpelling("dor", limits)).toBe(false);
        expect(validateSpelling("doramira", limits)).toBe(true);
        expect(validateSpelling("doramiran", limits)).toBe(false);
    });

    it("accepts two to four syllables and refuses one, five or none", () => {
        expect(validateSpelling("dorn", limits)).toBe(false);
        expect(validateSpelling("dora", limits)).toBe(true);
        expect(validateSpelling("aeaeaeae", limits)).toBe(false);
        expect(validateSpelling("iaiaia", limits)).toBe(false);
        expect(validateSpelling("araraa", limits)).toBe(true);
        expect(validateSpelling("ararara", limits)).toBe(true);
        expect(validateSpelling("arararar", limits)).toBe(true);
        expect(validateSpelling("ararararar", { ...limits, maxLetters: 11 })).toBe(false);
        expect(validateSpelling("grthk", limits)).toBe(false);
    });

    it("holds a word to no limit the rules leave out", () => {
        expect(validateSpelling("a", {})).toBe(true);
        expect(validateSpelling("arararararararar", {})).toBe(true);
    });
});

describe("hasRoomFor", () => {
    const upToEight = { maxLetters: 8 };

    it("counts every letter of what is left, up to the longest word allowed", () => {
        expect(hasRoomFor("dor", ["denor"], upToEight)).toBe(true);
        expect(hasRoomFor("dora", ["denor"], upToEight)).toBe(false);
        expect(hasRoomFor("do", ["in", "denor"], upToEight)).toBe(false);
    });

    it("counts one letter for a component not chosen yet", () => {
        expect(hasRoomFor("do", [undefined, "denor"], upToEight)).toBe(true);
        expect(hasRoomFor("dor", [undefined, "denor"], upToEight)).toBe(false);
    });

    it("has room for anything without a limit, and starts from no letters before the first word", () => {
        expect(hasRoomFor("dora", ["denor"], {})).toBe(true);
        expect(hasRoomFor(undefined, ["denordor"], upToEight)).toBe(true);
        expect(hasRoomFor(undefined, ["denordora"], upToEight)).toBe(false);
    });
});

describe("keepsLengthOnRoll: long words stay uncommon", () => {
    const rules = { longSyllables: 4, longKeep: 0.3 };

    it("keeps a word shorter than long without drawing", () => {
        const draws = [];
        const random = () => draws.push(1) && 0.99;
        expect(keepsLengthOnRoll(rules, random)("ararar")).toBe(true);
        expect(draws).toEqual([]);
    });

    it("keeps a long word only on a draw below the keep chance", () => {
        expect(keepsLengthOnRoll(rules, always(0.29))("arararar")).toBe(true);
        expect(keepsLengthOnRoll(rules, always(0.3))("arararar")).toBe(false);
        expect(keepsLengthOnRoll(rules, always(0.29))("ararararar")).toBe(true);
    });

    it("counts a word long by its letters too, when the rules give a length", () => {
        const byLetters = { ...rules, longLetters: 10 };
        // ten letters and two syllables: long by letters alone
        expect(keepsLengthOnRoll(byLetters, always(0.29))("brandthorl")).toBe(true);
        expect(keepsLengthOnRoll(byLetters, always(0.3))("brandthorl")).toBe(false);
        expect(keepsLengthOnRoll(byLetters, always(0.99))("brandthor")).toBe(true);
        expect(keepsLengthOnRoll(rules, always(0.99))("brandthorl")).toBe(true);
    });

    it("draws once for each long word it judges", () => {
        let draws = 0;
        const keeps = keepsLengthOnRoll(rules, () => draws++ && 0);
        keeps("arararar");
        keeps("arararar");
        expect(draws).toBe(2);
    });
});

describe("keepsEveryLength: edits and structure changes", () => {
    it("keeps a long word", () => {
        expect(keepsEveryLength("ararararar")).toBe(true);
    });
});

describe("validateBuiltName", () => {
    const parts = (...texts) => texts.map((text) => ({ text }));

    it("gives the joined text of a name within the limits", () => {
        expect(validateBuiltName(parts("bar", "end"), limits, keepsEveryLength)).toBe("barend");
    });

    it("refuses an apostrophe, a triple letter, a name outside the limits and one the length preference drops", () => {
        expect(validateBuiltName(parts("bar'", "end"), limits, keepsEveryLength)).toBeNull();
        expect(validateBuiltName(parts("barr", "rend"), limits, keepsEveryLength)).toBeNull();
        expect(validateBuiltName(parts("ba", "r"), limits, keepsEveryLength)).toBeNull();
        expect(validateBuiltName(parts("bar", "end"), limits, always(false))).toBeNull();
    });

    it("refuses the same word twice, as in “Lei Lei”, but not a word that only begins like the other", () => {
        expect(validateBuiltName(parts("lei", " ", "lei"), limits, keepsEveryLength)).toBeNull();
        expect(validateBuiltName(parts("lei", " ", "leia"), limits, keepsEveryLength)).toBe("lei leia");
    });
});
