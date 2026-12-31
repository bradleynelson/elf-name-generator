// Load only after consent and only on production, and send controlled values only (ANALYTICS.md), never names. A
// failure here must never reach the generator.
const MEASUREMENT_ID = "G-8T9GFW6PVK";
const CONSENT_KEY = "analytics_consent";
const PRODUCTION_HOST = "heraldsholdfast.com";
// ?analytics_debug: on production, marks events for GA4 DebugView. Elsewhere, logs them to the console instead.
const isDebug = () => new URLSearchParams(location.search).has("analytics_debug");
const isProduction = () => location.hostname === PRODUCTION_HOST;

function loadAnalytics() {
    if (window.gtag || !isProduction()) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    document.head.append(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
        window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", MEASUREMENT_ID, isDebug() ? { debug_mode: true } : {});
}

/** `gtag` exists only once the visitor accepts on the production site, so this does nothing otherwise. */
export function track(event, params = {}) {
    try {
        if (window.gtag) window.gtag("event", event, params);
        else if (!isProduction() && isDebug()) console.debug("analytics", event, params);
    } catch {
        /* analytics must never interrupt the page */
    }
}

/**
 * Logs an error and, with consent, sends its area and type ("generator_typeerror"). Never send its message, which may
 * hold page content.
 * @param {string} where - a fixed area: "generator", "data_load", "click", "page", "promise" or "scene"
 */
export function reportError(error, where = "page") {
    console.error(error);
    const type = error instanceof Error && /^\w+$/.test(error.name) ? error.name : "other";
    track("exception", { description: `${where}_${type}`.toLowerCase(), fatal: false });
}

/**
 * The cookie banner and privacy links. Load analytics only once the visitor accepts (now or on an earlier visit).
 * Always show the choice as a switch in the privacy dialog, so a visitor can see it and change it. Declining after
 * accepting must stop sending at once, in every open tab (Google's `ga-disable` switch), as the script stays loaded
 * until the page is left. An answer given in another tab, or that tab clearing the site's storage, shows here.
 * @param {{ banner: Element, accept: NodeList, decline: NodeList, toggle: HTMLInputElement, dialog: HTMLDialogElement,
 *   links: NodeList }} page
 */
export function setUpConsent({ banner, accept, decline, toggle, dialog, links }) {
    // Do this first: the privacy explanation must open whatever happens to consent below.
    links.forEach((link) => link.addEventListener("click", () => dialog.showModal()));
    let consent;
    try {
        consent = localStorage.getItem(CONSENT_KEY);
    } catch {
        // Storage is blocked, so no choice could be kept. Leave the banner and the dialog's switch hidden.
        return;
    }
    dialog.querySelectorAll(".privacy-dialog-choice").forEach((choice) => (choice.hidden = false));
    // `answer` is as stored: "true", "false", or null for none yet.
    const show = (answer) => {
        const accepted = answer === "true";
        const hadFocus = banner.contains(document.activeElement);
        banner.hidden = answer !== null;
        // A hidden button can't keep focus, so move it to the privacy link outside the banner, the nearest related
        // control. That link is in the footer, so don't scroll to it: a click must not move the page.
        if (banner.hidden && hadFocus) {
            [...links].find((link) => !banner.contains(link))?.focus({ preventScroll: true });
        }
        toggle.checked = accepted;
        window[`ga-disable-${MEASUREMENT_ID}`] = !accepted;
        if (accepted) loadAnalytics();
    };
    show(consent);
    const choose = (accepted) => {
        try {
            localStorage.setItem(CONSENT_KEY, String(accepted));
        } catch {
            /* the choice still applies to this visit */
        }
        show(String(accepted));
    };
    // A null key means another tab cleared this site's storage. Session storage holds no answer.
    window.addEventListener("storage", (event) => {
        if (event.storageArea === localStorage && (event.key === CONSENT_KEY || event.key === null)) {
            show(event.newValue);
        }
    });
    accept.forEach((button) => button.addEventListener("click", () => choose(true)));
    decline.forEach((button) => button.addEventListener("click", () => choose(false)));
    toggle.addEventListener("change", () => {
        // Mark only the visitor's own change, so the squish doesn't play when the page sets the switch.
        toggle.dataset.moved = "";
        choose(toggle.checked);
    });
}
