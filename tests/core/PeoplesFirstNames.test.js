import { describe, expect, it } from "vitest";
import { PeoplesFirstNames, uniqueTexts } from "../../js/core/PeoplesFirstNames.js";
import { METHOD } from "../../js/core/nameParts.js";
import { cutPublishedNames } from "../../js/core/splitComponents.js";
import { publishedName } from "../helpers/nameData.js";
import { fixedRandom, seededRandom } from "../helpers/random.js";

const given = (text, people, more = {}) => publishedName(text, "given", { sex: "male", peoples: [people], ...more });
const firstNamesOf = (...names) =>
    new PeoplesFirstNames({ names, split: cutPublishedNames(names), sources: [] }, { peoples: [["nar"], ["damaran"]] });
const cutFromOf = (parts) => new Set(parts.flatMap((part) => part.from));

describe("a built first name's people", () => {
    it("is one that has an ending for the sex asked for", () => {
        const names = firstNamesOf(given("Landor", "nar"), given("Tadora", "damaran", { sex: "female" }));
        // the first draw builds the name, the second takes the first people that can
        const built = names.generate("female", { locks: {}, expanded: true, random: fixedRandom(0) });
        expect(cutFromOf(built)).toEqual(new Set(["Tadora"]));
    });

    it("is not narrowed by a locked family name that is also one people's first name", () => {
        const names = firstNamesOf(given("Landor", "nar"), given("Tador", "damaran"));
        const locks = { family: { key: "family", text: "Landor", method: METHOD.PUBLISHED } };
        const random = seededRandom(3);
        const used = new Set(
            Array.from({ length: 60 }, () => names.generate("male", { locks, expanded: true, random }))
                .filter((parts) => parts?.length > 1)
                .flatMap((parts) => [...cutFromOf(parts)])
        );
        expect(used).toEqual(new Set(["Landor", "Tador"]));
    });

    it("is the people of the opening picked from the Constructed tab", () => {
        const names = firstNamesOf(given("Landor", "nar"), given("Vabrin", "damaran"));
        const opening = { key: "g0", kind: "prefix", text: "va", from: ["Vabrin"], method: METHOD.SPLIT };
        const random = seededRandom(5);
        for (let i = 0; i < 20; i++)
            expect(cutFromOf(names.generateOfKind("male", opening, { random }))).toEqual(new Set(["Vabrin"]));
    });
});

describe("the first name's picker tabs", () => {
    it("list the openings of the peoples that have some, when another people's names cannot be cut", () => {
        const names = firstNamesOf(given("Westsword", "nar", { form: "common" }), given("Landor", "damaran"));
        const shown = { sex: "male", parts: [{ key: "given", text: "Landor", method: METHOD.PUBLISHED }] };
        const tabs = names.getTabs(shown, "given", new Set(), { expanded: true, own: () => [] });
        expect(tabs.map((tab) => tab.kind)).toEqual(["published", "constructed"]);
        expect(cutFromOf(tabs[1].options)).toEqual(new Set(["Landor"]));
    });
});

describe("a published first name of a people no built name is made from", () => {
    const names = firstNamesOf(given("Landor", "nar"), given("Kelgarth", "vaasan"));
    const landor = { key: "given", text: "Landor", method: METHOD.PUBLISHED };
    const kelgarth = { key: "given", text: "Kelgarth", method: METHOD.PUBLISHED };

    it("can still be picked", () => {
        expect(names.generateChange([landor], "given", kelgarth)).toEqual([kelgarth]);
    });
});

describe("formatFirstName", () => {
    it("notes the published name a built one matches, but not for a name that is itself published", () => {
        const names = firstNamesOf(given("Landor", "nar"));
        const opening = { key: "g0", kind: "prefix", text: "lan", method: METHOD.SPLIT };
        const ending = { key: "g1", kind: "suffix", text: "dor", method: METHOD.SPLIT };
        expect(names.formatFirstName([opening, ending]).fields.published).toBeDefined();
        const published = { key: "given", text: "Landor", method: METHOD.PUBLISHED };
        expect(names.formatFirstName([published])).toEqual({ text: "Landor", fields: {} });
    });
});

describe("uniqueTexts", () => {
    it("keeps the first part of each text, in order", () => {
        const [first, second, other] = [
            { text: "an", from: ["Anna"] },
            { text: "an", from: ["Anton"] },
            { text: "bo", from: ["Bor"] }
        ];
        expect(uniqueTexts([first, second, other])).toEqual([first, other]);
    });
});
