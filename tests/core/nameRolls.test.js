import { describe, expect, it } from "vitest";
import {
    createPublishedLookup,
    filterPartOptions,
    generateName,
    isSmallPool,
    LockedNameRolls,
    takesPublishedFamily,
    takesSplitComponent,
    weightByLineage
} from "../../js/core/nameRolls.js";
import { RecentNames } from "../../js/core/random.js";

const always = (value) => () => value;

describe("the shares of a roll", () => {
    it("takes a split component on half the draws: below one half, not at it", () => {
        expect(takesSplitComponent(always(0.4999))).toBe(true);
        expect(takesSplitComponent(always(0.5))).toBe(false);
    });

    it("takes a published family name on half the draws: below one half, not at it", () => {
        expect(takesPublishedFamily(always(0.4999))).toBe(true);
        expect(takesPublishedFamily(always(0.5))).toBe(false);
    });
});

describe("weightByLineage", () => {
    it("weighs an entry tied to the lineage by its own weight and any other entry as one", () => {
        const weight = weightByLineage("sun-elf", 3);
        expect(weight({ lineages: ["moon-elf", "sun-elf"] })).toBe(3);
        expect(weight({ lineages: ["moon-elf"] })).toBe(1);
        expect(weight({ lineages: [] })).toBe(1);
    });
});

describe("createPublishedLookup", () => {
    const sources = [{ title: "Book", authority: "official" }];
    const findPublished = createPublishedLookup([{ text: "Aelar", sources }]);

    it("marks a text that matches a published name, in any case, with that name's sources", () => {
        expect(findPublished("aelar")).toEqual({ published: { sources } });
        expect(findPublished("AELAR")).toEqual({ published: { sources } });
    });

    it("adds nothing for a text no published name matches", () => {
        expect(findPublished("Aelara")).toEqual({});
    });

    it("carries only the published name's sources", () => {
        expect(Object.keys(findPublished("Aelar").published)).toEqual(["sources"]);
    });
});

describe("generateName", () => {
    it("returns the first name not used recently, and remembers it", () => {
        const recent = new RecentNames();
        recent.add("Aelar");
        const names = ["Aelar", "Bryn"];
        expect(generateName(() => ({ name: names.shift() }), recent, "an elf name").name).toBe("Bryn");
        expect(recent.has("Bryn")).toBe(true);
    });

    it("says what it could not make when every attempt breaks a rule", () => {
        expect(() => generateName(() => null, new RecentNames(), "a dwarf name")).toThrow(
            "Could not make a dwarf name with these choices. Try unlocking a part."
        );
    });
});

describe("filterPartOptions", () => {
    it("offers only the choices the generator's part change accepts", () => {
        const asked = [];
        const generator = {
            generatePartChange: (result, key, option) => {
                asked.push([result.name, key]);
                return option.text === "ok" ? result : null;
            }
        };
        const options = [{ text: "ok" }, { text: "no" }];
        expect(filterPartOptions(generator, { name: "Aelar" }, "t0", options)).toEqual([{ text: "ok" }]);
        expect(asked).toEqual([
            ["Aelar", "t0"],
            ["Aelar", "t0"]
        ]);
    });
});

describe("isSmallPool", () => {
    const pool = (size) => Array.from({ length: size }, (_, i) => ({ text: `n${i}` }));

    it("counts a pool as small under 100 published names", () => {
        expect(isSmallPool(pool(99))).toBe(true);
        expect(isSmallPool(pool(100))).toBe(false);
    });
});

describe("LockedNameRolls", () => {
    const rolls = () =>
        new LockedNameRolls(new Set(["given"]), { names: "Dragonborn names", what: "a dragonborn name" });

    it("rolls a name of the style's sex not used recently, accepting locks on known parts and the shape and sex a lock carries", () => {
        const locks = { given: { key: "given", text: "Arjhan" }, shape: ["prefix", "suffix"], sex: "male" };
        const roller = rolls();
        roller.recent.add("Arjhan");
        const names = ["Arjhan", "Medrash"];
        expect(roller.generate("masculine", locks, (sex) => ({ name: names.shift(), sex }))).toEqual({
            name: "Medrash",
            sex: "male"
        });
    });

    it("refuses a lock on a part the names do not have, naming them", () => {
        const locks = { surname: { key: "surname", text: "Dummik" } };
        expect(() => rolls().generate("masculine", locks, () => ({ name: "Arjhan" }))).toThrow(
            "Dragonborn names have no such part. Unlock it."
        );
    });

    it("says what it could not make when every attempt breaks a rule", () => {
        expect(() => rolls().generate("feminine", {}, () => null)).toThrow("Could not make a dragonborn name");
    });
});
