import { beforeEach, describe, expect, it } from "vitest";
import { formatSourceTitle, renderSources } from "../js/sourcesPanel.js";
import { getLineage } from "../js/core/species.js";
import { readPage } from "./helpers/files.js";
import {
    bahamut,
    book,
    DRAGON_267,
    drow,
    elf,
    galanodel,
    joinedSurname,
    joint,
    meaning,
    published,
    split,
    stargaze,
    STARGAZE_WORDS,
    withFamily
} from "./helpers/results.js";

// The panel is drawn into the real page markup, so a renamed or removed element fails here rather than on the live site.
const page = readPage();
// [label, what the part is, its source line] per row; a row with no source line has two entries
const rows = () =>
    [...document.querySelectorAll(".name-sources-row")].map((row) => {
        const from = row.querySelector(".name-sources-from");
        const label = row.querySelector(".name-sources-label").textContent;
        const text = row.querySelector(".name-sources-text").textContent;
        return from ? [label, text, from.textContent] : [label, text];
    });
const visibleText = (selector) =>
    [...document.querySelector(selector).childNodes]
        .filter((node) => !node.hidden && node.tagName !== "BUTTON")
        .map((node) => node.textContent)
        .join("");
const moreButtons = () => [...document.querySelectorAll(".name-sources-more")];

beforeEach(() => {
    document.documentElement.innerHTML = page;
});

describe("renderSources", () => {
    it("says a derived first name's published name, the ending changed and the book the rule is from, on the source line", () => {
        const brullok = book("Sons of Gruumsh (3.5e)");
        renderSources({
            name: "Brullix",
            sex: "female",
            subrace: "orc",
            parts: [
                {
                    key: "given",
                    role: "first name",
                    text: "Brullix",
                    method: "derived",
                    from: "Brullok",
                    rule: "-ok becomes -ix",
                    basis: "Sons of Gruumsh (3.5e)",
                    sources: [brullok],
                    section: "given",
                    kind: "whole"
                }
            ]
        });
        expect(rows()).toEqual([
            [
                "First name",
                "Brullix, the female form of the published male name Brullok (-ok becomes -ix)",
                "Sons of Gruumsh (3.5e) · rule from Sons of Gruumsh (3.5e)"
            ]
        ]);
        const lines = [...document.querySelectorAll(".name-sources-from")].map((line) => line.textContent);
        expect(lines).toEqual(["Sons of Gruumsh (3.5e) · rule from Sons of Gruumsh (3.5e)"]);
    });

    it("credits a table's component to its book, with no meaning when the table gives none", () => {
        const sources = [book("Races of Stone (3.5e)")];
        const place = { role: "clan name syllable", method: "table", sources, section: "family" };
        renderSources({
            name: "Kaea",
            sex: "unisex",
            subrace: "goliath",
            parts: [
                { ...place, key: "c0", text: "ka", kind: "prefix" },
                { ...place, key: "c1", text: "ea", kind: "suffix" }
            ]
        });
        expect(rows()).toEqual([
            ["Clan name syllable", "ka-", "Races of Stone (3.5e)"],
            ["Clan name syllable", "-ea", "Races of Stone (3.5e)"]
        ]);
    });

    it("says why a joining letter was added, with the book its rule is from", () => {
        renderSources(joinedSurname);
        expect(rows()[3]).toEqual([
            "Joining letter",
            "-e- added so the components join smoothly",
            "rule from Dragon #251"
        ]);
        expect(document.querySelector(".name-sources-from cite").textContent).toBe("Dragon #251");
    });

    it("says why a joining letter was added only when the part says, as names saved by 4.1.5 or earlier do not", () => {
        const saved = {
            ...elf,
            name: "Alera Starym",
            parts: [elf.parts[0], joint("tj1", "joining letter", "e"), ...elf.parts.slice(1)]
        };
        renderSources(saved);
        expect(rows()[1]).toEqual(["Joining letter", "-e- added so the components join smoothly"]);
    });

    it("says what each part is, then credits its sources on a line of its own; no separate tables row", () => {
        const sourced = { ...drow, parts: drow.parts.map((p) => (p.meaning ? { ...p, sources: DRAGON_267 } : p)) };
        renderSources(sourced);
        expect(rows()[0]).toEqual(["Prefix", 'vic- means "Dagger, knife"', "Dragon #267"]);
        expect(rows().find(([label]) => label === "House name suffix")).toEqual([
            "House name suffix",
            '-re means "Fell powers"',
            "Dragon #267"
        ]);
        expect(rows().map(([label]) => label)).not.toContain("Tables");
        expect(document.querySelector(".name-sources-from cite").textContent).toBe("Dragon #267");
    });

    it("shows up to two sources, separated as citations; from three, the first and a button for the rest", () => {
        const family = (sources) => ({ ...elf, parts: [...elf.parts.slice(0, 2), { ...elf.parts[2], sources }] });
        renderSources(family([book("Races of the Wild (3.5e)"), book("Dragon #251")]));
        expect(rows().at(-1)[2]).toBe("Races of the Wild (3.5e); Dragon #251");
        expect(moreButtons()).toEqual([]);

        renderSources(family([book("Cormanthyr"), book("Elves of Evermeet (2e)"), book("Dragon #251")]));
        const [more] = moreButtons();
        const rest = document.querySelector(".name-sources-from .name-sources-rest");
        const shown = () => [more.textContent, more.getAttribute("aria-expanded"), rest.hidden];
        expect(shown()).toEqual(["and 2 more", "false", true]);
        more.click();
        expect(shown()).toEqual(["show fewer", "true", false]);
        expect(rest.textContent).toBe("; Elves of Evermeet (2e); Dragon #251");
        more.click();
        expect(shown()).toEqual(["and 2 more", "false", true]);
    });

    it("words a split component as cut from its names: up to three in full, then two and a button", () => {
        const cut = (from) => ({ ...elf, parts: [{ ...elf.parts[0], from }, ...elf.parts.slice(1)] });
        renderSources(cut(["Alarra", "Alavara", "Alais"]));
        expect(rows()[0]).toEqual(["Prefix", "al- cut from Alarra, Alavara and Alais", "Cormanthyr"]);
        renderSources(cut(["Alarra", "Alavara", "Alais", "Alea"]));
        const [more] = moreButtons();
        expect(more.textContent).toBe("and 2 more names");
        const rest = document.querySelector(".name-sources-text .name-sources-rest");
        expect([rest.hidden, rest.textContent]).toEqual([true, ", Alais, Alea"]);
    });

    it("says a split component's names and books are examples when it was cut from more than it cites", () => {
        const cut = (more) => ({
            ...elf,
            parts: [
                { ...elf.parts[0], from: ["Alarra", "Alavara", "Alais", "Alea", "Alin"], ...more },
                ...elf.parts.slice(1)
            ]
        });
        renderSources(cut({ fromTotal: 18, sourcesTotal: 24 }));
        expect(visibleText(".name-sources-text")).toBe("al- cut from 18 names in 24 books; examples: Alarra, Alavara");
        expect(moreButtons()[0].textContent).toBe("and 3 more examples");
        expect(rows()[0][2]).toBe("examples from: Cormanthyr");
        // the books' wrapper widens its spaces to part one title from the next, so the label stays outside it
        expect(document.querySelector(".name-sources-books").textContent).toBe("Cormanthyr");
        renderSources(cut({ fromTotal: 6, sourcesTotal: 1 }));
        expect(visibleText(".name-sources-text")).toContain("cut from 6 names in 1 book; examples:");
        renderSources(cut({ fromTotal: 5, sourcesTotal: 1 }));
        expect(visibleText(".name-sources-text")).toBe("al- cut from Alarra, Alavara");
        expect(rows()[0][2]).toBe("Cormanthyr");
    });

    it("labels five names saved before the totals were kept as examples, without totals", () => {
        const old = {
            ...elf,
            parts: [{ ...elf.parts[0], from: ["Alarra", "Alavara", "Alais", "Alea", "Alin"] }, ...elf.parts.slice(1)]
        };
        renderSources(old);
        expect(visibleText(".name-sources-text")).toBe("al- cut from names; examples: Alarra, Alavara");
        expect(moreButtons()[0].textContent).toBe("and 3 more examples");
    });

    it("draws a split component saved with neither its names nor a total (a shape the saved-name check accepts)", () => {
        const bare = { ...elf, parts: [{ ...elf.parts[0], from: undefined }, ...elf.parts.slice(1)] };
        expect(() => renderSources(bare)).not.toThrow();
    });

    const cites = () =>
        [...document.querySelectorAll(".name-sources-books cite")].map((cite) => [
            cite.textContent,
            cite.className,
            cite.querySelector("svg")?.getAttribute("aria-label") ?? null,
            cite.querySelector("use")?.getAttribute("href") ?? null
        ]);
    const citing = (source) => ({ ...elf, parts: [...elf.parts.slice(0, 2), published("Isprathas", [source])] });
    const shownCite = (source) => {
        renderSources(citing(source));
        return cites().at(-1);
    };

    it("colors each book by its kind, and marks each kind with a mark a screen reader names", () => {
        expect(shownCite({ ...book("Cormanthyr"), setting: "realms" })).toEqual([
            "Cormanthyr",
            "source-kind source-kind-official",
            "official Forgotten Realms",
            "#icon-source-official"
        ]);
        expect(shownCite({ ...book("Dragon #281"), setting: "neutral" })).toEqual([
            "Dragon #281",
            "source-kind source-kind-neutral",
            "setting-neutral",
            "#icon-source-neutral"
        ]);
        expect(shownCite(book("Forum answer by Ed Greenwood (Realms creator)", "creator"))).toEqual([
            "Forum answer by Ed Greenwood (Realms creator)",
            "source-kind source-kind-creator",
            "creator or author",
            "#icon-source-creator"
        ]);
        expect(shownCite(book("Baldur's Gate 3", "licensed"))).toEqual([
            "Baldur's Gate 3",
            "source-kind source-kind-licensed",
            "licensed",
            "#icon-source-licensed"
        ]);
        expect(shownCite({ ...book("Uncaged: Faces of Sigil (2e)"), setting: "cosmology" })).toEqual([
            "Uncaged: Faces of Sigil (2e)",
            "source-kind source-kind-cosmology",
            "Realms cosmology",
            "#icon-source-cosmology"
        ]);
    });

    it("draws the mark as an image a screen reader reaches, unlike other icons", () => {
        renderSources(citing({ ...book("Cormanthyr"), setting: "realms" }));
        const mark = [...document.querySelectorAll(".name-sources-books .source-kind-mark")].at(-1);
        expect(mark.getAttribute("role")).toBe("img");
        expect(mark.hasAttribute("aria-hidden")).toBe(false);
    });

    it("leaves a source that says nothing about its world plain, as older saved names do", () => {
        expect(shownCite(book("Dragon #251"))).toEqual(["Dragon #251", "", null, null]);
    });

    it("keeps a mark on the line of its title’s first word", () => {
        renderSources(citing({ ...book("Races of the Wild (3.5e)"), setting: "neutral" }));
        const start = [...document.querySelectorAll(".source-kind-start")].at(-1);
        expect(start.textContent).toBe("Races");
        expect(start.firstElementChild.tagName).toBe("svg");
    });

    it("has a symbol on the page for each mark it draws, and the key shows the same ones", () => {
        const key = [...document.querySelectorAll(".source-key li")].map((item) => [
            item.firstElementChild.getAttribute("class"),
            item.querySelector("use")?.getAttribute("href") ?? null
        ]);
        expect(key).toEqual([
            ["source-kind source-kind-official", "#icon-source-official"],
            ["source-kind source-kind-creator", "#icon-source-creator"],
            ["source-kind source-kind-neutral", "#icon-source-neutral"],
            ["source-kind source-kind-cosmology", "#icon-source-cosmology"],
            ["source-kind source-kind-licensed", "#icon-source-licensed"]
        ]);
        expect(document.querySelector("symbol#icon-source-official")).not.toBeNull();
        expect(document.querySelector("symbol#icon-source-creator")).not.toBeNull();
        expect(document.querySelector("symbol#icon-source-neutral")).not.toBeNull();
        expect(document.querySelector("symbol#icon-source-cosmology")).not.toBeNull();
        expect(document.querySelector("symbol#icon-source-licensed")).not.toBeNull();
    });

    it("says a source is Ed Greenwood’s own unless its title already names its author", () => {
        const own = book("The Border Kingdoms (5e)", "creator");
        const forum = book("a forum answer by Ed Greenwood, the Realms' creator", "creator");
        renderSources({ ...elf, parts: [...elf.parts.slice(0, 2), published("Isprathas", [own])] });
        expect(rows().at(-1)[2]).toBe("The Border Kingdoms (5e) (Ed Greenwood’s own)");
        renderSources({ ...elf, parts: [...elf.parts.slice(0, 2), published("Isprathas", [forum])] });
        expect(rows().at(-1)[2]).toBe(forum.title);
        expect(formatSourceTitle(book("Cormanthyr"))).toBe("Cormanthyr");
        const erin = book("Lonely Planet Vayemniri (blog by Erin M. Evans, Realms novelist, 2015)", "creator");
        expect(formatSourceTitle(erin)).toBe(erin.title);
    });

    it("names the published family names a Common-form family name's words appear in", () => {
        const render = (part) => renderSources(withFamily(part, "Alra Stargaze"));
        render(stargaze({ words: STARGAZE_WORDS }));
        expect(rows().slice(-2)).toEqual([
            ["Family name, first word", '"star" as in Starbrow and Starfall', "Lost Empires of Faerun; Cormanthyr"],
            ["Family name, second word", '"gaze" as in Moongaze', "Lost Empires of Faerun"]
        ]);
        render(
            stargaze({
                words: [
                    { ...STARGAZE_WORDS[0], names: ["Starbrow", "Starfall", "Stardancer", "Starwind"] },
                    STARGAZE_WORDS[1]
                ]
            })
        );
        expect(moreButtons().map((b) => b.textContent)).toEqual(["and 2 more names"]);
        render(stargaze({ wordsFrom: "published elf family names" }));
        expect(rows().at(-1)).toEqual([
            "Family name",
            'Stargaze: "star" and "gaze"',
            "words from published elf family names"
        ]);
    });

    it("gives each list word its meaning, marking a word joined to another as its start or end", () => {
        renderSources(bahamut);
        const from = "Races of the Dragon (3.5e)";
        expect(rows()).toEqual([
            ["Draconic word", 'vyth- means "steel"', from],
            ["Draconic word", '-jhank means "hammer"', from],
            ["Draconic word", 'ux means "platinum"', from],
            ["Draconic word", 'thurirl means "clever"', from]
        ]);
    });

    it("lists a split component by the names it was cut from, without a meaning", () => {
        const mixed = {
            ...elf,
            name: "Sapral Alra",
            parts: [meaning("t0", "prefix", "sap", "Sapphire"), split("t1", "suffix", "ral")]
        };
        renderSources(mixed);
        expect(rows()[1]).toEqual(["Suffix", "-ral cut from Alarra"]);
    });

    it("shows the books each part of a name cut from published names comes from", () => {
        renderSources(elf);
        expect(rows()).toEqual([
            ["Prefix", "al- cut from Alarra", "Cormanthyr"],
            ["Suffix", "-ra cut from Amra"],
            ["Family name", "Starym", "Cormanthyr"]
        ]);
    });

    it("names the published first name a built one matches when the clan comes first", () => {
        const clan = published("Kerrhylon", [book("Player's Handbook (5e)")], { key: "clan", role: "clan name" });
        const result = {
            name: "Kerrhylon Arjhan",
            sex: "male",
            subrace: "tymanther",
            shape: ["prefix", "suffix"],
            published: { sources: [book("Player's Handbook (5e)")] },
            parts: [clan, joint("s1", "space", " "), split("g0", "prefix", "arj"), split("g1", "suffix", "han")]
        };
        renderSources(result);
        expect(rows()[0]).toEqual(["Published name", "Arjhan", "Player's Handbook (5e)"]);
    });

    it("notes a published match with its sources, in the order the core gives", () => {
        const ed = book("a forum answer by Ed Greenwood, the Realms' creator", "creator");
        renderSources({ ...elf, published: { sources: [ed, book("Cormanthyr")] } });
        expect(rows()[0]).toEqual([
            "Published name",
            "Alra",
            "a forum answer by Ed Greenwood, the Realms' creator; Cormanthyr"
        ]);
        renderSources({ ...elf, published: { sources: [book("Cormanthyr"), ed] } });
        expect(rows()[0][2]).toBe("Cormanthyr; a forum answer by Ed Greenwood, the Realms' creator");
    });

    it("names only the first name as published, whatever phrases and clan follow it", () => {
        const word = (key, role, text, section = "phrase") => ({ ...published(text, []), key, role, section });
        const connector = (key, text) => joint(key, "phrase word", text, "phrase");
        // the generators put every space in the first name's section (structurePart)
        const space = (key) => joint(key, "space", " ", "given");
        const given = [meaning("g0", "prefix", "uli", "Iron"), meaning("g1", "suffix", "farn", "Hammer")];
        const dwarf = (name, parts) => ({
            name,
            sex: "male",
            subrace: "duergar",
            shape: ["prefix", "suffix"],
            parts: [...given, ...parts],
            published: { sources: [book("Dragon #281")] }
        });
        const clan = (key) => [space(key), word("clan", "clan name", "Anvilbreaker", "family")];
        renderSources(
            dwarf("Ulifarn Than Droon Anvilbreaker", [
                space("p2"),
                connector("p3", "Than"),
                space("p4"),
                word("parent", "parent's name", "Droon"),
                ...clan("p6")
            ])
        );
        expect(rows()[0]).toEqual(["Published name", "Ulifarn", "Dragon #281"]);
        renderSources(
            dwarf("Ulifarn Anvilbreaker, son of Droon, of Tethyamar", [
                ...clan("p2"),
                connector("p4", ","),
                space("p5"),
                connector("p6", "son of"),
                space("p7"),
                word("parent", "parent's name", "Droon"),
                connector("p9", ","),
                space("p10"),
                connector("p11", "of"),
                space("p12"),
                word("place", "place", "Tethyamar")
            ])
        );
        expect(rows()[0]).toEqual(["Published name", "Ulifarn", "Dragon #281"]);
    });

    it("gives a name's printed pronunciation with a dot between syllables, naming its book only when it is not the first one shown", () => {
        const own = "Mayhem in the Earthspur Mines (5e)";
        const spoken = { pronunciation: "AT-ee-ah", pronunciationSource: own };
        const render = (sources) =>
            renderSources({ ...elf, subrace: "faerunian", parts: [published("Atia", sources, spoken)] });
        render([book(own)]);
        expect(rows()[0].slice(1)).toEqual(["Atia (AT\u202f·\u202fee\u202f·\u202fah)", own]);
        render([book("Cormanthyr"), book(own)]);
        expect(rows()[0].slice(1)).toEqual([
            "Atia (AT\u202f·\u202fee\u202f·\u202fah)",
            `Cormanthyr; ${own} · pronunciation from ${own}`
        ]);
    });

    it("gives the printed pronunciation of a name saved without its books", () => {
        const spoken = { pronunciation: "AT-ee-ah", pronunciationSource: "Cormanthyr" };
        renderSources({ ...elf, subrace: "faerunian", parts: [published("Atia", [], spoken)] });
        expect(rows()[0].slice(1)).toEqual(["Atia (AT\u202f·\u202fee\u202f·\u202fah)"]);
    });

    it("gives the printed pronunciation of a published name that a built one matches", () => {
        const own = "Mayhem in the Earthspur Mines (5e)";
        const spoken = { pronunciation: "AL-rah", pronunciationSource: own };
        renderSources({ ...elf, published: { sources: [book(own)], ...spoken } });
        expect(rows()[0]).toEqual(["Published name", "Alra (AL\u202f·\u202frah)", own]);
    });

    it("gives a name that has both a meaning and a printed pronunciation both", () => {
        const own = "Mayhem in the Earthspur Mines (5e)";
        const both = { pronunciation: "AT-ee-ah", pronunciationSource: own, meaning: "gift", meaningSource: own };
        renderSources({ ...elf, subrace: "faerunian", parts: [published("Atia", [book(own)], both)] });
        expect(rows()[0][1]).toBe('Atia (AT\u202f·\u202fee\u202f·\u202fah) means "gift"');
    });

    it("gives a particle that carries a meaning its own row, in the name's order, and other phrase words none", () => {
        const shining = book("Empires of the Shining Sea (2e)");
        const particle = (key, text, meaning) => ({
            ...joint(key, "phrase word", text, "phrase"),
            meaning,
            sources: [shining]
        });
        const space = (key) => joint(key, "space", " ", "given");
        renderSources({
            name: "Alim yn Atsel al Dian",
            sex: "male",
            subrace: "calishite",
            parts: [
                { ...published("Alim", [shining]), key: "given", role: "first name", section: "given" },
                space("s1"),
                particle("p2", "yn", "son of"),
                space("s3"),
                { ...published("Atsel", [shining]), key: "parent", role: "parent's name", section: "phrase" },
                space("s5"),
                particle("p6", "al", "of the family"),
                space("s7"),
                published("Dian", [shining])
            ]
        });
        expect(rows().map(([label, text]) => [label, text])).toEqual([
            ["First name", "Alim"],
            ["Particle", 'yn means "son of"'],
            ["Parent’s name", "Atsel"],
            ["Particle", 'al means "of the family"'],
            ["Family name", "Dian"]
        ]);
        expect(rows()[1][2]).toBe(shining.title);
    });

    it("gives a published family name's translation, naming its book only when it is another", () => {
        const render = (sources) => renderSources(withFamily(galanodel(sources), "Alra Galanodel"));
        render([book("Player's Handbook (5e)")]);
        expect(rows().at(-1)).toEqual(["Family name", 'Galanodel means "Moonwhisper"', "Player's Handbook (5e)"]);
        render([book("Xanathar's Guide to Everything (5e)"), book("Player's Handbook (5e)")]);
        expect(rows().at(-1)[2]).toBe(
            "Xanathar's Guide to Everything (5e); Player's Handbook (5e) · meaning from Player's Handbook (5e)"
        );
    });

    it("says what a place is, naming the description's book only when it is another", () => {
        const render = (sources) =>
            renderSources(
                withFamily(
                    published("Iltkazar", sources, {
                        key: "place",
                        role: "place",
                        description: "Last standing kingdom of Shanatar",
                        descriptionSource: "Underdark (3.5e)"
                    }),
                    "Alra, of Iltkazar"
                )
            );
        render([book("Underdark (3.5e)")]);
        expect(rows().at(-1)).toEqual(["Place", "Iltkazar: Last standing kingdom of Shanatar", "Underdark (3.5e)"]);
        render([book("Champions of Valor (3.5e)")]);
        expect(rows().at(-1)[2]).toBe("Champions of Valor (3.5e) · description from Underdark (3.5e)");
    });

    it("gives every meaning a name was published with, and their sources in the same order", () => {
        const phb = book("Player's Handbook (5e)");
        const lonely = "Lonely Planet Vayemniri (blog by Erin M. Evans, Realms novelist, 2015)";
        const part1 =
            "On Playing a Dragonborn in the Forgotten Realms: Part 1 (blog by Erin M. Evans, Realms novelist, 2015)";
        const clan = {
            ...galanodel([phb]),
            text: "Kepeshkmolik",
            meaning: "storm skin",
            meaningSource: lonely,
            otherMeanings: [{ meaning: "lightning hide", meaningSource: part1 }]
        };
        renderSources(withFamily(clan, "Alra Kepeshkmolik"));
        expect(rows().at(-1)).toEqual([
            "Family name",
            'Kepeshkmolik means "storm skin" or "lightning hide"',
            `Player's Handbook (5e) · meanings from ${lonely}; ${part1}`
        ]);
    });

    it("names one book once however many meanings it gives, and not again when it is the name's own", () => {
        const stone = "Races of Stone (3.5e)";
        const several = {
            ...galanodel([book(stone)]),
            text: "Azigen",
            meaning: "Rock Stone",
            meaningSource: stone,
            otherMeanings: [{ meaning: "From the Stone and Rock", meaningSource: stone }]
        };
        const said = 'Azigen means "Rock Stone" or "From the Stone and Rock"';
        renderSources(withFamily(several, "Alra Azigen"));
        expect(rows().at(-1)).toEqual(["Family name", said, stone]);
        renderSources(withFamily({ ...several, sources: [book("Cormanthyr"), book(stone)] }, "Alra Azigen"));
        expect(rows().at(-1)[2]).toBe(`Cormanthyr; ${stone} · meaning from ${stone}`);
    });

    describe("the meanings note", () => {
        const noteOf = () => document.querySelector("#nameSources .panel-note")?.textContent;
        const orc = (parts) => ({ name: "Brullok", sex: "male", subrace: "orc", parts });
        const noMeaning = published("Brullok", [book("Volo's Guide to Monsters (5e)")]);
        const withMeaning = published("Galanodel", [book("Player's Handbook (5e)")], {
            meaning: "Moonwhisper",
            meaningSource: "Player's Handbook (5e)"
        });

        it("tells a species whose names carry no meanings, so the empty meanings are not taken for a fault", () => {
            renderSources(orc([noMeaning]));
            expect(noteOf()).toBe(getLineage("orc").species.meaningsNote);
            expect(document.querySelector("#nameSources").firstElementChild.className).toBe("panel-note");
        });

        it("says nothing once any part has a known meaning", () => {
            renderSources(orc([noMeaning, withMeaning]));
            expect(noteOf()).toBeUndefined();
        });

        it("says nothing for a species without a note, whatever its parts' meanings", () => {
            renderSources(elf);
            expect(noteOf()).toBeUndefined();
            expect(document.querySelector("#nameSources").childNodes[0].className).toBe("name-sources-row");
        });

        it("draws a name saved under a lineage this version does not know, without a note", () => {
            renderSources({ ...elf, subrace: "unknown-lineage" });
            expect(noteOf()).toBeUndefined();
            expect(rows()).toHaveLength(3);
        });
    });

    it("keeps a published part's note after its text and gives the row its value and books containers", () => {
        const noted = published("Starym", [book("Cormanthyr")], { note: "Also spelled Starim" });
        renderSources({ ...elf, parts: [...elf.parts.slice(0, 2), noted] });
        const row = document.querySelectorAll(".name-sources-row")[2];
        expect(row.querySelector(".name-sources-text").textContent).toBe("Starym. Also spelled Starim");
        expect(row.querySelector(".name-sources-value > .name-sources-text")).not.toBeNull();
        expect(row.querySelector(".name-sources-value > .name-sources-from > .name-sources-books").textContent).toBe(
            "Cormanthyr"
        );
        renderSources({ ...elf, parts: [...elf.parts.slice(0, 2), published("Starym", [book("Cormanthyr")])] });
        expect(document.querySelectorAll(".name-sources-row")[2].querySelector(".name-sources-text").textContent).toBe(
            "Starym"
        );
    });

    it("gives the button for the hidden names a tooltip with them, without the leading separator", () => {
        const cut = ["Alarra", "Alavara", "Alais", "Alea"];
        renderSources({ ...elf, parts: [{ ...elf.parts[0], from: cut }, ...elf.parts.slice(1)] });
        expect(moreButtons()[0].title).toBe("Alais, Alea");
    });

    it("shows a name saved by an older version, which cites its tables apart and gives parts no sources", () => {
        renderSources({ ...drow, tables: "By Any Other Name: The Drow (Dragon #267)" });
        expect(rows()[0]).toEqual(["Prefix", 'vic- means "Dagger, knife"']);
        expect(rows().map(([label]) => label)).not.toContain("Tables");
    });
});

describe("the link to the species' lore", () => {
    const loreLink = () => document.querySelector("#nameSources > :last-child a");

    it.each([
        ["an elf", elf, "Elven Etymology & Realmslore", "#lore-elves"],
        ["a drow, who is an elf", drow, "Elven Etymology & Realmslore", "#lore-elves"],
        ["a dragonborn of Bahamut", bahamut, "Dragonborn Etymology & Realmslore", "#lore-dragonborn"]
    ])("ends the panel for %s, naming the species", (_, result, text, href) => {
        renderSources(result);
        expect(loreLink().textContent).toBe(text);
        expect(loreLink().getAttribute("href")).toBe(href);
    });

    it("is replaced, not added to, when another name is shown", () => {
        renderSources(elf);
        renderSources(bahamut);
        expect(document.querySelectorAll("#nameSources a[href^='#lore']")).toHaveLength(1);
        expect(loreLink().getAttribute("href")).toBe("#lore-dragonborn");
    });

    it("ends a panel that shows only a note and a published name too", () => {
        renderSources({ ...bahamut, parts: [] });
        expect(loreLink().getAttribute("href")).toBe("#lore-dragonborn");
    });

    it("leaves it out for a name saved with a lineage no species offers", () => {
        renderSources({ ...elf, subrace: "gnome-of-another-version" });
        const drawn = [...document.querySelector("#nameSources").childNodes];
        expect(drawn.map((node) => node.className)).toEqual(elf.parts.map(() => "name-sources-row"));
    });
});
