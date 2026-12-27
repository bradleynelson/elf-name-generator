// Import none of the site's scripts here: espruar.com serves these files beside an older version of them.
// Browser storage belongs to one address, so the data travels in the link, after the #, which is never sent to a server.
const FAVORITES_KEY = "faerunNameFavorites";
const HISTORY_KEY = "faerunNameHistory";
const SETTING_PREFIX = "faerunNameSetting.";
const SETTINGS = ["expandedVariety", "savedNamesSort"];
const MOVE_KEY = "faerunNameMove";

/** Null when it is missing or unreadable, or the browser blocks storage. */
function load(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}

function loadNames(key) {
    const records = load(key);
    return Array.isArray(records) ? records.filter((record) => record?.name) : [];
}

/** What a visitor keeps here, except the cookie answer: each site asks for its own. */
export function loadSavedData() {
    const settings = SETTINGS.map((name) => [name, load(SETTING_PREFIX + name)]).filter(([, value]) => value !== null);
    return {
        favorites: loadNames(FAVORITES_KEY),
        history: loadNames(HISTORY_KEY),
        settings: Object.fromEntries(settings)
    };
}

export const hasMoved = () => localStorage.getItem(MOVE_KEY) !== null;

/** Lets the same browser move again, to test the page. */
export const forgetMove = () => localStorage.removeItem(MOVE_KEY);

/**
 * The link that opens `site` with this browser's saved data. Every link from one browser carries the same move id, so
 * a move cut short can be sent again and one that arrived is ignored.
 */
export async function formatMoveLink(site) {
    const id = localStorage.getItem(MOVE_KEY) ?? crypto.randomUUID();
    const link = `${site}#moved=${await pack({ id, data: loadSavedData() })}`;
    localStorage.setItem(MOVE_KEY, id);
    return link;
}

async function pack(value) {
    const zipped = new Response(JSON.stringify(value)).body.pipeThrough(new CompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(zipped).arrayBuffer());
    const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
    return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Replaces this page, so Back doesn't return to a page that only forwards. */
export const openSite = (link) => location.replace(link);
