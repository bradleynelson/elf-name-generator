import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ELF_LINEAGE_RULES } from "../js/core/elfLineages.js";
import { HUMAN_LINEAGE_RULES } from "../js/core/humanLineages.js";
import { GNOME_LINEAGE_RULES } from "../js/core/gnomeLineages.js";
import { GOLIATH_LINEAGE_RULES } from "../js/core/goliathLineages.js";
import { HALFLING_LINEAGE_RULES } from "../js/core/halflingLineages.js";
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

const readme = readFileSync("README.md", "utf8").replace(/\s+/g, " ");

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
            ...["dragonborn", "dwarf", "elf", "gnome", "goliath"].map(getLoreId),
            "lore-half-species",
            ...["halfling", "human", "orc"].map(getLoreId),
            getLoreId("tiefling"),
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
            "Gnomes",
            "Goliaths",
            "Half-Species",
            "Halflings",
            "Humans",
            "Orcs",
            "Tieflings",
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
            const isNamed = (lineage) =>
                getSpeciesName(lineage) === "elf" || ["duergar", "goliath", "bahamut", "virtue"].includes(lineage);
            expect(offering).toEqual(SUBRACES.filter(isNamed));
            expect(unisex).toMatch(
                /^elves, duergar, goliaths, the Dragonborn of Bahamut and tieflings with virtue names\./
            );
        });

        it("says Wild Magic is unavailable for the lineages that switch it off", () => {
            expect(SUBRACES.filter((lineage) => getLineage(lineage).wildMagicOff)).toEqual(["bahamut", "virtue"]);
            expect(topic("Wild Magic Mode")).toMatch(/unavailable for the Dragonborn of Bahamut, .* virtue names/);
            expect(topic("Wild Magic Mode")).not.toContain("goliath");
        });

        it("explains matches with published characters for every name, not only with Wild Magic", () => {
            expect(topic("Name Origins & Sources")).toContain("matches that of a published character");
            expect(topic("Wild Magic Mode")).not.toContain("published character");
        });

        it("says joke names are left out, and real-sounding ones are not", () => {
            expect(topic("Name Origins & Sources")).toMatch(/jokes, parodies, .* are excluded/);
            expect(topic("Name Origins & Sources")).toContain("not excluded simply because it resembles a real-world");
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
        expect(scripts).toHaveLength(6);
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
            ["lore-gnomes", "#lore-script-dethek"],
            ["lore-goliaths", "#lore-script-dethek"],
            ["lore-halflings", "#lore-script-thorass"],
            ["lore-humans", "#lore-scripts"],
            ["lore-orcs", "#lore-script-dethek"],
            ["lore-tieflings", "#lore-script-infernal"]
        ]);
    });

    it("links only to places on the page", () => {
        const targets = [...document.querySelectorAll('#lore a[href^="#"]')].map((a) =>
            a.getAttribute("href").slice(1)
        );
        expect(targets.length).toBeGreaterThan(8);
        expect(targets.filter((id) => !$(id))).toEqual([]);
    });

    it.each(["dwarf", "halfling", "gnome", "goliath"])(
        "says that about half of %s names come from the books' tables, without asking for Wild Magic",
        (species) => {
            const text = $(getLoreId(species)).textContent.replace(/\s+/g, " ");
            expect(text).toMatch(/About half of [^.]*(first|three) names/);
            expect(text).not.toMatch(/With Wild Magic Mode on, (first names|nicknames|all three)/);
        }
    );

    it.each(["halfling", "gnome", "goliath"])(
        "says that Wild Magic pairs words of published %s nicknames",
        (species) => {
            const text = $(getLoreId(species)).textContent.replace(/\s+/g, " ");
            expect(text).toMatch(/Wild Magic Mode can also construct (them|nicknames) using words found in published/);
        }
    );

    it("says where a halfling's nickname and epithet go", () => {
        const text = $(getLoreId("halfling")).textContent.replace(/\s+/g, " ");
        expect(text).toContain("Corkitron “High Roll” Allinamuck");
        expect(text).toContain("such as “the Bold,” follow the family name");
    });

    it("says where the sources of goliath names disagree on length, and the lengths built names take", () => {
        const text = $(getLoreId("goliath")).textContent.replace(/\s+/g, " ");
        expect(GOLIATH_LINEAGE_RULES.goliath.syllables).toMatchObject({
            birthName: { min: 2, max: 3 },
            clanName: { min: 5, max: 7 }
        });
        expect(text).toContain("construct birth names of two to four syllables");
        expect(text).toContain("constructing birth names of two or three syllables");
        expect(text).toContain("construct clan names of four or more syllables");
        expect(text).toContain("constructs clan names of five to seven syllables");
    });

    it("names only published halfling names as examples, and the rules built names follow", () => {
        const text = $(getLoreId("halfling")).textContent.replace(/\s+/g, " ");
        const texts = (type) => namesOf("halfling", type).map((n) => n.text);
        const nicknames = readLineageData("halfling")
            .words.filter((w) => w.use === "epithet")
            .map((w) => w.text);
        const examples = [
            [texts("given"), ["Corkitron"]],
            [texts("family"), ["Allinamuck", "Burrows", "Greenbottle", "Brushgather"]],
            [nicknames, ["Corky", "High Roll"]]
        ];
        for (const [published, named] of examples) {
            expect(published).toEqual(expect.arrayContaining(named));
            for (const name of named) expect(text).toContain(name);
        }
        expect(HALFLING_LINEAGE_RULES.halfling.joining.letters).toEqual(["o", "ee"]);
        expect(text).toContain("joined by an “o” or “ee,”");
    });

    it("names only published gnome names as examples, and the rules built names follow", () => {
        const text = $(getLoreId("gnome")).textContent.replace(/\s+/g, " ");
        const read = (lineage, type) =>
            readLineageData(lineage)
                .names.filter((n) => n.type === type)
                .map((n) => n.text);
        const nicknamesOf = (lineage) =>
            readLineageData(lineage)
                .words.filter((w) => w.use === "epithet")
                .map((w) => w.text);
        const examples = [
            [read("surface-gnome", "given"), ["Gobitran"]],
            [read("surface-gnome", "family"), ["Filiminous", "Sparklegem"]],
            [read("svirfneblin", "family"), ["Gemcutter", "Rockhewer"]],
            [nicknamesOf("surface-gnome"), ["Jolly"]],
            [nicknamesOf("svirfneblin"), ["the Unlucky"]]
        ];
        for (const [published, named] of examples) {
            expect(published).toEqual(expect.arrayContaining(named));
            for (const name of named) expect(text).toContain(name);
        }
        const { joining, lengthShares, nicknameShare } = GNOME_LINEAGE_RULES["surface-gnome"];
        expect([joining.letters, lengthShares.length, nicknameShare]).toEqual([["a", "e"], 3, 0.2]);
        expect(joining.endings.compound.female.texts).toEqual(["a", "ae"]);
        expect(text).toContain("joined by an “a” or “e,”");
        expect(text).toContain("Approximately one in five generated surface gnome names includes a nickname");
        expect(text).toContain("end in “-a” or “-ae.”");
    });

    it("names only published goliath names as exceptions, and lists the tribes, none of them a clan", () => {
        const texts = (type) => namesOf("goliath", type).map((n) => n.text);
        expect(texts("given")).toContain("Kanekathama");
        expect(texts("family")).toEqual(expect.arrayContaining(["Thuliaga", "Mavoleth", "Akannathi", "Thuunlakalaga"]));
        expect(texts("family")).toContain("Kulie-Kamana");
        const lore = $(getLoreId("goliath")).textContent.replace(/\s+/g, " ");
        const [, listed] = lore.match(/The seven excluded names are (.+?\))\. ?/);
        const tribes = listed.replace(/\([^)]*\)/g, "").match(/[A-Z][a-z]+/g);
        expect(tribes).toHaveLength(7);
        expect(texts("family").filter((name) => tribes.includes(name))).toEqual([]);
    });

    it("tells of each kind of tiefling name, and sends a human one to the human lineages", () => {
        const kinds = [...$(getLoreId("tiefling")).querySelectorAll("summary")].slice(1).map((s) => s.textContent);
        expect(kinds).toEqual(["Human Names", "Infernal Names", "Virtue Names", "Infernal Script"]);
        expect($(getLoreId("tiefling")).textContent.replace(/\s+/g, " ")).toContain(
            "use the human name generator and select the lineage that best reflects your character’s cultural heritage."
        );
    });

    it("says tiefling names of either gender are few only while they are", () => {
        const few = ["female", "male"].every((sex) => namesOf("infernal", "given", sex).length < 100);
        const text = $(getLoreId("tiefling")).textContent.replace(/\s+/g, " ");
        expect(text.includes("fewer than 100 published Infernal names for each gender")).toBe(few);
    });

    it("states no share a source does not: how often the generator does a thing, or how common it is", () => {
        const sourced = "Approximately one in five generated surface gnome names includes a nickname, following the";
        const share =
            /%|percent|one[- ](quarter|third|half)|\b(one|two|three|four|five) (name )?in (three|four|five|seven|ten)\b/i;
        const text = $("lore").textContent.replace(/\s+/g, " ");
        expect(text).toContain(sourced);
        expect(text.replace(sourced, "")).not.toMatch(share);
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
        expect(plain(holdfast.querySelector("p + p"))).toBe(
            "The Holdfast’s emblem is a silver open book on a dark gray field (Rand’s Travelogue Bonus Edition: The Herald’s Holdfast, 3e)."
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
            "Complete Starter Set",
            "Rand’s Travelogue Bonus Edition: The Herald’s Holdfast"
        ]);
        expect([...section.querySelectorAll("a")].map((link) => link.href)).toEqual([
            "https://x.com/TheEdVerse/status/1078840755031076864",
            "https://x.com/TheEdVerse/status/1650527219716956161",
            "https://x.com/TheEdVerse/status/1448471277266776065",
            "https://realmshelps.net/faerun/lore/rand/heraldsholdfast.shtml"
        ]);
    });

    it("has a name card the back links can focus", () => {
        expect($("nameCard").tagName).toBe("SECTION");
        expect($("nameCard").getAttribute("tabindex")).toBe("-1");
        expect($("nameCard").classList.contains("name-card")).toBe(true);
    });

    it("says of duergar names what the data shows: most feminine names end in -a, masculine names almost never do", () => {
        const shareEndingInA = (sex) => {
            const names = namesOf("duergar", "given", sex);
            return names.filter((n) => n.text.endsWith("a")).length / names.length;
        };
        expect(shareEndingInA("female")).toBeGreaterThan(0.5);
        expect(shareEndingInA("male")).toBeLessThan(0.02);
        const text = loreSection("dwarf").textContent.replace(/\s+/g, " ");
        expect(text).toContain("most feminine names end in “a,” while masculine names almost never do");
    });

    it("counts the wild dwarf names the data holds", () => {
        const count = (sex) => namesOf("wild-dwarf", "given", sex).length;
        const text = loreSection("dwarf").textContent.replace(/\s+/g, " ");
        expect(text).toContain(
            `Only ${count()} wild dwarf names are documented (${count("male")} male and ${count("female")} female)`
        );
        expect(readme).toContain(`Wild dwarves have no clan and use only their ${count()} published names`);
    });

    it("counts in the README the published drow houses that begin with L", () => {
        const houses = namesOf("drow", "house").filter((n) => n.text.startsWith("L"));
        expect(readme).toContain(`and ${houses.length} begin with L)`);
    });

    it("names in the README every species with one lineage", () => {
        const single = Object.values(SPECIES).filter(({ lineages }) => lineages.length === 1);
        const plurals = new Intl.ListFormat("en-GB").format(single.map(({ plural }) => plural));
        expect(readme).toContain(`${plurals} have one lineage`);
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
        const text = $("lore-half-species").querySelector("p").textContent.replace(/\s+/g, " ");
        expect(text).toContain(
            "naming traditions of one or both parents, favoring the culture in which they were raised"
        );
    });

    // each example must be possible: its names published, its words in the data, and the pair not itself a published name
    it.each([
        ["elves", "wood-elf", ["Brightstar", "Moonbow", "Brightbow"], ["Bright", "bow"]],
        ["dwarves", "shield-dwarf", ["Firehammer", "Stoneheart", "Fireheart"], ["Fire", "heart"]]
    ])(
        "says that Wild Magic pairs Common words for %s, with an example that can come up",
        (species, lineage, names, pair) => {
            const text = $(`lore-${species}`).textContent.replace(/\s+/g, " ");
            const [first, second, made] = names;
            expect(text).toMatch(/Wild Magic Mode can also pair (Common )?words/);
            for (const name of names) expect(text).toContain(name);
            const data = readLineageData(lineage);
            const surnames = data.names.filter((n) => n.type === "family").map((n) => n.text);
            expect(surnames).toEqual(expect.arrayContaining([first, second]));
            expect(surnames).not.toContain(made);
            const wordsOf = (use) => data.words.filter((w) => w.use === use).map((w) => w.text.toLowerCase());
            expect(wordsOf("common-first")).toContain(pair[0].toLowerCase());
            expect(wordsOf("common-second")).toContain(pair[1].toLowerCase());
        }
    );

    it("says that duergar clan names are published or, with Wild Magic, paired from published ones", () => {
        const text = $("lore-dwarves").textContent.replace(/\s+/g, " ");
        expect(text).not.toContain("uses only published duergar clan names.");
        expect(text).toContain(
            "published duergar clan names and, with Wild Magic Mode, new ones that pair words from them"
        );
    });

    describe("Half-Species", () => {
        const textOf = (title) => {
            const topics = [...$("lore-half-species").querySelectorAll("details")];
            const topic = topics.find((details) => details.querySelector("summary").textContent === title);
            return topic.textContent.replace(/\s+/g, " ");
        };

        it("has a section on half-elves, then one on half-orcs", () => {
            const titles = [...$("lore-half-species").querySelectorAll(":scope > details > summary")];
            expect(titles.map((title) => title.textContent)).toEqual(["Half-Elves", "Half-Orcs"]);
        });

        it("says that half-elves use human or elven names, and join their parents’ surnames", () => {
            const text = textOf("Half-Elves");
            expect(text).toContain("a mix of human and elven names");
            expect(text).toContain("a surname that combines those of both parents");
        });

        it("says where half-elf names come from, with Wild Magic and without", () => {
            const text = textOf("Half-Elves");
            expect(text).toContain("draws from published half-elf names");
            expect(text).toContain("constructed from pieces of published first names");
            expect(text).toContain("combining words found in published surnames");
            expect(text).toContain(
                "For example, Bluesword (Blue + sword) and Moonsmile (Moon + smile) could form Moonsword"
            );
            const read = (use) =>
                readLineageData("half-elf")
                    .words.filter((w) => w.use === use)
                    .map((w) => w.text);
            expect(read("common-first")).toEqual(expect.arrayContaining(["Blue", "Moon"]));
            expect(read("common-second")).toEqual(expect.arrayContaining(["sword", "smile"]));
        });

        it("links what Ed Greenwood says of half-elves’ first names", () => {
            expect(textOf("Half-Elves")).toContain("first names ending in “-une” or “-ael,”");
            const links = [...$("lore-half-species").querySelectorAll('a[href^="https://x.com/TheEdVerse/status/"]')];
            expect(links.map((link) => [link.textContent, link.href.split("/").at(-1)])).toEqual([
                ["-une", "1039222370899247104"],
                ["-ael", "1039288161422258177"]
            ]);
        });

        it("says that half-orcs use human or orc names, and what the Player’s Handbook calls its lists", () => {
            const text = textOf("Half-Orcs");
            expect(text).toContain("Half-orcs use human or orc names");
            expect(text).toContain("titled “Orc Names”");
        });

        it("says where half-orc names come from, with Wild Magic and without", () => {
            const text = textOf("Half-Orcs");
            expect(text).toContain(
                "This generator draws from published half-orc names. For human or orc names, use the corresponding species generator."
            );
            expect(text).toContain("Wild Magic Mode can also join pieces of published first names");
            expect(text).toContain("Blackspear (Black + spear) and Stonefist (Stone + fist) could form Blackfist");
            const { names, words } = readLineageData("half-orc");
            const surnames = names.filter((n) => n.type === "family").map((n) => n.text);
            expect(surnames).toEqual(expect.arrayContaining(["Blackspear", "Stonefist"]));
            expect(surnames).not.toContain("Blackfist");
            const read = (use) => words.filter((w) => w.use === use).map((w) => w.text);
            expect(read("common-first")).toContain("Black");
            expect(read("common-second")).toContain("fist");
        });
    });

    it("says which other species share orc names, and that ogre names are not among them", () => {
        const text = $("lore-orcs").textContent.replace(/\s+/g, " ");
        expect(text).toContain("do not distinguish between mountain orcs, gray orcs, and orogs");
        expect(text).toContain("Ogrillons are also included when they are the offspring of orcs and ogres");
        expect(text).toContain("but not when they are other humanoids transformed by a curse");
        expect(text).toContain("Ogres and half-ogres may use orc names");
        expect(text).toContain("ogre names are not included for orcs in this generator");
        expect(text).toContain("Half-orcs may also use orc names if raised among orcs");
    });

    describe("the elven peoples without a lineage of their own", () => {
        const elfTopic = (summary) =>
            [...$("lore-elves").querySelectorAll("details")]
                .find((details) => details.querySelector("summary").textContent === summary)
                .textContent.replace(/\s+/g, " ");

        it("says which of them share the surface elves’ pool", () => {
            expect(elfTopic("Surface Elves")).toContain(
                "such as star elves, wild elves, avariel, lythari, and eladrin, also have no separate naming conventions"
            );
        });

        it("says that 4e wood elves seldom use surnames", () => {
            expect(elfTopic("Surface Elves")).toContain("they seldom use surnames, taking a tribe name");
        });

        it("says what eladrin means in each edition, and which of them the generator’s names come from", () => {
            const text = elfTopic("Other Elven Peoples");
            for (const meaning of ["celestials", "high elves", "fey elves"]) expect(text, meaning).toContain(meaning);
            expect(text).toContain("The published names of 4th Edition’s eladrin are in the shared pool");
        });

        it("says that aquatic elves keep their birth names, so not every elf chooses an adult name", () => {
            expect(elfTopic("Other Elven Peoples")).toContain("Receive their personal names at birth");
            expect($("lore-elves").textContent.replace(/\s+/g, " ")).toContain(
                "Most elves are given childhood names at birth"
            );
        });

        it("says that shadar-kai names differ, and that the generator does not support them", () => {
            const text = elfTopic("Other Elven Peoples");
            expect(text).toContain("differ considerably from traditional elven names");
            expect(text).toContain("This generator does not currently support them.");
        });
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
    const FIRBOLG = { label: "firbolg", plural: "firbolgs", lineages: [], lineageWords: {} };
    beforeEach(() => {
        SPECIES.firbolg = FIRBOLG;
        const section = document.createElement("details");
        section.id = getLoreId("firbolg");
        section.innerHTML = "<summary>Firbolgs</summary><details><summary>Hill firbolgs</summary></details>";
        $("lore").append(section);
    });
    afterEach(() => {
        delete SPECIES.firbolg;
    });

    it("gets its back link, and opens from its anchor, with no change to the lore code", () => {
        wireLore({ onLinkClick: () => {} });
        expect(backLink(loreSection("firbolg")).getAttribute("href")).toBe("#nameCard");
        goTo("#lore-firbolgs");
        expect(loreSection("firbolg").open).toBe(true);
    });
});
