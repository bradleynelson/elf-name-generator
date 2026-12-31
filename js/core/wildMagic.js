import { METHOD } from "./nameParts.js?v=4.12.0";

const WILD_MAGIC_METHODS = new Set([METHOD.SPLIT, METHOD.DERIVED, METHOD.COMPOSED]);

/**
 * Whether only Wild Magic offers a name for its gender. Read it from the parts: with Wild Magic on, a roll can still
 * give a name that standard rolls offer.
 * @param {{ parts: Part[] }} result
 */
export const needsWildMagic = ({ parts }) =>
    parts.some((part) => part.needsWildMagic || WILD_MAGIC_METHODS.has(part.method));
