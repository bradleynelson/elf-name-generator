import { describe, expect, it } from "vitest";
import {
    createPublishedLookup,
    filterPartOptions,
    generateForList,
    generateName,
    isSmallPool,
    LockedNameRolls,
    takesPublishedFamily,
    takesSplitComponent,
    weightByLineage,
    measureEnglishShare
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

    it("carries only the published name's sources, and its pronunciation when a source prints one", () => {
        expect(Object.keys(findPublished("Aelar").published)).toEqual(["sources"]);
        const spoken = { pronunciation: "AT-ee-ah", pronunciationSource: "Book" };
        const find = createPublishedLookup([{ text: "Atia", sources, meaning: "a meaning", ...spoken }]);
        expect(find("atia")).toEqual({ published: { sources, ...spoken } });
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

describe("generateForList", () => {
    const named = (first, family) => ({
        name: `${first} ${family}`,
        parts: [
            { key: "given", role: "first name", text: first, section: "given" },
            { key: "s1", role: "space", text: " ", section: "given" },
            { key: "family", role: "family name", text: family, section: "family" }
        ]
    });
    const listed = [named("Fodoric", "Tiir")];

    it("rolls past a first name the list has, whatever its family name and capitals", () => {
        const rolls = [named("Fodoric", "Decirc"), named("fodoric", "Zulthind"), named("Avilda", "Tiir")];
        expect(generateForList(() => rolls.shift(), listed).name).toBe("Avilda Tiir");
    });

    it("gives a repeat after a hundred rolls when no other first name comes", () => {
        let count = 0;
        const roll = () => named("Fodoric", String(++count));
        expect(generateForList(roll, listed).name).toBe("Fodoric 100");
    });

    it("tells first names apart where the family name comes first", () => {
        const familyFirst = (family, first) => {
            const [given, space, last] = named(first, family).parts;
            return { name: `${family} ${first}`, parts: [last, space, given] };
        };
        const rolls = [familyFirst("Wan", "Mai"), familyFirst("Lung", "Shui")];
        expect(generateForList(() => rolls.shift(), [familyFirst("Lung", "Mai")]).name).toBe("Lung Shui");
    });

    it("compares the whole of a two-word first name", () => {
        const twoWords = (first, second) => ({
            name: `${first} ${second}`,
            parts: [
                { key: "g0", role: "first word", text: first, section: "given" },
                { key: "s1", role: "space", text: " ", section: "given" },
                { key: "g2", role: "second word", text: second, section: "given" }
            ]
        });
        const rolls = [twoWords("ko", "hei"), twoWords("ko", "lin")];
        expect(generateForList(() => rolls.shift(), [twoWords("ko", "hei")]).name).toBe("ko lin");
    });

    it("stops at a repeat of its own latest rolls, as the generator has already looked past them", () => {
        const names = [named("Fodoric", "Tiir"), named("Fodoric", "Decirc")];
        let count = 0;
        const roll = () => names[count++ % names.length];
        expect(generateForList(roll, listed).name).toBe("Fodoric Tiir");
        expect(count).toBe(3);
    });

    it("rolls once when the locks keep the first name, since no other can come", () => {
        let count = 0;
        const roll = () => named("Fodoric", String(++count));
        expect(generateForList(roll, listed, { keepsFirstName: true }).name).toBe("Fodoric 1");
        expect(count).toBe(1);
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

    it("refuses a gender the names are not offered in, saying which are: female and male unless told", () => {
        const make = (sex) => ({ name: "Arjhan", sex });
        expect(() => rolls().generate("unisex", {}, make)).toThrow("Dragonborn names are female or male. Choose one.");
        expect(rolls().generate("feminine", {}, make).sex).toBe("female");
        const kind = { names: "Bahamut names", what: "a Bahamut name", sexes: ["unisex", "female", "male"] };
        expect(new LockedNameRolls(new Set(["given"]), kind).generate("unisex", {}, make).sex).toBe("unisex");
    });

    it("says what it could not make when every attempt breaks a rule", () => {
        expect(() => rolls().generate("feminine", {}, () => null)).toThrow("Could not make a dragonborn name");
    });
});

describe("measureEnglishShare", () => {
    it("is the part of the surnames that are English, and none when there are no surnames", () => {
        const [english, elvish] = [{ form: "common" }, { form: "elvish" }];
        expect(measureEnglishShare([english, elvish, elvish, elvish])).toBe(0.25);
        expect(measureEnglishShare([])).toBe(0);
    });
});
