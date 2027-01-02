import { describe, expect, it } from "vitest";
import { GIVEN_SLOT, KIND, SECTION } from "../../js/core/nameParts.js";
import { SyllableBuilder, WordPairBuilder } from "../../js/core/tableBuilders.js";

// Made-up tables, so each rule can be met on its own. Real tables are tested through their species' generators.
const textsOf = (parts) => parts?.map((part) => part.text);

describe("syllables after a changed one", () => {
    const SYLLABLES = [
        { text: "thok", afterConsonant: "ok" },
        { text: "ga", afterConsonant: "aga" }
    ];
    const builderWith = (rules) =>
        new SyllableBuilder(
            { syllables: SYLLABLES, sources: [] },
            { ...GIVEN_SLOT, keyPrefix: "g" },
            { min: 2, max: 2, ...rules }
        );
    /** "gaga" with its first syllable changed to "thok", which needs the second column after it. */
    const changeFirst = (builder, locked = []) => {
        const named = ["ga", "ga"].map((text, index) => builder.partAt(index, text));
        return textsOf(
            builder.generateFrom(named, "g0", builder.partAt(0, "thok"), { sex: "unisex", locked: new Set(locked) })
        );
    };

    it("are replaced from the column that fits the one before", () => {
        expect(changeFirst(builderWith({}))).toEqual(["thok", "ok"]);
    });

    it("still end the name in a vowel when it must", () => {
        expect(changeFirst(builderWith({ endsInVowel: true }))).toEqual(["thok", "aga"]);
    });

    it("are never replaced when locked", () => {
        expect(changeFirst(builderWith({}), ["g1"])).toBeUndefined();
    });
});

describe("a pair with a locked word", () => {
    const place = {
        keyPrefix: "k",
        section: SECTION.PHRASE,
        roles: { [KIND.PREFIX]: "first", [KIND.SUFFIX]: "second" }
    };
    const sets = [
        { first: ["Iron"], second: ["Fist"] },
        { first: ["Silent"], second: ["Bear"] }
    ];
    const builder = new WordPairBuilder({ sets, sources: [] }, place, {});
    const pairWith = (locks) => textsOf(builder.generate({ sex: "male", locks, random: () => 0 }));

    it("draws the other word from a set that has the locked one", () => {
        expect(pairWith({ k0: builder.partAt(0, "Silent") })).toEqual(["Silent", "bear"]);
        expect(pairWith({ k1: builder.partAt(1, "bear") })).toEqual(["Silent", "bear"]);
    });

    it("gives none when no set has it", () => {
        expect(pairWith({ k0: builder.partAt(0, "Golden") })).toBeUndefined();
    });
});
