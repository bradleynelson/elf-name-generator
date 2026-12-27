import { describe, expect, it } from "vitest";
import { validateResult } from "../js/storedResults.js";

const word = (key) => ({ key, role: "suffix", text: "ia", meaning: "" });

describe("parts saved by 4.1.5 or earlier", () => {
    it.each([
        [{ key: "t0", role: "prefix" }, "given", "prefix"],
        [{ key: "f2", role: "suffix" }, "given", "suffix"],
        [{ key: "s1", role: "apostrophe" }, "given", "joint"],
        [{ key: "s3", role: "space" }, "given", "joint"],
        [{ key: "tj1", role: "joining letter" }, "given", "joint"],
        [{ key: "nj1", role: "joining letter" }, "family", "joint"],
        [{ key: "n0", role: "family prefix" }, "family", "prefix"],
        [{ key: "n1", role: "house suffix" }, "family", "suffix"],
        [{ key: "family", role: "family name" }, "family", "whole"],
        [{ key: "house", role: "house" }, "family", "whole"]
    ])("reads the place of %o from its key and role", (part, section, kind) => {
        const stored = {
            name: "Ael",
            subrace: "drow",
            parts: [word("t0"), { text: "ael", meaning: "", ...part }, word("t2")]
        };
        expect(validateResult(stored).parts[1]).toMatchObject({ section, kind });
    });
});

describe("the sources of a stored name", () => {
    it("keep the kind of a licensed one", () => {
        const sources = [{ title: "Baldur's Gate 3", authority: "licensed" }];
        const kagha = { key: "given", section: "given", kind: "whole", role: "given name", method: "published" };
        const stored = {
            name: "Kagha",
            subrace: "wood-elf",
            parts: [{ ...kagha, text: "Kagha", meaning: "", sources }]
        };
        expect(validateResult(stored).parts[0].sources).toEqual(sources);
    });
});

describe("the sex of a stored name", () => {
    const stored = (sex) => ({ name: "Ael", sex, subrace: "drow", parts: [word("t0"), word("t1")] });

    it("reads the neutral of 4.7.0 and earlier as unisex", () => {
        expect(validateResult(stored("neutral")).sex).toBe("unisex");
    });

    it.each(["unisex", "female", "male"])("keeps %s", (sex) => {
        expect(validateResult(stored(sex)).sex).toBe(sex);
    });

    it("adds none to a name stored without one", () => {
        expect(validateResult({ ...stored(), sex: undefined }).sex).toBeUndefined();
    });
});
