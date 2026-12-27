import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    $,
    events,
    failNext,
    page,
    reported,
    roll,
    sent,
    setUpPage,
    startPage,
    startPageWithFailures,
    stopFailing,
    textButton,
    setWide,
    textOf
} from "./helpers/page.js";
import { readStylesheet } from "./helpers/files.js";
import { readLineageData } from "./helpers/nameData.js";
import { drowSavedBy415, savedBy415 } from "./helpers/storedNames.js";
import { getSpeciesName, SPECIES } from "../js/core/species.js";

// Page flows of the name card, its pickers and settings, with the real page, app script and name data.

beforeEach(setUpPage);

const plainText = (element) => element.textContent.replace(/\s+/g, " ").trim();

describe("page flows", () => {
    it("keeps a locked component when the name is rolled again, and keeps focus on its lock", () => {
        const kept = textOf("t0");
        const lock = document.querySelector('[data-key="t0"] .name-part-lock');
        lock.focus();
        lock.click();
        expect(document.activeElement.getAttribute("aria-pressed")).toBe("true");
        const names = new Set();
        for (let i = 0; i < 8; i++) {
            roll();
            expect(textOf("t0")).toBe(kept);
            names.add($("nameText").textContent);
        }
        expect(names.size).toBeGreaterThan(1);
    });

    it("puts the component chosen in the picker into the name, keeping the rest", () => {
        const current = textOf("t0");
        const rest = $("nameText").textContent.split(" ").at(-1);
        document.querySelector('[data-key="t0"] .name-part-text').click();
        expect($("partPicker").open).toBe(true);
        const option = [...document.querySelectorAll(".part-picker-option")].find(
            (o) => o.querySelector(".part-picker-text").textContent.toLowerCase() !== current.toLowerCase()
        );
        const chosen = option.querySelector(".part-picker-text").textContent;
        option.click();
        expect($("partPicker").open).toBe(false);
        expect(textOf("t0").toLowerCase()).toBe(chosen.toLowerCase());
        expect($("nameText").textContent.split(" ").at(-1)).toBe(rest);
        expect(document.activeElement).toBe(document.querySelector('[data-key="t0"] .name-part-text'));
    });

    it("does not roll a name on Space while a dialog is open, but does once it is closed", () => {
        const pressSpace = (target) =>
            target.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true, cancelable: true }));
        const name = $("nameText").textContent;
        document.querySelector('[data-key="t0"] .name-part-text').click();
        pressSpace($("partPickerList"));
        $("partPicker").close();
        $("privacyDialog").showModal();
        pressSpace($("privacyDialog"));
        $("privacyDialog").close();
        expect($("nameText").textContent).toBe(name);
        expect(sent("name_generated")).toEqual([]);
        pressSpace(document.body);
        expect(sent("name_generated")).toHaveLength(1);
    });

    it.each(["ctrlKey", "shiftKey", "altKey", "metaKey"])("leaves Space with %s to the browser", (modifier) => {
        const press = new KeyboardEvent("keydown", {
            code: "Space",
            bubbles: true,
            cancelable: true,
            [modifier]: true
        });
        document.body.dispatchEvent(press);
        expect(press.defaultPrevented).toBe(false);
        expect(sent("name_generated")).toEqual([]);
    });

    it("leaves the name as it is, without rolling, when the current component is picked", () => {
        const before = $("nameText").textContent;
        const history = document.querySelectorAll("#historyList li").length;
        textButton("t0").click();
        const current = document.querySelectorAll('.part-picker-option[aria-current="true"]');
        expect(current).toHaveLength(1);
        Math.random.mockClear();
        current[0].click();
        expect(Math.random).not.toHaveBeenCalled();
        expect($("nameText").textContent).toBe(before);
        expect(document.querySelectorAll("#historyList li")).toHaveLength(history);
        expect(sent("component_selected")).toEqual([]);
    });

    it("adds and removes a suffix with the + and - beside the name, keeping focus and the history", () => {
        // a plain first name with a table surname offers all three controls
        const addGiven = '[data-control="given"][aria-label^="Add"]';
        for (let i = 0; i < 80 && !document.querySelector(addGiven); i++) roll();
        const history = () => document.querySelectorAll("#historyList li").length;
        const before = {
            name: $("nameText").textContent,
            history: history(),
            parts: document.querySelectorAll(".name-part")
        };
        const plus = document.querySelector(addGiven);
        plus.focus();
        plus.click();
        expect(document.querySelector('[data-control="given"]').getAttribute("aria-label")).toMatch(/^Remove/);
        expect(document.querySelectorAll(".name-part").length).toBe(before.parts.length + 1);
        expect(document.activeElement.dataset.control).toBe("given");
        expect(history()).toBe(before.history);
        document.querySelector('[data-control="given"]').click();
        expect($("nameText").textContent.split(" ").at(-1)).toBe(before.name.split(" ").at(-1));
        // a part chosen in the picker is a manual edit too
        document.querySelector('[data-key="t0"] .name-part-text').click();
        document.querySelector(".part-picker-option").click();
        expect(history()).toBe(before.history);
    });

    it("shows a compound name's + as an empty slot between the names, and its - on the compound word", () => {
        const words = () => document.querySelectorAll(".name-word").length;
        const slot = '.name-structure-step.is-slot[data-control="compound"]';
        for (let i = 0; i < 80 && !document.querySelector(slot); i++) roll();
        expect(words()).toBe(2);
        // the slot comes before the surname word
        expect(document.querySelector(slot).nextElementSibling.classList.contains("name-word")).toBe(true);
        document.querySelector(slot).click();
        expect(words()).toBe(3);
        expect(document.querySelector(slot)).toBeNull();
        const remove = document.querySelectorAll(".name-word")[1].querySelector('[data-control="compound"]');
        expect(remove.getAttribute("aria-label")).toBe("Remove the compound name");
        remove.click();
        expect(words()).toBe(2);
    });
    it("switches the surname between published and constructed in its picker, without rolling", () => {
        const surnamePart = () => textButton("family") || textButton("n0");
        const tabs = () => [...document.querySelectorAll("#partPickerTabs button")];
        const history = () => document.querySelectorAll("#historyList li").length;
        for (let i = 0; i < 80 && !surnamePart(); i++) roll();
        const historyBefore = history();
        surnamePart().click();
        expect(tabs().map((t) => t.textContent)).toEqual(["Published", "Constructed"]);
        // the same buttons also switch between a clan and a parent's name, or between phrases
        expect($("partPickerTabs").getAttribute("aria-label")).toBe("Name type");
        // a pair of toggle buttons: the kind shown now is pressed
        const pressed = () => tabs().filter((t) => t.getAttribute("aria-pressed") === "true");
        expect(pressed()).toHaveLength(1);
        const startedPublished = surnamePart().closest("[data-key]").dataset.key === "family";
        expect(pressed()[0].textContent).toBe(startedPublished ? "Published" : "Constructed");
        tabs()[startedPublished ? 1 : 0].click();
        expect(pressed()[0].textContent).toBe(startedPublished ? "Constructed" : "Published");
        document.querySelector(".part-picker-option").click();
        const nowPublished = Boolean(document.querySelector('[data-key="family"]'));
        expect(nowPublished).toBe(!startedPublished);
        expect(history()).toBe(historyBefore);
        // a first-name part has a single list and no tabs
        document.querySelector('[data-key="t0"] .name-part-text').click();
        expect($("partPickerTabs").hidden).toBe(true);
    });

    it("titles the surname picker after the list shown, whichever tab is open", () => {
        const surnamePart = () => textButton("family") || textButton("n0");
        const tabs = () => [...document.querySelectorAll("#partPickerTabs button")];
        const title = () => $("partPickerTitle").textContent;
        for (let i = 0; i < 80 && !surnamePart(); i++) roll();
        surnamePart().click();
        const byLabel = (label) => tabs().find((t) => t.textContent === label);
        byLabel("Published").click();
        expect(title()).toBe("Choose the family name");
        byLabel("Constructed").click();
        expect(title()).toBe("Choose the family name prefix");
        byLabel("Published").click();
        expect(title()).toBe("Choose the family name");
    });

    it("explains in every picker, for every lineage, that the options are filtered", () => {
        const note = () => $("partPicker").querySelector(".part-picker-note");
        // Elf: first name prefix and suffix, surname whole, prefix and suffix. Dwarf: first name and clan (wild: first
        // name only). Orc: first name, and a second name whose picker has tabs Surname and Epithet.
        const PICKERS = {
            "wild-dwarf": 1,
            "shield-dwarf": 2,
            "gold-dwarf": 2,
            duergar: 2,
            orc: 3,
            tymanther: 2,
            bahamut: 1,
            // a human's first and family name; a Calishite's parent too, and only a first name for Bedine and Ulutiun
            ...Object.fromEntries(SPECIES.human.lineages.map((l) => [l.value, 2])),
            calishite: 3,
            bedine: 1,
            ulutiun: 1
        };
        const lineages = Object.values(SPECIES).flatMap((species) =>
            species.lineages.filter((l) => !l.retired).map((l) => l.value)
        );
        for (const lineage of lineages) {
            $("pickerSpecies").value = getSpeciesName(lineage);
            $("pickerSpecies").dispatchEvent(new Event("change"));
            $("pickerLineage").value = lineage;
            $("pickerLineage").dispatchEvent(new Event("change"));
            const PICKERS_PER_LINEAGE = PICKERS[lineage] ?? 5;
            const names = new Set();
            // Roll until each picker has been opened and checked once; opening a picker builds its whole list, so
            // repeating the same one adds time and no coverage
            const checked = new Set();
            for (let i = 0; i < 60 && (checked.size < PICKERS_PER_LINEAGE || i < 2); i++) {
                roll();
                names.add($("nameText").textContent);
                for (const part of document.querySelectorAll(".name-part-text")) {
                    part.click();
                    // a surname's picker is checked on both of its tabs
                    const tabs = [...document.querySelectorAll("#partPickerTabs button")];
                    for (const tab of tabs.length ? tabs : [null]) {
                        tab?.click();
                        const title = $("partPickerTitle").textContent;
                        if (checked.has(title)) continue;
                        checked.add(title);
                        expect(note().textContent).toMatch(/naming rules.*locked components.*limited/s);
                        expect(note().closest("dialog")).toBe($("partPicker"));
                        expect(note().hidden).toBe(false);
                    }
                    $("partPicker").close();
                }
            }
            expect(checked.size, `pickers reached for ${lineage}`).toBeGreaterThanOrEqual(PICKERS_PER_LINEAGE);
            // rolls that failed would leave the last lineage's name, and its pickers, on the card
            expect(names.size, `names rolled for ${lineage}`).toBeGreaterThan(1);
        }
        // nine lineages, each opening every picker, outlast the default 5 s in jsdom (about 20 ms each in a browser)
    }, 20000);

    it("offers the same structure buttons and surname tabs for drow", () => {
        $("pickerLineage").value = "drow";
        $("pickerLineage").dispatchEvent(new Event("change"));
        for (let i = 0; i < 80 && !document.querySelector('[data-control="given"]'); i++) roll();
        const control = document.querySelector('[data-control="given"]');
        expect(control).not.toBeNull();
        const parts = document.querySelectorAll(".name-part").length;
        control.click();
        expect(document.querySelectorAll(".name-part").length).not.toBe(parts);
        const house = textButton("house") || textButton("n0");
        house.click();
        expect([...document.querySelectorAll("#partPickerTabs button")].map((t) => t.textContent)).toEqual([
            "Published",
            "Constructed"
        ]);
        const startedBuilt = !textButton("house");
        document.querySelector(`#partPickerTabs [data-kind="${startedBuilt ? "published" : "constructed"}"]`).click();
        document.querySelector(".part-picker-option").click();
        expect(Boolean(textButton("house"))).toBe(startedBuilt);
    });

    it("lets a roll change a name's shape around a locked component, which stays", () => {
        for (let i = 0; i < 80 && !textButton("t0"); i++) roll();
        const kept = textOf("t0");
        document.querySelector('[data-key="t0"] .name-part-lock').click();
        const firstNameParts = () => document.querySelectorAll('.name-part[data-key^="t"]').length;
        const shapes = new Set();
        for (let i = 0; i < 40; i++) {
            roll();
            expect(textOf("t0")).toBe(kept);
            shapes.add(firstNameParts());
        }
        expect(shapes.size).toBeGreaterThan(1);
    });

    it("offers no Published tab while a part of a constructed surname is locked", () => {
        for (let i = 0; i < 80 && !textButton("n0"); i++) roll();
        document.querySelector('[data-key="n0"] .name-part-lock').click();
        textButton("n0").click();
        expect($("partPicker").open).toBe(true);
        expect($("partPickerTabs").hidden).toBe(true);
        expect(document.querySelectorAll(".part-picker-option").length).toBeGreaterThan(0);
    });

    it("keeps a name saved in another tab when saving, and shows the other tab's changes as they happen", () => {
        const saved = () => [...document.querySelectorAll("#favoritesList .name-list-name")].map((n) => n.textContent);
        const otherTab = { name: "Drerae Iliathor", savedAt: 1 };
        localStorage.setItem("faerunNameFavorites", JSON.stringify([otherTab]));
        window.dispatchEvent(new StorageEvent("storage", { key: "faerunNameFavorites", storageArea: localStorage }));
        expect(saved()).toEqual([otherTab.name]);
        localStorage.setItem("faerunNameFavorites", JSON.stringify([otherTab, { name: "Ilsevel", savedAt: 2 }]));
        $("saveButton").click();
        const name = $("nameText").textContent;
        expect(saved()).toEqual([name, "Ilsevel", otherTab.name]);
        expect(JSON.parse(localStorage.getItem("faerunNameFavorites")).map((f) => f.name)).toEqual(saved().reverse());
    });

    it("clears the locks when an earlier name is shown again from the history", () => {
        roll();
        document.querySelector('[data-key="t0"] .name-part-lock').click();
        expect(document.querySelectorAll(".name-part.is-locked")).toHaveLength(1);
        // the history is newest first: the second entry is the name shown before this one
        document.querySelectorAll("#historyList .name-list-name")[1].click();
        expect(document.querySelectorAll(".name-part.is-locked")).toHaveLength(0);
    });

    it("clears the locks when Wild Magic is turned on or off, so no Wild Magic part stays locked with it off", () => {
        for (let turn = 0; turn < 2; turn++) {
            document.querySelector('[data-key="t0"] .name-part-lock').click();
            expect(document.querySelectorAll(".name-part.is-locked")).toHaveLength(1);
            $("expandedToggle").click();
            expect(document.querySelectorAll(".name-part.is-locked")).toHaveLength(0);
        }
    });

    it("takes the settings from an earlier name shown again, and the next roll follows them", () => {
        const pick = (lineage) => {
            $("pickerLineage").value = lineage;
            $("pickerLineage").dispatchEvent(new Event("change")); // picking a lineage makes a name of it
        };
        pick("drow");
        pick("sun-elf");
        // the history is newest first: the second entry is the drow name
        document.querySelectorAll("#historyList .name-list-name")[1].click();
        expect($("pickerLineage").value).toBe("drow");
        roll();
        expect(sent("name_generated").at(-1)).toMatchObject({ lineage: "drow" });
    });

    it("makes the controls match a name picked from the list, as History and Saved Names do", () => {
        const choose = (id, value) => {
            $(id).value = value;
            $(id).dispatchEvent(new Event("change"));
        };
        choose("pickerLineage", "drow");
        choose("pickerSex", "feminine");
        $("saveButton").click();
        choose("pickerLineage", "sun-elf");
        choose("pickerSex", "masculine");
        $("listButton").click();
        const batchName = document.querySelector("#nameList .name-list-name").textContent;
        document.querySelector("#favoritesList .name-list-name").click();
        expect($("pickerLineage").value).toBe("drow");
        expect($("pickerSex").value).toBe("feminine");
        document.querySelector(".name-part-lock").click();
        document.querySelector("#nameList .name-list-name").click();
        expect($("nameText").textContent).toBe(batchName);
        expect($("pickerLineage").value).toBe("sun-elf");
        expect($("pickerSex").value).toBe("masculine");
        expect(document.querySelectorAll(".name-part-lock[aria-pressed=true]")).toHaveLength(0);
    });

    it("lists the species in alphabetical order, and starts on sun elves", () => {
        const labels = [...$("pickerSpecies").options].map((option) => option.textContent);
        expect(labels).toEqual([...labels].sort());
        expect(labels).toHaveLength(5);
        expect([$("pickerSpecies").value, $("pickerLineage").value]).toEqual(["elf", "sun-elf"]);
    });

    it("offers unisex in the picker, chosen at first", () => {
        const option = $("pickerSex").querySelector("option[value=unisex]");
        expect(option.textContent).toBe("unisex");
        expect($("pickerSex").value).toBe("unisex");
    });

    it("offers the privacy notice from buttons, in the footer and in the cookie banner, since they go nowhere", () => {
        const links = [...document.querySelectorAll(".privacy-link")];
        expect(links.map((link) => link.closest("footer, #cookieBanner").localName)).toEqual(["footer", "div"]);
        for (const link of links) {
            expect(link.tagName).toBe("BUTTON");
            expect(link.type).toBe("button");
        }
    });

    it("lists the footer links in order, with the source code link between Ko-fi and the privacy notice", () => {
        const items = [
            ...document.querySelectorAll("footer p:has(a[href^=mailto])> a, footer p:has(a[href^=mailto])> button")
        ];
        expect(items.map((item) => item.textContent.trim())).toEqual([
            "contact@heraldsholdfast.com",
            "Support on Ko-fi",
            "View source code",
            "Privacy and cookies"
        ]);
        const source = items[2];
        expect(source.href).toBe("https://github.com/bradleynelson/elf-name-generator");
        expect(source.target).toBe("_blank");
        expect(source.rel).toBe("noopener noreferrer");
    });

    it("ends the footer with the librarian, silent for screen readers", () => {
        const librarian = document.querySelector(".site-footer-librarian");
        expect(librarian.getAttribute("alt")).toBe("");
        expect(document.querySelector(".site-footer").lastElementChild).toBe(librarian);
    });

    it("goes by one name in the browser tab, link previews and heading", () => {
        const name = "Herald’s Holdfast | Unofficial Forgotten Realms Name Generator";
        expect(document.title).toBe(name);
        expect(document.querySelector('meta[property="og:title"]').content).toBe(name);
        expect(document.querySelector('meta[property="og:site_name"]').content).toBe("Herald’s Holdfast");
        const data = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
        expect(data.name).toBe("Herald’s Holdfast");
    });

    it("says what the site offers in the three link-preview descriptions", () => {
        const description =
            "Create authentic Forgotten Realms names with published naming conventions, clearly cited sources, and unrivaled creative control.";
        expect(document.querySelector('meta[name="description"]').content).toBe(description);
        expect(document.querySelector('meta[property="og:description"]').content).toBe(description);
        const data = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
        expect(data.description).toBe(description);
    });

    it("calls the setting Wild Magic on its button, its info button and its hint, and nowhere says Expanded Variety", () => {
        expect($("expandedToggle").textContent.trim()).toBe("Wild Magic");
        expect($("expandedInfo").getAttribute("aria-label")).toBe("About Wild Magic");
        expect(plainText($("expandedHint"))).toBe(
            "Wild Magic Mode taps into the raw magic of the Weave to conjure more naming possibilities. Where available, it draws upon components extracted from published names, additional naming tables, and names of unspecified gender, all while remaining grounded in published lore."
        );
        expect(document.documentElement.textContent).not.toMatch(/expanded variety/i);
    });

    it("opens and shuts the Wild Magic hint as a drawer, reachable only while open", () => {
        const drawer = $("expandedDrawer");
        expect(drawer.contains($("expandedHint"))).toBe(true);
        expect($("expandedInfo").getAttribute("aria-controls")).toBe("expandedDrawer");
        expect([$("expandedInfo").getAttribute("aria-expanded"), drawer.hasAttribute("inert")]).toEqual([
            "false",
            true
        ]);
        $("expandedInfo").click();
        expect([$("expandedInfo").getAttribute("aria-expanded"), drawer.hasAttribute("inert")]).toEqual([
            "true",
            false
        ]);
        $("expandedInfo").click();
        expect([$("expandedInfo").getAttribute("aria-expanded"), drawer.hasAttribute("inert")]).toEqual([
            "false",
            true
        ]);
    });

    it("describes the site in an About column that follows the name card", () => {
        const about = document.querySelector("aside.about-site");
        expect(about.getAttribute("aria-labelledby")).toBe("aboutSiteTitle");
        expect($("aboutSiteTitle").textContent).toBe("About Herald’s Holdfast");
        expect(about.previousElementSibling).toBe(document.querySelector(".name-card"));
        expect(plainText(about.querySelector(".about-site-intro"))).toBe(
            "Hidden in the southern eaves of the Moonwood, Herald’s Holdfast has guarded the heraldic lore, history, genealogy, and artifacts of Faerûn’s peoples for untold decades, possibly centuries. It is home to the Heralds, an order sworn to strict neutrality and rumored to have split from the Harpers long ago. Under the watchful eye of Old Night, the spellguarded library and its College of the Herald welcome all who come in peace."
        );
        expect([...about.querySelectorAll("dt")].map((term) => term.textContent)).toEqual([
            "Lore-Accurate Names",
            "Verify for Yourself",
            "Unrivaled Creative Control",
            "Wild Magic Mode"
        ]);
        expect(about.querySelectorAll("dd")).toHaveLength(4);
        expect(plainText(about.querySelector("dd"))).toBe(
            "Built from published Forgotten Realms naming conventions; no homebrew, no Tolkien, and no fantasy-inspired."
        );
    });

    it("folds the About column away under the name card, but keeps it open, and not a control, beside the frame", () => {
        const details = $("aboutSite");
        const summary = details.querySelector("summary");
        expect(details.open).toBe(false);
        expect(summary.contains($("aboutSiteTitle"))).toBe(true);
        summary.click();
        expect(details.open).toBe(true);
        setWide(true);
        details.open = false;
        details.dispatchEvent(new Event("toggle"));
        expect(details.open).toBe(true);
        expect(summary.tabIndex).toBe(-1);
        setWide(false);
        expect(summary.hasAttribute("tabindex")).toBe(false);
    });

    it("explains Sources and Canon in American English, keeping its links", () => {
        const sources = [...document.querySelectorAll(".lore details")].find(
            (details) => details.querySelector("summary").textContent === "Sources and Canon"
        );
        expect(plainText(sources)).toContain("Realmslore encompasses official and licensed material");
        expect(plainText(sources)).toContain("Names sourced exclusively from these materials are labeled accordingly.");
        expect(plainText(sources)).toContain("Forgotten Realms lore always takes precedence.");
        expect([...sources.querySelectorAll("a")].map((link) => link.href)).toEqual([
            "https://forgottenrealms.fandom.com/wiki/Forgotten_Realms_Wiki:Canon",
            "https://x.com/TheEdVerse/status/1039192358343065600"
        ]);
        expect(document.documentElement.innerHTML).not.toMatch(/labelled(?!by)/);
    });

    it("asks for cookies with No on the left and OK on the right, in that order for Tab as well", () => {
        const banner = $("cookieBanner");
        expect([...banner.querySelectorAll(":scope > button")].map((button) => button.textContent)).toEqual([
            "No",
            "OK"
        ]);
        expect(banner.querySelector("p").textContent.replace(/\s+/g, " ").trim()).toBe(
            "With your OK, cookies help us track usage and catch errors. Learn more"
        );
    });

    it("closes the privacy dialog, like the picker, on a click outside it but not on a click on its text", () => {
        const click = (target) =>
            target.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 9999, clientY: 9999 }));
        for (const id of ["privacyDialog", "partPicker"]) {
            const dialog = $(id);
            dialog.showModal();
            click(dialog.querySelector("h2"));
            expect(dialog.open).toBe(true);
            click(dialog);
            expect(dialog.open).toBe(false);
        }
    });

    it("offers the cookie choice in the privacy dialog as a labeled switch, and closes it with an X that says Close", () => {
        const choice = $("privacyDialog").querySelector(".privacy-dialog-choice");
        const toggle = choice.querySelector("input");
        expect([toggle.type, toggle.getAttribute("role")]).toEqual(["checkbox", "switch"]);
        expect(choice.textContent.trim()).toBe("Allow analytics & diagnostics");
        expect(choice.querySelectorAll("button")).toHaveLength(0);
        const close = $("privacyDialog").querySelector("form button");
        expect([close.getAttribute("aria-label"), close.textContent.trim()]).toEqual(["Close", "Close"]);
        expect(close.querySelector("use").getAttribute("href")).toBe("#icon-close");
    });
});

describe("dwarves", () => {
    beforeEach(startPage);
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change"));
    };
    const visible = (id) => [...$(id).options].filter((o) => !o.hidden).map((o) => o.value);

    it("lists the dwarf lineages once dwarf is chosen, and only female and male", () => {
        expect(visible("pickerSex")).toEqual(["unisex", "feminine", "masculine"]);
        choose("pickerSpecies", "dwarf");
        expect([...$("pickerLineage").options].map((o) => o.textContent)).toEqual([
            "shield",
            "gold",
            "wild",
            "duergar"
        ]);
        // unisex was chosen; a dwarf is female or male, so the picker moves to the first it offers
        expect(visible("pickerSex")).toEqual(["feminine", "masculine"]);
        expect($("pickerSex").value).toBe("feminine");
        expect($("nameScriptLabel").textContent).not.toBe("");
        expect(sent("species_changed").at(-1)).toMatchObject({ species: "dwarf", lineage: "shield_dwarf" });
        choose("pickerSpecies", "elf");
        expect(visible("pickerSex")).toEqual(["unisex", "feminine", "masculine"]);
        expect($("pickerLineage").value).toBe("sun-elf");
    });

    it("offers unisex for duergar, and moves off it for a dwarf lineage without it", () => {
        choose("pickerSpecies", "dwarf");
        choose("pickerLineage", "duergar");
        expect(visible("pickerSex")).toEqual(["unisex", "feminine", "masculine"]);
        choose("pickerSex", "unisex");
        expect($("pickerSex").value).toBe("unisex");
        choose("pickerLineage", "gold-dwarf");
        expect(visible("pickerSex")).toEqual(["feminine", "masculine"]);
        expect($("pickerSex").value).toBe("feminine");
    });

    it("says why most published dwarf names show no meaning", () => {
        choose("pickerSpecies", "dwarf");
        // the sources panel says why, so the missing meanings are not taken for a fault
        expect($("nameSources").querySelector(".panel-note").textContent).toMatch(/only a few dwarf first names/);
        choose("pickerSpecies", "elf");
        expect($("nameSources").querySelector(".panel-note")).toBeNull();
    });

    it("says why a wild dwarf has no clan name, and shows no clan", () => {
        choose("pickerSpecies", "dwarf");
        expect($("lineageNote").hidden).toBe(true);
        choose("pickerLineage", "wild-dwarf");
        expect($("lineageNote").hidden).toBe(false);
        expect($("lineageNote").textContent).toMatch(/no clan names/);
        expect(document.querySelector('[data-key="clan"]')).toBeNull();
        // the default roll: one published first name, said to be published, and nothing after it
        expect($("nameText").textContent).toMatch(/^[^ ,]+, a published name$/);
    });

    it("explains repeats only where the published names are few, and not once Wild Magic is on", () => {
        const note = $("settingsNote");
        expect(note.hidden).toBe(true);
        choose("pickerSpecies", "dwarf");
        expect(note.hidden).toBe(true);
        choose("pickerLineage", "wild-dwarf");
        expect(note.hidden).toBe(false);
        expect(note.textContent).toBe(
            "Wild dwarves have a small set of published names, so repeats are normal. Turn on Wild Magic for more variety."
        );
        $("expandedToggle").click();
        expect(note.hidden).toBe(true);
        $("expandedToggle").click();
        expect(note.hidden).toBe(false);
        choose("pickerLineage", "gold-dwarf");
        expect(note.hidden).toBe(true);
        choose("pickerSpecies", "elf");
        expect(note.hidden).toBe(true);
    });

    it("says the small-pool note through the page's one announcer, not a live region of its own", () => {
        const note = $("settingsNote");
        expect(note.hasAttribute("role")).toBe(false);
        expect(note.closest("[aria-live], [role=status]")).toBeNull();
        const said = () => $("announcer").textContent;
        choose("pickerSpecies", "dwarf");
        expect(said()).not.toMatch(/published names/);
        choose("pickerLineage", "wild-dwarf");
        expect(said()).toBe(note.textContent);
        choose("pickerSex", "masculine");
        expect(said()).toBe(note.textContent);
        $("announcer").replaceChildren();
        choose("pickerLineage", "gold-dwarf");
        expect(said()).toBe("");
    });

    it("says the small-pool note when turning Wild Magic off brings it up", () => {
        choose("pickerSpecies", "dwarf");
        choose("pickerLineage", "wild-dwarf");
        const toggle = $("expandedToggle");
        if (toggle.getAttribute("aria-pressed") === "false") toggle.click();
        $("announcer").replaceChildren();
        toggle.click();
        expect($("settingsNote").textContent).toMatch(/published names/);
        expect($("announcer").textContent).toBe($("settingsNote").textContent);
    });

    it("adds and takes away a name phrase after the clan with the + / - at the end", () => {
        choose("pickerSpecies", "dwarf");
        const step = () => document.querySelector('[data-control="optional"]');
        const isPlain = () => step()?.getAttribute("aria-label") === "Add a name phrase after the surname";
        for (let i = 0; i < 40 && !(textButton("clan") && isPlain()); i++) roll();
        // inside the last word, as a compound name's - is, so the two wrap together and sit at the same height
        const group = () => step().closest(".name-word-group");
        expect(step().parentElement.lastElementChild).toBe(step());
        expect(step().parentElement.classList.contains("name-word-parts")).toBe(true);
        expect(step().closest(".name-word")).toBe($("nameDials").lastElementChild);
        // it adds a whole word, so it shows as an empty slot, as every + that adds a word does
        expect(step().classList.contains("is-slot")).toBe(true);
        const plain = $("nameText").textContent;
        step().click();
        expect($("nameText").textContent).not.toBe(plain);
        expect(step().getAttribute("aria-label")).toBe("Remove the name phrase after the surname");
        expect(step().classList.contains("is-slot")).toBe(false);
        // the phrase's words and its - wrap as one: the clan stays out, every phrase word is in
        const words = [...$("nameDials").querySelectorAll(".name-word")];
        const clanWord = textButton("clan").closest(".name-word");
        expect(group().contains(clanWord)).toBe(false);
        expect(words.slice(words.indexOf(clanWord) + 1).every((w) => group().contains(w))).toBe(true);
        expect(words.indexOf(clanWord)).toBeLessThan(words.length - 1);
        expect(group()).toBe($("nameDials").lastElementChild);
        step().click();
        expect($("nameText").textContent).toBe(plain);
        expect(sent("name_structure_changed").map((e) => e.structure_control)).toEqual(["name_phrase", "name_phrase"]);
    });

    describe("a locked phrase word", () => {
        const lockButton = (key) => document.querySelector(`[data-key="${key}"] .name-part-lock`);
        const rollUntilShown = (key) => {
            for (let i = 0; i < 400 && !textButton(key); i++) roll();
            expect(textButton(key)).toBeTruthy();
        };

        beforeEach(() => {
            choose("pickerSpecies", "dwarf");
            choose("pickerLineage", "shield-dwarf");
        });

        it("keeps mac while Roll Name and Roll 10 More change the parent's name, and keeps focus on its lock", () => {
            rollUntilShown("parent_surname");
            events.length = 0;
            lockButton("parent_surname_word").click();
            expect(document.activeElement).toBe(lockButton("parent_surname_word"));
            expect(sent("component_lock_changed")).toEqual([
                expect.objectContaining({ component_position: "name_phrase", component_type: "joint", locked: "on" })
            ]);
            const parents = new Set();
            for (let i = 0; i < 10; i++) {
                roll();
                expect($("nameText").textContent).toContain(` mac ${textOf("parent_surname")}`);
                parents.add(textOf("parent_surname"));
            }
            expect(parents.size).toBeGreaterThan(1);
            $("listButton").click();
            const listed = [...document.querySelectorAll("#nameList .name-list-name")].map((n) => n.textContent);
            expect(listed).toHaveLength(10);
            for (const name of listed) expect(name).toContain(" mac ");
        });

        it("takes the - away while the word is locked, and gives it back", () => {
            rollUntilShown("place");
            const minus = () => document.querySelector('[data-control="optional"][aria-label^="Remove"]');
            expect(minus()).toBeTruthy();
            lockButton("place_word").click();
            expect(minus()).toBeNull();
            lockButton("place_word").click();
            expect(minus()).toBeTruthy();
        });
    });

    it("adds an epithet with the + just in front of the clan, and takes it away there", () => {
        choose("pickerSpecies", "dwarf");
        choose("pickerLineage", "shield-dwarf");
        const step = () => document.querySelector('[data-control="optional_before_family"]');
        const isPlain = () => step()?.getAttribute("aria-label") === "Add a name phrase before the surname";
        for (let i = 0; i < 40 && !(textButton("clan") && isPlain()); i++) roll();
        // inside the clan's word, in front of it, so the two wrap together on a narrow screen
        const clan = () => textButton("clan").closest(".name-part");
        expect(step().nextElementSibling).toBe(clan());
        // it adds a whole word, so it shows as an empty slot, as a compound name's + does
        expect(step().classList.contains("is-slot")).toBe(true);
        step().click();
        expect(textButton("qualifier")).toBeTruthy();
        expect(step().getAttribute("aria-label")).toBe("Remove the name phrase before the surname");
        expect(step().nextElementSibling).toBe(clan());
        expect(step().classList.contains("is-slot")).toBe(false);
        expect(document.querySelector('[data-control="optional"]')).toBeNull();
        // a phrase in front of the clan is not the tail of the name: nothing is held together
        expect(document.querySelector(".name-word-group")).toBeNull();
        expect(sent("name_structure_changed").at(-1)).toMatchObject({
            structure_control: "name_phrase_before_clan",
            structure_value: "on"
        });
    });

    it("switches a name phrase after the clan to another form in its picker's tabs", () => {
        choose("pickerSpecies", "dwarf");
        choose("pickerLineage", "shield-dwarf");
        const step = () => document.querySelector('[data-control="optional"]');
        const phrase = () => textButton("place");
        for (let i = 0; i < 60 && !(textButton("clan") && phrase()); i++) {
            roll();
            if (step()?.getAttribute("aria-label") === "Add a name phrase after the surname") step().click();
        }
        phrase().click();
        const tabs = [...document.querySelectorAll("#partPickerTabs [data-kind]")];
        expect(tabs.map((t) => t.textContent)).toEqual(["Parent", "Ancestor", "Place"]);
        tabs.find((t) => t.dataset.kind === "parentage").click();
        document.querySelector(".part-picker-option").click();
        expect(textButton("place")).toBeNull();
        expect($("nameText").textContent).toMatch(new RegExp(`, (son|daul) of ${textOf("parent")}`));
        expect(sent("part_kind_changed").at(-1)).toMatchObject({
            component_position: "name_phrase",
            part_kind: "parentage"
        });
    });

    it("saves a dwarf name as dwarven and shows it again with the dwarf pickers", () => {
        choose("pickerSpecies", "dwarf");
        choose("pickerLineage", "duergar");
        const name = $("nameText").textContent;
        $("saveButton").click();
        const [saved] = JSON.parse(localStorage.getItem("faerunNameFavorites"));
        expect(saved).toMatchObject({ generatorType: "dwarven", subrace: "duergar" });
        choose("pickerSpecies", "elf");
        document.querySelector("#favoritesList .name-list-name").click();
        expect($("nameText").textContent).toBe(name);
        expect($("pickerSpecies").value).toBe("dwarf");
        expect($("pickerLineage").value).toBe("duergar");
        expect(visible("pickerSex")).toEqual(["unisex", "feminine", "masculine"]);
    });
});

describe("Wild Magic where every name is already built (dragonborn of Bahamut)", () => {
    beforeEach(startPage);
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change"));
    };
    const toggle = () => $("expandedToggle");
    const NOTE =
        "Bahamut names are constructed directly from vocabulary rather than a pool of published names, so Wild Magic has no additional components to extract.";
    const toBahamut = () => {
        choose("pickerSpecies", "dragonborn");
        choose("pickerLineage", "bahamut");
    };

    it("switches the button off and says why, then back on for a lineage it changes", () => {
        toBahamut();
        expect(toggle().getAttribute("aria-disabled")).toBe("true");
        expect($("settingsNote").hidden).toBe(false);
        expect($("settingsNote").textContent).toBe(NOTE);
        choose("pickerLineage", "tymanther");
        expect(toggle().hasAttribute("aria-disabled")).toBe(false);
        expect($("settingsNote").textContent).not.toBe(NOTE);
    });

    it("ties the note to the button while it is switched off, so a screen reader says why", () => {
        const describedBy = () => toggle().getAttribute("aria-describedby").split(" ");
        toBahamut();
        expect(describedBy()).toEqual(["settingsNote", "expandedHint"]);
        choose("pickerLineage", "tymanther");
        expect(describedBy()).toEqual(["expandedHint"]);
    });

    it("switches the button off once the name lists load, when Bahamut was chosen while they loaded", async () => {
        let arrive;
        const loaded = new Promise((resolve) => (arrive = resolve));
        const served = globalThis.fetch;
        vi.stubGlobal("fetch", async (path) => (await loaded, served(path)));
        document.documentElement.innerHTML = page;
        vi.resetModules();
        await import("../js/app.js");
        toBahamut();
        arrive();
        await vi.waitFor(() => expect($("nameText").textContent).not.toBe(""));
        expect(toggle().getAttribute("aria-disabled")).toBe("true");
        expect($("settingsNote").textContent).toBe(NOTE);
    });

    it("shows a saved Wild Magic as off there, and keeps it for the lineages it changes", () => {
        toggle().click();
        toBahamut();
        expect(toggle().getAttribute("aria-pressed")).toBe("false");
        choose("pickerLineage", "tymanther");
        expect(toggle().getAttribute("aria-pressed")).toBe("true");
    });

    it("leaves the setting and the locks alone when pressed there, and says why through the announcer", () => {
        toBahamut();
        document.querySelector(".name-part-lock").click();
        events.length = 0;
        $("announcer").replaceChildren();
        toggle().click();
        expect(document.querySelectorAll('.name-part-lock[aria-pressed="true"]')).toHaveLength(1);
        expect($("announcer").textContent).toBe(NOTE);
        expect(sent("expanded_variety_changed")).toEqual([]);
        choose("pickerLineage", "tymanther");
        expect(toggle().getAttribute("aria-pressed")).toBe("false");
    });

    it("counts rolls there as standard even with Wild Magic saved on", () => {
        toggle().click();
        toBahamut();
        events.length = 0;
        roll();
        expect(sent("name_generated").at(-1)).toMatchObject({ lineage: "bahamut", generation_mode: "standard" });
    });
});

describe("humans", () => {
    beforeEach(startPage);
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change"));
    };

    it("starts at Faerûnian, with Wild Magic to choose and no note", () => {
        choose("pickerSpecies", "human");
        expect($("pickerLineage").value).toBe("faerunian");
        expect($("expandedToggle").hasAttribute("aria-disabled")).toBe(false);
        expect($("settingsNote").hidden).toBe(true);
    });

    it("rolls a name of the chosen people, written in its script", () => {
        choose("pickerSpecies", "human");
        choose("pickerLineage", "mulan");
        roll();
        expect(sent("name_generated").at(-1)).toMatchObject({ species: "human", lineage: "mulan" });
        expect($("nameScript").dataset.script).toBe("celestial");
    });

    it("takes the family name away and adds it again with the button at the end", () => {
        choose("pickerSpecies", "human");
        const step = () => document.querySelector('[data-control="optional"]');
        expect(step().getAttribute("aria-label")).toBe("Remove the family name");
        step().click();
        expect(document.querySelector('[data-key="family"]')).toBeNull();
        expect(sent("name_structure_changed").at(-1)).toMatchObject({ structure_control: "family_name" });
        step().click();
        expect(document.querySelector('[data-key="family"]')).not.toBeNull();
    });
});

describe("a gender the chosen lineage does not offer", () => {
    beforeEach(startPage);
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change"));
    };
    const said = () => $("announcer").textContent;

    it("moves to one it offers and says so, before the lineage's note", () => {
        choose("pickerSex", "unisex");
        $("announcer").replaceChildren();
        choose("pickerSpecies", "orc");
        expect($("pickerSex").value).toBe("feminine");
        expect(said()).toBe(`Gender changed to female. ${$("settingsNote").textContent}`);
    });

    it("says it with Wild Magic on too, when there is no note", () => {
        choose("pickerSex", "unisex");
        $("expandedToggle").click();
        $("announcer").replaceChildren();
        choose("pickerSpecies", "human");
        expect(said()).toBe("Gender changed to female.");
    });

    it("says nothing when the gender stays", () => {
        choose("pickerSex", "masculine");
        $("announcer").replaceChildren();
        choose("pickerSpecies", "human");
        expect(said()).toBe("");
    });
});

describe("the settings note", () => {
    beforeEach(startPage);

    it("is announced when a species change shows it", () => {
        $("pickerSex").value = "feminine";
        $("pickerSex").dispatchEvent(new Event("change"));
        $("announcer").replaceChildren();
        $("pickerSpecies").value = "dragonborn";
        $("pickerSpecies").dispatchEvent(new Event("change"));
        expect($("settingsNote").hidden).toBe(false);
        expect($("announcer").textContent).toBe($("settingsNote").textContent);
    });
});

describe("orcs", () => {
    beforeEach(startPage);
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change"));
    };
    const lineageWords = () => $("pickerLineage").closest(".name-picker-group");

    it("offers female and male but no lineage choice, ending the sentence after the species", () => {
        const sheet = document.createElement("style");
        sheet.textContent = readStylesheet();
        document.head.append(sheet);
        const shown = () => getComputedStyle($("pickerLineage")).visibility !== "hidden";
        expect(shown()).toBe(true);
        choose("pickerSpecies", "orc");
        expect(shown()).toBe(false);
        // the lineage words keep their space, so the controls before them stay put when the species changes
        expect(lineageWords().hidden).toBe(false);
        expect(getComputedStyle(lineageWords()).display).not.toBe("none");
        expect([...$("pickerSex").options].filter((o) => !o.hidden).map((o) => o.value)).toEqual([
            "feminine",
            "masculine"
        ]);
        expect(sent("species_changed").at(-1)).toMatchObject({ species: "orc", lineage: "orc" });
        choose("pickerSpecies", "elf");
        expect(shown()).toBe(true);
    });

    it("explains repeats for female orcs, whose published names are few", () => {
        choose("pickerSpecies", "orc");
        choose("pickerSex", "feminine");
        expect($("settingsNote").textContent).toBe(
            "Female orcs have a small set of published names, so repeats are normal. Turn on Wild Magic for more variety."
        );
        choose("pickerSex", "masculine");
        expect($("settingsNote").hidden).toBe(true);
    });

    it("adds a surname or epithet with the + at the end and switches between them in the picker's tabs", () => {
        choose("pickerSpecies", "orc");
        const step = () => document.querySelector('[data-control="optional"]');
        for (let i = 0; i < 20 && step()?.getAttribute("aria-label") !== "Add a surname or epithet"; i++) roll();
        expect(step().classList.contains("is-slot")).toBe(true);
        step().click();
        expect(step().getAttribute("aria-label")).toBe("Remove the surname or epithet");
        // the - sits inside the second name's word, so the two wrap together
        const secondWord = (textButton("surname") || textButton("epithet")).closest(".name-word");
        expect(secondWord.contains(step())).toBe(true);
        const second = () => textButton("surname") || textButton("epithet");
        const kind = second().closest(".name-part").dataset.key;
        second().click();
        const tabs = [...document.querySelectorAll("#partPickerTabs [data-kind]")];
        expect(tabs.map((t) => t.textContent)).toEqual(["Surname", "Epithet"]);
        tabs.find((t) => t.dataset.kind !== kind).click();
        document.querySelector(".part-picker-option").click();
        expect(textButton(kind)).toBeNull();
        expect(sent("part_kind_changed").at(-1)).toMatchObject({
            part_kind: kind === "surname" ? "epithet" : "surname"
        });
        expect(sent("name_structure_changed").at(-1)).toMatchObject({ structure_control: "second_name" });
    });

    it("says why no orc name shows a meaning", () => {
        choose("pickerSpecies", "orc");
        expect($("nameSources").querySelector(".panel-note").textContent).toMatch(/don’t always have a meaning/);
    });
});

describe("messages on the name card", () => {
    const box = () => $("cardMessage").querySelector(".message-box");

    beforeEach(startPageWithFailures);

    it("explains a roll that fits no name under the buttons, nudges the locks, and keeps the name", () => {
        document.querySelector(".name-part-lock").click();
        const name = $("nameText").textContent;
        failNext("generate");
        roll();
        expect($("nameText").textContent).toBe(name);
        expect(box().classList).toContain("is-error");
        expect(box().textContent).toMatch(/locked parts/);
        expect($("announcer").textContent).toMatch(/locked parts/);
        const locks = [...document.querySelectorAll(".name-part.is-locked .name-part-lock")];
        expect(locks.length).toBeGreaterThan(0);
        expect(locks.every((lock) => lock.hasAttribute("data-nudged"))).toBe(true);
        stopFailing();
        roll();
        expect($("cardMessage").textContent).toBe("");
    });

    const lockEveryPart = () => {
        let lock;
        while ((lock = document.querySelector('.name-part-lock[aria-pressed="false"]'))) lock.click();
    };

    it("keeps the name and explains, without rolling, when every part is locked", () => {
        lockEveryPart();
        const name = $("nameText").textContent;
        roll();
        expect($("nameText").textContent).toBe(name);
        expect(box().classList).toContain("is-warning");
        expect(box().textContent).toMatch(/Every part is locked/);
        expect($("announcer").textContent).toMatch(/Every part is locked/);
        const locks = [...document.querySelectorAll(".name-part-lock")];
        expect(locks.every((lock) => lock.hasAttribute("data-nudged"))).toBe(true);
        locks[0].click();
        roll();
        expect($("cardMessage").textContent).toBe("");
    });

    describe("Roll 10 More", () => {
        const pick = (id, value) => {
            $(id).value = value;
            $(id).dispatchEvent(new Event("change"));
        };
        const rollFirstNames = () => {
            $("listButton").click();
            return [...document.querySelectorAll("#nameList .name-list-name")].map((n) => n.textContent.split(" ")[0]);
        };

        it.each(["durpari", "lantanese", "ulutiun"])(
            "repeats no first name among ten, even for few names: %s",
            (lineage) => {
                pick("pickerSpecies", "human");
                pick("pickerLineage", lineage);
                pick("pickerSex", "feminine");
                const women = readLineageData(lineage).names.filter(
                    (n) => n.type === "given" && n.sex !== "male" && n.sex
                );
                const namesOfLineage = Math.min(10, women.length);
                for (let i = 0; i < 5; i++) {
                    const firstNames = rollFirstNames();
                    expect(firstNames).toHaveLength(10);
                    expect(new Set(firstNames).size).toBe(namesOfLineage);
                }
            }
        );

        it("still lists ten names when the first name is locked", () => {
            pick("pickerSpecies", "human");
            pick("pickerLineage", "faerunian");
            document.querySelector(".name-part-lock").click();
            const firstNames = rollFirstNames();
            expect(firstNames).toHaveLength(10);
            expect(new Set(firstNames).size).toBe(1);
        });
    });

    it("explains under Roll 10 More, listing nothing, when every part is locked", () => {
        lockEveryPart();
        $("listButton").click();
        expect($("nameListMessage").textContent).toMatch(/Every part is locked/);
        expect($("nameList").children).toHaveLength(0);
    });

    it("explains under Roll 10 More, not on the name card, when no name fits the locked parts", () => {
        document.querySelector(".name-part-lock").click();
        failNext("generate");
        $("listButton").click();
        expect($("nameListMessage").querySelector(".message-box").classList).toContain("is-error");
        expect($("cardMessage").textContent).toBe("");
        stopFailing();
        $("listButton").click();
        expect($("nameListMessage").textContent).toBe("");
    });

    it("explains a failed roll without blaming the locks when nothing is locked", () => {
        failNext("generate");
        roll();
        expect(box().classList).toContain("is-error");
        expect(box().textContent).toMatch(/Couldn’t make a name/);
        expect(box().textContent).not.toMatch(/lock/i);
    });

    it("says there is no name yet, rather than to wait for the name lists, when the first roll after loading fails", async () => {
        failNext("generate");
        document.documentElement.innerHTML = page;
        vi.resetModules();
        await import("../js/app.js");
        await vi.waitFor(() => expect($("nameLoading").hidden).toBe(true));
        expect(box().textContent).toMatch(/Couldn’t make a name/);
        for (const id of ["copyButton", "saveButton"]) {
            $(id).click();
            expect(box().textContent).toMatch(/No name yet/);
            expect(box().textContent).not.toContain("Cannot complete that action");
        }
    });

    it("says nothing about a refused copy once another name is shown", async () => {
        let refuse;
        const writeText = vi.fn(() => new Promise((resolve, reject) => (refuse = reject)));
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        $("copyButton").click();
        roll();
        refuse(new Error("denied"));
        await writeText.mock.results[0].value.catch(() => {});
        await Promise.resolve();
        expect($("cardMessage").textContent).toBe("");
        expect(window.getSelection().toString()).toBe("");
    });

    it("counts a copy that finishes after another roll, without saying Copied over the new name", async () => {
        let finish;
        const writeText = vi.fn(() => new Promise((resolve) => (finish = resolve)));
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        $("copyButton").click();
        roll();
        finish();
        await writeText.mock.results[0].value;
        await Promise.resolve();
        expect($("copyButton").hasAttribute("data-confirming")).toBe(false);
        expect(sent("name_copied")).toHaveLength(1);
    });

    it("explains a picker choice that is not available, under the buttons", () => {
        failNext("generatePartChange");
        textButton("t0").click();
        const other = [...document.querySelectorAll(".part-picker-option")].find(
            (o) => !o.hasAttribute("aria-current")
        );
        other.click();
        expect(box().classList).toContain("is-error");
        expect(box().textContent).toMatch(/choice isn’t available/);
    });

    it("explains a name-shape change that is not available, under the buttons, and reports it as a generator error", () => {
        const addGiven = '[data-control="given"][aria-label^="Add"]';
        for (let i = 0; i < 80 && !document.querySelector(addGiven); i++) roll();
        const name = $("nameText").textContent;
        failNext("generateStructureChange", 1);
        document.querySelector(addGiven).click();
        expect($("nameText").textContent).toBe(name);
        expect(box().classList).toContain("is-error");
        expect(box().textContent).toMatch(/change isn’t available/);
        expect(reported).toHaveLength(1);
        expect(reported[0][1]).toBe("generator");
    });

    it("selects the name and what it is for the person, and says how to copy it, when the browser refuses to copy", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        $("copyButton").click();
        await vi.waitFor(() => expect(box()).not.toBeNull());
        expect(box().classList).toContain("is-warning");
        expect(box().textContent).toMatch(/Ctrl\+C/);
        const selected = window.getSelection().toString();
        expect(selected).toBe(document.querySelector("#cardMessage .message-box-copy").textContent);
        const kind = document.querySelector("#historyList .name-list-kind").textContent;
        expect(selected).toBe(`${$("nameText").textContent} (${kind})`);
    });

    it("explains a name the browser would not save, under the buttons", () => {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("full");
        });
        $("saveButton").click();
        expect(box().classList).toContain("is-error");
        expect(box().textContent).toMatch(/wasn’t saved/);
        expect($("saveButton").getAttribute("aria-pressed")).toBe("false");
    });
});

describe("confirmations on the button pressed", () => {
    const label = (button) => button.querySelector(".button-word")?.textContent;
    const icon = (button) => button.querySelector("use").getAttribute("href");
    const isConfirming = (button) => button.hasAttribute("data-confirming");

    it("gives each icon button a word for hover and focus, in place of a tooltip", () => {
        const words = (selector) => [...document.querySelectorAll(selector)].map(label);
        expect(words("#saveButton, #copyButton, #expandedInfo, #privacyDialog .icon-button")).toEqual([
            "How It Works",
            "Save",
            "Copy",
            "Close"
        ]);
        for (const button of document.querySelectorAll(".icon-button")) {
            expect(button.hasAttribute("title")).toBe(false);
            expect(label(button)).toBe(button.dataset.word);
        }
    });

    it("titles the lists More Names and Saved Names", () => {
        expect($("nameListTitle").textContent).toBe("More Names");
        expect($("favoritesTitle").firstChild.textContent.trim()).toBe("Saved Names");
    });

    it("says Copy All in words on both Copy All buttons, with no icon", () => {
        const copyAlls = [$("copyAllListButton"), $("copyAllSavedButton")];
        expect(copyAlls.map((button) => [button.textContent.trim(), button.querySelector("svg")])).toEqual([
            ["Copy All", null],
            ["Copy All", null]
        ]);
    });

    it("says Unsave on the card's bookmark once its name is saved, after Saved", () => {
        vi.useFakeTimers();
        $("saveButton").click();
        expect(label($("saveButton"))).toBe("Saved");
        vi.runAllTimers();
        expect(label($("saveButton"))).toBe("Unsave");
    });

    it("turns Copy into a check and Copied, then back", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue() } });
        vi.useFakeTimers();
        $("copyButton").click();
        await vi.advanceTimersByTimeAsync(0);
        expect(isConfirming($("copyButton"))).toBe(true);
        expect(label($("copyButton"))).toBe("Copied");
        expect(icon($("copyButton"))).toBe("#icon-check");
        expect($("announcer").textContent).toBe("Copied.");
        await vi.advanceTimersByTimeAsync(2000);
        expect(isConfirming($("copyButton"))).toBe(false);
        expect(icon($("copyButton"))).toBe("#icon-copy");
    });

    const glinting = (node) => node.hasAttribute("data-glinting");

    it("glints the name on the card when Copy and Save confirm", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue() } });
        expect(glinting($("nameDials"))).toBe(false);
        $("copyButton").click();
        await vi.waitFor(() => expect(glinting($("nameDials"))).toBe(true));
        roll();
        expect(glinting($("nameDials"))).toBe(false);
        $("saveButton").click();
        expect(glinting($("nameDials"))).toBe(true);
    });

    it("does not glint the card's name when a save is refused", () => {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("full");
        });
        $("saveButton").click();
        expect(glinting($("nameDials"))).toBe(false);
    });

    it("glints a saved row's own name when its copy button confirms", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue() } });
        $("saveButton").click();
        document.querySelector("#favoritesList .name-list-copy").click();
        await vi.waitFor(() => expect(glinting(document.querySelector("#favoritesList .name-list-name"))).toBe(true));
    });

    it("glints a History row's name when its copy or bookmark confirms", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue() } });
        document.querySelector("#historyList .name-list-save").click();
        expect(glinting(document.querySelector("#historyList .name-list-name"))).toBe(true);
    });

    it("turns a saved name's copy button into a check and Copied", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue() } });
        $("saveButton").click();
        const copy = document.querySelector("#favoritesList .name-list-copy");
        copy.click();
        await vi.waitFor(() => expect(isConfirming(copy)).toBe(true));
        expect(label(copy)).toBe("Copied");
        expect(icon(copy)).toBe("#icon-check");
    });

    it("says Saved and Unsaved on the bookmark at every press, then goes back", () => {
        vi.useFakeTimers();
        const save = $("saveButton");
        save.click();
        expect(isConfirming(save)).toBe(true);
        expect(label(save)).toBe("Saved");
        expect($("announcer").textContent).toMatch(/^Saved/);
        save.click();
        expect(label(save)).toBe("Unsaved");
        save.click();
        expect(label(save)).toBe("Saved");
        expect(icon(save)).toBe("#icon-bookmark");
        vi.advanceTimersByTime(2000);
        expect(isConfirming(save)).toBe(false);
    });

    it("ends the bookmark's confirmation when another name is shown, since it was about the last one", () => {
        $("saveButton").click();
        roll();
        expect(isConfirming($("saveButton"))).toBe(false);
    });

    it("shows one confirmation at a time beside Roll Name, so the words never overlap", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue() } });
        $("saveButton").click();
        $("copyButton").click();
        await vi.waitFor(() => expect(isConfirming($("copyButton"))).toBe(true));
        expect(isConfirming($("saveButton"))).toBe(false);
        expect(icon($("saveButton"))).toBe("#icon-bookmark");
    });

    it("confirms nothing when the browser refuses to copy or save", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        $("copyButton").click();
        await vi.waitFor(() => expect($("cardMessage").textContent).not.toBe(""));
        expect(isConfirming($("copyButton"))).toBe(false);
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("full");
        });
        $("saveButton").click();
        expect(isConfirming($("saveButton"))).toBe(false);
    });
});

describe("the Roll Name button's press effect", () => {
    const button = () => $("generateButton");
    const isMarked = () => button().hasAttribute("data-rolled");
    const pressSpacebar = () =>
        document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));

    beforeEach(startPageWithFailures);

    it("plays on every roll the visitor asks for, by button or spacebar", () => {
        expect(isMarked()).toBe(false);
        roll();
        expect(isMarked()).toBe(true);
        button().removeAttribute("data-rolled");
        pressSpacebar();
        expect(isMarked()).toBe(true);
    });

    it("flashes on a pointer's press, and with the roll itself from the keyboard", () => {
        const isFlashing = () => button().hasAttribute("data-flashing");
        button().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        expect(isMarked()).toBe(true);
        expect(isFlashing()).toBe(false);
        button().dispatchEvent(new Event("pointerdown", { bubbles: true }));
        expect(isFlashing()).toBe(true);
        button().removeAttribute("data-flashing");
        pressSpacebar();
        expect(isFlashing()).toBe(true);
        button().removeAttribute("data-flashing");
        roll(); // Enter on the focused button clicks it with no pointer
        expect(isFlashing()).toBe(true);
    });

    // a browser drops a finished animation from the list
    const fakeAnimations = (...others) => {
        const timing = { getTiming: () => ({ delay: 380 }) };
        const waiting = ["generate-recharge", "generate-restore"].map((animationName) => ({
            animationName,
            currentTime: 0,
            effect: timing
        }));
        button().getAnimations = () => [...waiting, ...others];
        return () => waiting.map((animation) => animation.currentTime);
    };
    const discharging = (currentTime) => ({
        animationName: "generate-discharge",
        playState: "running",
        currentTime,
        playbackRate: 1,
        effect: { getTiming: () => ({ duration: 380 }) }
    });
    const press = () => button().dispatchEvent(new Event("pointerdown", { bubbles: true }));
    const letGo = (type, target) => target.dispatchEvent(new Event(type, { bubbles: true }));

    it("recharges as soon as a held press is let go anywhere, once its light has already run out", () => {
        // on the button, dragged off it (no click follows), and a touch taken over by scrolling
        for (const [type, target] of [
            ["pointerup", button()],
            ["pointerup", document.body],
            ["pointercancel", button()]
        ]) {
            const heldLong = fakeAnimations();
            press();
            letGo(type, target);
            expect(heldLong()).toEqual([380, 380]);
        }
        const elsewhere = fakeAnimations();
        letGo("pointerup", document.body);
        expect(elsewhere()).toEqual([0, 0]);
    });

    it("clears the rest of the light within 90 ms when a quick press is let go, and springs back right after", () => {
        const discharge = discharging(100);
        const waiting = fakeAnimations(discharge);
        press();
        letGo("pointerup", button());
        expect(discharge.playbackRate).toBeCloseTo(280 / 90);
        expect(waiting()).toEqual([290, 290]);

        const nearlyDone = discharging(340);
        const waitingNearlyDone = fakeAnimations(nearlyDone);
        press();
        letGo("pointerup", button());
        expect(nearlyDone.playbackRate).toBe(1);
        expect(waitingNearlyDone()).toEqual([340, 340]);
    });

    it("does not play when no name was rolled", () => {
        failNext("generate");
        roll();
        expect(isMarked()).toBe(false);
        stopFailing();
        let lock;
        while ((lock = document.querySelector('.name-part-lock[aria-pressed="false"]'))) lock.click();
        pressSpacebar();
        expect(isMarked()).toBe(false);
    });
});

describe("usage events", () => {
    const context = { species: "elf", generation_mode: "standard", character_gender: "unisex", lineage: "sun_elf" };

    it("sends nothing when the page first shows a name, and one event per roll the visitor asks for", () => {
        expect(events).toEqual([]);
        roll();
        document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));
        $("listButton").click();
        expect(sent("name_generated")).toEqual([
            { ...context, roll_type: "single", name_count: 1, trigger: "button" },
            { ...context, roll_type: "single", name_count: 1, trigger: "spacebar" },
            { ...context, roll_type: "list", name_count: 10, trigger: "button" }
        ]);
    });

    it("describes components by position and kind, and locks as on or off", () => {
        // the apostrophe shape (suffix'prefix…) starts with a suffix; roll until the name starts with a prefix
        for (let i = 0; i < 50 && $("nameText").textContent.includes("'"); i++) roll();
        events.length = 0;
        const lock = () => document.querySelector('[data-key="t0"] .name-part-lock').click();
        lock();
        lock();
        expect(sent("component_lock_changed")).toEqual([
            { ...context, component_position: "first_name", component_type: "prefix", locked: "on" },
            { ...context, component_position: "first_name", component_type: "prefix", locked: "off" }
        ]);
        document.querySelector('[data-key="t1"] .name-part-text').click();
        document.querySelector(".part-picker-option").click();
        expect(sent("component_picker_opened")).toEqual([
            { ...context, component_position: "first_name", component_type: "suffix" }
        ]);
        expect(sent("component_selected")).toEqual([
            { ...context, component_position: "first_name", component_type: "suffix", component_origin: "table" }
        ]);
    });

    it("records a derived orc name chosen in the picker as derived", () => {
        const choose = (id, value) => {
            $(id).value = value;
            $(id).dispatchEvent(new Event("change"));
        };
        choose("pickerSex", "feminine");
        choose("pickerSpecies", "orc");
        $("expandedToggle").click();
        const isDerived = () => $("nameSources").textContent.includes("the female form of the published male name");
        for (let i = 0; i < 200 && !isDerived(); i++) roll();
        document.querySelector('[data-key="given"] .name-part-text').click();
        const other = [...document.querySelectorAll('.part-picker-option:not([aria-current="true"])')].find((o) =>
            o.textContent.includes("female form of")
        );
        other.click();
        expect(sent("component_selected").map((e) => e.component_origin)).toEqual(["derived"]);
    });

    it("records the structure buttons with their new state, and a surname's kind switch with the kind chosen", () => {
        for (let i = 0; i < 80 && !document.querySelector('[data-control="given"][aria-label^="Add"]'); i++) roll();
        events.length = 0;
        const press = () => document.querySelector('[data-control="given"]').click();
        press();
        press();
        expect(sent("name_structure_changed")).toEqual([
            { ...context, structure_control: "first_name_length", structure_value: "on" },
            { ...context, structure_control: "first_name_length", structure_value: "off" }
        ]);
        document.querySelector('[data-control="compound"]').click();
        expect(sent("name_structure_changed").at(-1)).toEqual({
            ...context,
            structure_control: "compound_name",
            structure_value: "on"
        });
        // the other kind of surname, chosen in the picker's other tab
        const surname = textButton("family") || textButton("n0");
        const kindNow = textButton("family") ? "published" : "constructed";
        surname.click();
        document.querySelector(`#partPickerTabs [data-kind]:not([data-kind="${kindNow}"])`).click();
        document.querySelector(".part-picker-option").click();
        expect(sent("part_kind_changed")).toEqual([
            {
                ...context,
                component_position: "family_name",
                part_kind: kindNow === "published" ? "constructed" : "published"
            }
        ]);
        expect(sent("component_selected")).toEqual([]);
    });

    it("records settings, Wild Magic and the sources section without counting their new names as rolls", async () => {
        $("pickerLineage").value = "drow";
        $("pickerLineage").dispatchEvent(new Event("change"));
        $("expandedToggle").click();
        const details = $("nameSourcesSummary").closest("details");
        details.open = true;
        await vi.waitFor(() => expect(sent("name_sources_opened")).toHaveLength(1));
        details.open = false;
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(sent("name_setting_changed")).toEqual([
            { ...context, lineage: "drow", setting_name: "lineage", setting_value: "drow" }
        ]);
        expect(sent("expanded_variety_changed")).toEqual([
            { ...context, lineage: "drow", generation_mode: "expanded", setting_value: "on" }
        ]);
        expect(sent("name_sources_opened")).toHaveLength(1);
        expect(sent("name_generated")).toEqual([]);
    });

    it("counts a click on the sources panel's link to the lore, with the species it names", async () => {
        document.querySelector(".name-sources-lore a").click();
        expect(sent("lore_link_opened")).toEqual([context]);
        await vi.waitFor(() => expect(document.querySelector("#lore-elves").open).toBe(true));
        $("pickerSpecies").value = "dwarf";
        $("pickerSpecies").dispatchEvent(new Event("change"));
        events.length = 0;
        document.querySelector(".name-sources-lore a").click();
        expect(sent("lore_link_opened")).toEqual([expect.objectContaining({ species: "dwarf" })]);
        await vi.waitFor(() => expect(document.querySelector("#lore-dwarves").open).toBe(true));
    });

    it("counts a copy only when it succeeds, and a save only when it is added", async () => {
        const writeText = vi.fn().mockResolvedValue();
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        $("copyButton").click();
        await vi.waitFor(() => expect(sent("name_copied")).toEqual([{ ...context, copy_source: "current" }]));
        writeText.mockRejectedValue(new Error("denied"));
        $("copyButton").click();
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(sent("name_copied")).toHaveLength(1);
        $("saveButton").click();
        $("saveButton").click();
        expect(sent("name_saved")).toEqual([{ ...context, save_source: "current" }]);
    });

    it("never sends the name or any of its components", () => {
        roll();
        document.querySelector('[data-key="t0"] .name-part-lock').click();
        const texts = [
            $("nameText").textContent,
            ...[...document.querySelectorAll(".name-part-text")].map((b) => b.textContent)
        ];
        const values = events.flatMap(([, params]) => Object.values(params).map(String));
        texts.forEach((text) => expect(values).not.toContain(text));
        values.forEach((value) => expect(value).toMatch(/^[a-z0-9_]+$/));
    });
});

describe("starting with names stored in the browser", () => {
    const stored = (key, value) => localStorage.setItem(key, JSON.stringify(value));
    const withMeaning = (name) => ({
        name,
        sex: "unisex",
        subrace: "moon-elf",
        parts: [{ key: "t0", role: "prefix", text: name, meaning: "Gift", section: "given", kind: "prefix" }]
    });
    const noMeaning = { ...withMeaning("Broken"), parts: [{ ...withMeaning("x").parts[0], meaning: undefined }] };
    const booksAsText = {
        ...withMeaning("Legacy"),
        parts: [{ key: "t0", role: "prefix", text: "al", method: "split", from: ["Alarra"], books: "Cormanthyr" }]
    };
    const historyNames = () => [...document.querySelectorAll("#historyList .name-list-name")].map((n) => n.textContent);
    const savedRows = () => [...document.querySelectorAll("#favoritesList li")];

    describe("a name made with the retired any lineage", () => {
        const lineages = () => [...$("pickerLineage").options].map((o) => o.value);
        const showRetiredName = async () => {
            stored("faerunNameHistory", [{ ...withMeaning("Ilsevel"), subrace: "high-elf" }]);
            await startPage();
            expect(lineages()).not.toContain("high-elf");
            document.querySelectorAll("#historyList .name-list-name")[1].click();
        };

        it("shows again, with any in the picker as a choice that cannot be picked", async () => {
            await showRetiredName();
            expect($("nameText").textContent).toBe("Ilsevel");
            expect($("pickerLineage").value).toBe("high-elf");
            expect($("pickerLineage").selectedOptions[0].textContent).toBe("any");
            expect($("pickerLineage").selectedOptions[0].disabled).toBe(true);
            expect([...$("pickerLineage").options].filter((o) => o.disabled)).toHaveLength(1);
        });

        it("leaves the picker for the first offered lineage, and the list, when Roll Name is used", async () => {
            await showRetiredName();
            roll();
            expect($("pickerLineage").value).toBe("sun-elf");
            expect(lineages()).toEqual(["sun-elf", "moon-elf", "wood-elf", "drow"]);
        });

        it("leaves the picker for the first offered lineage when Roll 10 More is used", async () => {
            await showRetiredName();
            $("listButton").click();
            expect($("pickerLineage").value).toBe("sun-elf");
            expect(lineages()).not.toContain("high-elf");
        });

        it("leaves the list once another lineage is chosen", async () => {
            await showRetiredName();
            $("pickerLineage").value = "moon-elf";
            $("pickerLineage").dispatchEvent(new Event("change"));
            expect(lineages()).toEqual(["sun-elf", "moon-elf", "wood-elf", "drow"]);
        });
    });

    describe("a unisex orc name from when orcs offered unisex", () => {
        const genders = () => [...$("pickerSex").options].filter((o) => !o.hidden).map((o) => o.value);
        const agar = {
            name: "Agar",
            sex: "neutral",
            subrace: "orc",
            parts: [
                {
                    key: "given",
                    role: "first name",
                    text: "Agar",
                    method: "published",
                    sources: [{ title: "Book" }],
                    section: "given",
                    kind: "whole"
                }
            ]
        };
        const showIt = async () => {
            stored("faerunNameHistory", [agar]);
            await startPage();
            document.querySelectorAll("#historyList .name-list-name")[1].click();
        };

        it("shows again, as unisex", async () => {
            await showIt();
            expect($("nameText").textContent).toMatch(/^Agar/);
            expect($("pickerSex").value).toBe("unisex");
            expect(genders()).toEqual(["unisex", "feminine", "masculine"]);
        });

        it.each(["generateButton", "listButton"])(
            "gives way to female when a new name is rolled (%s)",
            async (button) => {
                await showIt();
                if (button === "listButton") $(button).click();
                else roll();
                expect($("pickerSex").value).toBe("feminine");
                expect(genders()).toEqual(["feminine", "masculine"]);
                expect($("cardMessage").textContent).toBe("");
            }
        );
    });

    it("reaches the first name, and lists the other history entries, when one entry is damaged", async () => {
        stored("faerunNameHistory", [withMeaning("Ilsevel"), booksAsText, noMeaning]);
        await startPage();
        expect(historyNames().slice(1)).toEqual(["Ilsevel"]);
        document.querySelectorAll("#historyList .name-list-name")[1].click();
        expect($("nameText").textContent).toBe("Ilsevel");
    });

    it("lists a saved name the page cannot draw as damaged, says so when it is clicked, and loads the others", async () => {
        const record = (result) => ({ name: result.name, savedAt: 1, result });
        stored("faerunNameFavorites", [record(noMeaning), record(booksAsText), record(withMeaning("Aerith"))]);
        await startPage();
        const shown = $("nameText").textContent;
        // saved at the same moment, so listed newest-saved first
        const [third, second, first] = savedRows();
        for (const row of [first, second]) {
            expect(row.querySelector("button.name-list-name").classList).toContain("is-damaged");
            expect(row.querySelector('[aria-label^="Copy"]')).not.toBeNull();
        }
        first.querySelector("button.name-list-name").click();
        expect(first.querySelector(".message-box").textContent).toMatch(/damaged/);
        expect(second.querySelector(".message-box")).toBeNull();
        expect($("nameText").textContent).toBe(shown);
        expect(third.querySelector("button.name-list-name").classList).not.toContain("is-damaged");
        third.querySelector("button.name-list-name").click();
        expect($("nameText").textContent).toBe("Aerith");
    });

    it("lists a name saved by an outdated generator as not compatible, not damaged, and explains it when clicked", async () => {
        const v3Dwarf = { name: "Amar Fireok", generatorType: "dwarven", subrace: "general", savedAt: 1 };
        stored("faerunNameFavorites", [v3Dwarf]);
        await startPage();
        const shown = $("nameText").textContent;
        const [row] = savedRows();
        const button = row.querySelector("button.name-list-name");
        expect(button.classList).not.toContain("is-damaged");
        expect(button.classList).toContain("is-incompatible");
        expect(row.textContent).toMatch(/Not compatible: saved from an outdated generator/);
        expect(row.querySelector('[aria-label^="Copy"]')).not.toBeNull();
        button.click();
        expect(row.querySelector(".message-box").textContent).toBe(
            "Name not compatible.This name was built with an older version of the generator and cannot be loaded into the current one. You can still copy and unsave it."
        );
        expect(row.querySelector(".message-box").textContent).not.toMatch(/damaged/);
        expect($("nameText").textContent).toBe(shown);
    });

    it("lists a name another tab of a newer version saved as newer, not damaged, and says a reload shows it", async () => {
        await startPage();
        const shown = $("nameText").textContent;
        const newer = { ...withMeaning("Lidda"), subrace: "lightfoot-halfling" };
        stored("faerunNameFavorites", [{ name: "Lidda", savedAt: 1, result: newer }]);
        window.dispatchEvent(new StorageEvent("storage", { key: "faerunNameFavorites", storageArea: localStorage }));
        const [row] = savedRows();
        const button = row.querySelector("button.name-list-name");
        expect(button.classList).not.toContain("is-damaged");
        expect(row.textContent).toMatch(/Saved in a newer version of the site: reload to show it/);
        expect(row.querySelector('[aria-label^="Copy"]')).not.toBeNull();
        button.click();
        expect(row.querySelector(".message-box").textContent).toBe(
            "Saved in a newer version.This name was saved by a newer version of the site, open in another tab. Reload this page to show it. You can still copy and unsave it."
        );
        expect($("nameText").textContent).toBe(shown);
    });

    it("lists a name whose parts would draw an empty word as damaged, and keeps the page working", async () => {
        const part = (key, role, text, section, kind) => ({ key, role, text, section, kind, meaning: "Gift" });
        const space = part("sp", "space", " ", "given", "joint");
        const trailingSpace = {
            ...withMeaning("Ael "),
            parts: [part("t0", "prefix", "ael", "given", "prefix"), space]
        };
        const record = (result) => ({ name: result.name, savedAt: 1, result });
        stored("faerunNameFavorites", [record(trailingSpace), record(withMeaning("Aerith"))]);
        stored("faerunNameHistory", [trailingSpace, withMeaning("Ilsevel")]);
        await startPage();
        expect(historyNames().slice(1)).toEqual(["Ilsevel"]);
        const [fine, damaged] = savedRows();
        expect(damaged.querySelector("button.name-list-name").classList).toContain("is-damaged");
        damaged.querySelector("button.name-list-name").click();
        expect(damaged.querySelector(".message-box").textContent).toMatch(/damaged/);
        fine.querySelector("button.name-list-name").click();
        expect($("nameText").textContent).toBe("Aerith");
    });

    it.each([
        ["an elf", savedBy415, 2],
        ["a drow", drowSavedBy415, 2]
    ])("still draws %s name saved by 4.1.5, given name and family name as two words", async (_, result, words) => {
        stored("faerunNameFavorites", [{ name: result.name, savedAt: 1, result }]);
        await startPage();
        document.querySelector("#favoritesList button.name-list-name").click();
        expect($("nameText").textContent).toContain(result.name);
        expect(document.querySelectorAll("#nameDials .name-word").length).toBe(words);
        expect($("nameDials").textContent.toLowerCase()).toContain(result.parts.at(-1).text.toLowerCase());
    });

    it("opens the first-name picker of an elf name saved by 4.1.5, which has a space before its surname", async () => {
        stored("faerunNameFavorites", [{ name: savedBy415.name, savedAt: 1, result: savedBy415 }]);
        await startPage();
        document.querySelector("#favoritesList button.name-list-name").click();
        for (const key of ["t0", "t2"]) {
            textButton(key).click();
            expect(document.querySelectorAll(".part-picker-option").length).toBeGreaterThan(1);
            $("partPicker").close();
        }
    });
});

describe("an unexpected error in a click", () => {
    const box = () => $("cardMessage").querySelector(".message-box");
    const KEPT = "That didn’t work, so we kept your last name.";
    const surnamePart = () => textButton("family") || textButton("n0");
    const lockFirstPart = () => document.querySelector('[data-key="t0"] .name-part-lock').click();
    const isFirstPartLocked = () =>
        document.querySelector('[data-key="t0"] .name-part-lock').getAttribute("aria-pressed") === "true";

    beforeEach(startPageWithFailures);

    // each step a click takes that is not guarded by `attempt`, failing once: the card keeps the last name and its locks
    const steps = {
        "drawing the card": { fails: "renderResult", act: roll },
        "building the name-shape controls": { fails: "getStructureControls", act: roll },
        "offering the other kind of surname": {
            fails: "getPartTabs",
            prepare: () => {
                for (let i = 0; i < 80 && !surnamePart(); i++) roll();
            },
            act: () => surnamePart().click()
        }
    };

    it.each(Object.entries(steps))(
        "keeps the last name and its locks, says so and reports it, when %s fails",
        (_, step) => {
            step.prepare?.();
            lockFirstPart();
            const name = $("nameText").textContent;
            const history = $("historyList").textContent;
            failNext(step.fails, 1);
            step.act();
            expect($("nameText").textContent).toBe(name);
            expect(isFirstPartLocked()).toBe(true);
            expect(box().classList).toContain("is-error");
            expect(box().textContent).toContain(KEPT);
            expect($("announcer").textContent).toContain(KEPT);
            expect($("historyList").textContent).toBe(history);
            expect(reported).toHaveLength(1);
            expect(reported[0][0].message).toBeTruthy();
            expect(reported[0][1]).toBe("click");
            roll();
            expect($("cardMessage").textContent).toBe("");
        }
    );

    it("leaves a lock as it was when drawing the card fails after pressing it", () => {
        failNext("renderResult", 1);
        lockFirstPart();
        expect(isFirstPartLocked()).toBe(false);
        expect(box().textContent).toContain(KEPT);
    });

    it("never holds one name while showing another", () => {
        const name = $("nameText").textContent;
        failNext("renderResult", 1);
        roll();
        const written = [];
        vi.stubGlobal("navigator", { clipboard: { writeText: async (text) => written.push(text) } });
        $("copyButton").click();
        expect($("nameText").textContent).toBe(name);
        expect(written[0]).toContain(name);
    });

    it("rolls a fresh name when the last one cannot be drawn again, and says so", () => {
        const name = $("nameText").textContent;
        failNext("getStructureControls", 2);
        roll();
        expect($("nameText").textContent).not.toBe("");
        expect($("nameText").textContent).not.toBe(name);
        expect(box().textContent).toMatch(/rolled a new name/);
        expect(reported).toHaveLength(2);
    });

    it("offers a reload, with the name lists panel in place of the card, when nothing can be drawn", () => {
        failNext("getStructureControls");
        roll();
        const panel = $("nameLoading");
        expect(panel.hidden).toBe(false);
        expect(panel.dataset.step).toBe("broken");
        expect(panel.querySelector(".name-card-loading-reload")).not.toBeNull();
        expect(reported.length).toBeGreaterThan(0);
        expect($("generateButton").getAttribute("aria-disabled")).toBe("true");
    });
});
