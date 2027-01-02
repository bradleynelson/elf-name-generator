import { describe, expect, it } from "vitest";
import { asOneWord, RejoinedWordsBuilder } from "../../js/core/RejoinedWordsBuilder.js";
import { SECTION } from "../../js/core/nameParts.js";

const families = ["Glasscutter", "Rockstone", "Stonerock"].map((text) => ({ text, type: "family", sources: [] }));
const word = (use, text, name) => ({ use, text, names: [name] });
const words = [
    word("common-first", "Glass", "Glasscutter"),
    word("common-first", "Rock", "Rockstone"),
    word("common-second", "stone", "Rockstone"),
    word("common-second", "rock", "Stonerock")
];
const place = { keyPrefix: "c", section: SECTION.FAMILY, rolePrefix: "clan name " };
const build = (options) => new RejoinedWordsBuilder({ words, published: families, sources: [] }, place, options);
const builder = build();
const partAt = (key, text) => builder.getCandidates([], key, { expanded: true }).find((part) => part.text === text);
const textsOf = (parts) => parts?.map((part) => part.text) ?? null;

it("never writes a letter three times in a row, nor one word twice", () => {
    const join = (first, second) => {
        const locks = { c0: partAt("c0", first), c1: partAt("c1", second) };
        return textsOf(builder.generate({ locks, random: () => 0, expanded: true }));
    };
    expect(join("glass", "stone")).toBeNull();
    expect(join("rock", "rock")).toBeNull();
    expect(join("rock", "stone")).toEqual(["rock", "stone"]);
});

it("takes a name for the same word however a book capitalizes, spaces or hyphenates it", () => {
    expect(["High Roll", "High-Roll", "highroll"].map(asOneWord)).toEqual(["highroll", "highroll", "highroll"]);
});

it("draws a word by its weight in the data", () => {
    const draw = (options) => textsOf(build(options).generate({ locks: {}, random: () => 0.45, expanded: true }));
    expect(draw()).toBeNull(); // glass + stone
    expect(draw({ weightOf: ({ text }) => (text === "Rock" ? 3 : 1) })).toEqual(["rock", "stone"]);
});

describe("without Wild Magic", () => {
    it("pairs a kept word only with one it is published with", () => {
        const kept = (key, text) =>
            textsOf(builder.generate({ locks: { [key]: partAt(key, text) }, random: () => 0.99 }));
        expect(kept("c0", "rock")).toEqual(["rock", "stone"]);
        expect(kept("c1", "stone")).toEqual(["rock", "stone"]);
        expect(kept("c0", "glass")).toBeNull(); // no list gives "cutter"
    });

    it("lists the word shown and those that make a published name", () => {
        const parts = [partAt("c0", "glass"), partAt("c1", "stone")];
        expect(textsOf(builder.getCandidates(parts, "c0"))).toEqual(["glass", "rock"]);
        expect(textsOf(builder.getCandidates(parts, "c1"))).toEqual(["stone"]);
    });
});
