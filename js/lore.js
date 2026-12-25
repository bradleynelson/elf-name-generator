// The lore section's anchors: a section with one opens when it is followed, and ends with a way back.
import { $, element, icon } from "./dom.js?v=4.7.0";
import { renderGlint } from "./ui.js?v=4.7.0";

const CARD_ID = "nameCard";
const BACK_WORD = "Back to Top";
// as long as the band on the heading fades (style.css): longer than a name's, as the reader has yet to find it
const ARRIVAL_GLINT_MS = 1500;

// read from the page, not the species list: a people with no generator (aasimar) has a section too
const getLoreSections = () => [...$("lore").querySelectorAll(":scope > details[id]")];

// a real link, so it works with middle-click and long-press and leaves the generator in the browser's history
function renderBackLink(section) {
    const link = element("a", "icon-button lore-back");
    link.href = `#${CARD_ID}`;
    link.setAttribute("aria-label", BACK_WORD);
    link.dataset.word = BACK_WORD;
    link.append(icon("arrow-up"), element("span", "button-word", BACK_WORD));
    section.append(link);
}

let arrival;

/** Glints a heading once it is in view, as the page may still be gliding to it (style.css). */
function glintOnArrival(heading) {
    arrival?.disconnect();
    arrival = new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        renderGlint(heading, ARRIVAL_GLINT_MS);
    });
    arrival.observe(heading);
}

/** Opens what a hash names, a section or a part of one, and focuses its summary; or focuses the name card. */
function showAnchor(hash) {
    const id = hash.slice(1);
    if (id === CARD_ID) return $(CARD_ID).focus({ preventScroll: true });
    const section = [...$("lore").querySelectorAll("details[id]")].find((candidate) => candidate.id === id);
    if (!section) return;
    // a part shows only when the sections around it are open too
    for (let around = section; around; around = around.parentElement.closest("details")) around.open = true;
    // the browser scrolled to the closed section, and a page that opens with the anchor scrolled before this ran
    section.scrollIntoView({ block: "start" });
    const heading = section.querySelector(":scope > summary");
    heading.focus({ preventScroll: true });
    glintOnArrival(heading);
}

// A link to another anchor brings a hashchange, which shows it. With its anchor already in the address it brings none,
// and the browser's own jump would take the focus off the summary. A click with a key held opens the link elsewhere.
function followLink(event, link) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.hash !== window.location.hash) return;
    event.preventDefault();
    showAnchor(link.hash);
}

/**
 * Ends each section that has an anchor with a link back to the name card, and makes the anchors work: a section opens
 * when the page opens with its anchor, when the anchor changes, and when a link to it in the lore or the sources panel
 * is pressed with the anchor already in the address.
 * @param {{ onLinkClick: Function }} handlers - called when the sources panel's link to the lore is pressed
 */
export function wireLore({ onLinkClick }) {
    getLoreSections().forEach(renderBackLink);
    window.addEventListener("hashchange", () => showAnchor(window.location.hash));
    $("lore").addEventListener("click", (event) => {
        const link = event.target.closest('a[href^="#lore-"], .lore-back');
        if (link) followLink(event, link);
    });
    $("nameSources").addEventListener("click", (event) => {
        const link = event.target.closest(".name-sources-lore a");
        if (!link) return;
        followLink(event, link);
        onLinkClick();
    });
    showAnchor(window.location.hash);
}
