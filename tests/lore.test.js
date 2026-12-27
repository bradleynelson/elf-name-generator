import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ELF_LINEAGE_RULES } from "../js/core/elfLineages.js";
import { HUMAN_LINEAGE_RULES } from "../js/core/humanLineages.js";
import { getLineage, getLoreId, getSpeciesName, getStylesFor, SPECIES, SUBRACES } from "../js/core/species.js";
import { getSavedNameState, SAVED_NAME } from "../js/favorites.js";
import { renderSources } from "../js/sourcesPanel.js";
import { wireLore } from "../js/lore.js";
import { readPage } from "./helpers/files.js";
import { readLineageData, readSpeciesData } from "./helpers/nameData.js";
import { elf } from "./helpers/results.js";

const page = readPage();
const $ = (id) => document.getElementById(id);
const loreSection = (name) => $(getLoreId(name));
const backLink = (section) => section.querySelector(":scope > .lore-back");
const goTo = (hash) => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
};

let scrolled;
beforeEach(() => {
    Element.prototype.scrollIntoView ??= () => {};
    scrolled = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
    document.documentElement.innerHTML = page;
    window.location.hash = "";
});

const namesOf = (lineage, type, sex) =>
    readLineageData(lineage).names.filter((n) => (!type || n.type === type) && (!sex || n.sex === sex));

describe("the page's lore section", () => {
    it("has its own anchor, then the general sections, every people in alphabetical order, and the scripts", () => {
        const sections = [...document.querySelectorAll("#lore > details")];
        expect($("lore").querySelector("h2").id).toBe("loreTitle");
        expect(sections.map((details) => details.id)).toEqual([
            "",
            "",
            "",
            "lore-aasimar",
            ...["dragonborn", "dwarf", "elf", "human"].map(getLoreId),
            "lore-mixed-species",
            getLoreId("orc"),
            "lore-scripts"
        ]);
        expect(sections[0].querySelector("summary").textContent).toBe("Sources and Canon");
        expect(sections.map((details) => details.querySelector("summary").textContent.split(" ")[0])).toEqual([
            "Sources",
            "Naming",
            "Faerûn",
            "Aasimar",
            "Dragonborn",
            "Dwarves",
            "Elves",
            "Humans",
            "Mixed",
            "Orcs",
            "Languages"
        ]);
    });

    describe("Naming Methodology", () => {
        const topic = (title) => {
            const all = [...document.querySelectorAll("#lore > details:not([id]) > details")];
            const found = all.find((details) => details.querySelector("summary").textContent === title);
            expect(found, title).toBeDefined();
            return found.textContent.replace(/\s+/g, " ");
        };

        it("names every species or lineage that offers unisex, and no other", () => {
            const [, unisex] = topic("Gender").split("A separate unisex option is offered for ");
            const offering = SUBRACES.filter((lineage) => getStylesFor(lineage).includes("unisex"));
            const isNamed = (lineage) => getSpeciesName(lineage) === "elf" || ["duergar", "bahamut"].includes(lineage);
            expect(offering).toEqual(SUBRACES.filter(isNamed));
            expect(unisex).toMatch(/^elves, duergar and the Dragonborn of Bahamut\./);
        });

        it("says Wild Magic is unavailable for the one lineage that switches it off", () => {
            expect(SUBRACES.filter((lineage) => getLineage(lineage).wildMagicOff)).toEqual(["bahamut"]);
            expect(topic("Wild Magic Mode")).toContain("unavailable for the Dragonborn of Bahamut");
        });

        it("explains matches with published characters for every name, not only with Wild Magic", () => {
            expect(topic("Name Origins & Sources")).toContain("matches that of a published character");
            expect(topic("Wild Magic Mode")).not.toContain("published character");
        });

        it("says a saved name still opens after its component is removed, as it does", () => {
            expect(topic("Saved Names")).toContain("Names you have already saved will still open");
            const [prefix, ...rest] = elf.parts;
            const result = { ...elf, parts: [{ ...prefix, text: "Zzremoved" }, ...rest] };
            expect(getSavedNameState({ name: "Zzremoved", result })).toBe(SAVED_NAME.SHOWN);
        });
    });

    it("lists the scripts in alphabetical order", () => {
        const scripts = [...$("lore-scripts").querySelectorAll("summary")].slice(1).map((title) => title.textContent);
        expect(scripts).toHaveLength(5);
        expect(scripts).toEqual([...scripts].sort());
    });

    it("links each mention of Languages & Scripts to the script it is about, or to them all for humans", () => {
        const links = [...document.querySelectorAll('#lore a[href^="#lore-script"]')];
        for (const link of links) expect(link.textContent.replace(/\s+/g, " ").trim()).toBe("Languages & Scripts");
        const targets = links.map((link) => [link.closest("details[id]").id, link.getAttribute("href")]);
        expect(targets).toEqual([
            ["lore-dragonborn", "#lore-script-iokharic"],
            ["lore-dwarves", "#lore-script-dethek"],
            ["lore-elves", "#lore-script-espruar"],
            ["lore-humans", "#lore-scripts"],
            ["lore-orcs", "#lore-script-dethek"]
        ]);
    });

    it("states no share: neither how often the generator does a thing, nor how common it is among published names", () => {
        const share =
            /%|percent|one[- ](quarter|third|half)|\b(one|two|three|four|five) (name )?in (three|four|five|seven|ten)\b/i;
        expect($("lore").textContent.replace(/\s+/g, " ")).not.toMatch(share);
    });

    it("opens Faerûn with what it is, and tells of Herald’s Holdfast inside it", () => {
        const section = [...document.querySelectorAll("#lore > details")].find(
            (details) => details.querySelector("summary").textContent === "Faerûn"
        );
        const plain = (element) => element.textContent.replace(/\s+/g, " ").trim();
        expect(plain(section.querySelector("p"))).toBe(
            "Faerûn is the largest continent on the world of Toril and the primary setting of the Forgotten Realms, a land of ancient civilizations, diverse peoples, powerful magic, and untold adventures."
        );
        const holdfast = section.querySelector("details");
        expect(holdfast.querySelector("summary").textContent).toBe("Herald’s Holdfast");
        expect(plain(holdfast.querySelector("p"))).toBe(
            "Hidden in the southern eaves of the Moonwood, Herald’s Holdfast is home to the Heralds, an order sworn to strict neutrality and rumored to have split from the Harpers long ago. Under the watchful eye of Old Night, the spellguarded library and its College of the Herald welcome all who come in peace."
        );
    });

    it("gives the printed pronunciations of Faerûn, and links what Ed Greenwood says of them", () => {
        const section = [...document.querySelectorAll("#lore > details")].find(
            (details) => details.querySelector("summary").textContent === "Faerûn"
        );
        const text = section.textContent.replace(/\s+/g, " ");
        expect(text).toContain("fay · ROON");
        expect(text).toContain("FAY · er · OON");
        expect(text).toContain("FAY · er · ROON");
        expect([...section.querySelectorAll("cite")].map((cite) => cite.textContent.replace(/\s+/g, " "))).toEqual([
            "Forgotten Realms Campaign Set",
            "Forgotten Realms Campaign Setting",
            "Complete Starter Set"
        ]);
        expect([...section.querySelectorAll("a")].map((link) => link.href)).toEqual([
            "https://x.com/TheEdVerse/status/1078840755031076864",
            "https://x.com/TheEdVerse/status/1650527219716956161",
            "https://x.com/TheEdVerse/status/1448471277266776065"
        ]);
    });

    it("has a name card the back links can focus", () => {
        expect($("nameCard").tagName).toBe("SECTION");
        expect($("nameCard").getAttribute("tabindex")).toBe("-1");
        expect($("nameCard").classList.contains("name-card")).toBe(true);
    });

    // the sentence is about the books it cites; games give a few masculine names in -a (Duna)
    it("says of duergar names what the books show: most feminine names end in -a, no masculine name does", () => {
        const isInABook = ({ sources }) => sources.some(({ authority }) => authority !== "licensed");
        const given = readLineageData("duergar").names.filter((n) => n.type === "given" && isInABook(n));
        const shareEndingInA = (sex) => {
            const names = given.filter((n) => n.sex === sex);
            return names.filter((n) => n.text.endsWith("a")).length / names.length;
        };
        expect(shareEndingInA("female")).toBeGreaterThan(0.5);
        expect(shareEndingInA("male")).toBe(0);
        const text = loreSection("dwarf").textContent.replace(/\s+/g, " ");
        expect(text).toContain("most feminine names end in “a,” while masculine names do not");
    });

    it("counts the wild dwarf names the data holds", () => {
        const count = (sex) => namesOf("wild-dwarf", "given", sex).length;
        const text = loreSection("dwarf").textContent.replace(/\s+/g, " ");
        expect(text).toContain(
            `Only ${count()} wild dwarf names are documented (${count("male")} male and ${count("female")} female)`
        );
        expect(readFileSync("README.md", "utf8").replace(/\s+/g, " ")).toContain(
            `Wild dwarves have no clan and use only their ${count()} published names`
        );
    });

    it("says that a drow woman may carry a masculine component, as the drow rules allow", () => {
        const gender = [...document.querySelectorAll("#lore details")].find(
            (details) => details.querySelector("summary").textContent === "Gender"
        );
        expect(ELF_LINEAGE_RULES.drow.femaleUsesMaleForm).toBeGreaterThan(0);
        expect(gender.textContent.replace(/\s+/g, " ")).toContain(
            "a female drow name may occasionally use a masculine component"
        );
    });

    describe("says of human names what the data shows", () => {
        const plain = (node) => node.textContent.replace(/\s+/g, " ");
        // each claim is read in its own lineage's section, so it cannot be met by another's
        const sectionText = (title) => {
            const sections = [...loreSection("human").querySelectorAll("details")];
            const section = sections.find((details) => plain(details.querySelector("summary")) === title);
            expect(section, title).toBeDefined();
            return plain(section);
        };
        let bySize;
        beforeAll(() => {
            const { names } = readSpeciesData().human;
            const sizeOf = (lineage) => names.filter((n) => n.lineages.includes(lineage)).length;
            const sizes = new Map(SPECIES.human.lineages.map(({ value }) => [value, sizeOf(value)]));
            bySize = [...sizes.keys()].sort((a, b) => sizes.get(a) - sizes.get(b));
        });
        const shareOf = (names, pattern) => names.filter((n) => pattern.test(n.text)).length / names.length;

        it("Faerûnian: most published human names have no lineage", () => {
            expect(sectionText("Faerûnian")).toContain("most published human names lack a documented lineage");
            expect(namesOf("faerunian").length).toBeGreaterThan(readSpeciesData().human.names.length / 2);
        });

        it("Rashemi: its common endings", () => {
            const text = sectionText("Rashemi and Gur");
            expect(text).toContain("Many feminine names end in “-rra,”");
            expect(shareOf(namesOf("rashemi", "given", "female"), /rra$/)).toBeCloseTo(1 / 3, 1);
            expect(text).toContain("some masculine names end in “-k,”");
            expect(shareOf(namesOf("rashemi", "given", "male"), /k$/)).toBeCloseTo(1 / 5, 1);
        });

        it("Shou: given names of two words", () => {
            expect(sectionText("Shou")).toContain("Some published Shou given names consist of two words");
            expect(shareOf(namesOf("shou", "given"), / /)).toBeCloseTo(1 / 4, 1);
        });

        it("Bedine: feminine names in -a, and no surnames", () => {
            const text = sectionText("Bedine");
            expect(text).toContain(
                "Most published feminine names end in “-a,” as in Aisha and Ruha, while masculine names rarely"
            );
            expect(shareOf(namesOf("bedine", "given", "female"), /a$/)).toBeGreaterThan(0.5);
            expect(shareOf(namesOf("bedine", "given", "male"), /a$/)).toBeLessThan(0.2);
            expect(text).toContain("They traditionally do not use surnames");
            expect(namesOf("bedine").every((n) => n.type === "given")).toBe(true);
        });

        it("Calishite: some names have a parent, and a full name whose parts are all published", () => {
            const text = sectionText("Calishite");
            expect(text).toContain("Some generated names include a parent’s name");
            expect(HUMAN_LINEAGE_RULES.calishite.parentage.share).toBeGreaterThan(0);
            expect(HUMAN_LINEAGE_RULES.calishite.parentage.share).toBeLessThan(0.5);
            expect(text).toContain("Ariana yr Tora el Bakran");
            const women = namesOf("calishite", "given", "female").map((n) => n.text);
            expect(women).toEqual(expect.arrayContaining(["Ariana", "Tora"]));
            expect(namesOf("calishite", "family").map((n) => n.text)).toContain("Bakran");
        });

        it("Lantanese, Ffolk and Chultan: what each says of its names", () => {
            const surnames = namesOf("lantanese", "family").map((n) => n.text);
            expect(sectionText("Lantanese")).toContain(
                "Some family names begin with “Se,” as in SeKorc and SeMilderic"
            );
            expect(surnames).toEqual(expect.arrayContaining(["SeKorc", "SeMilderic"]));
            expect(sectionText("Ffolk")).toContain("masculine names greatly outnumber feminine names");
            expect(namesOf("ffolk", "given", "male").length).toBeGreaterThan(
                2 * namesOf("ffolk", "given", "female").length
            );
            expect(sectionText("Chultan")).toContain("Generated names may therefore appear with or without a surname");
            expect(HUMAN_LINEAGE_RULES.chultan.familyShares.chultan).toBeGreaterThan(0);
            expect(HUMAN_LINEAGE_RULES.chultan.familyShares.chultan).toBeLessThan(1);
        });

        it("Uthgardt: common endings, names with and without a last name, and no tribe for one", () => {
            const text = sectionText("Uthgardt");
            expect(text).toContain("Some masculine names contain “-wulf,” “-gar,” or “-wald,”");
            const men = namesOf("uthgardt", "given", "male").map((n) => n.text);
            expect(men).toEqual(expect.arrayContaining(["Adalwulf", "Kalgar", "Berchtwald"]));
            expect(shareOf(namesOf("uthgardt", "given", "male"), /(wulf|gar|wald)$/)).toBeCloseTo(1 / 7, 1);
            const lastNames = namesOf("uthgardt", "family").map((n) => n.text);
            expect(lastNames).toEqual(expect.arrayContaining(["Bonesnapper", "Seventoes"]));
            expect(text).toContain("with or without a descriptive second name");
            expect(HUMAN_LINEAGE_RULES.uthgardt.familyShares.uthgardt).toBeGreaterThan(0);
            expect(HUMAN_LINEAGE_RULES.uthgardt.familyShares.uthgardt).toBeLessThan(1);
            expect(text).toContain("Tribe names are not used as last names");
            expect(lastNames).not.toContain("Black Lion");
        });

        it.each([
            ["Netherese", "netherese", ["Karsus", "Larloch", "Delacroix", "Addington"]],
            ["Deep Imaskari", "deep-imaskari", ["Ghari", "Sumaqsipas"]],
            ["Shaaran", "shaaran", ["Awar", "Anet", "Moq Qo Harr"]],
            ["Arkaiun", "arkaiun", ["Houn", "Maeve"]],
            ["Mulan", "mulan", ["Szass", "Lallara"]],
            ["Rashemi and Gur", "rashemi", ["Ashaere"]],
            ["Faerûnian", "faerunian", ["Mahzed"]],
            ["Kozakuran and Wa", "kozakuran", ["Mitsuhide"]],
            ["Tashalan", "tashalan", ["Phelarnden"]]
        ])("%s: every published name it cites is in its data", (title, lineage, cited) => {
            const known = namesOf(lineage).map((n) => n.text);
            for (const name of cited) {
                expect(sectionText(title), name).toContain(name);
                expect(known, name).toContain(name);
            }
        });

        it("Other Human Peoples: names none the generator offers", () => {
            const text = sectionText("Other Human Peoples");
            for (const { label } of SPECIES.human.lineages) expect(text, label).not.toContain(`${label}:`);
            const listed = [
                "D’tarig",
                "Ice Hunters",
                "Koryo",
                "Lapaliiyan",
                "Maztican",
                "Raumviran",
                "Semphari",
                "Tuigan",
                "Vaasan"
            ];
            for (const people of listed) expect(text, people).toContain(`${people}:`);
            expect(text).toContain("Zakhara");
            expect(text).toContain("real-world culture");
        });

        it("counts the lineages as the generator offers them", () => {
            expect(SPECIES.human.lineages).toHaveLength(25);
            expect(plain(loreSection("human"))).toContain("supports twenty-four of the best-documented human lineages");
        });

        it("Turami: is among the smaller half of the collections, as its section says", () => {
            expect(sectionText("Turami")).toContain("The Turami have few published names");
            expect(bySize.indexOf("turami")).toBeLessThan(bySize.length / 2);
        });

        it("names every lineage shown in another script than Thorass with the script it is shown in", () => {
            const text = sectionText("Human Languages & Scripts");
            const scripts = { dethek: "Dethek", iokharic: "Iokharic", espruar: "Espruar", celestial: "Celestial" };
            for (const { label, script } of SPECIES.human.lineages.filter((l) => l.script)) {
                const said = text.split(/[;.:]|, (?=Iokharic for|and Thorass for)/);
                const isSaid = said.some((part) => part.includes(label) && part.includes(scripts[script.font]));
                expect(isSaid, label).toBe(true);
            }
        });

        it("says the Celestial letters come from a real-world alphabet, not a D&D book", () => {
            expect(plain($("lore-scripts"))).toMatch(
                /no published D&D alphabet for Celestial.*Agrippa’s Of Occult Philosophy/
            );
        });

        it("offers no unisex, so says nothing of it", () => {
            expect(plain(loreSection("human"))).not.toMatch(/unisex/i);
        });
    });

    it("sends aasimar, who have no generator, to their parents’ species and lineage", () => {
        const text = $("lore-aasimar").textContent.replace(/\s+/g, " ");
        expect(text).toContain("select the species and lineage that best reflects your character’s parentage");
        expect(SPECIES.aasimar).toBeUndefined();
    });

    it("says that some aasimar take a more celestial-sounding name", () => {
        const text = $("lore-aasimar").textContent.replace(/\s+/g, " ");
        expect(text).toContain("Some take a more celestial-sounding name when they reach adulthood");
    });

    it("says that characters of mixed species follow the naming traditions of their parents", () => {
        const text = $("lore-mixed-species").textContent.replace(/\s+/g, " ");
        expect(text).toContain(
            "naming traditions of one or both parents, favoring the culture in which they were raised"
        );
        expect(text).toContain("Half-elves use human or elven names, or a mix of both");
        expect(text).toContain("Half-orcs use human or orc names");
    });

    it("names the other species that often use human names, with a link to the aasimar section", () => {
        const topic = [...loreSection("human").querySelectorAll("details")].find(
            (details) => details.querySelector("summary").textContent === "Other Species with Human Names"
        );
        expect(topic.textContent).toMatch(/genasi.*tieflings.*Hagspawn.*volodni.*spirit folk/s);
        expect(topic.querySelector('a[href="#lore-aasimar"]')).not.toBeNull();
    });

    it("draws an up arrow in its icon sprite", () => {
        expect(document.querySelector("symbol#icon-arrow-up")).not.toBeNull();
    });
});

describe("wireLore", () => {
    it("ends each section with an anchor with a link back to the name card, after its lineage sections", () => {
        wireLore({ onLinkClick: () => {} });
        const sections = document.querySelectorAll("#lore > details[id]");
        for (const section of sections) {
            const link = backLink(section);
            expect(section.lastElementChild).toBe(link);
            expect(link.tagName).toBe("A");
            expect(link.getAttribute("href")).toBe("#nameCard");
            expect(link.getAttribute("aria-label")).toBe("Back to Top");
            expect(link.dataset.word).toBe("Back to Top");
            expect(link.querySelector(".button-word").textContent).toBe("Back to Top");
            expect(link.querySelector("use").getAttribute("href")).toBe("#icon-arrow-up");
            expect(link.classList.contains("icon-button")).toBe(true);
        }
        expect(document.querySelectorAll(".lore-back")).toHaveLength(sections.length);
    });

    it("opens the species' section, brings it to the top and focuses its summary when the page opens with its anchor", () => {
        window.location.hash = "#lore-dwarves";
        wireLore({ onLinkClick: () => {} });
        expect(loreSection("dwarf").open).toBe(true);
        expect(scrolled.mock.contexts).toEqual([loreSection("dwarf")]);
        expect(scrolled).toHaveBeenCalledWith({ block: "start" });
        expect(document.activeElement).toBe(loreSection("dwarf").querySelector(":scope > summary"));
        expect(loreSection("elf").open).toBe(false);
    });

    it("opens a section when the anchor changes, keeping its lineage sections closed", () => {
        wireLore({ onLinkClick: () => {} });
        goTo("#lore-elves");
        expect(loreSection("elf").open).toBe(true);
        expect(document.activeElement).toBe(loreSection("elf").querySelector(":scope > summary"));
        expect(loreSection("elf").querySelectorAll("details[open]")).toHaveLength(0);
    });

    it.each([
        ["iokharic", "Draconic & Iokharic"],
        ["dethek", "Dethek"],
        ["espruar", "Espruar"]
    ])("opens Languages & Scripts at one script from its anchor: %s", (script, title) => {
        wireLore({ onLinkClick: () => {} });
        goTo(`#lore-script-${script}`);
        const opened = [...document.querySelectorAll("#lore details[open]")];
        expect(opened.map((details) => details.id)).toEqual(["lore-scripts", `lore-script-${script}`]);
        const summary = opened[1].querySelector(":scope > summary");
        expect(summary.textContent).toBe(title);
        expect(document.activeElement).toBe(summary);
    });

    it("lights up the heading a link lands on for a moment, so the jump is easy to follow", () => {
        vi.useFakeTimers();
        wireLore({ onLinkClick: () => {} });
        goTo("#lore-script-dethek");
        const lit = () => [...document.querySelectorAll("#lore [data-glinting]")];
        expect(lit()).toEqual([$("lore-script-dethek").querySelector(":scope > summary")]);
        vi.advanceTimersByTime(1499);
        expect(lit()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(lit()).toHaveLength(0);
        vi.useRealTimers();
    });

    it("lights a heading up only once the page has scrolled to it, and only the last one asked for", () => {
        const watching = new Set();
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                constructor(onChange) {
                    this.onChange = onChange;
                }
                observe(target) {
                    this.target = target;
                    watching.add(this);
                    this.report(false);
                }
                report(isIntersecting) {
                    this.onChange([{ target: this.target, isIntersecting }], this);
                }
                disconnect() {
                    watching.delete(this);
                }
            }
        );
        wireLore({ onLinkClick: () => {} });
        goTo("#lore-elves");
        goTo("#lore-orcs");
        const lit = () => [...document.querySelectorAll("#lore [data-glinting]")];
        expect(lit()).toEqual([]);
        expect(watching.size).toBe(1);
        [...watching][0].report(true);
        expect(lit()).toEqual([loreSection("orc").querySelector(":scope > summary")]);
        expect(watching.size).toBe(0);
        vi.unstubAllGlobals();
    });

    it("opens the section of a people with no generator from its anchor", () => {
        wireLore({ onLinkClick: () => {} });
        goTo("#lore-aasimar");
        expect($("lore-aasimar").open).toBe(true);
        expect(document.activeElement).toBe($("lore-aasimar").querySelector(":scope > summary"));
    });

    it("opens nothing for #lore, which only scrolls to the heading, or for any other anchor", () => {
        wireLore({ onLinkClick: () => {} });
        for (const hash of ["#lore", "#aboutSite", "#lore-hobbits", ""]) goTo(hash);
        expect(document.querySelectorAll("#lore details[open]")).toHaveLength(0);
    });

    it("opens nothing for an anchor that is not valid text, and the page still loads", () => {
        window.location.hash = "#%E0%A4%A";
        expect(() => wireLore({ onLinkClick: () => {} })).not.toThrow();
        expect(document.querySelectorAll("#lore details[open]")).toHaveLength(0);
    });

    it("focuses the name card when the anchor returns to it", () => {
        wireLore({ onLinkClick: () => {} });
        goTo("#nameCard");
        expect(document.activeElement).toBe($("nameCard"));
    });

    it("opens the section when the link to it is followed again with its anchor already in the address", () => {
        wireLore({ onLinkClick: () => {} });
        renderSources(elf);
        goTo("#lore-elves");
        loreSection("elf").open = false;
        document.querySelector(".name-sources-lore a").click();
        expect(loreSection("elf").open).toBe(true);
    });

    it("opens a section when a lore link to it is followed again with its anchor already in the address", () => {
        const onLinkClick = vi.fn();
        wireLore({ onLinkClick });
        goTo("#lore-script-espruar");
        $("lore-scripts").open = false;
        $("lore-script-espruar").open = false;
        loreSection("elf").querySelector('a[href="#lore-script-espruar"]').click();
        expect($("lore-scripts").open).toBe(true);
        expect($("lore-script-espruar").open).toBe(true);
        expect(document.activeElement).toBe($("lore-script-espruar").querySelector(":scope > summary"));
        expect(onLinkClick).not.toHaveBeenCalled();
    });

    // the browser's own jump to an anchor already in the address would take the focus off the section's summary
    it.each([
        ["lore", '#lore-elves a[href="#lore-script-espruar"]'],
        ["sources panel", ".name-sources-lore a"]
    ])("keeps a %s link's jump from taking the focus only when its anchor is already in the address", (_, selector) => {
        wireLore({ onLinkClick: () => {} });
        renderSources(elf);
        const link = document.querySelector(selector);
        const press = (keys) => {
            const click = new MouseEvent("click", { bubbles: true, cancelable: true, ...keys });
            link.dispatchEvent(click);
            return click.defaultPrevented;
        };
        goTo("#lore-dwarves");
        expect(press()).toBe(false);
        goTo(link.hash);
        expect(press({ ctrlKey: true })).toBe(false);
        expect(press({ metaKey: true })).toBe(false);
        expect(press({ shiftKey: true })).toBe(false);
        expect(press({ altKey: true })).toBe(false);
        expect(press()).toBe(true);
    });

    it("leaves a link to a new anchor to the browser, whose hashchange shows the section once", () => {
        wireLore({ onLinkClick: () => {} });
        const link = loreSection("elf").querySelector('a[href="#lore-script-espruar"]');
        scrolled.mockClear();
        link.click();
        expect(scrolled).not.toHaveBeenCalled();
    });

    it("goes back to the name card again when its anchor is already in the address", () => {
        wireLore({ onLinkClick: () => {} });
        goTo("#nameCard");
        loreSection("dwarf").querySelector("summary").focus();
        backLink(loreSection("dwarf")).click();
        expect(document.activeElement).toBe($("nameCard"));
    });

    it("reports a click on the Sources panel's link, and on no other", () => {
        const onLinkClick = vi.fn();
        wireLore({ onLinkClick });
        renderSources(elf);
        document.querySelector(".name-sources-row").click();
        expect(onLinkClick).not.toHaveBeenCalled();
        document.querySelector(".name-sources-lore a").click();
        document.querySelector(".name-sources-lore a").click();
        expect(onLinkClick).toHaveBeenCalledTimes(2);
        backLink(loreSection("elf")).click();
        expect(onLinkClick).toHaveBeenCalledTimes(2);
    });
});

describe("a species added to the registry", () => {
    const GNOME = { label: "gnome", plural: "gnomes", lineages: [], lineageWords: {} };
    beforeEach(() => {
        SPECIES.gnome = GNOME;
        const section = document.createElement("details");
        section.id = getLoreId("gnome");
        section.innerHTML = "<summary>Gnomes</summary><details><summary>Rock gnomes</summary></details>";
        $("lore").append(section);
    });
    afterEach(() => {
        delete SPECIES.gnome;
    });

    it("gets its back link, and opens from its anchor, with no change to the lore code", () => {
        wireLore({ onLinkClick: () => {} });
        expect(backLink(loreSection("gnome")).getAttribute("href")).toBe("#nameCard");
        goTo("#lore-gnomes");
        expect(loreSection("gnome").open).toBe(true);
    });
});
