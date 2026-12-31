import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reportError, setUpConsent, track } from "../js/analytics.js";

// Analytics loads only with consent and only on the production site, and a failure in it never reaches the page.
const page = () => {
    document.body.innerHTML = `<div id="banner"><button class="accept"></button><button class="decline"></button></div>
        <dialog id="dialog"><div class="privacy-dialog-choice" hidden><input id="toggle" type="checkbox" role="switch"></div></dialog>
        <button type="button" class="privacy-link"></button>`;
    const $ = (id) => document.getElementById(id);
    return {
        banner: $("banner"),
        accept: document.querySelectorAll(".accept"),
        decline: document.querySelectorAll(".decline"),
        toggle: $("toggle"),
        dialog: $("dialog"),
        links: document.querySelectorAll(".privacy-link")
    };
};
const gtagScript = () => document.head.querySelector('script[src*="googletagmanager"]');

// each setUpConsent listens for other tabs; a test's listener is removed after it, so it cannot answer in the next
let listening;
beforeEach(() => {
    delete window.gtag;
    delete window["ga-disable-G-8T9GFW6PVK"];
    document.head.innerHTML = "";
    listening = vi.spyOn(window, "addEventListener");
});
afterEach(() => {
    listening.mock.calls.forEach(([type, listener]) => window.removeEventListener(type, listener));
    listening.mockRestore();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("track", () => {
    it("does nothing, and never throws, when analytics is not loaded or fails", () => {
        expect(() => track("name_generated", {})).not.toThrow();
        window.gtag = () => {
            throw new Error("blocked");
        };
        expect(() => track("name_generated", {})).not.toThrow();
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => reportError(new Error("boom"))).not.toThrow();
    });

    it("reports an error by area and type only, never its message", () => {
        window.gtag = vi.fn();
        vi.spyOn(console, "error").mockImplementation(() => {});
        reportError(new TypeError("Cannot read Aelrindel at https://example.com/?q=x"), "generator");
        reportError("a string thrown by some script", "page");
        expect(window.gtag.mock.calls.map(([, , params]) => params)).toEqual([
            { description: "generator_typeerror", fatal: false },
            { description: "page_other", fatal: false }
        ]);
    });

    it("sends the event and its parameters once analytics is loaded", () => {
        window.gtag = vi.fn();
        track("name_copied", { copy_source: "current" });
        expect(window.gtag).toHaveBeenCalledWith("event", "name_copied", { copy_source: "current" });
    });
});

describe("setUpConsent", () => {
    it("never loads analytics off the production site, even after the visitor accepts", () => {
        const controls = page();
        setUpConsent(controls);
        controls.accept[0].click();
        expect(gtagScript()).toBeNull();
        expect(window.gtag).toBeUndefined();
        expect(controls.banner.hidden).toBe(true);
    });

    it("loads analytics on heraldsholdfast.com only after the visitor accepts", () => {
        vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });
        const controls = page();
        setUpConsent(controls);
        expect(gtagScript()).toBeNull();
        controls.accept[0].click();
        expect(gtagScript().src).toMatch(/G-8T9GFW6PVK/);
        expect(typeof window.gtag).toBe("function");
    });

    it("does not load analytics when the visitor declines", () => {
        vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });
        const controls = page();
        setUpConsent(controls);
        controls.decline[0].click();
        expect(gtagScript()).toBeNull();
        expect(localStorage.getItem("analytics_consent")).toBe("false");
    });

    it("answers from the privacy dialog's switch, which stays open and shows the choice", () => {
        vi.useFakeTimers();
        vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });
        const controls = page();
        setUpConsent(controls);
        expect(controls.toggle.checked).toBe(false);
        controls.dialog.open = true;
        controls.dialog.close = vi.fn();
        controls.toggle.click();
        expect(controls.toggle.checked).toBe(true);
        expect(controls.banner.hidden).toBe(true);
        expect(localStorage.getItem("analytics_consent")).toBe("true");
        expect(gtagScript()).not.toBeNull();
        vi.advanceTimersByTime(5000);
        expect(controls.dialog.close).not.toHaveBeenCalled();
    });

    it("moves focus from the banner to the privacy link when the visitor answers on it", () => {
        const controls = page();
        setUpConsent(controls);
        controls.decline[0].focus();
        controls.decline[0].click();
        expect(document.activeElement).toBe(controls.links[0]);
    });

    it("does not scroll the page to the privacy link when it takes focus", () => {
        const controls = page();
        setUpConsent(controls);
        const focus = vi.spyOn(controls.links[0], "focus");
        controls.accept[0].focus();
        controls.accept[0].click();
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it("leaves focus where it is when the banner did not have it", () => {
        const controls = page();
        const elsewhere = document.createElement("button");
        document.body.append(elsewhere);
        setUpConsent(controls);
        elsewhere.focus();
        controls.accept[0].click();
        expect(document.activeElement).toBe(elsewhere);
    });

    it("moves the switch when the answer comes from the banner, without the switch's own animation", () => {
        const controls = page();
        setUpConsent(controls);
        controls.accept[0].click();
        expect(controls.toggle.checked).toBe(true);
        controls.decline[0].click();
        expect(controls.toggle.checked).toBe(false);
        expect(controls.toggle.hasAttribute("data-moved")).toBe(false);
    });

    it("marks the switch as moved by the visitor, so it animates only after they use it", () => {
        const controls = page();
        setUpConsent(controls);
        expect(controls.toggle.hasAttribute("data-moved")).toBe(false);
        controls.toggle.click();
        expect(controls.toggle.hasAttribute("data-moved")).toBe(true);
    });

    it("shows an earlier answer in the switch on a later visit, with no banner", () => {
        vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });
        localStorage.setItem("analytics_consent", "true");
        const controls = page();
        setUpConsent(controls);
        expect(controls.banner.hidden).toBe(true);
        expect(controls.dialog.querySelector(".privacy-dialog-choice").hidden).toBe(false);
        expect(controls.toggle.checked).toBe(true);
        expect(gtagScript()).not.toBeNull();
    });

    it("lets a visitor switch off from the dialog at once, and on again", () => {
        vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });
        localStorage.setItem("analytics_consent", "true");
        const controls = page();
        setUpConsent(controls);
        controls.toggle.click();
        expect(window["ga-disable-G-8T9GFW6PVK"]).toBe(true);
        expect(localStorage.getItem("analytics_consent")).toBe("false");
        controls.toggle.click();
        expect(window["ga-disable-G-8T9GFW6PVK"]).toBe(false);
        expect(localStorage.getItem("analytics_consent")).toBe("true");
    });

    it("still opens the privacy explanation when the browser blocks storage, and loads no analytics", () => {
        vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });
        const blocked = () => {
            throw new DOMException("blocked", "SecurityError");
        };
        vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked, clear: () => {} });
        const controls = page();
        controls.banner.hidden = true;
        controls.dialog.showModal = vi.fn();
        setUpConsent(controls);
        controls.links[0].click();
        expect(controls.dialog.showModal).toHaveBeenCalled();
        expect(controls.banner.hidden).toBe(true);
        expect(controls.dialog.querySelector(".privacy-dialog-choice").hidden).toBe(true);
        expect(gtagScript()).toBeNull();
    });
});

describe("a consent change made in another tab", () => {
    // what another tab does: it writes the choice (null removes it), and this tab hears a storage event
    const otherTabAnswers = (consent) => {
        if (consent === null) localStorage.clear();
        else localStorage.setItem("analytics_consent", consent);
        const key = consent === null ? null : "analytics_consent";
        window.dispatchEvent(new StorageEvent("storage", { key, newValue: consent, storageArea: localStorage }));
    };
    const onProduction = () => vi.stubGlobal("location", { hostname: "heraldsholdfast.com", search: "" });

    it("stops sending at once, and moves the switch off, when the visitor declines in another tab", () => {
        onProduction();
        localStorage.setItem("analytics_consent", "true");
        const controls = page();
        setUpConsent(controls);
        otherTabAnswers("false");
        expect(window["ga-disable-G-8T9GFW6PVK"]).toBe(true);
        expect(controls.toggle.checked).toBe(false);
        expect(controls.banner.hidden).toBe(true);
        expect(localStorage.getItem("analytics_consent")).toBe("false");
    });

    it("hides the banner, moves the switch on and loads analytics when the visitor accepts in another tab", () => {
        onProduction();
        const controls = page();
        setUpConsent(controls);
        otherTabAnswers("true");
        expect(controls.banner.hidden).toBe(true);
        expect(controls.toggle.checked).toBe(true);
        expect(gtagScript()).not.toBeNull();
        expect(window["ga-disable-G-8T9GFW6PVK"]).toBe(false);
    });

    it("asks again, with sending stopped, when another tab clears the site's storage", () => {
        onProduction();
        localStorage.setItem("analytics_consent", "true");
        const controls = page();
        setUpConsent(controls);
        otherTabAnswers(null);
        expect(controls.banner.hidden).toBe(false);
        expect(controls.toggle.checked).toBe(false);
        expect(window["ga-disable-G-8T9GFW6PVK"]).toBe(true);
    });

    it("moves focus from the banner to the privacy link when another tab answers", () => {
        const controls = page();
        setUpConsent(controls);
        controls.accept[0].focus();
        otherTabAnswers("true");
        expect(controls.banner.hidden).toBe(true);
        expect(document.activeElement).toBe(controls.links[0]);
    });

    it("keeps the answer when session storage is cleared, which holds no consent", () => {
        onProduction();
        localStorage.setItem("analytics_consent", "true");
        const controls = page();
        setUpConsent(controls);
        window.dispatchEvent(new StorageEvent("storage", { key: null, storageArea: sessionStorage }));
        expect(controls.banner.hidden).toBe(true);
        expect(window["ga-disable-G-8T9GFW6PVK"]).toBe(false);
    });

    it("does not move the switch's animation for another tab's answer", () => {
        const controls = page();
        setUpConsent(controls);
        otherTabAnswers("true");
        expect(controls.toggle.hasAttribute("data-moved")).toBe(false);
    });
});
