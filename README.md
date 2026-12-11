# Faerûn Name Generator

Elf, dwarf, orc and dragonborn names for Dungeons & Dragons, built from official and licensed Forgotten Realms material and the naming
systems published for them, with the meaning and sources of every component shown.

**Live site:** [espruar.com](https://espruar.com)

---

## Using the generator

Choose a gender (unisex, female or male) and a species and its lineage (elf: sun, moon, wood or drow; dwarf: shield, gold, wild or duergar; orcs have one lineage; dragonborn: Tymanther or Bahamut), then press
**Roll Name** or the spacebar.

- **Meanings above the name:** each word shows what its components mean. A family name published with a translation
  (such as Galanodel, "Moonwhisper") shows that translation.
- **Choose a component:** tap any component of a name to see every option that fits, with its meaning or source.
- **Lock a component:** lock it to keep it while the rest of the name changes.
- **Wild Magic:** the wand mixes in components taken from published Forgotten Realms names. Their meanings are
  unknown and marked as such.
- **Roll 10 More, History and Saved names:** history and saved names are kept only in your browser.
- **Name meanings and sources:** the breakdown under each name lists every component with its meaning or the
  published names it comes from (a component cut from more than five names shows five as examples, with the totals)
  and the books of those names. Creator credits are marked as Ed Greenwood's own.

Each name is also shown in its people's script: elf names in Espruar, the elven alphabet (drow names in the High Drowic
font), dwarf and orc names in Dethek, the dwarven runes, which also write the Orc language, and dragonborn names in
Iokharic, the draconic script.

## How names are built

**Surface elves.** First names come from the elven name tables in _Races of the Wild_ (3.5e), first published as
"By Any Other Name" in _Dragon_ #251: a prefix and one or more suffixes, each with its own meaning, in the shapes the
tables give. Suffixes take male or female forms where the tables list them; unisex names use the forms shared by
both. Family names are published Forgotten Realms family names (with their translation when a book gives one), new
ones built from the same tables, or English names made from two words found in published English family names.

**Drow.** Names come from the tables in "By Any Other Name: The Drow" (_Dragon_ #267), with their published meanings.
Houses are published Forgotten Realms houses or built from the same article's house tables. Drow naming taboos from
_The Drow of the Underdark_ (2e) are respected: no names resembling drow deities, and no names the generator builds for
houses beginning with the "L" sound of Lolth (the published houses keep their printed spellings, and ten begin with L).

**Dwarves.** A dwarf's first name belongs to the clan (_Player's Handbook_, 5e), so first names are published
Forgotten Realms dwarf names by default. With Wild Magic on, new ones are built from the dwarven name tables in
_Races of Stone_ (3.5e), first published in _Dragon_ #261, or for duergar from the tables in _Dragon_ #281, each
component with its meaning. Dwarf names are female or male, with no unisex option. Shield and gold dwarves take
published clan names, favoring those the sources tie to their lineage, and sometimes a phrase such as "son of," "daul
of" or "of Gauntlgrym" (_Dwarves Deep_, 2e); a gold dwarf may carry two. Wild dwarves have no clan and use only their 52
published names and components cut from them. Duergar take published duergar clan names and may use "Than," "child
of" (_Dragon_ #281).

**Orcs.** Orcs use proper names only when they need to (_Forgotten Realms Campaign Setting_, 2e), so first names are
published orc names by default, female, male or (for unisex) printed with no sex. About half carry a second name: a
published surname (_Forgotten Realms Campaign Setting_, 3e) or an epithet given by tribe mates (_Volo's Guide to
Monsters_, 5e), added or removed with the + button and switched in its picker. Orc names have no published meanings.
With Wild Magic on, new first names join the start and end of published orc names, no longer than published
ones, and female names may be made from published male names by the endings of the pairs in _Sons of Gruumsh_ (3.5e).
There are no orc lineages; orogs are among the orcs.

**Dragonborn.** A dragonborn name is the clan name, then the personal name, the clan first as a mark of honor
(_Player's Handbook_, 5e). Tymanther dragonborn take published personal names, female, male or (for unisex) printed with
no sex, and published Draconic clan names; with Wild Magic on, new personal names join the start and end of published
ones. The dragonborn of Bahamut, reborn from other races (_Races of the Dragon_, 3.5e), take a new name built from that
book's Draconic word list, each word with its meaning: about four in five include _ux_ ("platinum"), and about one word
in seven joins two words.

**Sources.** About 3,700 published elf names, 3,200 dwarf names, 590 orc names and 190 dragonborn names (with 159 Draconic words) from about 990 books and magazines:
official and licensed
Forgotten Realms material and setting-neutral core rulebooks. Fan products and community-written content (such as Dungeon Masters
Guild titles) are not used. A small number of names come from Ed Greenwood, who created the Forgotten Realms: his
answers to fans and his own book _The Border Kingdoms_. They are not official publications, so they are labelled on
the page.

**How many names.** Counting every name shape, every component that fits each slot and every family name, the elf name
tables alone allow over a quadrillion theoretically possible combinations (about 1.8 quadrillion for unisex names).
With Wild Magic on, that rises past 300 quintillion for unisex names and past 15 sextillion for female or male
names. The count multiplies slot choices, so a few spellings repeat.

## Species

Version 4 is a ground-up rebuild. Dragonborn, dwarves, elves and orcs are available. Other species (gnomes and halflings) are
not available while each is reviewed against published sources; they will return as they meet the same standard.

---

## Development

A static site: HTML, one stylesheet and vanilla JavaScript modules, with no framework or build step for the page.

```
index.html               page structure, lore and footer
style.css                theme tokens, page basics, components
js/app.js                page state and controls
js/ui.js                 rendering
js/favorites.js          saved names, history and remembered settings (browser storage)
js/analytics.js          consent and Google Analytics events (see ANALYTICS.md)
js/core/                 name generators (elf, dwarf, orc, dragonborn) and shared helpers
data/                    name tables and published names (JSON)
fonts/                   Dalelands Uncial, Dethek, Espruar, High Drowic, Iokharic, Lato (SIL Open Font License)
tests/                   Vitest tests (generators, storage, rendering, page flows)
scripts/release-site.js  builds dist/ from the approved file list in release-files.json
scripts/version.js       bumps the version, cache stamps and changelog
```

Needs Node.js 24 and npm. The page loads ES modules and JSON, so preview it over HTTP (for example
`python -m http.server 8000`), not by opening the file.

```bash
npm ci
npm run check
```

`npm run check` is the same local quality gate CI uses: lint and formatting, duplication and unused-code checks,
coverage-gated tests, release safeguards, and a verified release build.

Releases publish only the files listed in `release-files.json` (built into `dist/` and checked by
`npm run check:release`). Merging a release into `main` publishes it once the tests pass; see
[.github/RELEASING.md](.github/RELEASING.md).

## License and credits

Code: MIT License, copyright (c) 2025 Brad Nelson. Names and naming data are drawn from Wizards of the Coast
publications and remain their property.

Fonts: Dalelands Uncial, Dethek, Espruar, High Drowic and Iokharic by Neale Davidson, [Pixel Sagas](https://www.pixelsagas.com) (SIL
Open Font License); the site icon is from his dPoly Gamedings font. Icons from [Lucide](https://lucide.dev) (ISC).

Faerûn Name Generator is unofficial Fan Content permitted under the
[Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved/endorsed by Wizards.
Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
