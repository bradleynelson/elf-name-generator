import { readFileSync } from "node:fs";
import { expect, vi } from "vitest";

export const NEW_SITE = "https://heraldsholdfast.com/";
const html = readFileSync("espruar/mover.html", "utf8");
const $ = (id) => document.getElementById(id);

// Every address the mover page opened, in order: jsdom cannot leave a page.
export const opened = [];
// What the page showed at each pause before leaving; the tests do not wait it out.
export const shownOnLeaving = [];

/** Opens the mover page on this browser's storage, which stands for the old address's. */
export async function openMover(search = "") {
    document.documentElement.innerHTML = html;
    window.history.replaceState(null, "", `/mover.html${search}`);
    vi.resetModules();
    vi.doMock("../../espruar/moveLink.js", async (importOriginal) => ({
        ...(await importOriginal()),
        openSite: (link) => opened.push(link),
        pause: async () => shownOnLeaving.push($("moverStatus").textContent)
    }));
    await import("../../espruar/mover.js");
}

/** Presses the button and returns the link the page opened. */
export async function pressMove() {
    const before = opened.length;
    $("moverButton").click();
    await vi.waitFor(() => expect(opened.length).toBeGreaterThan(before));
    return opened.at(-1);
}

/** Moves what is stored now, then empties storage to stand for the new address's. */
export async function leaveOldSite() {
    await openMover();
    const link = await pressMove();
    localStorage.clear();
    return link;
}
