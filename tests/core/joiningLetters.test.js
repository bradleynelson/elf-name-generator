import { describe, expect, it } from "vitest";
import {
    canJoin,
    EVERY_CLUSTER,
    generateComponentChange,
    generateEditedName,
    generateJoined,
    selectJoinable
} from "../../js/core/joiningLetters.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";
import { structurePart } from "../../js/core/nameParts.js";

// Clusters are the consonant runs found inside published names; a single consonant always joins.
const rules = (letters, clusters) => ({
    letters,
    basis: "Test book",
    clusters: new Set(clusters),
    keyPrefix: "g",
    section: "given"
});
const component = (key, text) => ({ key, role: "prefix", text, section: "given", kind: "prefix" });
const inListOrder = (letters) => letters;
const anySpelling = (parts) => parts.map((p) => p.text).join("");
const texts = (built) => built?.parts.map((p) => p.text);

describe("generateJoined", () => {
    it("joins components whose consonants meet inside a published name with no letter", () => {
        const built = generateJoined(
            [component("g0", "dor"), component("g1", "kral")],
            rules(["a"], ["rkr"]),
            inListOrder,
            anySpelling
        );
        expect(built).toEqual({ text: "dorkral", parts: [component("g0", "dor"), component("g1", "kral")] });
    });

    it("puts a joining letter, with its key, section and source, where the consonants never meet", () => {
        const built = generateJoined(
            [component("g0", "dor"), component("g1", "tak")],
            rules(["a"], []),
            inListOrder,
            anySpelling
        );
        expect(built.text).toBe("doratak");
        expect(built.parts[1]).toEqual({
            key: "gj1",
            role: "joining letter",
            text: "a",
            section: "given",
            kind: "joint",
            basis: "Test book"
        });
    });

    it("uses only letters that meet both neighbors cleanly", () => {
        const join = (clusters) =>
            generateJoined(
                [component("g0", "dor"), component("g1", "tak")],
                rules(["b"], clusters),
                inListOrder,
                anySpelling
            );
        expect(texts(join(["rb", "rbt"]))).toEqual(["dor", "b", "tak"]);
        expect(join(["rbt"]), "the letter does not meet the prefix").toBeNull();
        expect(join(["rb"]), "the letter does not meet the suffix").toBeNull();
    });

    it("tries the letters that fit in the order given, and takes the first completion the spelling accepts", () => {
        const join = (orderLetters, spell = anySpelling) =>
            generateJoined(
                [component("g0", "dor"), component("g1", "tak")],
                rules(["a", "k", "i"], []),
                orderLetters,
                spell
            );
        const offered = [];
        join((letters) => offered.push(letters) && []);
        expect(offered).toEqual([["a", "i"]]);
        expect(join((letters) => [...letters].reverse()).text).toBe("doritak");
        expect(join(inListOrder, (parts) => (parts[1].text === "a" ? null : anySpelling(parts))).text).toBe("doritak");
        expect(join(inListOrder, () => null)).toBeNull();
    });

    it("passes the letter's position and the component after it to the order", () => {
        const calls = [];
        generateJoined(
            [component("g0", "dor"), structurePart(" ", 1), component("g2", "nak"), component("g3", "tak")],
            rules(["a"], []),
            (letters, position, next) => calls.push([position, next.key]) && letters,
            anySpelling
        );
        expect(calls).toEqual([[3, "g3"]]);
    });

    it("joins a space or an apostrophe plainly, on either side", () => {
        const built = generateJoined(
            [component("g0", "dor"), structurePart("'", 1), component("g2", "tak")],
            rules([], []),
            inListOrder,
            anySpelling
        );
        expect(built.text).toBe("dor'tak");
    });
});

describe("EVERY_CLUSTER (a lineage without joining rules)", () => {
    const plain = { ...rules([], []), clusters: EVERY_CLUSTER };

    it("joins any two components as they meet, with no letter", () => {
        const built = generateJoined([component("g0", "dor"), component("g1", "tak")], plain, inListOrder, anySpelling);
        expect(texts(built)).toEqual(["dor", "tak"]);
    });

    it("leaves every option drawable", () => {
        const options = [component("g1", "tak"), component("g1", "str")];
        const random = seededRandom(2);
        const drawn = new Set(
            Array.from({ length: 100 }, () =>
                selectJoinable(options, { before: component("g0", "dorn") }, plain, random)
            )
        );
        expect(drawn).toEqual(new Set(options));
    });
});

describe("rules that name no joining letters", () => {
    it("join only where the consonants meet inside a published name", () => {
        const clusters = { has: (run) => run !== "rt" };
        expect(canJoin("dor", "kak", { clusters })).toBe(true);
        expect(canJoin("dor", "tak", { clusters })).toBe(false);
    });
});

describe("selectJoinable", () => {
    it("draws among only the options that join once eight draws have missed", () => {
        const [misses, ak, ik] = [component("g1", "tak"), component("g1", "ak"), component("g1", "ik")];
        const random = fixedRandom(0, 0, 0, 0, 0, 0, 0, 0, 0.6);
        const drawn = selectJoinable([misses, ak, ik], { before: component("g0", "dor") }, rules([], []), random);
        expect(drawn).toBe(ik);
    });
});

describe("generateComponentChange", () => {
    const joint = (text) => ({ key: "gj1", role: "joining letter", text, section: "given", kind: "joint" });
    const change = (current, choice, clusters = []) =>
        generateComponentChange(
            [component("g0", "dor"), joint(current), component("g1", "ral")],
            "g1",
            component("g1", choice),
            rules(["a", "d", "i"], clusters),
            anySpelling
        );

    it("puts the choice in its place and keeps the joining letter while it still fits", () => {
        expect(texts(change("i", "tak"))).toEqual(["dor", "i", "tak"]);
        expect(texts(change("d", "rul", ["rd", "rdr"]))).toEqual(["dor", "d", "rul"]);
    });

    it("takes the first letter that fits when the one in the name no longer does", () => {
        expect(texts(change("d", "tak", ["rd", "rdr"]))).toEqual(["dor", "a", "tak"]);
    });

    it("tries the kept letter first and once, then each other letter that fits, until the spelling accepts one", () => {
        const join = (accepts) => {
            const tried = [];
            const built = generateComponentChange(
                [component("g0", "dor"), joint("i"), component("g1", "ral")],
                "g1",
                component("g1", "tak"),
                rules(["a", "d", "i"], []),
                (parts) => {
                    tried.push(anySpelling(parts));
                    return accepts(anySpelling(parts)) ? anySpelling(parts) : null;
                }
            );
            return { tried, built };
        };
        const refusedAll = join(() => false);
        expect(refusedAll.tried).toEqual(["doritak", "doratak"]);
        expect(refusedAll.built).toBeNull();
        const refusedKept = join((text) => text !== "doritak");
        expect(refusedKept.tried).toEqual(["doritak", "doratak"]);
        expect(texts(refusedKept.built)).toEqual(["dor", "a", "tak"]);
    });

    it("drops the joining letter when the choice joins cleanly", () => {
        expect(texts(change("a", "kral", ["rkr"]))).toEqual(["dor", "kral"]);
    });

    it("keeps a space or an apostrophe, which is not a joining letter", () => {
        const built = generateComponentChange(
            [component("g0", "dor"), structurePart(" ", 1), component("g2", "tak")],
            "g2",
            component("g2", "nak"),
            rules([], []),
            anySpelling
        );
        expect(texts(built)).toEqual(["dor", " ", "nak"]);
    });

    it("is null when no letter fits", () => {
        expect(change("a", "ffa")).toBeNull();
    });
});

describe("generateEditedName", () => {
    const edit = (choice, spelling) =>
        generateEditedName(
            [component("g0", "dor"), component("g1", "ral")],
            "g1",
            component("g1", choice),
            rules([], []),
            spelling
        );

    it("is the edited name's parts when its spelling is within the limits, whatever its length", () => {
        expect(edit("ak", { maxLetters: 6 }).map((p) => p.text)).toEqual(["dor", "ak"]);
        expect(edit("akanu", { maxSyllables: 4, longSyllables: 2, longKeep: 0 }).map((p) => p.text)).toEqual([
            "dor",
            "akanu"
        ]);
    });

    it("is null when the edit breaks a limit or has an apostrophe", () => {
        expect(edit("akkaa", { maxLetters: 6 })).toBeNull();
        expect(edit("a'k", {})).toBeNull();
    });
});

describe("selectJoinable", () => {
    const options = ["ak", "zgo", "rak"].map((text) => component("g1", text));
    const drawn = (list, neighbors, joinRules, seed = 1) => {
        const random = seededRandom(seed);
        return new Set(Array.from({ length: 200 }, () => selectJoinable(list, neighbors, joinRules, random)?.text));
    };

    it("draws only options that meet the component before them cleanly, or through a letter that fits", () => {
        // "dor" + "zgo" meets at "rzg", found in no name, and no letter mends it; "rak" needs the letter "a"
        expect(drawn(options, { before: component("g0", "dor") }, rules([], []))).toEqual(new Set(["ak"]));
        expect(drawn(options, { before: component("g0", "dor") }, rules(["a"], []))).toEqual(new Set(["ak", "rak"]));
    });

    it("checks the component after an option too, and draws any option with no neighbor", () => {
        const openings = ["bo", "dor"].map((text) => component("g0", text));
        expect(drawn(openings, { after: component("g1", "rak") }, rules([], []))).toEqual(new Set(["bo"]));
        expect(drawn(options, {}, rules([], []))).toEqual(new Set(["ak", "zgo", "rak"]));
    });

    it("finds the one option that joins among many that do not, and gives null when none does", () => {
        const many = [...Array.from({ length: 300 }, (_, i) => component("g1", `zg${i}`)), component("g1", "ak")];
        expect(drawn(many, { before: component("g0", "dor") }, rules([], []))).toEqual(new Set(["ak"]));
        expect(
            selectJoinable(many.slice(0, -1), { before: component("g0", "dor") }, rules([], []), seededRandom(1))
        ).toBeNull();
    });

    it("answers each neighbor and rule set for itself when the same long list is asked again", () => {
        const many = [...Array.from({ length: 300 }, (_, i) => component("g1", `zg${i}`)), component("g1", "rak")];
        const plain = rules([], []);
        expect(drawn(many, { before: component("g0", "dor") }, plain)).toEqual(new Set([undefined]));
        expect(drawn(many, { before: component("g0", "bo") }, plain)).toEqual(new Set(["rak"]));
        expect(drawn(many, { before: component("g0", "dor") }, rules(["a"], []))).toEqual(new Set(["rak"]));
        expect(drawn(many, { before: component("g0", "dor") }, plain)).toEqual(new Set([undefined]));
    });

    // a draw of 0 always takes the first option, which joins nothing here, so every answer comes from checking them all
    it("answers each component after the option for itself, and an option with nothing before it", () => {
        const many = [
            ...Array.from({ length: 300 }, () => component("g0", "orz")),
            ...["bor", "bo"].map((t) => component("g0", t))
        ];
        const plain = rules([], []);
        const first = (after) => selectJoinable(many, { after: component("g1", after) }, plain, () => 0)?.text;
        // "bor" + "rak" meets at "rr", found in no name; "bo" + "rak" at one consonant
        expect(first("rak")).toBe("bo");
        expect(first("ak")).toBe("bor");
        expect(first("rak")).toBe("bo");
    });

    it("remembers which options join, so a roll asking again does not check every option again", () => {
        const checked = { count: 0 };
        // no consonant run joins; each check is counted
        const counting = {
            ...rules([], []),
            clusters: {
                has: () => {
                    checked.count++;
                    return false;
                }
            }
        };
        const many = [...Array.from({ length: 300 }, () => component("g1", "zgo")), component("g1", "ak")];
        const checksFor = () => {
            checked.count = 0;
            expect(selectJoinable(many, { before: component("g0", "dor") }, counting, () => 0).text).toBe("ak");
            return checked.count;
        };
        const asked = checksFor();
        expect(asked).toBeGreaterThan(many.length);
        expect(checksFor()).toBeLessThan(many.length);
    });

    it("draws each joinable option about equally often", () => {
        const list = ["ak", "zga", "ek", "zge", "ik", "zgi"].map((text) => component("g1", text));
        const random = seededRandom(5);
        const counts = { ak: 0, ek: 0, ik: 0 };
        for (let i = 0; i < 3000; i++)
            counts[selectJoinable(list, { before: component("g0", "dor") }, rules([], []), random).text]++;
        for (const count of Object.values(counts)) expect(count).toBeGreaterThan(900);
    });
});

describe("canJoin", () => {
    it("joins cleanly, through one of the rules' letters, or not at all", () => {
        expect(canJoin("dor", "kral", rules([], ["rkr"]))).toBe(true);
        expect(canJoin("dor", "tak", rules(["a"], []))).toBe(true);
        expect(canJoin("dor", "tak", rules([], []))).toBe(false);
    });
});
