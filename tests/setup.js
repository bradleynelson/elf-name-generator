import { beforeEach } from "vitest";

beforeEach(() => {
    if (typeof localStorage !== "undefined") {
        localStorage.clear();
    }
});

// jsdom has no matchMedia: every page is narrow unless a test says otherwise (tests/helpers/page.js); core tests run in
// Node, with no window
if (typeof window !== "undefined") {
    window.matchMedia ??= () => Object.assign(new EventTarget(), { matches: false });
    // nor IntersectionObserver: whatever is watched is in view at once unless a test says otherwise
    window.IntersectionObserver ??= class {
        constructor(onChange) {
            this.onChange = onChange;
        }
        observe(target) {
            this.onChange([{ target, isIntersecting: true }], this);
        }
        disconnect() {}
    };
}
