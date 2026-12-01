import { beforeEach } from "vitest";

beforeEach(() => {
    if (typeof localStorage !== "undefined") {
        localStorage.clear();
    }
});

// jsdom has no matchMedia: every page is narrow unless a test says otherwise (tests/helpers/page.js)
window.matchMedia ??= () => Object.assign(new EventTarget(), { matches: false });
