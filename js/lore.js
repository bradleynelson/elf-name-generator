import { $, element, icon } from "./dom.js?v=4.12.2";
import { renderGlint } from "./ui.js?v=4.12.2";

const CARD_ID = "nameCard";
const BACK_WORD = "Back to Top";
// Match how long the band on the heading fades (style.css). Longer than a name's, as the reader has yet to find it.
const ARRIVAL_GLINT_MS = 1500;

// Read the page, not the species list: a people with no generator (aasimar) has a section too.
const getLoreSections = () => [...$("lore").querySelectorAll(":scope > details[id]")];

// Keep it a real link, so middle-click and long-press work and the generator goes in the browser's history.
function renderBackLink(section) {
    const link = element("a", "icon-button lore-back");
    link.href = `#${CARD_ID}`;
    link.setAttribute("aria-label", BACK_WORD);
    link.dataset.word = BACK_WORD;
    link.append(icon("arrow-up"), element("span", "button-word", BACK_WORD));
    section.append(link);
}

let arrival;

/** Wait until the heading is in view: the page may still be gliding to it (style.css). */
function glintOnArrival(heading) {
    arrival?.disconnect();
    arrival = new IntersectionObserver((entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        renderGlint(heading, ARRIVAL_GLINT_MS);
    });
    arrival.observe(heading);
}

function showAnchor(hash) {
    const id = hash.slice(1);
    if (id === CARD_ID) return $(CARD_ID).focus({ preventScroll: true });
    const section = [...$("lore").querySelectorAll("details[id]")].find((candidate) => candidate.id === id);
    if (!section) return;
    // Open the sections around it too, or a part stays hidden.
    for (let around = section; around; around = around.parentElement.closest("details")) around.open = true;
    // Scroll again: the browser went to the closed section, or scrolled before this ran.
    section.scrollIntoView({ block: "start" });
    const heading = section.querySelector(":scope > summary");
    heading.focus({ preventScroll: true });
    glintOnArrival(heading);
}

// Step in only when the anchor is already in the address: no hashchange comes then, and the browser's own jump would
// take the focus off the summary. A click with a key held opens the link elsewhere.
function followLink(event, link) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.hash !== window.location.hash) return;
    event.preventDefault();
    showAnchor(link.hash);
}

/**
 * Adds each section's link back to the name card and makes the anchors work: when the page opens with one, when it
 * changes, and when a link to it is pressed with the anchor already in the address.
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
