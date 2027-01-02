import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    renderButtonConfirmation,
    endCardConfirmations,
    focusPart,
    renderGlint,
    openPartPicker as openPicker,
    renderPickers,
    renderResult
} from "../js/ui.js";
import { readPage } from "./helpers/files.js";
import {
    bahamut,
    book,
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

// Rendering uses the real page markup, so a renamed or removed element fails here rather than on the live site.
const page = readPage();
const $ = (id) => document.getElementById(id);
const openPartPicker = (tabs, part) =>
    openPicker(
        tabs.map((tab) => ({ unavailable: new Set(), ...tab })),
        part
    );
const handlers = { onToggleLock: vi.fn(), onChoose: vi.fn() };
const wordMeanings = () => [...document.querySelectorAll(".name-word-meaning")].map((m) => m.textContent);
const partMeanings = () => [...document.querySelectorAll(".name-part-meaning")].map((m) => m.textContent);
// the letters of each word as shown, without the captions above its components
const shownWords = () =>
    [...document.querySelectorAll(".name-word-parts")].map((w) =>
        [...w.querySelectorAll(".name-part-text, .name-part-joint")].map((n) => n.textContent).join("")
    );

beforeEach(() => {
    document.documentElement.innerHTML = page;
});

describe("renderResult", () => {
    it("groups parts into words, so a narrow screen never wraps inside a word", () => {
        renderResult(drow, new Set(), handlers);
        expect(shownWords()).toEqual(["Vic'ril", "Quarlin", "Baenre"]);
    });

    it("keeps a built surname with a joining letter as one word", () => {
        renderResult(joinedSurname, new Set(), handlers);
        expect(shownWords()).toEqual(["Lamath", "Kerelar"]);
        expect(partMeanings()).toEqual(["Song", "Star", "Wolf", "Storm"]);
    });

    it("shows each table meaning over its own component, and a house's phrase over the whole house", () => {
        renderResult(drow, new Set(), handlers);
        expect(partMeanings()).toEqual(["Dagger", "Bandit", "Aged", "Shadow"]);
        const caption = (key) => document.querySelector(`[data-key="${key}"] .name-part-meaning`);
        expect(caption("f2").textContent).toBe("Bandit");
        expect(caption("n0")).toBeNull();
        expect(wordMeanings()).toEqual(["", "", "Blessed by fell powers"]);
    });

    it("offers a part before the surname in front of the word that leads into it", () => {
        const space = (key) => ({ key, role: "space", text: " ", kind: "joint" });
        const name = (key, text, section) => ({ key, role: "name", text, method: "published", kind: "whole", section });
        const mac = { key: "p2", role: "phrase word", text: "mac", kind: "joint", section: "phrase" };
        const result = {
            name: "Bredna mac Hilda",
            subrace: "shield-dwarf",
            parts: [name("given", "Bredna", "given"), space("s1"), mac, space("s3"), name("clan", "Hilda", "family")]
        };
        const spec = { control: "optional_before_family", on: false, addLabel: "Add", removeLabel: "Remove" };
        renderResult(result, new Set(), { ...handlers, structure: { controls: [spec], onChange: vi.fn() } });
        const steps = document.querySelectorAll('[data-control="optional_before_family"]');
        expect(steps).toHaveLength(1);
        expect(steps[0].nextElementSibling.textContent).toBe("mac");
    });

    it("shows a particle's meaning over it, and nothing over the English words of a phrase", () => {
        const joint = (key, text, gloss) => ({
            key,
            role: "phrase word",
            text,
            kind: "joint",
            section: "phrase",
            ...gloss
        });
        const space = (key) => ({ key, role: "space", text: " ", kind: "joint" });
        const name = (key, text, section) => ({ key, role: "name", text, method: "published", kind: "whole", section });
        const withPhrase = (connector) => ({
            name: `Cuva ${connector.text} Grumm`,
            subrace: "duergar",
            parts: [
                name("given", "Cuva", "given"),
                space("s1"),
                connector,
                space("s3"),
                name("parent", "Grumm", "phrase")
            ]
        });
        renderResult(withPhrase(joint("p2", "Than", { meaning: "child of" })), new Set(), handlers);
        expect(wordMeanings()).toEqual(["", "child of", ""]);
        renderResult(withPhrase(joint("p2", "son of")), new Set(), handlers);
        expect(wordMeanings()).toEqual(["", "", ""]);
    });

    it("gives the word that brings a phrase in a lock and no picker, and other joints neither", () => {
        const word = (key, text) => ({ key, role: "phrase word", text, kind: "joint", section: "phrase" });
        const space = (key) => ({ key, role: "space", text: " ", kind: "joint" });
        const name = (key, text, section) => ({ key, role: "name", text, method: "published", kind: "whole", section });
        const result = {
            name: "Bredna, daul of Hilda",
            subrace: "shield-dwarf",
            parts: [
                name("given", "Bredna", "given"),
                word("p1", ","),
                space("s2"),
                word("parent_word", "daul of"),
                space("s4"),
                name("parent", "Hilda", "phrase")
            ]
        };
        const lockOf = (key) => document.querySelector(`[data-key="${key}"] .name-part-lock`);
        const onToggleLock = vi.fn();
        renderResult(result, new Set(), { ...handlers, onToggleLock });
        expect(shownWords()).toEqual(["Bredna,", "daul of", "Hilda"]);
        expect(document.querySelectorAll(".name-part-lock")).toHaveLength(3);
        const lock = lockOf("parent_word");
        expect(lock.getAttribute("aria-label")).toBe("Lock the word “daul of”");
        expect(lock.getAttribute("aria-pressed")).toBe("false");
        expect(document.querySelector('[data-key="parent_word"] .name-part-text')).toBeNull();
        lock.click();
        expect(onToggleLock).toHaveBeenCalledWith("parent_word");
        renderResult(result, new Set(["parent_word"]), handlers);
        expect(lockOf("parent_word").getAttribute("aria-pressed")).toBe("true");
        expect(lockOf("parent_word").closest(".is-locked")).not.toBeNull();
        expect(lockOf("parent").closest(".is-locked")).toBeNull();
    });

    it("puts a whole word's caption over its letters alone, clear of the + or - in its row", () => {
        const captionedBy = (control, result) => {
            const spec = { control, on: true, addLabel: "Add", removeLabel: "Remove" };
            renderResult(result, new Set(), { ...handlers, structure: { controls: [spec], onChange: vi.fn() } });
            const step = document.querySelector(`[data-control="${control}"]`);
            const caption = [...step.closest(".name-word").querySelectorAll(".name-word-meaning")].find(
                (m) => m.textContent
            );
            expect(caption.parentElement.contains(step)).toBe(false);
            const letters = caption.parentElement.querySelectorAll(".name-part-text, .name-part-joint");
            return [caption.textContent, [...letters].map((n) => n.textContent).join("")];
        };
        const whole = (key, text, section) => ({
            key,
            role: "name",
            text,
            method: "published",
            kind: "whole",
            section
        });
        const space = (key) => ({ key, role: "space", text: " ", kind: "joint" });
        const mac = { key: "parent_surname_word", role: "phrase word", text: "mac", kind: "joint", section: "phrase" };
        const earthfast = {
            name: "Bredna mac Hilda",
            subrace: "shield-dwarf",
            parts: [
                whole("given", "Bredna", "given"),
                space("s1"),
                { ...mac, meaning: "daughter of" },
                space("s3"),
                whole("parent_surname", "Hilda", "family")
            ]
        };
        expect(captionedBy("optional_before_family", earthfast)).toEqual(["daughter of", "mac"]);
    });

    it("captions every list word, a lone word capitalized and ux shown as printed", () => {
        renderResult(bahamut, new Set(), handlers);
        expect(shownWords()).toEqual(["Vythjhank", "ux", "Thurirl"]);
        expect(partMeanings()).toEqual(["steel", "hammer", "platinum", "clever"]);
    });

    it("shows no caption over a Common-form family name, which is already English words", () => {
        renderResult(withFamily(stargaze({ words: STARGAZE_WORDS }), "Alra Stargaze"), new Set(), handlers);
        expect(wordMeanings().at(-1)).toBe("");
        expect(partMeanings().at(-1)).toBe("");
    });

    it("captions only the table components of a built word, never a split component", () => {
        const mixed = {
            ...elf,
            name: "Sapral Alra",
            parts: [
                meaning("t0", "prefix", "sap", "Sapphire"),
                split("t1", "suffix", "ral"),
                split("n0", "family prefix", "al", "family"),
                split("n1", "family suffix", "ra", "family")
            ]
        };
        renderResult(mixed, new Set(), handlers);
        expect(partMeanings()).toEqual(["Sapphire", "", "", ""]);
        expect(wordMeanings()).toEqual(["", ""]);
    });

    it("shows a dwarf name's table meanings only, never an unknown one, since no dwarf name or clan has a meaning", () => {
        const builtDwarf = {
            name: "Tenured Ridaugaur",
            sex: "feminine",
            subrace: "duergar",
            parts: [
                meaning("g0", "prefix", "tenu", "Gold"),
                split("g1", "suffix", "red"),
                published("Ridaugaur", [book("Races of Faerun")], { key: "clan", role: "clan name", form: "dwarvish" })
            ]
        };
        renderResult(builtDwarf, new Set(), handlers);
        expect(partMeanings()).toEqual(["Gold", "", ""]);
        expect(wordMeanings()).toEqual(["", ""]);
    });

    it("shows no unknown meaning for an orc name, since orc names often have none", () => {
        const orc = {
            name: "Gorth Dummik",
            sex: "masculine",
            subrace: "orc",
            parts: [
                published("Gorth", [book("Volo's Guide to Monsters")], {
                    key: "given",
                    role: "first name",
                    form: "orcish"
                }),
                joint("s1", "space", " "),
                published("Dummik", [book("Volo's Guide to Monsters")], {
                    key: "surname",
                    role: "surname",
                    form: "orcish"
                })
            ]
        };
        renderResult(orc, new Set(), handlers);
        expect(partMeanings()).toEqual(["", ""]);
        expect(wordMeanings()).toEqual(["", ""]);
    });

    it("lets each component of a built house be locked on its own", () => {
        renderResult(drow, new Set(["n1"]), handlers);
        const lock = (key) => document.querySelector(`[data-key="${key}"] .name-part-lock`);
        expect(lock("n0").getAttribute("aria-pressed")).toBe("false");
        expect(lock("n1").getAttribute("aria-pressed")).toBe("true");
    });

    it("shows no caption over a published name no book translates, or a name cut from published names", () => {
        renderResult(elf, new Set(["t1"]), handlers);
        expect(partMeanings()).toEqual(["", "", ""]);
        expect(wordMeanings()).toEqual(["", ""]);
        const lock = document.querySelector('[data-key="t1"] .name-part-lock');
        expect(lock.getAttribute("aria-pressed")).toBe("true");
        // nor over one already in English
        const english = published("Morninglight", [book("Lost Empires of Faerun")], { form: "common" });
        renderResult(
            { ...elf, name: "Alra Morninglight", parts: [...elf.parts.slice(0, 2), english] },
            new Set(),
            handlers
        );
        expect(wordMeanings()).toEqual(["", ""]);
    });

    it("shows a published family-name translation over the name itself, so a + / - beside it does not shift it", () => {
        renderResult(withFamily(galanodel([book("Player's Handbook (5e)")]), "Alra Galanodel"), new Set(), handlers);
        expect(partMeanings()).toEqual(["", "", "Moonwhisper"]);
        expect(wordMeanings()).toEqual(["", ""]);
    });

    it("leaves apostrophes out of the script line, whose fonts cannot draw them", () => {
        renderResult(drow, new Set(), handlers);
        expect(document.getElementById("nameScript").textContent).toBe("Vicril Quarlin Baenre");
    });

    it("writes accented letters plainly and leaves punctuation out, which the script fonts draw as a box", () => {
        renderResult({ ...elf, name: "Naïlo Bhún-Taer, son of D'arn." }, new Set(), handlers);
        expect(document.getElementById("nameScript").textContent).toBe("Nailo BhunTaer son of Darn");
        renderResult({ ...elf, name: "Ærin Kelærede" }, new Set(), handlers);
        expect(document.getElementById("nameScript").textContent).toBe("Aerin Kelaerede");
    });

    it("writes the name in its lineage's script, from the species description", () => {
        const script = () => [
            document.getElementById("nameScript").dataset.script,
            document.getElementById("nameScriptLabel").textContent
        ];
        renderResult(drow, new Set(), handlers);
        expect(script()).toEqual(["espruar", "Written in Espruar, the elven alphabet"]);
        renderResult(elf, new Set(), handlers);
        expect(script()).toEqual(["espruar", "Written in Espruar, the elven alphabet"]);
        renderResult({ ...elf, subrace: "shield-dwarf" }, new Set(), handlers);
        expect(script()).toEqual(["dethek", "Written in Dethek, the dwarven runes"]);
        renderResult({ ...elf, subrace: "orc" }, new Set(), handlers);
        expect(script()).toEqual(["dethek", "Written in Dethek, the dwarven runic script used by orcs"]);
        for (const subrace of ["tymanther", "bahamut"]) {
            renderResult({ ...elf, subrace }, new Set(), handlers);
            expect(script()).toEqual(["iokharic", "Written in Iokharic, the draconic script"]);
        }
    });

    it("can return keyboard focus to a part after redrawing it", () => {
        renderResult(elf, new Set(), handlers);
        focusPart("t1", "lock");
        expect(document.activeElement).toBe(document.querySelector('[data-key="t1"] .name-part-lock'));
    });
});

describe("renderResult: the name read to screen readers", () => {
    const nameText = () => document.getElementById("nameText").textContent;
    const firstName = (sources) => published("Dorn", sources, { key: "given", role: "first name", section: "given" });
    const dwarf = (sources) => ({
        name: "Dorn Ironfist",
        sex: "male",
        subrace: "shield-dwarf",
        parts: [firstName(sources), joint("s1", "space", " "), published("Ironfist", [book("Dwarves Deep")])]
    });

    it("says a built name that matches a published one has a published first name", () => {
        renderResult({ ...elf, published: { sources: [book("Cormanthyr")] } }, new Set(), handlers);
        expect(nameText()).toBe("Alra Starym, a published first name");
    });

    it("says a full name has a published first name, and one from Ed Greenwood is his", () => {
        renderResult(dwarf([book("Dwarves Deep")]), new Set(), handlers);
        expect(nameText()).toBe("Dorn Ironfist, a published first name");
        renderResult(dwarf([book("a forum answer", "creator")]), new Set(), handlers);
        expect(nameText()).toBe("Dorn Ironfist, a first name used by Ed Greenwood");
    });

    it("credits a creator source to the author its title names", () => {
        const blog = book("On Playing a Dragonborn (blog by Erin M. Evans, Realms novelist, 2015)", "creator");
        renderResult(dwarf([blog]), new Set(), handlers);
        expect(nameText()).toBe("Dorn Ironfist, a first name used by Erin M. Evans");
    });

    it("says only the name when the first name is built and matches no published one, whatever the surname", () => {
        renderResult(elf, new Set(), handlers);
        expect(nameText()).toBe("Alra Starym");
    });
});

describe("openPartPicker", () => {
    HTMLDialogElement.prototype.showModal ??= function showModal() {
        this.open = true;
    };
    const details = () => [...document.querySelectorAll(".part-picker-option")].map((o) => o.textContent);

    it("shows a published house's book when it has no meaning, and a creator credit as such", () => {
        const house = (text, sources) => ({ ...published(text, sources), role: "house" });
        const tab = {
            kind: "published",
            options: [
                house("Aleval", [book("Dragon #267")]),
                house("Isprathas", [book("The Border Kingdoms (5e)", "creator")]),
                { ...house("Baenre", [book("Drow of the Underdark")]), meaning: "Blessed" }
            ],
            onPick: vi.fn()
        };
        openPartPicker([tab], { text: "none" });
        expect(details()).toEqual([
            "AlevalDragon #267",
            "BaenreBlessedDrow of the Underdark",
            "IsprathasThe Border Kingdoms (5e) (Ed Greenwood’s own)"
        ]);
    });

    it("shows a place's description on its own line above the book", () => {
        const place = {
            ...published("Iltkazar", [book("Underdark (3.5e)")], { key: "place", role: "place" }),
            description: "Last standing kingdom of Shanatar",
            descriptionSource: "Underdark (3.5e)"
        };
        openPartPicker([{ kind: "place", options: [place], onPick: vi.fn() }], { text: "none" });
        const lines = [...document.querySelector(".part-picker-detail").children].map((line) => line.textContent);
        expect(lines).toEqual(["Last standing kingdom of Shanatar", "Underdark (3.5e)"]);
    });

    it("shows the book behind a place's description, listed for the place or not, with its creator's credit", () => {
        const describedFrom = (text, descriptionSource) => ({
            ...published(text, [book("Underdark (3.5e)"), book("The Border Kingdoms (5e)", "creator")], {
                key: "place"
            }),
            description: "Dwarf city",
            descriptionSource
        });
        const options = [
            describedFrom("Copperdelve", "The Border Kingdoms (5e)"),
            describedFrom("Earthfast", "Dwarves Deep (2e)")
        ];
        openPartPicker([{ kind: "place", options, onPick: vi.fn() }], { text: "none" });
        expect([...document.querySelectorAll(".part-picker-origin")].map((line) => line.textContent)).toEqual([
            "The Border Kingdoms (5e) (Ed Greenwood’s own)",
            "Dwarves Deep (2e)"
        ]);
    });

    it("draws no empty line for a component that has a meaning and no book", () => {
        const ro = { key: "t0", role: "suffix", text: "ro", meaning: "Summer" };
        openPartPicker([{ kind: "constructed", options: [ro], onPick: vi.fn() }], { text: "none" });
        expect(document.querySelector(".part-picker-detail").children).toHaveLength(1);
    });

    it("names the male name a derived name comes from, and the names a split component was cut from", () => {
        const derived = { key: "given", role: "first name", text: "Grugwa", method: "derived", from: "Grug" };
        const cut = { key: "g0", role: "prefix", text: "Gru", method: "split", from: ["Grug", "Gruk", "Grum", "Gruz"] };
        openPartPicker([{ kind: "published", options: [derived, cut], onPick: vi.fn() }], { text: "none" });
        expect(details()).toEqual(["Grufrom Grug, Gruk, Grum", "Grugwafemale form of Grug"]);
    });
});

describe("openPartPicker marks the current part", () => {
    Element.prototype.scrollIntoView ??= () => {};
    it("marks only the entry the name has when two share a spelling", () => {
        const ro = (meaning) => ({ key: "t0", role: "suffix", text: "ro", meaning, section: "given", kind: "suffix" });
        const tab = {
            kind: "constructed",
            options: [ro("Summer"), ro("Walker, Walks")],
            onPick: vi.fn(),
            isCurrent: true
        };
        openPartPicker([tab], ro("Walker, Walks"));
        const current = [...document.querySelectorAll('.part-picker-option[aria-current="true"]')];
        expect(current.map((o) => o.textContent)).toEqual(["roWalker, Walks"]);
    });
});

describe("openPartPicker builds a long list cheaply", () => {
    HTMLDialogElement.prototype.close ??= function close() {
        this.open = false;
    };
    const tabFor = (onPick) => ({
        kind: "constructed",
        options: ["Bo", "Al", "Cy"].map((text) => ({ key: "t0", role: "prefix", text, meaning: text })),
        onPick,
        isCurrent: true
    });

    it("scrolls to the current option once, not once per build", () => {
        const scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
        openPartPicker([tabFor(vi.fn())], { key: "t0", role: "prefix", text: "Cy", meaning: "Cy" });
        expect(scroll).toHaveBeenCalledTimes(1);
        scroll.mockRestore();
    });

    it("picks the option clicked, once, however often the picker was opened", () => {
        const onPick = vi.fn();
        openPartPicker([tabFor(vi.fn())], { text: "none" });
        openPartPicker([tabFor(onPick)], { text: "none" });
        document.querySelectorAll(".part-picker-text")[1].click();
        expect(onPick).toHaveBeenCalledTimes(1);
        expect(onPick.mock.calls[0][0].text).toBe("Bo");
    });

    it("gives the options no listeners of their own", () => {
        const spy = vi.spyOn(EventTarget.prototype, "addEventListener");
        openPartPicker([tabFor(vi.fn())], { text: "none" });
        const onOptions = spy.mock.contexts.filter((node) => node.classList?.contains("part-picker-option"));
        spy.mockRestore();
        expect(onOptions).toEqual([]);
    });
});

describe("openPartPicker with choices a lock rules out", () => {
    const options = ["Alra", "Brom", "Cade"].map((text) => ({ role: "prefix", text }));
    const open = (unavailable, more) =>
        openPartPicker([{ options, unavailable: new Set(unavailable), onPick: vi.fn(), ...more }], { text: "none" });
    const pickOf = (text) =>
        [...document.querySelectorAll(".part-picker-option")].find(
            (pick) => pick.querySelector(".part-picker-text").textContent === text
        );
    const shown = () => [...document.querySelectorAll(".part-picker-text")].map((node) => node.textContent);
    const hide = () => $("partPickerHideSwitch").click();
    afterEach(() => {
        if ($("partPickerHideSwitch").checked) hide();
    });

    it("shows them in their place, grayed out and labeled", () => {
        open([options[1]]);
        expect(shown()).toEqual(["Alra", "Brom", "Cade"]);
        expect(pickOf("Brom").getAttribute("aria-disabled")).toBe("true");
        expect(pickOf("Alra").hasAttribute("aria-disabled")).toBe(false);
        expect(pickOf("Brom").querySelector(".part-picker-name").textContent).toBe("BromUnavailable");
        expect(pickOf("Alra").textContent).not.toContain("Unavailable");
    });

    it("does nothing, and stays open, when one is chosen", () => {
        const onPick = vi.fn();
        open([options[1]], { onPick });
        pickOf("Brom").click();
        expect(onPick).not.toHaveBeenCalled();
        expect($("partPicker").open).toBe(true);
    });

    it("offers to hide them only when there are some", () => {
        open([]);
        expect($("partPickerHide").hidden).toBe(true);
        open([options[1]]);
        expect($("partPickerHide").hidden).toBe(false);
    });

    it("says why only while some are listed", () => {
        const isExplained = () => !$("partPickerUnavailableNote").hidden;
        open([]);
        expect(isExplained()).toBe(false);
        open([options[1]]);
        expect(isExplained()).toBe(true);
        hide();
        expect(isExplained()).toBe(false);
    });

    it("says later components may reroll only when they may, and leaves out a note with nothing to say", () => {
        const isShown = (id) => !$(id).closest("[hidden]");
        open([], { redrawsLater: true });
        expect(isShown("partPickerRerollNote")).toBe(true);
        open([], { redrawsLater: false });
        expect(isShown("partPickerRerollNote")).toBe(false);
        expect(isShown("partPickerNote")).toBe(false);
        open([options[1]], { redrawsLater: false });
        expect(isShown("partPickerRerollNote")).toBe(false);
        expect(isShown("partPickerUnavailableNote")).toBe(true);
    });

    it("starts with them listed after a reload, which some browsers would carry the switch over", () => {
        expect($("partPickerHideSwitch").getAttribute("autocomplete")).toBe("off");
    });

    it("hides them, and brings them back", () => {
        open([options[1]]);
        hide();
        expect(shown()).toEqual(["Alra", "Cade"]);
        hide();
        expect(shown()).toEqual(["Alra", "Brom", "Cade"]);
    });

    it("chooses the option pressed while some are hidden", () => {
        const onPick = vi.fn();
        open([options[1]], { onPick });
        hide();
        pickOf("Cade").click();
        expect(onPick).toHaveBeenCalledWith(options[2]);
    });

    it("keeps hiding them in the next picker, one with nothing to hide between them included", () => {
        open([options[1]]);
        hide();
        open([]);
        expect(shown()).toEqual(["Alra", "Brom", "Cade"]);
        open([options[0]]);
        expect(shown()).toEqual(["Brom", "Cade"]);
        expect($("partPickerHideSwitch").checked).toBe(true);
    });
});

describe("typing in an open picker", () => {
    const onPick = vi.fn();
    const open = (...texts) =>
        openPartPicker([{ options: texts.map((text) => ({ role: "prefix", text })), onPick }], {
            text: "none"
        });
    const press = (key, more) => {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more });
        (document.activeElement.closest("dialog") ? document.activeElement : $("partPicker")).dispatchEvent(event);
        return event;
    };
    const type = (text) => [...text].forEach((key) => press(key));
    const focused = () =>
        document.activeElement.closest(".part-picker-option")?.querySelector(".part-picker-text").textContent;
    beforeEach(() => {
        vi.useFakeTimers();
        onPick.mockClear();
        document.activeElement.blur();
    });
    afterEach(() => vi.useRealTimers());

    it("goes to the first option that starts with the letters, which add up", () => {
        open("Hilda", "Harn", "Alra", "Hazel", "Mira");
        type("h");
        expect(focused()).toBe("Harn");
        type("i");
        expect(focused()).toBe("Hilda");
    });

    it("starts over after a pause, not before", () => {
        open("Hilda", "Ivo", "Harn");
        type("h");
        vi.advanceTimersByTime(900);
        type("i");
        expect(focused()).toBe("Hilda");
        vi.advanceTimersByTime(1100);
        type("i");
        expect(focused()).toBe("Ivo");
    });

    it("stays where it is when nothing starts with the letters", () => {
        open("Hilda", "Ivo");
        type("hx");
        expect(focused()).toBe("Hilda");
    });

    it("ignores case and accents", () => {
        open("Árvorn", "chûmavh", "Citra");
        type("CHU");
        expect(focused()).toBe("chûmavh");
        vi.advanceTimersByTime(1100);
        type("a");
        expect(focused()).toBe("Árvorn");
    });

    it("takes a space and an apostrophe inside a name, without pressing the option", () => {
        open("the Brave", "the Grim", "G'eld", "Gar");
        type("the");
        const space = press(" ");
        const release = new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true });
        document.activeElement.dispatchEvent(release);
        expect([space.defaultPrevented, release.defaultPrevented]).toEqual([true, true]);
        type("g");
        expect(focused()).toBe("the Grim");
        vi.advanceTimersByTime(1100);
        type("g'");
        expect(focused()).toBe("G'eld");
    });

    it("leaves a space that starts nothing, and keys with a modifier, to the browser", () => {
        open("Hilda", "Ivo");
        expect(press(" ").defaultPrevented).toBe(false);
        for (const modifier of ["ctrlKey", "altKey", "metaKey"]) press("h", { [modifier]: true });
        press("Home");
        expect(focused()).toBeUndefined();
        const release = new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true });
        $("partPicker").dispatchEvent(release);
        expect(release.defaultPrevented).toBe(false);
    });

    it("leaves the option as a button, so Enter chooses it", () => {
        open("Hilda", "Ivo");
        type("i");
        expect(press("Enter").defaultPrevented).toBe(false);
        document.activeElement.click();
        expect(onPick.mock.calls[0][0].text).toBe("Ivo");
    });

    it("forgets the letters when another list is shown", () => {
        open("Hilda", "Ivo");
        type("h");
        open("Hilda", "Ivo");
        type("i");
        expect(focused()).toBe("Ivo");
    });
});

describe("renderPickers", () => {
    const settings = {
        speciesName: "elf",
        lineages: [
            { value: "high-elf", label: "any lineage" },
            { value: "drow", label: "drow" }
        ],
        styles: ["feminine", "masculine"],
        subrace: "drow",
        style: "masculine",
        expanded: true,
        hasWildMagic: true,
        settingsNote: ""
    };

    it("lists the lineages it is given, in order, by label, and shows the settings", () => {
        renderPickers(settings);
        const options = [...$("pickerLineage").options].map((o) => [o.value, o.textContent]);
        expect(options).toEqual([
            ["high-elf", "any lineage"],
            ["drow", "drow"]
        ]);
        expect([$("pickerSpecies").value, $("pickerLineage").value, $("pickerSex").value]).toEqual([
            "elf",
            "drow",
            "masculine"
        ]);
        expect($("expandedToggle").getAttribute("aria-pressed")).toBe("true");
        expect([...$("pickerSex").options].filter((o) => !o.hidden).map((o) => o.value)).toEqual([
            "feminine",
            "masculine"
        ]);
    });

    it("keeps the lineage list's options when the lineages are the same", () => {
        renderPickers(settings);
        const first = $("pickerLineage").options[0];
        renderPickers({ ...settings, subrace: "high-elf" });
        expect($("pickerLineage").options[0]).toBe(first);
    });

    it("switches Wild Magic off, showing it unpressed, where it changes nothing, and back on where it does", () => {
        renderPickers({ ...settings, hasWildMagic: false });
        expect($("expandedToggle").getAttribute("aria-disabled")).toBe("true");
        expect($("expandedToggle").getAttribute("aria-pressed")).toBe("false");
        renderPickers(settings);
        expect($("expandedToggle").hasAttribute("aria-disabled")).toBe(false);
        expect($("expandedToggle").getAttribute("aria-pressed")).toBe("true");
    });

    it("shows the settings note only when there is one", () => {
        renderPickers({ ...settings, settingsNote: "Repeats are normal." });
        expect($("settingsNote").hidden).toBe(false);
        expect($("settingsNote").textContent).toBe("Repeats are normal.");
        renderPickers(settings);
        expect($("settingsNote").hidden).toBe(true);
    });
});

describe("renderButtonConfirmation: the countdown line", () => {
    const button = () => document.getElementById("copyButton");

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("runs the line for exactly as long as the word stays", () => {
        renderButtonConfirmation(button(), "Copied");
        const lineMs = parseFloat(button().style.getPropertyValue("--confirm-ms"));
        expect(lineMs).toBeGreaterThan(0);
        vi.advanceTimersByTime(lineMs - 1);
        expect(button().hasAttribute("data-confirming")).toBe(true);
        vi.advanceTimersByTime(1);
        expect(button().hasAttribute("data-confirming")).toBe(false);
    });

    it("takes the line away with the word", () => {
        renderButtonConfirmation(button(), "Copied");
        vi.runAllTimers();
        expect(button().style.getPropertyValue("--confirm-ms")).toBe("");
    });

    it("draws one hidden-from-readers border line, however often it is pressed", () => {
        renderButtonConfirmation(button(), "Copied");
        renderButtonConfirmation(button(), "Copied");
        const lines = button().querySelectorAll(".button-countdown");
        expect(lines).toHaveLength(1);
        expect(lines[0].getAttribute("aria-hidden")).toBe("true");
    });

    it("starts the line again when pressed again", () => {
        renderButtonConfirmation(button(), "Copied");
        const restart = vi.spyOn(button(), "getBoundingClientRect");
        renderButtonConfirmation(button(), "Copied");
        expect(restart).toHaveBeenCalled();
    });
});

describe("renderButtonConfirmation: the button's own word", () => {
    const button = () => document.getElementById("copyButton");
    const word = () => button().querySelector(".button-word").textContent;

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("shows what it did over the button's word, then hands back to that word", () => {
        expect(word()).toBe("Copy");
        renderButtonConfirmation(button(), "Copied");
        expect(word()).toBe("Copied");
        vi.runAllTimers();
        expect(word()).toBe("Copy");
    });

    it("confirms over a button that says what it does in its own text, which stays", () => {
        const copyAll = document.getElementById("copyAllListButton");
        renderButtonConfirmation(copyAll, "Copied all", "check");
        expect(copyAll.querySelector(".button-word").textContent).toBe("Copied all");
        vi.runAllTimers();
        expect(copyAll.hasAttribute("data-confirming")).toBe(false);
        expect(copyAll.textContent.trim()).toBe("Copy All");
    });
});

describe("renderGlint: the name lights up while its button confirms", () => {
    const dials = () => document.getElementById("nameDials");
    const glinting = (node) => node.hasAttribute("data-glinting");

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("flashes the name briefly, much shorter than the button's word stays, then stops", () => {
        renderGlint(dials());
        expect(glinting(dials())).toBe(true);
        vi.advanceTimersByTime(599);
        expect(glinting(dials())).toBe(true);
        vi.advanceTimersByTime(1);
        expect(glinting(dials())).toBe(false);
    });

    it("starts over on a second press instead of stacking, and ends once", () => {
        renderGlint(dials());
        vi.advanceTimersByTime(400);
        renderGlint(dials());
        vi.advanceTimersByTime(400);
        expect(glinting(dials())).toBe(true);
        vi.advanceTimersByTime(200);
        expect(glinting(dials())).toBe(false);
    });

    it("stops with the card's confirmations when another name is shown", () => {
        renderGlint(dials());
        endCardConfirmations();
        expect(glinting(dials())).toBe(false);
        vi.runAllTimers();
        expect(glinting(dials())).toBe(false);
    });
});
