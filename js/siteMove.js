// Receives the saved names that espruar.com's mover page (espruar/moveLink.js) packs into its link to this site.
import { addSavedData } from "./favorites.js?v=4.11.0";

const LINK_START = "#moved=";
const RECEIVED_KEY = "faerunNameMovesReceived";

/**
 * Adds the saved data in this page's address, if any, to what is stored here, and takes it out of the address.
 * @returns {Promise<{ added: number } | { error: Error } | null>} how many saved names were added; null when the
 *   address holds none, or they arrived before
 */
export async function receiveMove() {
    if (!location.hash.startsWith(LINK_START)) return null;
    const packed = location.hash.slice(LINK_START.length);
    window.history.replaceState(null, "", location.pathname + location.search);
    try {
        const { id, data } = await unpack(packed);
        const received = JSON.parse(localStorage.getItem(RECEIVED_KEY) ?? "[]");
        if (received.includes(id)) return null;
        const added = addSavedData(data);
        localStorage.setItem(RECEIVED_KEY, JSON.stringify([...received, id]));
        return { added };
    } catch (error) {
        return { error };
    }
}

function unpack(text) {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const unzipped = new Response(bytes).body.pipeThrough(new DecompressionStream("gzip"));
    return new Response(unzipped).json();
}
