import { beforeEach, describe, expect, it, vi } from "vitest";
import { SAVED_SORT } from "../js/core/savedNameOrder.js";
import { $, failNext, reported, roll, sent, setUpPage, startPage, startPageWithFailures } from "./helpers/page.js";

// Page flows of Saved Names, More Names and History, with the real page, app script and name data.

beforeEach(setUpPage);

describe("removing names and bringing them back", () => {
    const savedNames = () =>
        [...document.querySelectorAll("#favoritesList button.name-list-name")].map((n) => n.textContent);
    const rowNames = () =>
        [...document.querySelectorAll("#favoritesList li")].map(
            (row) => row.querySelector(".name-list-name, .name-list-removed-name").textContent
        );
    const ghosts = () => [...document.querySelectorAll("#favoritesList .name-list-removed")];
    const bookmarkIn = (row) => row.querySelector(".name-list-save");
    const unsaveRow = (n) => bookmarkIn(document.querySelectorAll("#favoritesList li")[n]).click();
    const history = () => document.querySelectorAll("#historyList li").length;
    function saveRolledNames(count) {
        for (let i = 0; i < count; i++) {
            roll();
            $("saveButton").click();
        }
        return savedNames();
    }
    const refuseStorage = () =>
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("full");
        });

    it("leaves an unsaved name struck out in its row with no timer, and its bookmark saves it again in place", () => {
        const names = saveRolledNames(3);
        vi.useFakeTimers();
        unsaveRow(1);
        expect(savedNames()).toEqual([names[0], names[2]]);
        expect(rowNames()).toEqual(names);
        expect($("favoritesCount").textContent).toBe("(2 of 100)");
        expect(ghosts()[0].textContent).toContain("Cleared when you leave or refresh this page.");
        expect(ghosts()[0].querySelector(".name-list-undo")).toBeNull();
        const bookmark = bookmarkIn(ghosts()[0]);
        expect(bookmark.getAttribute("aria-pressed")).toBe("false");
        expect(document.activeElement).toBe(bookmark);
        expect($("announcer").textContent).toBe(`Unsaved ${names[1]}. Its bookmark saves it again.`);
        vi.advanceTimersByTime(10 * 60 * 1000);
        vi.useRealTimers();
        expect(ghosts()).toHaveLength(1);
        bookmark.click();
        expect(savedNames()).toEqual(names);
        expect(ghosts()).toHaveLength(0);
        expect(document.activeElement).toBe(bookmarkIn(document.querySelectorAll("#favoritesList li")[1]));
        expect($("announcer").textContent).toBe(`${names[1]} is back in Saved Names.`);
    });

    it("lists a saved name's bookmark before its copy button, as History does", () => {
        saveRolledNames(1);
        const tools = [...document.querySelectorAll("#favoritesList .name-list-tool")];
        expect(tools.map((tool) => tool.dataset.action)).toEqual(["save", "copy"]);
        expect(tools[0].getAttribute("aria-pressed")).toBe("true");
        expect(document.querySelector("#favoritesList .name-list-remove")).toBeNull();
    });

    it("keeps every unsaved name in its place when more are unsaved and other messages appear", async () => {
        const names = saveRolledNames(3);
        unsaveRow(0);
        unsaveRow(1);
        expect(savedNames()).toEqual([names[2]]);
        expect(rowNames()).toEqual(names);
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        $("copyButton").click();
        await vi.waitFor(() => expect($("cardMessage").textContent).not.toBe(""));
        bookmarkIn(ghosts()[1]).click();
        expect(savedNames()).toEqual([names[1], names[2]]);
        expect(rowNames()).toEqual(names);
        expect(ghosts()).toHaveLength(1);
    });

    it("leaves the row struck out when the card's bookmark unsaves a name, and saving it again restores the row", () => {
        $("saveButton").click();
        const [name] = savedNames();
        $("saveButton").focus();
        $("saveButton").click();
        expect(savedNames()).toEqual([]);
        expect(rowNames()).toEqual([name]);
        expect(document.activeElement).toBe($("saveButton"));
        bookmarkIn(ghosts()[0]).click();
        expect(savedNames()).toEqual([name]);
        expect($("saveButton").getAttribute("aria-pressed")).toBe("true");
        $("saveButton").click();
        $("saveButton").click();
        expect(rowNames()).toEqual([name]);
        expect(ghosts()).toHaveLength(0);
    });

    it("keeps the row and the count, and explains in that row, when the browser refuses an unsave", () => {
        saveRolledNames(1);
        const remove = document.querySelector("#favoritesList .name-list-save");
        const count = $("favoritesCount").textContent;
        remove.focus();
        refuseStorage();
        remove.click();
        expect(ghosts()).toHaveLength(0);
        expect(remove.getAttribute("aria-pressed")).toBe("true");
        expect($("favoritesCount").textContent).toBe(count);
        const row = document.querySelector("#favoritesList li");
        expect(row.querySelector(".message-box").classList).toContain("is-error");
        expect(row.querySelector(".message-box").textContent).toMatch(/wasn’t unsaved/);
        expect(document.activeElement).toBe(remove);
    });

    it("explains a refused copy in the saved name's own row, with the name and what it is selected", async () => {
        saveRolledNames(2);
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        const [, row] = document.querySelectorAll("#favoritesList li");
        row.querySelector(".name-list-copy").click();
        await vi.waitFor(() => expect(row.querySelector(".message-box")).not.toBeNull());
        const kind = row.querySelector(".name-list-kind").textContent;
        expect(window.getSelection().toString()).toBe(`${row.dataset.name} (${kind})`);
        expect(document.querySelectorAll("#favoritesList .message-box")).toHaveLength(1);
        expect($("cardMessage").textContent).toBe("");
    });

    it("keeps the name struck out, and explains, when the browser refuses to save it again", () => {
        saveRolledNames(1);
        unsaveRow(0);
        refuseStorage();
        bookmarkIn(ghosts()[0]).click();
        expect(savedNames()).toEqual([]);
        expect(ghosts()).toHaveLength(1);
        expect(ghosts()[0].querySelector(".message-box").textContent).toMatch(/wasn’t put back/);
    });

    it("asks before clearing History, and leaves an Undo that puts the names back after any new ones", () => {
        roll();
        roll();
        const before = history();
        $("historyClear").click();
        expect(history()).toBe(before);
        expect($("historyClear").hidden).toBe(true);
        expect(document.activeElement).toBe($("historyCancel"));
        $("historyCancel").click();
        expect(history()).toBe(before);
        expect($("historyClear").hidden).toBe(false);
        expect(document.activeElement).toBe($("historyClear"));
        $("historyClear").click();
        $("historyDelete").click();
        expect(history()).toBe(0);
        expect($("historyConfirm").hidden).toBe(true);
        expect($("historyCleared").hidden).toBe(false);
        expect(document.activeElement).toBe($("historyUndo"));
        roll();
        const newest = document.querySelector("#historyList .name-list-name").textContent;
        $("historyUndo").click();
        expect(history()).toBe(before + 1);
        expect(document.querySelector("#historyList .name-list-name").textContent).toBe(newest);
        expect($("historyCleared").hidden).toBe(true);
    });
});

describe("a saved list that is filling up", () => {
    const fillSavedNames = (count) =>
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify(Array.from({ length: count }, (_, i) => ({ name: `Stored ${i}`, savedAt: i })))
        );
    const label = () => $("saveButton").querySelector(".button-word")?.textContent;

    it("says how many spaces are left when saving near the limit, and turns the count amber from 90", async () => {
        fillSavedNames(88);
        await startPage();
        $("saveButton").click();
        expect($("favoritesCount").textContent).toBe("(89 of 100)");
        expect($("favoritesCount").dataset.fill).not.toBe("near");
        expect(label()).toBe("Saved");
        roll();
        $("saveButton").click();
        expect($("favoritesCount").textContent).toBe("(90 of 100)");
        expect($("favoritesCount").dataset.fill).toBe("near");
        expect(label()).toBe("Saved · 10 left");
        expect($("announcer").textContent).toMatch(/10 spaces left/);
    });

    it("says one space, not one spaces, when a single space is left", async () => {
        fillSavedNames(98);
        await startPage();
        $("saveButton").click();
        expect(label()).toBe("Saved · 1 left");
        expect($("announcer").textContent).toBe("Saved. 1 space left.");
    });

    it("when full, marks the count, switches off the bookmark and explains it, until a name is removed", async () => {
        fillSavedNames(99);
        await startPage();
        $("saveButton").click();
        expect(label()).toBe("Saved · now full");
        expect($("favoritesCount").textContent).toBe("(100 of 100 · full)");
        expect($("favoritesCount").dataset.fill).toBe("full");
        expect($("saveButton").hasAttribute("aria-disabled")).toBe(false);
        roll();
        expect($("saveButton").getAttribute("aria-disabled")).toBe("true");
        expect($("saveButton").hasAttribute("data-labeled")).toBe(true);
        expect(label()).toBe("Full");
        expect($("saveButton").getAttribute("aria-label")).toBe("Save name (Saved Names is full)");
        $("saveButton").click();
        const box = $("cardMessage").querySelector(".message-box");
        expect(box.classList).toContain("is-warning");
        expect(box.textContent).toMatch(/Saved Names is full/);
        expect(JSON.parse(localStorage.getItem("faerunNameFavorites"))).toHaveLength(100);
        const scrolled = vi.fn();
        $("favoritesTitle").scrollIntoView = scrolled;
        box.querySelector("button").click();
        // to the top of the screen even when the heading already shows lower down, where focus alone would not move
        expect(scrolled).toHaveBeenCalledWith({ block: "start" });
        expect(document.activeElement).toBe($("favoritesTitle"));
        document.querySelector("#favoritesList .name-list-save").click();
        expect($("saveButton").hasAttribute("aria-disabled")).toBe(false);
        expect($("saveButton").hasAttribute("data-labeled")).toBe(false);
        expect($("saveButton").getAttribute("aria-label")).toBe("Save name");
        expect($("cardMessage").textContent).toBe("");
        expect($("favoritesCount").textContent).toBe("(99 of 100)");
    });

    it("keeps the name struck out, and says why, when saving it again would go past the limit", async () => {
        fillSavedNames(100);
        await startPage();
        document.querySelector("#favoritesList .name-list-save").click();
        $("saveButton").click();
        expect($("favoritesCount").textContent).toBe("(100 of 100 · full)");
        const ghost = document.querySelector("#favoritesList .name-list-removed");
        ghost.querySelector(".name-list-save").click();
        expect(JSON.parse(localStorage.getItem("faerunNameFavorites"))).toHaveLength(100);
        expect(document.querySelector("#favoritesList .name-list-removed")).not.toBeNull();
        expect(document.querySelector("#favoritesList .name-list-removed .message-box").textContent).toMatch(
            /Saved Names is full/
        );
    });
});

describe("copying every name in a list at once", () => {
    const stored = (names) =>
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify(
                names.map(({ name, sex, subrace }, index) => ({
                    name,
                    subrace,
                    savedAt: index + 1,
                    result: { name, sex, subrace, parts: [] }
                }))
            )
        );
    const copyTo = () => {
        const writeText = vi.fn().mockResolvedValue();
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        return writeText;
    };
    const listed = () => [...document.querySelectorAll("#nameList .name-list-name")].map((n) => n.textContent);
    const SUN_ELF_KIND = "female elf · sun lineage";
    const choose = (sex, lineage) => {
        $("pickerSex").value = sex;
        $("pickerSex").dispatchEvent(new Event("change"));
        $("pickerLineage").value = lineage;
        $("pickerLineage").dispatchEvent(new Event("change"));
    };
    const kindLines = (listId) =>
        [...document.querySelectorAll(`#${listId} .name-list-kind`)].map((line) => line.textContent);

    it("copies each saved name with what it is in parentheses, one per line, newest first as listed", async () => {
        stored([
            { name: "Aelar", sex: "male", subrace: "moon-elf" },
            { name: "Brena", sex: "female", subrace: "sun-elf" },
            { name: "Cael", sex: "unisex", subrace: "drow" }
        ]);
        await startPage();
        const writeText = copyTo();
        $("copyAllSavedButton").click();
        await vi.waitFor(() => expect(sent("name_copied")).toHaveLength(1));
        expect(writeText).toHaveBeenCalledWith(
            "Cael (unisex elf · drow lineage)\nBrena (female elf · sun lineage)\nAelar (male elf · moon lineage)"
        );
        expect(sent("name_copied")[0].copy_source).toBe("saved_all");
    });

    it("copies a damaged name saved as neutral by 4.7.0 or earlier as unisex", async () => {
        const result = { name: "Cael", sex: "neutral", subrace: "drow", parts: [] };
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify([{ name: "Cael", subrace: "drow", savedAt: 1, result }])
        );
        await startPage();
        const writeText = copyTo();
        $("copyAllSavedButton").click();
        await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("Cael (unisex elf · drow lineage)"));
    });

    it("copies a saved name that has no known kind as the bare name, and leaves out names unsaved this visit", async () => {
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify([
                { name: "Legacy", savedAt: 1 },
                { name: "Aelar", subrace: "moon-elf", savedAt: 2 }
            ])
        );
        await startPage();
        document.querySelector("#favoritesList li[data-name='Aelar'] .name-list-save").click();
        const writeText = copyTo();
        $("copyAllSavedButton").click();
        await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
        expect(writeText).toHaveBeenCalledWith("Legacy");
    });

    it("shows Copy all for saved names only while some are saved, and says Copied after copying", async () => {
        expect($("copyAllSavedButton").hidden).toBe(true);
        $("saveButton").click();
        expect($("copyAllSavedButton").hidden).toBe(false);
        copyTo();
        $("copyAllSavedButton").click();
        await vi.waitFor(() => expect($("copyAllSavedButton").hasAttribute("data-confirming")).toBe(true));
        expect($("copyAllSavedButton").querySelector(".button-word").textContent).toBe("Copied all");
        expect($("announcer").textContent).toBe("Copied all.");
        document.querySelector("#favoritesList .name-list-save").click();
        expect($("copyAllSavedButton").hidden).toBe(true);
    });

    it("copies the names from Roll 10 More with what they are, one per line, and hides the button when the list is cleared", async () => {
        expect($("copyAllListButton").hidden).toBe(true);
        choose("feminine", "sun-elf");
        $("listButton").click();
        expect($("copyAllListButton").hidden).toBe(false);
        const names = listed();
        expect(names).toHaveLength(10);
        const writeText = copyTo();
        $("copyAllListButton").click();
        await vi.waitFor(() =>
            expect(writeText).toHaveBeenCalledWith(names.map((name) => `${name} (${SUN_ELF_KIND})`).join("\n"))
        );
        expect(sent("name_copied")[0].copy_source).toBe("list_all");
        await vi.waitFor(() =>
            expect($("copyAllListButton").querySelector(".button-word").textContent).toBe("Copied all")
        );
        $("pickerSex").value = "feminine";
        $("pickerSex").dispatchEvent(new Event("change"));
        expect($("copyAllListButton").hidden).toBe(true);
    });

    it("selects the lines for the person, in the panel's own message, when the browser refuses", async () => {
        stored([
            { name: "Aelar", sex: "male", subrace: "moon-elf" },
            { name: "Brena", sex: "female", subrace: "sun-elf" }
        ]);
        await startPage();
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        $("copyAllSavedButton").click();
        await vi.waitFor(() => expect($("favoritesMessage").textContent).toMatch(/Ctrl\+C/));
        const shown = document.querySelector("#favoritesMessage .message-box-copy");
        expect(shown.textContent).toBe("Brena (female elf · sun lineage)\nAelar (male elf · moon lineage)");
        expect(window.getSelection().toString()).toBe(shown.textContent);
        expect(sent("name_copied")).toHaveLength(0);
    });

    it("says nothing about a copy of the list that finishes after the list is rolled again", async () => {
        $("listButton").click();
        let finish;
        const writeText = vi.fn(() => new Promise((resolve) => (finish = resolve)));
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        $("copyAllListButton").click();
        $("listButton").click();
        finish();
        await writeText.mock.results[0].value;
        await Promise.resolve();
        expect($("copyAllListButton").hasAttribute("data-confirming")).toBe(false);
    });

    it("says what each name is under it in Roll 10 More and History", () => {
        choose("feminine", "sun-elf");
        $("listButton").click();
        expect(kindLines("nameList")).toEqual(Array(10).fill(SUN_ELF_KIND));
        expect(kindLines("historyList")[0]).toBe(SUN_ELF_KIND);
    });

    it("copies the name card's name with what it is", async () => {
        choose("feminine", "sun-elf");
        const writeText = copyTo();
        $("copyButton").click();
        await vi.waitFor(() =>
            expect(writeText).toHaveBeenCalledWith(`${$("nameText").textContent} (${SUN_ELF_KIND})`)
        );
    });

    it("copies a saved name with what it is, and a saved name of unknown kind bare", async () => {
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify([
                { name: "Aelar", subrace: "moon-elf", savedAt: 1, result: { sex: "male" } },
                { name: "Legacy", savedAt: 2 }
            ])
        );
        await startPage();
        const writeText = copyTo();
        const [legacy, aelar] = document.querySelectorAll("#favoritesList .name-list-tool[aria-label^='Copy']");
        aelar.click();
        await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("Aelar (male elf · moon lineage)"));
        legacy.click();
        await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("Legacy"));
    });
});

describe("keeping and dropping names in Roll 10 More and History", () => {
    const rows = (listId) => [...document.querySelectorAll(`#${listId} li`)];
    const bookmark = (listId, n) => rows(listId)[n].querySelector(".name-list-save");
    const listedName = (listId, n) =>
        rows(listId)[n].querySelector(".name-list-name, .name-list-removed-name").textContent;
    const savedNames = () =>
        [...document.querySelectorAll("#favoritesList button.name-list-name")].map((n) => n.textContent);
    const keptInList = () =>
        [...document.querySelectorAll("#nameList button.name-list-name")].map((n) => n.textContent);
    const removeFromList = (n) => rows("nameList")[n].querySelector(".name-list-remove").click();

    it("saves a name from Roll 10 More with its bookmark, and pressing it again unsaves it", () => {
        $("listButton").click();
        const name = listedName("nameList", 2);
        bookmark("nameList", 2).click();
        expect(savedNames()).toEqual([name]);
        expect(bookmark("nameList", 2).getAttribute("aria-pressed")).toBe("true");
        expect(bookmark("nameList", 2).getAttribute("aria-label")).toBe(`Save ${name}`);
        expect(document.activeElement).toBe(bookmark("nameList", 2));
        expect($("announcer").textContent).toBe("Saved.");
        expect(sent("name_saved")[0].save_source).toBe("list");
        bookmark("nameList", 2).click();
        expect(savedNames()).toEqual([]);
        expect(bookmark("nameList", 2).getAttribute("aria-pressed")).toBe("false");
        expect(document.querySelector("#favoritesList .name-list-removed-name").textContent).toBe(name);
        expect($("announcer").textContent).toBe("Unsaved. Press the bookmark again to save it.");
    });

    it("saves a name from History, and the name card's bookmark shows it is saved", () => {
        const name = $("nameText").textContent;
        expect(listedName("historyList", 0)).toBe(name);
        bookmark("historyList", 0).click();
        expect(savedNames()).toEqual([name]);
        expect($("saveButton").getAttribute("aria-pressed")).toBe("true");
        expect(bookmark("historyList", 0).getAttribute("aria-pressed")).toBe("true");
        expect(sent("name_saved")[0].save_source).toBe("history");
    });

    it("says Saved and Unsaved on a row's bookmark, as the name card's bookmark does", () => {
        const word = (listId) => bookmark(listId, 0).querySelector(".button-word")?.textContent;
        bookmark("historyList", 0).click();
        expect(word("historyList")).toBe("Saved");
        expect(bookmark("historyList", 0).hasAttribute("data-confirming")).toBe(true);
        bookmark("historyList", 0).click();
        expect(word("historyList")).toBe("Unsaved");
        $("listButton").click();
        bookmark("nameList", 0).click();
        expect(word("nameList")).toBe("Saved");
    });

    it("fills a row's bookmark when the same name is saved from the name card", () => {
        $("saveButton").click();
        expect(bookmark("historyList", 0).getAttribute("aria-pressed")).toBe("true");
    });

    it("switches the bookmarks off while Saved Names is full, and pressing one says why in its own list", async () => {
        localStorage.setItem(
            "faerunNameFavorites",
            JSON.stringify(Array.from({ length: 100 }, (_, i) => ({ name: `Stored ${i}`, savedAt: i })))
        );
        await startPage();
        $("listButton").click();
        expect(bookmark("nameList", 0).getAttribute("aria-disabled")).toBe("true");
        expect(bookmark("nameList", 0).getAttribute("aria-label")).toMatch(/Saved Names is full/);
        bookmark("nameList", 0).click();
        expect($("nameListMessage").textContent).toMatch(/Saved Names is full/);
        bookmark("historyList", 0).click();
        expect($("historyMessage").textContent).toMatch(/Saved Names is full/);
        expect($("favoritesCount").textContent).toBe("(100 of 100 · full)");
    });

    it("leaves a name removed from Roll 10 More in its row with an Undo, and Undo puts it back", () => {
        $("listButton").click();
        const names = keptInList();
        removeFromList(3);
        expect(keptInList()).toEqual(names.filter((_, i) => i !== 3));
        expect(listedName("nameList", 3)).toBe(names[3]);
        const ghost = rows("nameList")[3];
        expect(ghost.textContent).toMatch(/Removed · Undo/);
        const undo = ghost.querySelector(".name-list-undo");
        expect(undo.getAttribute("aria-label")).toBe(`Undo removing ${names[3]}`);
        expect(document.activeElement).toBe(undo);
        expect($("announcer").textContent).toBe(`Removed ${names[3]}. Undo is in its row.`);
        undo.click();
        expect(keptInList()).toEqual(names);
        expect(document.activeElement).toBe(rows("nameList")[3].querySelector(".name-list-remove"));
        expect($("announcer").textContent).toBe(`${names[3]} is back in More Names.`);
    });

    it("leaves removed names out of Copy all, and hides Copy all once every name is removed", async () => {
        $("listButton").click();
        const names = keptInList();
        removeFromList(0);
        removeFromList(5);
        const writeText = vi.fn().mockResolvedValue();
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        $("copyAllListButton").click();
        await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
        const copied = writeText.mock.calls[0][0].split("\n").map((line) => line.replace(/ \(.*\)$/, ""));
        expect(copied).toEqual(names.filter((_, i) => i !== 0 && i !== 5));
        for (let i = 0; i < names.length; i++) {
            if (i !== 0 && i !== 5) removeFromList(i);
        }
        expect($("copyAllListButton").hidden).toBe(true);
    });

    it("forgets removed names when the list is rolled again", () => {
        $("listButton").click();
        removeFromList(0);
        $("listButton").click();
        expect(document.querySelectorAll("#nameList .name-list-removed")).toHaveLength(0);
        expect(keptInList()).toHaveLength(10);
    });

    it("copies one name from Roll 10 More or History with what it is, and says Copied on its button", async () => {
        const copyButton = (listId, n) => rows(listId)[n].querySelector(".name-list-copy");
        const writeText = vi.fn().mockResolvedValue();
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        $("listButton").click();
        const name = listedName("nameList", 4);
        expect(copyButton("nameList", 4).getAttribute("aria-label")).toBe(`Copy ${name}`);
        const tools = [...rows("nameList")[4].querySelector(".name-list-tools").children];
        expect(tools.map((tool) => tool.classList[2])).toEqual([
            "name-list-save",
            "name-list-copy",
            "name-list-remove"
        ]);
        copyButton("nameList", 4).click();
        await vi.waitFor(() => expect(sent("name_copied")).toHaveLength(1));
        expect(writeText).toHaveBeenCalledWith(`${name} (unisex elf · sun lineage)`);
        expect(sent("name_copied")[0].copy_source).toBe("list");
        await vi.waitFor(() =>
            expect(copyButton("nameList", 4).querySelector(".button-word").textContent).toBe("Copied")
        );
        copyButton("historyList", 0).click();
        await vi.waitFor(() => expect(sent("name_copied")).toHaveLength(2));
        expect(sent("name_copied")[1].copy_source).toBe("history");
    });

    it("explains a refused copy of one name in its own list, with the text selected", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        rows("historyList")[0].querySelector(".name-list-copy").click();
        await vi.waitFor(() => expect($("historyMessage").textContent).toMatch(/Ctrl\+C/));
        expect($("historyMessage").querySelector(".message-box-copy").textContent).toContain(
            listedName("historyList", 0)
        );
    });

    it("keeps a saved name saved when it is removed from Roll 10 More, and says so in its row", () => {
        $("listButton").click();
        const name = listedName("nameList", 0);
        bookmark("nameList", 0).click();
        removeFromList(0);
        removeFromList(1);
        expect(savedNames()).toEqual([name]);
        const [savedGhost, plainGhost] = rows("nameList");
        expect(savedGhost.querySelector(".name-list-kind").textContent).toBe(
            "Will not be included in Copy All. Still in Saved Names."
        );
        expect(plainGhost.querySelector(".name-list-kind").textContent).toBe("Will not be included in Copy All.");
    });

    it("has no remove button in History, which is cleared all at once", () => {
        expect(rows("historyList")[0].querySelector(".name-list-remove")).toBeNull();
    });

    it("says under Roll 10 More when its names are cleared", () => {
        const panel = $("nameListTitle").closest("section");
        expect(panel.querySelector(".panel-note").textContent).toMatch(
            /cleared when you leave the page or change a setting/i
        );
    });
});

describe("an unexpected error in a button of a list or of History", () => {
    const box = () => $("cardMessage").querySelector(".message-box");
    const KEPT = "That didn’t work, so we kept your last name.";
    const tool = (list, kind) => document.querySelector(`#${list} .name-list-${kind}`);
    const rollList = () => $("listButton").click();
    const saveCurrent = () => $("saveButton").click();
    const refuseFocusOnce = () =>
        vi.spyOn(HTMLElement.prototype, "focus").mockImplementationOnce(() => {
            throw new Error("Focus could not move.");
        });

    beforeEach(startPageWithFailures);

    // each case arms one failure, then presses one button: the card keeps its name, says so, and one error is reported
    const buttons = {
        "a row's bookmark in More Names": {
            prepare: rollList,
            fails: "renderGlint",
            press: () => tool("nameList", "save").click()
        },
        "a row's bookmark in History": { fails: "renderGlint", press: () => tool("historyList", "save").click() },
        "a row's copy in More Names": {
            prepare: rollList,
            fails: "formatNameWithKind",
            press: () => tool("nameList", "copy").click()
        },
        "a row's copy in History": { fails: "formatNameWithKind", press: () => tool("historyList", "copy").click() },
        "a row's remove in More Names": {
            prepare: rollList,
            fails: "announce",
            press: () => tool("nameList", "remove").click()
        },
        "a row's undo in More Names": {
            prepare: () => {
                rollList();
                tool("nameList", "remove").click();
            },
            fails: "announce",
            press: () => tool("nameList", "undo").click()
        },
        "a saved name's copy": {
            prepare: saveCurrent,
            fails: "formatNameWithKind",
            press: () => tool("favoritesList", "copy").click()
        },
        "a saved name's bookmark, unsaving": {
            prepare: saveCurrent,
            fails: "announce",
            press: () => tool("favoritesList", "save").click()
        },
        "a saved name's bookmark, saving again": {
            prepare: () => {
                saveCurrent();
                tool("favoritesList", "save").click();
            },
            fails: "announce",
            press: () => tool("favoritesList", "save").click()
        },
        "History's clear": { fails: "focus", press: () => $("historyClear").click() },
        "History's cancel": {
            prepare: () => $("historyClear").click(),
            fails: "focus",
            press: () => $("historyCancel").click()
        },
        "History's delete": {
            prepare: () => $("historyClear").click(),
            fails: "announce",
            press: () => $("historyDelete").click()
        },
        "History's undo": {
            prepare: () => {
                $("historyClear").click();
                $("historyDelete").click();
            },
            fails: "announce",
            press: () => $("historyUndo").click()
        }
    };

    it.each(Object.entries(buttons))("keeps the last name, says so and reports it, when %s fails", (_, button) => {
        button.prepare?.();
        const name = $("nameText").textContent;
        if (button.fails === "focus") refuseFocusOnce();
        else failNext(button.fails, 1);
        button.press();
        expect($("nameText").textContent).toBe(name);
        expect(box().classList).toContain("is-error");
        expect(box().textContent).toContain(KEPT);
        expect(reported).toHaveLength(1);
        expect(reported[0][1]).toBe("click");
    });
});

describe("a change made in another tab", () => {
    const KEY = "faerunNameFavorites";
    const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const savedRow = (name) =>
        [...document.querySelectorAll("#favoritesList li")].find((li) => li.dataset.name === name);
    // what another tab does: it writes the list, and this tab hears a storage event
    const otherTabSets = (records) => {
        localStorage.setItem(KEY, JSON.stringify(records));
        window.dispatchEvent(new StorageEvent("storage", { key: KEY, storageArea: localStorage }));
    };
    const otherTabSaves = (name) => otherTabSets([...stored(), { name, savedAt: Date.now() }]);

    function saveRolledNames(count) {
        for (let i = 0; i < count; i++) {
            roll();
            $("saveButton").click();
        }
        return stored().map((f) => f.name);
    }

    it("leaves keyboard focus on the same button of a saved name when another tab saves a name", () => {
        const [first, second] = saveRolledNames(2);
        const copy = savedRow(second).querySelector(".name-list-copy");
        copy.focus();
        otherTabSaves("Drerae Iliathor");
        expect(copy.isConnected).toBe(false);
        expect(document.activeElement).toBe(savedRow(second).querySelector(".name-list-copy"));
        savedRow(first).querySelector(".name-list-name").focus();
        otherTabSaves("Ilsevel");
        expect(document.activeElement).toBe(savedRow(first).querySelector(".name-list-name"));
    });

    it("leaves keyboard focus on the same row's button in Roll 10 More and History", () => {
        $("listButton").click();
        const bookmark = document.querySelectorAll("#nameList li")[2].querySelector(".name-list-save");
        bookmark.focus();
        otherTabSaves("Drerae Iliathor");
        expect(document.activeElement).toBe(
            document.querySelectorAll("#nameList li")[2].querySelector(".name-list-save")
        );
        document.querySelectorAll("#historyList li")[0].querySelector(".name-list-copy").focus();
        otherTabSaves("Ilsevel");
        expect(document.activeElement).toBe(document.querySelector("#historyList .name-list-copy"));
    });

    it("leaves focus on a removed row's Undo in Roll 10 More", () => {
        $("listButton").click();
        document.querySelectorAll("#nameList li")[1].querySelector(".name-list-remove").click();
        const undo = document.querySelectorAll("#nameList li")[1].querySelector(".name-list-undo");
        expect(document.activeElement).toBe(undo);
        otherTabSaves("Drerae Iliathor");
        expect(document.activeElement).toBe(
            document.querySelectorAll("#nameList li")[1].querySelector(".name-list-undo")
        );
    });

    it("moves focus to the Saved Names heading when the other tab unsaved the name that had it", () => {
        const [first, second] = saveRolledNames(2);
        savedRow(second).querySelector(".name-list-copy").focus();
        otherTabSets(stored().filter((f) => f.name !== second));
        expect(savedRow(second)).toBeUndefined();
        expect(document.activeElement).toBe($("favoritesTitle"));
        savedRow(first).querySelector(".name-list-name").focus();
        otherTabSaves("Ilsevel");
        expect(document.activeElement).toBe(savedRow(first).querySelector(".name-list-name"));
    });

    it("keeps focus on a name's bookmark when the other tab saves again the name this tab unsaved", () => {
        const [name] = saveRolledNames(1);
        savedRow(name).querySelector(".name-list-save").click();
        expect(document.activeElement).toBe(savedRow(name).querySelector(".name-list-save"));
        otherTabSets([{ name, savedAt: 1 }]);
        expect(savedRow(name).classList).not.toContain("name-list-removed");
        expect(document.activeElement).toBe(savedRow(name).querySelector(".name-list-save"));
    });

    it("moves focus from Copy all to the Saved Names heading when another tab unsaves the last name", () => {
        saveRolledNames(1);
        $("copyAllSavedButton").focus();
        otherTabSets([]);
        expect($("copyAllSavedButton").hidden).toBe(true);
        expect(document.activeElement).toBe($("favoritesTitle"));
    });

    it("does not take focus from a control outside the lists", () => {
        saveRolledNames(1);
        $("generateButton").focus();
        otherTabSaves("Drerae Iliathor");
        expect(document.activeElement).toBe($("generateButton"));
    });
});

describe("History in two tabs", () => {
    const KEY = "faerunNameHistory";
    const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const storedNames = () => stored().map((r) => r.name);
    const shownNames = () => [...document.querySelectorAll("#historyList .name-list-name")].map((n) => n.textContent);
    // another tab rolled a name: a copy of one this tab rolled, under a name this tab has not seen
    const otherTabRolls = (name) => {
        localStorage.setItem(KEY, JSON.stringify([{ ...stored()[0], name }, ...stored()]));
        window.dispatchEvent(new StorageEvent("storage", { key: KEY, storageArea: localStorage }));
    };
    const otherTabClears = () => {
        localStorage.setItem(KEY, "[]");
        window.dispatchEvent(new StorageEvent("storage", { key: KEY, storageArea: localStorage }));
    };

    it("keeps a name another tab rolled when this tab rolls the next one", () => {
        roll();
        otherTabRolls("Drerae Iliathor");
        roll();
        expect(storedNames()).toContain("Drerae Iliathor");
        expect(storedNames()[1]).toBe("Drerae Iliathor");
    });

    it("shows a name another tab rolled without a reload", () => {
        roll();
        otherTabRolls("Drerae Iliathor");
        expect(shownNames()[0]).toBe("Drerae Iliathor");
    });

    it("does not bring back a History another tab cleared when this tab rolls", () => {
        roll();
        roll();
        otherTabClears();
        expect(shownNames()).toEqual([]);
        roll();
        expect(stored()).toHaveLength(1);
        expect(shownNames()).toEqual(storedNames());
    });

    it("leaves keyboard focus on the same name's button, moved down a row, when another tab rolls", () => {
        roll();
        roll();
        const [, focused] = shownNames();
        document.querySelectorAll("#historyList li")[1].querySelector(".name-list-copy").focus();
        otherTabRolls("Drerae Iliathor");
        expect(document.activeElement).toBe(
            document.querySelectorAll("#historyList li")[2].querySelector(".name-list-copy")
        );
        expect(shownNames()[2]).toBe(focused);
    });

    it("drops the Clear question, with focus on the History heading, when another tab clears History", () => {
        roll();
        $("historyClear").click();
        expect(document.activeElement).toBe($("historyCancel"));
        otherTabClears();
        expect($("historyConfirm").hidden).toBe(true);
        expect($("historyClear").hidden).toBe(true);
        expect(document.activeElement).toBe($("historyTitle"));
    });

    it("moves focus from Clear to the History heading when another tab clears History", () => {
        roll();
        $("historyClear").focus();
        otherTabClears();
        expect($("historyClear").hidden).toBe(true);
        expect(document.activeElement).toBe($("historyTitle"));
    });

    it("empties History when another tab clears all of the site's storage", () => {
        roll();
        roll();
        localStorage.clear();
        window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: localStorage }));
        expect(shownNames()).toEqual([]);
        expect($("historyClear").hidden).toBe(true);
    });

    it("moves focus to the History heading when another tab's roll pushes the focused name past the last row", () => {
        for (let i = 0; i < 10; i++) roll();
        const rows = () => document.querySelectorAll("#historyList li");
        expect(rows()).toHaveLength(10);
        const last = shownNames()[9];
        rows()[9].querySelector(".name-list-copy").focus();
        const kept = stored().slice(0, 9);
        localStorage.setItem(KEY, JSON.stringify([{ ...kept[0], name: "Drerae Iliathor" }, ...kept]));
        window.dispatchEvent(new StorageEvent("storage", { key: KEY, storageArea: localStorage }));
        expect(shownNames()).not.toContain(last);
        expect(document.activeElement).toBe($("historyTitle"));
    });

    it("keeps the Clear question when another tab rolls a name", () => {
        roll();
        $("historyClear").click();
        otherTabRolls("Drerae Iliathor");
        expect($("historyConfirm").hidden).toBe(false);
        expect(document.activeElement).toBe($("historyCancel"));
    });

    it("moves focus to the History heading when another tab clears History", () => {
        roll();
        document.querySelector("#historyList .name-list-save").focus();
        otherTabClears();
        expect(document.activeElement).toBe($("historyTitle"));
    });
});

describe("sorting and filtering Saved Names", () => {
    const KEY = "faerunNameFavorites";
    const record = (name, savedAt, subrace = "sun-elf") => ({ name, subrace, savedAt });
    async function visitWith(records) {
        localStorage.setItem(KEY, JSON.stringify(records));
        await startPage();
    }
    const rowNames = () =>
        [...document.querySelectorAll("#favoritesList li")].map(
            (row) => row.querySelector(".name-list-name, .name-list-removed-name").textContent
        );
    // the drawer always takes its place under the line, so it can slide; closed, nothing in it can be reached
    const isDrawerClosed = () => {
        expect($("savedArrange").hidden).toBe(false);
        return $("savedArrange").hasAttribute("inert");
    };
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event("change"));
    };
    const elvesAndDwarves = [
        record("Mira", 300),
        record("Thorin", 200, "shield-dwarf"),
        record("Aelar", 100),
        record("Bruenor", 400, "gold-dwarf")
    ];

    it("offers Sort & filter only from two saved names, closed, and lists the newest first", async () => {
        await visitWith([record("Mira", 100)]);
        expect($("savedArrangeToggle").hidden).toBe(true);
        expect(isDrawerClosed()).toBe(true);
        await visitWith([record("Aelar", 100), record("Mira", 300), record("Old", undefined)]);
        const toggle = $("savedArrangeToggle");
        expect(toggle.hidden).toBe(false);
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
        expect(isDrawerClosed()).toBe(true);
        expect(rowNames()).toEqual(["Mira", "Aelar", "Old"]);
        toggle.click();
        expect(toggle.getAttribute("aria-expanded")).toBe("true");
        expect(isDrawerClosed()).toBe(false);
        expect($("savedSort").value).toBe("newest");
        expect([...$("savedSort").options].map((o) => o.value)).toEqual(Object.values(SAVED_SORT));
        toggle.click();
        expect(isDrawerClosed()).toBe(true);
    });

    it("sorts by the choice made, says so, and remembers it on the next visit with the panel closed", async () => {
        await visitWith(elvesAndDwarves);
        $("savedArrangeToggle").click();
        choose("savedSort", "name");
        expect(rowNames()).toEqual(["Aelar", "Bruenor", "Mira", "Thorin"]);
        expect($("announcer").textContent).toBe("Saved Names sorted A to Z.");
        choose("savedSort", "oldest");
        expect(rowNames()).toEqual(["Aelar", "Thorin", "Mira", "Bruenor"]);
        await visitWith(elvesAndDwarves);
        expect(isDrawerClosed()).toBe(true);
        expect($("savedSort").value).toBe("oldest");
        expect(rowNames()).toEqual(["Aelar", "Thorin", "Mira", "Bruenor"]);
    });

    it("lists newest first when the remembered sort is not one it knows", async () => {
        localStorage.setItem("faerunNameSetting.savedNamesSort", JSON.stringify("shuffled"));
        await visitWith(elvesAndDwarves);
        expect($("savedSort").value).toBe("newest");
        expect(rowNames()).toEqual(["Bruenor", "Mira", "Thorin", "Aelar"]);
    });

    const speciesBoxes = () => [...document.querySelectorAll("#savedSpeciesField input[type='checkbox']")];
    const tick = (value) => {
        const box = speciesBoxes().find((b) => b.value === value);
        box.checked = !box.checked;
        box.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const chips = () => [...document.querySelectorAll("#savedChips .saved-chip")];
    const threeSpecies = [...elvesAndDwarves, record("Pip", 500, "lightfoot-halfling")];
    // after the last species filter goes: every name, nothing ticked, no chips, focus on the button, and said
    function expectEveryNameListed() {
        expect(rowNames()).toHaveLength(threeSpecies.length);
        expect(speciesBoxes().some((b) => b.checked)).toBe(false);
        expect($("savedChips").hidden).toBe(true);
        expect(document.activeElement).toBe($("savedArrangeToggle"));
        expect($("announcer").textContent).toBe("Showing all saved names.");
    }

    it("offers a checkbox per species only when more than one species is saved", async () => {
        await visitWith([record("Mira", 300), record("Vic Baenre", 200, "drow")]);
        expect($("savedSpeciesField").hidden).toBe(true);
        await visitWith(threeSpecies);
        expect($("savedSpeciesField").hidden).toBe(false);
        expect(speciesBoxes().map((b) => [b.value, b.labels[0].textContent.trim(), b.checked])).toEqual([
            ["dwarf", "Dwarves", false],
            ["elf", "Elves", false],
            ["unknown", "Unknown", false]
        ]);
        expect($("savedChips").hidden).toBe(true);
    });

    it("lists the species ticked, each with a chip that stays with the panel closed, and says what is shown", async () => {
        await visitWith(threeSpecies);
        const toggle = $("savedArrangeToggle");
        toggle.click();
        tick("dwarf");
        expect(rowNames()).toEqual(["Bruenor", "Thorin"]);
        expect($("announcer").textContent).toBe("Showing dwarves: 2 of 5 saved names.");
        expect(chips().map((c) => [c.textContent, c.getAttribute("aria-label")])).toEqual([
            ["Dwarves", "Remove the Dwarves filter"]
        ]);
        expect($("savedFilterClear").hidden).toBe(true);
        tick("unknown");
        expect(rowNames()).toEqual(["Pip", "Bruenor", "Thorin"]);
        expect($("announcer").textContent).toBe("Showing dwarves and unknown: 3 of 5 saved names.");
        tick("elf");
        expect($("announcer").textContent).toBe("Showing dwarves, elves and unknown: 5 of 5 saved names.");
        expect(chips().map((c) => c.textContent)).toEqual(["Dwarves", "Elves", "Unknown"]);
        expect($("savedFilterClear").hidden).toBe(false);
        toggle.click();
        expect($("savedChips").hidden).toBe(false);
        expect($("favoritesCount").textContent).toBe("(5 of 100)");
    });

    it("removes one species with its chip, moving focus to the next chip, then to the button after the last", async () => {
        await visitWith(threeSpecies);
        tick("elf");
        tick("dwarf");
        chips()[0].focus();
        chips()[0].click();
        expect(speciesBoxes()[0].checked).toBe(false);
        expect(rowNames()).toEqual(["Mira", "Aelar"]);
        expect(document.activeElement).toBe(chips()[0]);
        expect(chips()[0].textContent).toBe("Elves");
        chips()[0].click();
        expectEveryNameListed();
    });

    it("marks only a chip just added as entering, so the others do not pop again", async () => {
        await visitWith(threeSpecies);
        tick("elf");
        expect(chips().map((c) => c.parentElement.hasAttribute("data-entering"))).toEqual([true]);
        tick("dwarf");
        expect(chips().map((c) => c.parentElement.hasAttribute("data-entering"))).toEqual([true, false]);
    });

    it("lets a pressed chip pop out before its filter goes", async () => {
        await visitWith(threeSpecies);
        tick("elf");
        tick("dwarf");
        vi.spyOn(window, "getComputedStyle").mockReturnValue({ animationName: "saved-chip-out" });
        const chip = chips()[0];
        const before = rowNames();
        chip.click();
        chip.click();
        expect(chip.parentElement.hasAttribute("data-leaving")).toBe(true);
        expect(rowNames()).toEqual(before);
        chip.parentElement.dispatchEvent(new Event("animationend", { bubbles: true }));
        expect(rowNames()).toEqual(["Mira", "Aelar"]);
        expect(chips().map((c) => c.textContent)).toEqual(["Elves"]);
        vi.restoreAllMocks();
    });

    it("clears every species with Clear All, listing every name again", async () => {
        await visitWith(threeSpecies);
        tick("elf");
        tick("unknown");
        $("savedFilterClear").focus();
        $("savedFilterClear").click();
        expectEveryNameListed();
    });

    it("forgets the species filter on the next visit", async () => {
        await visitWith(elvesAndDwarves);
        tick("elf");
        await visitWith(elvesAndDwarves);
        expect(speciesBoxes().some((b) => b.checked)).toBe(false);
        expect(rowNames()).toHaveLength(4);
        expect($("savedChips").hidden).toBe(true);
    });

    it("copies the names listed, in the order shown", async () => {
        await visitWith(elvesAndDwarves);
        const writeText = vi.fn().mockResolvedValue();
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        choose("savedSort", "name");
        tick("elf");
        $("copyAllSavedButton").click();
        await vi.waitFor(() =>
            expect(writeText).toHaveBeenCalledWith("Aelar (elf · sun lineage)\nMira (elf · sun lineage)")
        );
    });

    it("keeps an unsaved name in its sorted place, and saving it again puts it back in the same place", async () => {
        await visitWith(elvesAndDwarves);
        choose("savedSort", "name");
        document.querySelectorAll("#favoritesList .name-list-save")[1].click();
        expect(rowNames()).toEqual(["Aelar", "Bruenor", "Mira", "Thorin"]);
        expect(document.querySelectorAll("#favoritesList .name-list-removed")).toHaveLength(1);
        document.querySelector("#favoritesList .name-list-removed .name-list-save").click();
        expect(rowNames()).toEqual(["Aelar", "Bruenor", "Mira", "Thorin"]);
        expect(JSON.parse(localStorage.getItem(KEY)).map((r) => r.name)).toEqual(elvesAndDwarves.map((r) => r.name));
    });

    describe("when another tab changes the species saved", () => {
        const saveElsewhere = (records) => {
            localStorage.setItem(KEY, JSON.stringify(records));
            window.dispatchEvent(new StorageEvent("storage", { key: KEY, storageArea: localStorage }));
        };
        const withAnOrc = [...elvesAndDwarves, record("Korgul", 500, "orc")];
        const box = (species) => document.querySelector(`#savedSpeciesField input[value="${species}"]`);
        const chip = (species) => document.querySelector(`#savedChipList [data-species="${species}"]`);

        it("keeps focus on the species checkbox in use", async () => {
            await visitWith(elvesAndDwarves);
            $("savedArrangeToggle").click();
            box("dwarf").focus();
            saveElsewhere(withAnOrc);
            expect(box("orc")).not.toBeNull();
            expect(document.activeElement).toBe(box("dwarf"));
        });

        it("keeps focus on the species chip in use", async () => {
            await visitWith(elvesAndDwarves);
            tick("dwarf");
            chip("dwarf").focus();
            saveElsewhere(withAnOrc);
            expect(document.activeElement).toBe(chip("dwarf"));
        });

        it("moves focus to Sort & filter when the checkbox in use is gone", async () => {
            await visitWith(withAnOrc);
            $("savedArrangeToggle").click();
            box("orc").focus();
            saveElsewhere(elvesAndDwarves);
            expect(document.activeElement).toBe($("savedArrangeToggle"));
        });
    });

    it("hides Sort & filter, and moves focus to the heading, when another tab leaves one saved name", async () => {
        await visitWith(elvesAndDwarves);
        $("savedArrangeToggle").focus();
        localStorage.setItem(KEY, JSON.stringify([record("Mira", 300)]));
        window.dispatchEvent(new StorageEvent("storage", { key: KEY, storageArea: localStorage }));
        expect($("savedArrangeToggle").hidden).toBe(true);
        expect(isDrawerClosed()).toBe(true);
        expect(document.activeElement).toBe($("favoritesTitle"));
    });
});

describe("the three lists' headers", () => {
    it("ends each list's header with the same line, the one Saved Names' drawer slides out of", () => {
        const notes = [...document.querySelectorAll(".panel .panel-note")];
        expect(notes).toHaveLength(3);
        for (const note of notes) expect(note.nextElementSibling.classList).toContain("panel-divider");
        expect($("savedArrange").classList).toContain("panel-divider");
    });
});
