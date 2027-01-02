# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.13.0] - 2027-01-02

### Added

- With a component picker open, type the start of a component to jump to it ("h", then "hi"); pause for a second to start over, and press Enter to choose it.
- Choices that don't fit a locked component are now shown grayed out and labeled Unavailable instead of left out, and **Hide unavailable** hides them in every picker until you reload the page.
- The Library's Naming Methodology has a new section, Choosing Components, on why some choices may not be available.
- With Wild Magic on, halfling, gnome and goliath nicknames can also pair words from published nicknames: High and Roll come from High Roll. Wild Magic is therefore now available for unisex goliath names too.
- Halfling epithets such as "the Bold" have their own + and - buttons, after the family name.

### Changed

- Names are now chosen from left to right: each component's picker lists everything that works with the components before it, and unlocked components after it may be rerolled to fit.
- The Published and Constructed tabs now appear only on a whole name or its first component, so choosing a later component never replaces the whole name.
- Halfling, gnome and goliath nicknames are now written in curly quotes, and a halfling's nickname goes before the family name: Corkitron “High Roll” Allinamuck. Names you already saved are shown the same way. Epithets such as "the Bold" have no quotes.
- In the light theme, the names in a component picker are darker and their meanings are bronze.

### Fixed

- The halfling nicknames "High Roll" and "High-Roll" are the same nickname, and now appear once with all their sources.
- The outline around the option you reach with the keyboard in a component picker is no longer cut off.
- The dot in the switches (Hide unavailable and the cookie choice) is now centered.
- The Close button stays in view under a long list in a component picker.
- Behind the scenes, the monthly mutation testing run is shared between ten parallel jobs instead of five, and its first test run may take 20 minutes instead of 5. The January run was stopped at both limits. The changes it and a full local run found that no test noticed now have a test, or the code they were in is gone.

## [4.12.3] - 2026-12-31

### Changed

- Privacy and cookies now says that Cloudflare Web Analytics measures page speed and counts visits without cookies, even if you decline analytics.

## [4.12.2] - 2026-12-31

### Changed

- The description shown in search results and link previews is now "The most comprehensive Forgotten Realms name generator: lore-accurate, clearly cited, with unrivaled creative control."

### Fixed

- On wide screens, About Herald’s Holdfast is now a plain heading, so screen readers are not offered a section to collapse that always stays open.

## [4.12.1] - 2026-12-31

### Fixed

- Answering the cookie banner no longer scrolls the page to the bottom.
- The picture shown when the site is shared now has the landscape beside the page, not the old map contours.

## [4.12.0] - 2026-12-30

### Added

- **Half-orcs**, who have a first name (332 male and 135 female published names, 1 for both, plus, with Wild Magic, 105 whose gender no source gives) and, on about one roll in four, a surname (136), which the + and - buttons add or take away.
- With Wild Magic, half-orc first names can also join the start of one published name to the end of another, and surnames can pair the words of published ones (Blackspear and Stonefist give Blackfist).
- Half-orc names are shown in Dethek, and the Library's section on half-orcs says where they come from.
- **Half-elves**, who have a first name (621 male and 526 female published names, 2 for both, plus, with Wild Magic, 179 whose gender no source gives) and, on about two rolls in three, a surname (627), which the + and - buttons add or take away.
- With Wild Magic, half-elf first names can also join the start of one published name to the end of another, and surnames can pair the words of published ones (Bluesword and Moonsmile give Moonsword).
- Half-elf names are shown in Espruar, and the Library's section on half-elves says where they come from.
- **Gnomes**, with two lineages. Every name has a first name and a clan name, and sometimes a nickname before the clan name or an epithet ("the Wary") after it, each with its own + and - button. **Surface** gnomes (rock and forest) have 517 male and 254 female published first names, 2 for both, plus, with Wild Magic, 265 whose gender no source gives, and 548 clan names. **Svirfneblin**, the deep gnomes, have their own: 102 male, 54 female and 28 of no stated gender, and 85 clan names. Both have 109 published nicknames and epithets between them.
- About half of gnome first names are built from the name table of _Races of Stone_ (3.5e) and svirfneblin ones from the table in _Dragon_ #281 (3e), whose components have meanings. About half of surface gnome nicknames are built from the table of _Races of Stone_. With Wild Magic, clan names can pair words from published ones such as Sparklegem.
- Gnome names are shown in Dethek, and the Library has a section on them.
- **Halflings**, who have a first name (675 male and 347 female published names, 5 for both, plus, with Wild Magic, 379 whose gender no source gives), a family name (738) and sometimes a nickname (52), which the + and - buttons add or take away.
- About half of halfling first and family names are built from the name table of _Races of the Wild_ (3.5e), whose components have meanings, and about half of nicknames from that book's table of earned names. With Wild Magic, family names can also pair words from published ones such as Greenbottle.
- Halfling names are shown in Thorass, and the Library has a section on them.
- **Goliaths**, who always have three names: a birth name (99 published), a nickname (64) and a clan name (26). About half of each are built from the naming tables of _Races of Stone_ (3.5e).
- Goliath names are offered as unisex, female or male, and shown in Dethek, the dwarven runes.
- The Library has a section on goliath names, which says where the sources disagree on gender and on how long names are.
- **Tieflings**, with two kinds of name: **Infernal** (300 male and 234 female published names, plus, with Wild Magic, 36 whose gender no source gives and new ones built from them) and **Virtue** (104 words for a virtue or other concept, such as Hope or Torment, offered only as unisex, since no list gives them a gender). They are single names, without a family name.
- Infernal names are shown in the Infernal script. Virtue names are in Thorass.
- The Library has a section on tiefling names, which says how to find a name for a tiefling named after a human culture.
- The sources key has a mark, a purple crescent moon, for D&D publications about the planes and space beyond Toril. Sources and Canon says that these books, such as Planescape and Spelljammer, supplement Forgotten Realms material.
- Elves, drow, dwarves, orcs, dragonborn and humans also draw on books about the Realms' cosmology, such as Planescape and Spelljammer: 170 elf and drow names, 110 dwarf, 16 orc names with 4 epithets, 1 dragonborn, and 618 human. Of the human names, 8 are Shou; the rest, whose people no source states, are Faerûnian.
- 59 more published names for elves and drow (such as Taekar, Tyriana and the drow house Faenrya) and 13 for dwarves (such as Glenna and the clan name Moonsmith). They were left out before because our records did not say whether each was a first or a last name.
- 85 more published names for elves and drow (such as Tinuel, Nightweaver and the drow house Boz'Wevial) and 37 for dwarves (such as Kergitta and the clan name Stoutstrike), from the _TSR Trading Cards_ of 1991 to 1993. Half-elves, half-orcs, gnomes and halflings draw on the cards too. Only cards set in the Forgotten Realms, in its cosmology or in no particular world are used, and no human ones.
- About 600 more published names for elves and drow (such as Krystarn, Faimcir Glitterwing and Chal'dzar) and 220 for dwarves (such as Thibbledorf and Tannabritches), from 232 Forgotten Realms novels and short story collections. Dragonborn (45), orcs (33), half-elves, half-orcs, gnomes, halflings and goliaths draw on them too. Human names from the novels are not included yet.
- About 100 more published names, among them 12 for elves and drow (such as Velleen, Wavecrash and Sovendahl), 9 for dwarves (such as Rorsta and Copperwraught) and 43 for humans (such as Demelza and Winchet), from three adventures of 2019: _Storm Lord's Wrath_, _Sleeping Dragon's Wake_ and _Divine Contention_. Dragonborn, tieflings, half-elves, half-orcs, gnomes and halflings draw on them too.
- About 370 more published names from 19 more licensed Forgotten Realms video games, such as Icewind Dale II, Neverwinter, Dungeons & Dragons Online and Eye of the Beholder: 130 for elves and drow (such as Evandriel and the drow house Baenrahel), 39 for orcs (such as Gruuman), 22 for dwarves (such as Borador), 8 for tieflings (such as Loravyre) and 2 for dragonborn (such as Naarhesh). Half-elves, half-orcs, gnomes, goliaths and halflings draw on them too. As before, a name that an official book gives the same people is credited to the book.
- About 370 more published names, among them 179 for humans (such as Zarthine and Talistrome), 64 for elves and drow (such as Nixylanna, Whisperwind and the drow house Mizreem), 40 for dwarves (such as Torgja and Brassborn), 16 for tieflings (such as Sythian), 7 for orcs (such as Tosh) and 6 for dragonborn (such as Zaemon), from five newer books, _Dragon Delves_, _Keys from the Golden Vault_, _Quests from the Infinite Staircase_, _The Book of Many Things_ and _Journeys Through the Radiant Citadel_, and from _Desert of Desolation_ (1987). Gnomes, halflings and half-elves draw on them too. Adventures set in other worlds are left out.
- About 200 more published names, among them 59 for elves and drow (such as Dendrach and Taurntyrith), 25 for dwarves (such as Khofar and Boulderbender), 14 for orcs (such as Skorn and Redclaw), 2 for dragonborn (Darva and Krija) and 2 for tieflings (Okuzor and Lufic), from TSR's _Endless Quest_ and _AD&D Adventure Gamebooks_, the story collection _Untold Adventures_, three more novels, the item and lore text of the licensed video games, and a second look through about 50 books. Half-elves, half-orcs, gnomes and halflings draw on them too.
- About 60 more published names from R.A. Salvatore's novels _Relentless_, _Starlight Enclave_, _Glacier's Edge_ and _Lolth's Warrior_: 44 for drow (such as Azzudonna, Galathae and the house Amvas Tol), 9 for dwarves (such as Hannabritches and Grymforge) and 5 for orcs (such as Lurnik). Deep gnomes and half-elves draw on them too.
- Published names that were left out because of their shape or spelling, such as the elf surnames Ire, Shadow-water and the drow house Suun Wett, the first names Doum'wielle and Lydi'aleera, the dwarf surnames McKnuckles and Strongcroft, the half-elf surname de Tylmarande and the tiefling names Herzgo and Korvo.
- Five more dragonborn clan names, from a novel and three newer books: Anguld, Charscale, Kethendan, Umbyrphrax and Vedrak.
- Each of the 95 places a shield or gold dwarf name can carry ("of Gauntlgrym") has a short description of what and where it is, shown with its book in Name Origins & Sources and in the list for choosing a place.
- The list for choosing a name component always shows the book a component comes from, with its meaning or description above it.
- Ten published names left out before because of how they sound, or missed beside them: the orc names Devdas, Nizam and Tupacu, and the human names Poggo, Unguentane, Fierolo, Lundy, Mucklepratt, Smails and Umpbrow.
- The Library's entry on Herald’s Holdfast describes its emblem, a silver open book on dark gray, and links the source.
- The Library's Mixed Species section is now Half-Species, listed under H, with its own parts on half-elves and half-orcs. They add the half-elf tradition of joining both parents' surnames, characters with two names, and the descriptive names of outcast half-orcs.
- The Library's section on orcs says which ogrillons are among them, and that ogres, half-ogres and half-orcs may use orc names.
- The Library's section on elves says which other elven peoples share the surface elves' names, has a new part on aquatic elves, eladrin and shadar-kai, says that wood elves seldom use surnames in one 4e account, and no longer says that every elf chooses an adult name.
- The Library's Naming Methodology says that joke names are left out, and that a name is not left out for resembling a real-world one.
- A wand beside the lineage in Saved Names, More Names and History marks each name that only Wild Magic offers. Showing one again turns Wild Magic on for the visit; your own setting is not changed.

### Changed

- On screens 62rem (about 990px) wide and up, a drawn landscape replaces the map contours beside the page: Herald’s Holdfast set into its cliff on the left and a river valley on the right, by night in the dark theme and by day in the light one. Its layers move at different speeds as the page scrolls, and hold still for anyone who asks for reduced motion. Phones and narrow windows keep the plain background and don’t download the drawing.
- Old Night, the herald at the bottom of the page, is newly drawn. He used to be pixel art.
- On a slow connection, the page’s text shows before the name lists have loaded, even with eleven species.
- Beside the page, About Herald’s Holdfast has its own text colors, and in the light theme a plain line under its title.
- About half of the first names of shield dwarves, gold dwarves and duergar are now built from the name tables in _Races of Stone_ and _Dragon_ #281, each component with its meaning. These tables needed Wild Magic before. Wild Magic now adds only what no book gives as pieces: components cut from published names, paired English words, and names whose gender no source gives.
- With Wild Magic, shield dwarf, gold dwarf and duergar clan names can pair words from published English ones (Firehammer and Stoneheart give Fireheart). Duergar pair words from duergar clans only. About six in ten clan names are pairs then, as about six in ten published ones are English.
- English surnames of surface elves that pair two words now need Wild Magic, since no book gives the words as pieces. Without it, English surnames are published ones.
- Each word of a paired elf surname can now be locked or changed while the other stays, and shows the published names it comes from. Names saved before still open as they were.
- The Library's sections on elves and dwarves say how surnames are paired.

### Fixed

- The drow house Chumavh is now spelled Chûmavh, as printed.
- The names Corinna, Vartan and Thrynnar are no longer offered as human ones: _Lands of Intrigue_ says their bearers are half-elves, who keep them.
- The Library no longer says that masculine duergar names never end in “a”; one published name does.
- 86 first names now count as female or male, because one of their books says so: among them the elves Eamond and Qillathe, the dwarves Clangeddin and Zendor, and the humans Halaster and Tanalasta. They used to need Wild Magic for that.
- The drow names Ghenni'tiroth and Hatch'net have the capitals that most of their sources print. They were shown as Ghenni'Tiroth and Hatch'Net.
- The elf surname Treerun no longer appears. It was a cut-off Treerunner, which stays.
- The names Krios and Hlathem are now half-elf names, not elf names. Their source lists them among half-elves.
- Fourteen more elf names, such as Severine, Alwar and Burlfist, are now half-elf names only, and eight orc names, such as Shayad, Terresk and Nosebiter, half-orc names only. Their books call the people who bear them half-elves and half-orcs, never elves or orcs.
- The dwarf name Svali no longer appears. It comes from an adventure set in medieval Russia, not in a D&D world.
- Published names from adventures and articles set on another world, such as Greyhawk, Eberron or a world made for one adventure, no longer appear, even if the magazine that printed them also covers the Forgotten Realms. That removes 14 elf names (Andeve, Arilaun, Corelveron, Fallenstar, Fleuris, Glanadyl, Gleodites, Kvijak, Myrdelor, Ophellha, Salamandros, Sinya, Tuluukal and Winterstrike), five dwarf names (Crakadan, Ironfold, Jaromir, Sondor and Zee'niht), the orc name Klogwort and the human names Catherine and Linora. Names you saved still open.
- Surnames made of English words, such as the elf names Moondance and Brightvale and the dwarf clans Fireforge and Rockseeker, now count as English. Wild Magic no longer cuts the elf ones into pieces for Elvish names.
- English surnames of surface elves now come up as often as they do among published ones, with Wild Magic or without: about 43% of wood elf surnames, 36% of moon elf, 33% of high elf and 32% of sun elf ones.
- Drow house names no longer have the same letter three times in a row where their two parts meet, as in Ousssek.
- A very long name with every part locked can now always be rolled again. Before, a roll could stop with "Could not make an elf name with these choices".
- When only the first name of a full name is published, screen readers now hear "a published first name" instead of "a published name".
- The orc names Gulbrek and Nurra and the epithet "the Wide" no longer appear. They belong to ogrillons of the 2024 rules, who are humanoids under a curse, and their book does not say that either was an orc.
- Sixteen first names from one scene of _Baldur’s Gate 3_, seven drow (such as Martin and Gavin) and nine duergar (such as Appleblossom), no longer count as female or male. Its bodies are posed as other characters, so they do not show the person’s gender. The names appear for unisex, and for female and male with Wild Magic on.
- The drow house Mo'rcane and the elf family name Nai'lo no longer appear. They were misreadings of Morcane and Naïlo, which stay. The meaning of Evesimere is now “Far-Longing”, as printed.
- Two sources are now credited correctly: _Dungeon_ #39, shown as _Dungeon_ #3, and _Kingdom of the Ghouls_, which is a 4e adventure, not 2e.
- In Chrome and Edge, a dropdown too long for the screen, such as the human lineages, shows a brass scroll bar instead of an empty black or white strip.

## [4.11.1] - 2026-12-27

### Changed

- Herald’s Holdfast is now the generator’s only home. Espruar.com holds a short page that brings your saved names, recent names and settings here when you press its button, and sends everyone else straight on.

## [4.11.0] - 2026-12-27

### Added

- The site can receive saved names, recent names and settings from Espruar.com, ahead of the move to this address. Names already saved here are kept.

## [4.10.0] - 2026-12-27

### Added

- Five more human lineages: **Arkaiun** (with Dambrathan names), **Deep Imaskari, Netherese, Shaaran** and **Uthgardt**. About half of Uthgardt names have a last name, and the + and - buttons add or take one away. Arkaiun names are shown in Espruar, Shaaran in Dethek and Netherese in Iokharic.
- More names for four human lineages: Kozakuran gains names from the neighboring land of Wa, Tashalan names from Tharsult, Mulan the Red Wizards and nobles of Thay, and Faerûnian other Thayans, whose people the books do not state. Many of the names from Wa are printed with no gender, so they appear only with Wild Magic on.
- The Library has a section for each new human lineage, and says which names joined the others. Other Human Peoples also lists seven more peoples this generator does not offer, and says why Zakharan and real-world names are left out.
- About 330 more published names, from licensed Forgotten Realms video games such as Baldur’s Gate, Icewind Dale and Neverwinter Nights: 209 for elves and drow (such as Aerie and Baeloth), 79 for dwarves (such as Khelgar), 28 for dragonborn (such as Surixana and the clan name Dryselis) and 17 for orcs. When an official book gives a people the same name, the book takes precedence over the games.
- Under Name Origins & Sources, a licensed game has its own color and mark, a blue diamond. Sources and Canon has the key.
- 216 more published names for elves and drow (such as Anlathi and Nezznar), each checked against its printed page.
- 154 more published names for dwarves (such as Raryn and the clan name Hammersong), each checked against its printed page.
- 15 more published human names (such as Teldorn and the last name Truesil), each checked against its printed page. Five are printed with no gender, such as Wiivalax, so they appear only with Wild Magic on.

### Changed

- The librarian at the bottom of the page has a floppier hat, a longer beard and a better grip on his staff.

### Fixed

- Names from the 1992 Rogues’ Gallery are credited to the 2nd Edition book, not the 1st Edition one.
- The elf family name Kitor is gone: the book prints it only as part of a tribe’s name, the Tiri Kitor.
- Five dwarf names are gone: Skitt is a half-dwarf, Yagrum comes from a video game set in another world, Azerblood is a people, Chaka means a merchant house, and Cyrrik is a misprint of Clyrrik.
- The human name Alrue is gone: the article that prints it says she is a dragon in human shape.
- Links to heraldsholdfast.com shared in chat apps and on social sites show the new preview picture and lead to the new site.
- Under Name Origins & Sources, the books of a part’s example names are introduced by “examples from:” instead of “in the examples:”.

## [4.9.2] - 2026-12-26

### Changed

- About Herald’s Holdfast is shorter. The rest of its story is in the Library, under Faerûn.
- The Library’s Faerûn section now opens with what Faerûn is.

## [4.9.1] - 2026-12-26

### Changed

- About Herald’s Holdfast now opens with what the Holdfast is in the Realms.
- The header is simpler: the line under the title is gone, and the emblem casts the same shadow as the title.
- The gray behind the emblem’s book is warmer, to match the cards. The icons and the picture shown with shared links match too.
- The librarian at the bottom of the page has a darker robe and now carries a staff.

## [4.9.0] - 2026-12-26

### Changed

- The site is now called Herald’s Holdfast, with a new emblem and header: a silver open book, after the library of the Heralds of Faerûn.
- The site has a new home at heraldsholdfast.com. For now, espruar.com stays as it was, with your saved names.
- A pixel-art librarian keeps watch at the bottom of the page.
- The browser icon, the home-screen icon and the picture shown with shared links use the new emblem.
- Etymology & Realmslore is now The Library (Etymology & Realmslore).
- The contact address is contact@heraldsholdfast.com.

## [4.8.0] - 2026-12-26

### Added

- Under Name Origins & Sources, each book now has a color and a mark for its kind of source: a shield for official Forgotten Realms publications, a circle for setting-neutral books and a pencil for a creator’s or author’s own writing. Sources and Canon has the key.
- About 1,450 more published names: 1,102 for humans (such as Mikon, Lamander and Hikath), 184 for elves, eladrin and drow (such as Astarion, Delina and Yellira), 91 for dwarves (such as Dirnth, Galdrin and Hammerstrike), 44 for orcs (such as Bhral, Grazil and Heska) and 34 for dragonborn (such as Tuanek, Dauret and Echomorne). Most come from 4th and 5th Edition books and adventures not read before.
- Three more orc epithets: Bloatgut, the Golden and the Wide.

### Changed

- About 460 names that were already here now list more of the books that print them.
- With Wild Magic on, Tymantheran dragonborn first names can have up to four syllables, as the published names do.
- Etymology & Realmslore cites _Death Before Dishonor_ for exiled dragonborn losing their clan name, and says why each Uthgardt tribe is named after its totem beast.
- The notes that dragonborn names may repeat now speak only of feminine names, as more than 100 masculine names are now documented.

### Fixed

- The drow house Auzkovyn is no longer listed a second time under its plural, "Auzkovyns".

## [4.7.1] - 2026-12-25

### Changed

- Behind the scenes, a unisex name is now also stored and counted as "unisex" instead of "neutral". Names you saved before still open, and no generated name changes.

### Fixed

- _Shadowdale_ and _Tantras_ are listed as 2nd Edition sources, as their covers show, not 1st Edition.
- Holding Ctrl, Shift, Alt or Cmd while pressing Space no longer rolls a name, so your browser and system shortcuts work.
- Copying text from a collapsible section, such as Etymology & Realmslore, no longer copies the rest of the page along with it when you paste with formatting.

## [4.7.0] - 2026-12-24

### Added

- Human names, in twenty lineages: **Faerûnian**, for humans whose people no book states, and **Aglarondan, Bedine, Calishite, Chondathan, Chultan, Damaran, Durpari, Ffolk, Halruaan, Illuskan, Kozakuran, Lantanese, Mulan, Rashemi, Reghed, Shou, Tashalan, Turami** and **Ulutiun**. They draw on about 9,500 published names, each with its sources. The Chondathan names include Tethyrian ones, and five other lineages include a smaller people's names in the same way. Shou and Kozakuran names put the family name first, Bedine and Ulutiun have no surnames, about three Chultan names in ten have one, and some Calishite names take the longer form with a parent's name ("Alim yn Atsel al Dian"), each particle explained. Use the + and - buttons to add or take away a family name or a Calishite's parent.
- With Wild Magic on, human first names can also be built from published names, always those of one people; Faerûnian names are built only from other Faerûnian names.
- Where a book prints how a human name is pronounced, Name Origins & Sources shows it in parentheses after the name, with a dot between syllables, and the book.
- Human names are shown in Thorass, Dethek, Espruar, Celestial or Iokharic, by lineage. We found no published D&D alphabet for Celestial, so its letters come from a real-world one, Agrippa's, in Neale Davidson's font.
- An Etymology & Realmslore section on human names, lineage by lineage, with what books say about other human peoples' names.
- "Faerûn (Pronunciation & Etymology)", a short section in Etymology & Realmslore: how the books and Ed Greenwood pronounce the name, and what the first campaign set says it meant.
- An Aasimar section in Etymology & Realmslore. Aasimar follow the naming conventions of the culture they are raised in, so the section points to the species and lineage of the character's parents instead of a generator of their own. It also says that some take a more celestial-sounding name as adults.
- A Mixed Species section in Etymology & Realmslore, on how half-elves and half-orcs are named, and an Other Species with Human Names part under Humans, for genasi, tieflings, hagspawn, volodni and spirit folk.
- A unisex choice for duergar. It holds the first names that already appear for both genders: those only _Dragon_ #281 gives, which says duergar names do not differ by gender, and those whose gender no book records. Names a book gives as female or male stay with that gender.
- 416 more published names that an earlier rule had passed over because of their form: 290 for elves and drow (such as Araevin, Teshurr and Agrach Dyrr), 115 for dwarves (such as Berinthar and Spikefist), eight for orcs (such as Garkun and Many-Arrows) and three for dragonborn (such as Valanaster). Surnames of two words, such as "Drael Tuabbar", are shown as the books print them.
- About 230 more published names: 122 for dwarves (such as Kaldura, Gwarr and Goblinkicker) and 111 for elves and drow (such as Kymil, Zhuirentel and Ilthivaar). The books print them beside a character's statistics, where the earlier reading had passed over them.
- 38 more published dragonborn names from _Xanathar's Guide to Everything_: 23 male first names (such as Gorbundus, Kaladan and Vrondiss) and 15 clans (such as Raghthroknaar and Wystongjiir). They stand on two pages of its name tables that the earlier reading had skipped.
- Three published dwarf clan names, Gemcrypt, Goldcrown and Shardcraver, which a spelling check had held back.
- Seven dwarf names now show what a book says about them: the meanings of Azigen, Kernbuk, Nordris, Sabrak, Valand and Valora, and how Clan Silvervein got its name, each with its source.
- A link at the end of Name Origins & Sources, such as "Elven Etymology & Realmslore", takes you to that species' Etymology & Realmslore, opened and ready to read. The page glides there and lights up the heading for a moment, so you can see where you landed; if your device asks for reduced motion, it goes straight there. Browser Back brings you back to your name. Each species' lore ends with a Back to Top button that returns you to the name card. A page address ending in #lore-elves (or #lore-aasimar, #lore-dwarves, #lore-humans, #lore-orcs, #lore-dragonborn) opens that section, and #lore goes to the Etymology & Realmslore heading.
- Earthfast surnames for shield dwarves: "mac" ("son of" or "daughter of") and a parent's first name in place of a clan, such as "mac Hilda". They come up now and then on a roll, and the surname's list has an Earthfast tab beside Clan. The Shield Dwarves section of Etymology & Realmslore explains the custom.
- The word that brings a phrase into a name now has its own lock: "mac", "Than", "son of", "daul of", "blood of" and "of" a place for dwarves, and "yn" and "yr" for Calishites. Lock only "mac", for example, and every roll is an Earthfast name with a different parent. Names you saved earlier have the lock too.
- The dwarvish words that tie a parent's name to a dwarf's now show their meaning above them and in Name Origins & Sources, with the book: "Than" ("child of") for duergar and "daul of" ("daughter of") for shield and gold dwarves.

### Changed

- "Name Meanings and Sources", under each name and in Etymology & Realmslore, is now called "Name Origins & Sources", since most published names have no recorded meaning. A meaning still shows there when a book gives one.
- Roll 10 More no longer repeats a first name among its ten, for every species. A repeat still appears when you have locked the first name, or when a lineage has fewer than ten to choose from.
- Duergar first names with no recorded sex, and those only Dragon #281 gives (61 names), now appear for both female and male names. Until now those with no recorded sex never appeared as first names. Names a book records as female or male still appear only for that sex. The Duergar section of Etymology & Realmslore explains why. The Dwarves section no longer says only three published names are given for both men and women; there are five.
- Six misread or misprinted elf and drow names are corrected: Do'UROEN and Do'Urdeti (Do'Urden), Fey-Brandhe (Fey-Branche), Jez-z (Jezz), Q'Zorlarrin (Q'Xorlarrin) and Eshcle (Eshele). One elf surname, BOWLvurr, was a pronunciation guide and is gone.
- Grunna, Hastor and Rogni are dwarf first names now, not clan names: the book gives them only as the names of parents.
- Fourteen dwarf names (such as Faharn, Thibbledorf and Stoutkeg) and one orc name (Grebak) no longer appear: the only books we have that print them turned out to be unofficial fan or community books. Names that an official book also prints stay, credited to that book.
- Forty-seven names, 33 for elves (such as Everwind, Thanna and Starchild) and 14 for dwarves (such as Althjof and Brokkir), no longer appear: we had them only from _The Lost Adventures_, which turned out to be a fan compilation of magazine adventures. Names that another book also prints stay, credited to that book.
- One hundred fifty-four more names no longer appear: 74 for dwarves (such as Lazra and Dwalinn), 65 for elves (such as Arim and Hawkwinter), 12 for orcs (such as Karreska) and three for dragonborn (such as Drex). Their books set them in another world, such as Greyhawk or Dark Sun, give them to someone of another species or as a joke, or take them from myth or a play, or the name had been misread. One dwarf name is corrected: Hâzzam is Hazzam.
- Two dwarf names, Boltac and Thurdingard, no longer appear: they come only from _A Scream in the Night_, an adventure written for a convention rather than an official book.
- Some elf and dwarf names list their books more exactly. A book we had filed under two titles is credited once, and names from _A Grand Tour of the Realms_ are credited to the _Forgotten Realms Campaign Setting_ (1993), the boxed set it is part of.
- Invented dwarf first names now have at most 12 letters and 5 syllables (were 14 and 6), the longest of the published names that remain.
- Two sources now carry their right title and edition: _Arrival_, a fifth edition Adventurers League adventure (was "Marco Volo: Arrival", second edition), and _Into the Dragon's Lair_, third edition (was fifth).
- Behind the scenes, the monthly mutation testing run is shared between five parallel jobs and judged as one. It had outgrown the 6 hours GitHub allows a single job, so the December run was stopped before it could report.
- Etymology & Realmslore lists its sections in alphabetical order (aasimar, dragonborn, dwarves, elves, humans, mixed species, orcs); Sources and Canon stays first, followed by Naming Methodology and Faerûn, and Languages & Scripts comes last.
- Unisex is now offered only where names are built from parts both genders use: elves and the dragonborn of Bahamut (and, newly, duergar; see above). For orcs and Tymanther dragonborn it had mostly meant that no book gives the name's gender. Those names now appear as either female or male, and only with Wild Magic on; for dwarves too, whose names with no recorded gender never appeared before (duergar already used theirs). An orc name that a book gives to both appears as either. Unisex names you saved still open.
- The explanation of Wild Magic is reworded, and mentions names of unspecified gender.
- Etymology & Realmslore is easier to read: a new Naming Methodology section explains once what applies to every species (meanings and sources, Wild Magic, gender and saved names), and a new Languages & Scripts section, last in the list, holds the background on each script. The species' own sections no longer repeat either, and their links to it open the script they are about.
- The Espruar, Dethek and Iokharic fonts are now our own, each made from the alphabet printed in a D&D book, as is the new Thorass font. Elf and most human names look very different: Espruar and Thorass now follow the alphabets of the _Sword Coast Adventurer's Guide_ (5e). In Dethek, W, X and Z now share one rune, as good as identical in the books. Names in every script are shown about a fifth larger.
- Drow names are now shown in Espruar, which the books say the drow adopted, instead of the High Drowic font.
- Names written in their script no longer have an extra outline in light mode, which made the letters look blotchy. The very thin Celestial letters are a little heavier in both themes.
- The footer names the books our own fonts are drawn from, and now credits the Lato font and the filter icon too.
- The footer says the project is in beta, so features, names and the sources behind them may change.
- The picture shown when the site is shared shows the current title and the new Espruar letters.
- Notes under the name settings, such as the one saying a lineage has few published names, are now marked with an exclamation mark instead of a colored bar.

### Fixed

- The words of a name now sit on one line. Joining letters and words, such as "mac" or the "a" in a built elf surname, sat slightly too high or too low, and are now a clear gray, since they cannot be chosen.
- The meaning over a word such as "mac" ("daughter of") is now centered on it. A + or - button beside the word used to pull it to one side. The - in front of a surname now stands by the words it removes, not by the surname; on narrow screens it sits between them.
- On narrow screens, the + button before a word of a name now sits above that word's caption, not between the caption and the word.
- When you choose a species or lineage that does not offer the gender you had chosen, screen readers now hear which gender it changed to.
- Name Origins & Sources no longer runs a dwarf's "Published name" on into the phrase that follows it: a built first name that matches a published one, with a phrase such as "Than Droon" after it, showed extra letters.
- A wild dwarf name built with Wild Magic on can be rolled again with one of its components locked after Wild Magic is turned off. Every roll failed before.
- When you are on a species filter in Saved Names and another tab changes your saved names, keyboard focus now stays on that filter.
- The Gender lore now says that a female drow name may occasionally use a masculine component, as the drow tables allow, and the wild dwarf lore gives the right number of published names: 51, not 52.
- Seventy-six names that were scanning errors no longer appear: 52 for elves and drow (such as Cvomph for Gromph, Slloor for Shoor, and Rlnil for Rinil), 22 for dwarves (such as Bruennr for Bruenor) and two for orcs (such as Grotarn for Grotarb). Ten names now appear in their correct form for the first time: Aspendale, Caradin, Davil, Laerekh and Nuryndin for elves and drow, Alheric, Delmuth, Tallhood and Tolly for dwarves, and Cressyl for orcs.
- A dwarf name can no longer show two parents, an Earthfast surname ("mac Hilda") beside a phrase such as "son of Bruenor", when both are locked.
- Turning Wild Magic off now shows the note about a small set of names, where a lineage has one.
- The Forgotten Realms Campaign Set (1987) is credited once, not twice, under a human name's sources.
- Screen readers no longer meet the decorative icons inside buttons, and Back to Top moves the keyboard focus to the name card every time.
- Selecting text to copy no longer takes in the footer when the drag passes over the cookie bar.
- On the narrowest phones, a very long name written in its script now breaks onto a second line instead of losing its last letters.
- On the narrowest phones (320px wide), the page no longer scrolls sideways: the Wild Magic info button's "How It Works" label now appears above the button on narrow screens instead of beside it.

## [4.6.1] - 2026-12-12

### Changed

- The site title now reads "An Unofficial" above "Faerûn Name Generator", in the same metal lettering, so it is clear at a glance that this is a fan-made site and not a Wizards of the Coast tool. Screen readers hear "An Unofficial Faerûn Name Generator".

## [4.6.0] - 2026-12-11

### Added

- Dragonborn names, in two lineages. **Tymanther** dragonborn have their clan name first, as a mark of honor, then a personal name, drawn from 43 published clan names and 133 personal names from the Player's Handbook and later books, each with its source. With Wild Magic on, personal names can also be built from the openings and endings of published names, as for orcs. **Dragonborn of Bahamut** take a new Draconic name when reborn, built from the Draconic word list in _Races of the Dragon_; about four names in five include _ux_ ("platinum"), and every word is shown with its meaning.
- For dragonborn of Bahamut, the Wild Magic button is switched off, with a note saying why: every Bahamut name is already built from Draconic words, so Wild Magic has nothing to add. Your Wild Magic choice is kept for the other lineages.
- Dragonborn names are shown in Iokharic, the draconic script, under each name, using Neale Davidson's Iokharic font.
- An Etymology & Realmslore section on dragonborn names: Tymanther, the dragonborn of Bahamut, and Draconic & Iokharic. It also explains a dragonborn's clan bloodlines, full name (clan, personal name, parent and line), how dragonborn introduce themselves to others, the epithet given to a dragonborn exiled from their clan, and Tymanther's own dialect of Draconic. Erin M. Evans' blog posts are linked where they are cited.
- Forgotten Realms novelist Erin M. Evans is now a source: her blog adds 13 personal names and two clan names, and the meanings of two clan names. Kepeshkmolik shows both meanings she gave it ("storm skin" and "lightning hide"), each with the post it comes from.

### Changed

- The species menu lists species in alphabetical order (dragonborn, dwarf, elf, orc); the site still starts on sun elves. The species and lineage menus are wider, to fit "dragonborn" and "Tymanther".
- In Name Meanings and Sources, a name component that is a whole word on its own is no longer shown with a hyphen, and a word from a word list shows its meaning.

### Fixed

- Screen readers now hear the note under the menus (such as "have a small set of published names") when a species change brings it up, as they already did for a gender or lineage change.
- A species or lineage chosen while the name lists were still loading now shows its note and Wild Magic button correctly once they load.

## [4.5.1] - 2026-12-10

### Changed

- The site's edges now look like antique brass trim, as on the panels of old fantasy games: the name card has a raised metal band, buttons, menus and panels have a shaded brass edge, dividers are brass bars, and the site title has a polished metal finish, with the About and Etymology & Realmslore headings in flat brass. Light mode has its own lighter brass. Buttons that are on (Wild Magic, a saved name) and kept name parts are marked in amber in dark mode and a vivid orange in light mode, with small words in a deeper orange so they stay easy to read. Clear and Remove fill with shaded red when hovered. Icons are drawn a little bolder, to sit with the bold button words. In high-contrast (forced colors) mode and in print the trim falls back to plain lines and the title to plain text.
- The image shown when a link to the site is shared now shows the brass trim.
- Text sizes follow one consistent scale. Small print is easier to read: section descriptions, the line under each saved or history name, the "Written in Espruar…" line under the runes, hints and the footer are all a little larger. Every section title (More Names, History, Saved Names, About Espruar.com, Etymology & Realmslore) is now the same size and a little larger than before, and the Etymology & Realmslore title has the same space above its divider as About's. In light mode the About title's brass is lit as pale as the Etymology & Realmslore title's. In dark mode the About section's descriptions are slightly brighter, so they meet text contrast.

### Fixed

- Switching species no longer moves the menus in the "I want to make a…" sentence. For orcs, which have no lineage choice, the lineage words are hidden but keep their space, so the gender and species menus stay where they were and the next click lands on the same menu.

## [4.5.0] - 2026-12-09

### Added

- Orc names. Choose "orc" to roll from about 590 published orc names (550 first names, 41 surnames and 34 epithet words) from the Forgotten Realms books, each with its sources. Orcs have no lineages, so the lineage choice is hidden (orogs are included). A name can carry a surname or an epithet ("Eyebiter", "Bloodfeaster"): use + / - to add or remove it, and switch between Surname and Epithet in its picker. For orcs, "unisex" rolls from the names the books print with no sex (no book says orc names are unisex). Wild Magic builds new first names from pieces of published ones, and gives female orcs female forms of published male names, following the endings _Sons of Gruumsh_ prints (Lurthkor, Lurthkorda); the sources panel says which male name and which ending. An epithet that names a sex ("the Boy Who Speaks to Lightning") only goes with names of that sex. Orc names are written in Dethek, the dwarven runic script used by orcs. The Etymology & Realmslore section has a new Orcs part.
- 251 more elf and drow names and 114 more dwarf names, from Ed Greenwood's online Realmslore: the Wizards of the Coast web columns (Realmslore, Forging the Realms and others) and reposts of them, and his answers to fans on Twitter. Each name cites its article, such as "Realmslore: Dawntree, Part Two (3.5e)", or "Tweets by Ed Greenwood (Realms creator)" with the year. 69 names already on the site gain one of these as a further source.
- Dwarf names can end "of" eleven more places: Ahrrune, Brokaun, Gildenglade, Glen, Hammer and Anvil, Kelvin's Cairn, Khôltar, the Stronghold of the Nine, Tibold, Tzindylspar and the Unspoken Hall.

### Changed

- The line above a name now shows only meanings the books give. Elf and drow names no longer say "Unknown" over a component cut from a published name, or "Meaning unknown" over a name no book translates, as dwarf and orc names already did not. An elf surname made of English words (Stargaze) no longer repeats its words above it (star-gaze), as published English surnames already did not. Where there is no meaning, a short line sits in its place, and every meaning or line is centered over its own component or name, no longer shifted by a + / - beside the word. Names saved earlier show the same way.
- Visible text now uses typographic quotes and apostrophes (don’t, Ed Greenwood’s, “Roll Name”), and the lore headings are bronze. Names, saved records and data are unchanged.
- The part picker opens about three times faster on its longest lists (1,500 options): it lays out only the rows on screen, listens for clicks once on the list instead of once per option, and scrolls to the current option once.
- Dwarf names have a + / - on each side of the clan: the one in front of the clan adds an epithet ("the Grim"; for duergar, "Than" and a father's name), the one at the end a parent, ancestor or place. Shield dwarves carry one phrase at a time, gold dwarves one on each side.
- A dwarf name phrase after the clan can switch form in its picker: Parent ("son of" or "daul of"), Ancestor ("blood of") or Place ("of"), the way the elf surname picker switches between Published and Constructed.
- The drow name Hatch'net is now shown as Hatch'Net, the form most of its sources print.
- With Wild Magic, a new dwarf name drawn from pieces of published names picks only an ending that can join its opening, and a new name that breaks the spelling rules is rolled again instead of being swapped for a published name, as elf names always were. About 44% of wild dwarf names are new (up from 35%), and about 47-49% for the other dwarves.
- Elf, dwarf and orc names are now built by one shared rule, so new names follow the same steps whatever the species.
- Behind the scenes, the test that chooses every picker option for a whole locked elf name now locks it the way the page does (with the surname's shape), so it passes whatever its random seed. Tests only; no visible change.
- Behind the scenes, the tests that roll every style of every lineage take the styles from what the page offers, instead of from whatever the generator happens to accept. A dwarf generator that wrongly accepted "unisex" was rolled as if unisex were offered, which hid that mistake from mutation testing. The sampling tests also check each name as it is rolled, so a broken name fails at once instead of making them crawl. Tests only; no visible change.
- New names stay within the lengths of the published names of their species: elf first names 3 to 13 letters (was 4 to 11), dwarf first names 3 to 14 letters, orc first names 2 to 12. Long new names are about as common as long published ones.
- With Wild Magic, the orc and dwarf first-name picker has two tabs, Published and Constructed, the way the elf surname picker does: switch a published first name for one built from the opening you choose, or a built one back to a published name. A female orc name made from a male name stays under Published, with the published names.
- Every + that adds a whole word (an elf compound name, a dwarf name phrase, an orc surname or epithet) is drawn the same way: a dashed circle where the word would go. A + beside a word, which adds to that word, stays solid. The + / - at the end of a name sits beside the last word, at the same height as an elf compound name's -, and a long dwarf phrase (", daul of Thuenor") moves to the next line together with its -.

### Fixed

- Eleven published dwarf names were missing because the books' text split or garbled them ("Stonehear t", "Axeﬁ st", "WaIthrel"): Axefist, Stonegrist and Stoneheart (clans), and Cornym, Dram, Ebril, Hoppsman, Joroth, Karthak, Vangard and Walthrel. Each was checked against its printed page. 51 more spellings like these turned out to be names already on the site, which now cite those pages as well. The clan "Hammerston", a cut-off form of Hammerstone, is gone. Two hyphenated clans the books print, Ruby-Eye and Sharp-pick, are now on the site. 72 dwarf names made wholly of English words, such as Ironfist, Hammerfist and Blackhammer, are now treated as English, so Wild Magic no longer cuts them into pieces for new Dwarvish names. The elf surname Sharparrow is treated as English in the same way.
- The English elf surnames Highthought and Hightower (and the dwarf clan Tower) were filed as Elvish, so Wild Magic cut them into Elvish-looking pieces such as "high-" and "-thought". They are now treated as English and never cut.
- The elf surname "Sundstar" was a misprint in one heading of _Villains' Lorebook_; the same book spells it Sunstar twice elsewhere (Jander Sunstar). It is gone, and Sunstar now cites that book too. With Wild Magic, a long new dwarf first name is kept a little less often, so long ones stay about as common as long published ones.
- The title font and the elf script font (Espruar) start loading with the page's first requests, so the name's script line no longer swaps in after the page has painted.
- On a phone, an elf name's dashed + for a compound name sat at the right edge of the card; it is now centered between the names.
- While Roll Name is switched off (the lists are still loading), only the gem is grayed; its lettering is no longer put through the engraving effect a second time.
- The footer's "Privacy and cookies" button is now at least 24 px tall, so it is big enough to tap and the weekly accessibility check passes again.
- With Wild Magic, female orc names made from male names are better behaved: a male name ending in -a (Kra) no longer gives a doubled "Kraa", English names (Graytooth) are no longer given Orcish endings, a name the books print as female (Fregwa) is shown as published instead of "made from a male name", and long ones are about as rare as long published names (they were about twice as common).
- In the sources panel, the book a female orc name's ending rule comes from now sits on the same line as the male name's books ("Dungeon #81 · rule from _Sons of Gruumsh (3.5e)_"), as a meaning's book does, and a rule's book is named with its edition as in the book list (the dwarf joining letter now says _Races of Stone (3.5e)_). Names saved before keep the credit they were saved with.
- 37 English dwarf clan names (Ironaxe, Bloodaxe, Stoneshield, Bonebreaker…), the elf name Featherbone and 33 orc names (Graytooth, Two-Guts, Axe-Biter, Deathclaw…) were treated as words in the species' own language, so Wild Magic cut them into "Dwarvish" or "Orcish" pieces such as "iron-" and "-axe" and they showed "Meaning unknown". They are now English names: left whole and shown without "Meaning unknown". Because the elf piece lists are a little shorter, some elf names Wild Magic rolls from the same dice differ from before.
- A picker's Constructed tab (the elf surname, and with Wild Magic the dwarf and orc first name) now lists exactly the openings a name can be built from, the same list every time it opens, and choosing one always builds a name. It used to try one random build per opening, so an opening that could build was sometimes left out (a shield dwarf's list ran 1,297 or 1,298), and a long name it built could be thrown away as a roll would. A switch still builds its name with the same odds as a roll. With Wild Magic, the elf surname's Constructed tab also offers openings taken from published houses, as the dwarf tab does. The dwarf and orc tabs also open faster.
- With Wild Magic, drow and orc names no longer take pieces of hyphenated published names, which gave broken parts such as "Seld-s" or "Og-ra" (about 1 in 150 drow names). A hyphenated name is now left whole, as an apostrophe name already was. The dwarf name Crakådåh now gives Wild Magic pieces too (å counts as a vowel), and a capital vowel counts toward a name's syllables. Because the drow piece lists are shorter, many drow names Wild Magic rolls from the same dice differ from before.

## [4.4.1] - 2026-12-01

### Changed

- More Names, History and Saved Names no longer show their line under the header while the list is empty (and nothing is said there).
- A species filter's small box under Saved Names' bar now pops in when its filter is added and pops out when its X is pressed (no motion if your system asks for less). Its X is the same drawn X as the Remove and Close buttons, and the box brightens on hover like the other buttons.
- The Sort & filter button and the Wild Magic info button turn gold while what they open is showing, as the other on-state buttons do, instead of white. The species checkboxes are labeled "Filter" and give a small bounce when ticked (no motion if your system asks for less).
- The Wild Magic explanation slides open and shut like the Sort & filter bar (no motion if your system asks for less).
- The privacy notice and the part picker now pop in as they open, with the dimmed page behind them fading in (no motion if your system asks for less). Closing is still instant.

## [4.4.0] - 2026-12-01

### Added

- Saved Names can be sorted and filtered. Once you have two or more saved names, a Sort & filter button beside Copy All slides a darker bar down from the line under the Saved Names header (instantly if your system asks for less motion), with a sort choice (Newest first, Oldest first, A to Z, Z to A) and, when your saved names include more than one species, a checkbox for each species, so you can show one species or several. Each species you tick appears as a small removable box under the bar (press its × to remove it), and "Clear All" removes them all. The site remembers your sort choice for your next visit; the species ticked are forgotten when you leave. Copy All copies the names listed, in the order shown. Names saved by the older site, which has no date, come last when sorting by date.

### Changed

- The choices at the top of the name card (gender, species, lineage and Wild Magic, with its explanation when open) now sit on the same darker background as the Saved Names sort and filter bar and the privacy notice's cookie switch, ending at the line with the diamond, so the settings read apart from the name they make.
- Saved Names now lists your newest saved name first (it listed the oldest first).
- More Names, History and Saved Names each have a line under their header, separating it from the list, and a little more room above the header.
- Icon buttons now say what they do before you press them. Pointing at one with a mouse, or reaching it with the keyboard, raises its word just above it in antique brass, without moving the buttons beside it: Save (or Unsave once the name is saved), Copy, Copy all, Close on the privacy notice, and Copy, Save, Remove or Unsave on each listed name. The Wild Magic info button shows "How It Works" beside it. The words replace the small browser tooltips those buttons had. Touch screens are unchanged.
- "Copied", "Saved" and the other confirmations now rise above their button in gold, with the countdown line still running around its border, instead of widening it, so the buttons beside it no longer jump aside for a moment. A full Saved names' "Full" sits above the bookmark the same way.
- The two Copy all buttons (More names and Saved names) now say "Copy All" in words instead of showing a copy icon.
- Names in More Names, History and Saved Names sit a little further apart, so a button's word has room above it.
- Saved Names rows have the same bookmark as History and the name card, before the copy button, in place of the trash can. Unsaving a name there keeps it in its row, struck out, until you leave or refresh the page, and pressing its bookmark again saves it back in the same place (this replaces the Undo link). Unsaving from the name card, History or More Names now says to press the bookmark again to save it.
- More Names' Remove button shows an X instead of a trash can, and its word is red. The X is drawn larger, the same size as the Copy icon, here and on the privacy Close button.
- A removed or unsaved name stays easy to read: it is grayed out and struck through, without the blur and widened letters.
- A name removed from More Names now says under it "Will not be included in Copy All." (and still says when it is in Saved Names).
- The list titles read "More Names" and "Saved Names", and every message that names those lists matches.
- The "About Espruar.com" title lightens when you point at it, along with its arrow and underline.
- The page now says what sets it apart. The line under the title reads "Roll authentic Forgotten Realms names with unrivaled creative control and clearly cited sources.", and the description shown in search results and link previews is "Create authentic Forgotten Realms names with published naming conventions, clearly cited sources, and unrivaled creative control."
- A new "About Espruar.com" column lists what the site offers: lore-accurate names, sources you can verify, creative control and Wild Magic Mode, in antique brass, with the descriptions a shade darker than the titles. On screens at least 96rem (about 1536px) wide it sits open to the right of the framed generator; on narrower screens it sits under the name card, folded away until you open it.
- "Expanded Variety" is now called "Wild Magic" (its button, its info button and the lore text say "Wild Magic Mode"). Its explanation now reads "Wild Magic Mode expands the pool of name components by extracting them from published names and incorporating additional naming tables where available, all while preserving lore accuracy." Your saved setting is kept.
- "Sources and Canon" in Etymology & Realmslore is rewritten to say what Realmslore is, how the Forgotten Realms Wiki ranks sources, why names that come only from Ed Greenwood's independent works are labeled, and how setting-neutral books fit in.
- The footer links to the site's source code on GitHub again ("View source code", between Support on Ko-fi and the privacy notice), and the privacy link now reads "Privacy and cookies" so it is clearer what it opens.
- The Privacy and cookies dialog now shows your cookie choice as an "Allow analytics & diagnostics" switch instead of No and OK buttons, so it is clear whether analytics is on. The privacy text now says it does not collect directly identifying information (it was "anything that identifies you", but Google Analytics uses pseudonymous identifiers) and that allowing analytics helps us identify and fix problems. The Close button is now an X in the top right corner. The switch stays on screen when you change it, and answering on the cookie banner moves it too.

### Fixed

- A saved name that a newer version of the site saved in another open tab (for example, from a species added later) is no longer marked "Damaged" here. Its row now says it was saved in a newer version and that reloading the page shows it; copy and remove still work.
- Saying No to analytics now stops it at once in every open tab, not just the one you answered in. Answering in one tab also hides the cookie banner and moves the Privacy and cookies switch in your other open tabs. When the banner closes while one of its buttons has keyboard focus, focus now moves to the footer's Privacy and cookies link instead of the top of the page.
- With the page open in two tabs, rolling a name in one tab no longer erases names the other tab added to History, and clearing History in one tab no longer comes back when the other tab rolls. History now updates in every open tab as names are rolled or cleared, and keyboard focus stays on the same name (or moves to the History heading if the list was cleared).
- Opening a saved or recent name made with the old "any" elf lineage still shows it, but "any" is now grayed out in the lineage list and can no longer be used to roll more names: rolling (Roll Name or Roll 10 More) moves the list to sun and rolls from there.
- 68 names that come from adventures set in other D&D worlds, or from Dungeon's Scales of War adventure path, no longer appear as setting-neutral names: 41 dwarf names (among them Mudstone, Blunthammer, Brightshield, Danica, Drokan and Krystal from Greyhawk, Dark Sun and 4e Nentir Vale adventures, and Ragnum, Slystone and Steelgate from Scales of War) and 27 elf names (among them Korial, Summerwind, Trelib, Kelembra, Istra and Gilleabart from Greyhawk and Eberron material, and Caliandra and Gilgathorn from Scales of War). Silvervein and Kildrak stay, credited only to their other sources.
- A second sweep removes 30 more elf names and 28 more dwarf names that come only from other worlds' material: Dungeon and Dragon adventures and articles set in Greyhawk, Eberron, Ravenloft, Dark Sun, Dragonlance, the Known World and the Nentir Vale (among them Glanadyl, Druida, Dafta and Selsharra for elves, and Olek, Ulo, Ironbeard and Thorgrim for dwarves), and the drow of the Vault of the Drow (Derakhshan, Mindshard). Silvyr and Tormtor stay, credited only to their other sources.

## [4.3.3] - 2026-11-28

### Changed

- On screens 62rem (about 990px) wide and up, the title and the name card now sit inside a framed panel, with a faint map-contour pattern behind it on both sides that stays still while the page scrolls. The pattern and the frame are left out on phones and narrow windows, in print and in high-contrast mode. The cards are slightly lighter against the frame in the dark theme, and the light theme has a matching frame.

## [4.3.2] - 2026-11-26

### Changed

- A saved name from an outdated generator (saved as text only by an older version of the site) is now grayed out and says "Not compatible: saved from an outdated generator. Copy and remove still work." Clicking it says "Name not compatible. This name was built with an older version of the generator and cannot be loaded into the current one. You can still copy and remove it."

- The Roll Name button has its 3D lighting back: the top bevel is lighter and fades darker toward the right, the bottom bevel is dark, and the corners step between them, so the ruby is no longer washed out.

- The browser tab icon and the home-screen icon have some depth: the top two faces of the die are a little lighter and the bottom faces a little darker, so the die no longer looks flat.

## [4.3.1] - 2026-11-26

### Changed

- The browser tab icon and the home-screen icon are now the same deep ruby red as the site and the Roll Name button; they were still the old brick red and crimson.

- Shield dwarves and gold dwarves each have their own section on the Etymology & Realmslore page, saying how their names differ instead of describing them together: Dwarves Deep prints a northern list of names and clans for shield dwarves and a southern list for gold dwarves with no name in both, shield dwarves get one phrase, and gold dwarves up to two. Generated names are unchanged.

- The Surface Elves section on the Etymology & Realmslore page now names the books checked for wood, sun and moon elf naming (Elves of Evermeet, The Complete Book of Elves, Races of Faerûn), says none sets these lineages apart (The Complete Book of Elves describes one fashion for all elves), says the generator therefore uses one shared pool with a slight weight toward the published names of the chosen lineage, and says wood elves have fewer published names than sun or moon elves. Generated names are unchanged.

### Fixed

- A name saved by an older version of the site, as text only, is no longer marked "Damaged". Its row says "Saved on the old site: Cannot be rebuilt here. Copy and remove still work.", and clicking it says the same. "Damaged" now means only a name this site saved that has since become unreadable.

## [4.3.0] - 2026-11-26

### Added

- When Copy or Save says its word, the name it was about flashes gold for a moment (about half a second): the name on the card, or the name in the History, Roll 10 More or Saved names row whose button was pressed. Pressing again flashes it again. With reduced motion on the name turns gold briefly without fading.
- A countdown line on the buttons that briefly turn into a word ("Copied", "Saved", "Unsaved", "Copied all"): a stretch of the button's border lights up in the "Saved" amber and runs once round it, taking exactly as long as the word stays. With reduced motion on there is no line; the word stays as before. Icon buttons now brighten their border and icon on hover instead of filling, so the line stays readable.
- A note above Expanded Variety says why names repeat when the chosen lineage has few published names: "Wild dwarves have a small set of published names, so repeats are normal. Turn on Expanded Variety for more variety." It shows only when the published names of the chosen gender number fewer than 100, so today only for wild dwarves, and it hides once Expanded Variety is on.
- Dwarf names. Pick "dwarf" in the species picker, then a lineage: shield, gold, wild or duergar. A dwarf name is a published first name (dwarves reuse names) and its clan, with the book it comes from; Expanded Variety also builds new first names from the dwarven name tables in Races of Stone (Dragon #281's for duergar), each part with its meaning. No book gives a meaning for a dwarf's published first name, clan, or a component cut from one, so those show no caption rather than "Meaning unknown". About one name in ten carries a name phrase ("the Younger", "son of" or "daul of", "blood of", or "of" a dwarf hold or realm such as "of Gauntlgrym" or "of the Deep Realm"; duergar "Than"), and the + button adds or removes one; gold dwarf names may carry two. Wild dwarves have no clan, and the page says why. Dwarf names are female or male, and are written underneath in Dethek runes (a Pixel Sagas font by Neale Davidson). Etymology & Realmslore has a new Dwarves section.
- Every name in Roll 10 More and History now has its own copy button, like a saved name's: it copies the name with what it is ("Aelar (male elf · moon elf)") and says "Copied". The buttons are in the name card's order: bookmark, copy, then the bin. The small "published" and "Ed Greenwood" labels beside names in these lists are gone; the name card still shows them.
- Every name in Roll 10 More and History now has its own bookmark: press it to save that name, press it again to unsave it, and it says "Saved" or "Unsaved" for two seconds, as the name card's bookmark does. While Saved names is full the bookmarks are grayed and pressing one says why, in that list.
- Each name in Roll 10 More can be removed with its bin icon. It stays in its row, faded and struck through, with "Removed · Undo". Removing never unsaves: a saved name removed from the list says "Still in Saved names." Copy all leaves removed names out, and hides once every name is removed. A line under the heading says the list is cleared when you leave the page or change a setting.
- A "Copy all" button in Saved names and another beside Roll 10 More copy every name in the list at once, one per line, and say "Copied all". If the browser refuses, the lines are shown in a box that scrolls, selected and ready for Ctrl+C.
- Every copy button now copies a name with what it is in parentheses ("Aelar (male elf · moon elf)"): the name card's Copy, a saved name's copy icon, and both Copy all buttons. More names and History show that line under each name too, as Saved names does. A saved name from an older version of the site, with nothing known about it, copies as the bare name.
- Each saved name now has a smaller line under it saying what it is, in the picker's words and order: "female elf · sun elf", "male elf · drow", "unisex elf · any lineage". A name removed with its bin icon shows "Cleared when you leave or refresh this page." there instead. A saved name from the previous site or an older version shows only the parts that are known, or no line at all.

### Changed

- Behind the scenes, mutation testing now reruns every test that timed out or crashed with a much longer limit before it reports, so a slow test no longer counts as a caught change. The monthly run fails when any file gains a change no test noticed, and lists every such change.
- Behind the scenes, removed the last mutation-testing exemption comment, which excused no change.
- Behind the scenes, the dwarf lineages no longer carry a description line nothing read, and a test now checks which lineage each lineage word the sources print (mountain, hill, gray, albino and the rest) stands for.
- Behind the scenes, new tests check 27 naming rules that no test noticed breaking: among them a locked dwarf name part keeping the built name, split parts only with Expanded Variety, no triple letters, one name phrase in ten, elf joins that would pile up four vowels or make "yy", drow judging the second long word, and each species' and lineage's stored and reported values. Names are made exactly as before.
- Behind the scenes, the stylesheet is organized in cascade layers (theme, page basics, components, utilities), so a rule no longer depends on where it sits in the file, and each screen-size rule now sits with its component. Spacing, borders and positions follow the reading direction (start and end rather than left and right). The page looks exactly as before.
- Behind the scenes, the page's drawing code is split by job: the sources panel, the lists of names (More names, History, Saved names) and the page's messages each have their own file, a list's buttons share one click listener instead of one each, and passing states (a confirming button, a glinting name, the Roll Name button's flash) are marked with attributes rather than classes. The app's code is split the same way: saved names, More names and History have their own file, the app no longer touches the page directly (a lint rule now keeps it so), and each + / - button's analytics value and screen-reader words are written once. The page looks and works exactly as before.
- Behind the scenes, each elf lineage (sun, moon, wood, drow, and the retired "any") is now described in one place, and every elf lineage, drow included, has its own copy of the one elf generator built from its description, as dwarves do. Names are made exactly as before: the same choices give the same names, picker lists and changes, and names saved by 4.1.5 and 4.2.0 behave as they did (apart from the fix below).
- The monthly mutation testing job may now run for up to 6 hours instead of 90 minutes: with dwarves the run takes about four times as long.
- Behind the scenes, the elf, drow and dwarf generators now share one copy of each naming check: the spelling limits, how the name tables are read and which entries each gender may use, how parts are recorded, and the shares of a roll. Names are made exactly as before: the same choices give the same names, picker lists and changes.
- The page title, search description and link previews now say the site makes elf and dwarf names (they said elf and drow), and the README describes how dwarf names are built. The dwarf name list now starts downloading as soon as the page opens, alongside the elf list, instead of after the page's scripts have run, so the first name is ready sooner on slow connections.
- The picture shown when the site is shared (link previews on social sites and chats) is now a capture of the current page, with the lineage picker, a name with its part meanings, lock and + controls, the Espruar line and the Roll Name button. It had been a drawing of the first version of the page.
- Acquisitions Incorporated (5e) is no longer a source: it is a comedy book outside the Realms' own naming, so its names (16 elf and drow names such as Rothburntonberryville, and 27 dwarf names) are gone, and no word is cut from them. Six drow names that appeared twice, once with and once without an apostrophe (Druu'giir, Hun'ett, Prid'eesoth, Shi'nayne, Teh'Kinrellz, T'sarran), now appear once, in the apostrophe spelling, credited to every book that prints either form.
- Pressing Roll, Save, Copy or Roll 10 More while the name lists are still loading now says "Cannot complete that action. Please wait until the name lists load to roll, save, or copy a name." (it said "Not yet."). Once the name card has given up, it says "Cannot complete that action. Lists failed to load; please refresh to try again." instead, since waiting no longer helps.
- The Roll Name gem is a deep, true ruby red, dark at its heart and saturated at its edges, with softly shaded facets and faint light along the edges of its top; the four little studs on its bronze setting are gone. It stands slightly raised in its setting. On hover its glow spreads out from the middle until the whole stone glows, and fades away evenly when the pointer leaves. Pressing it flashes, the glow spills out round the setting, and the stone sinks into its setting, losing the shadow under it. Held down, it stays dark and pressed in; let go, even with the pointer dragged off, and it springs back up with its light back at once. A broad, soft shimmer passes over it every 4 seconds, waiting 4 seconds after a roll so it does not look like part of the press. The spacebar and the keyboard play the flash and the glow. Tapping on a phone no longer shows a gray flash, and double-clicking or long-pressing no longer selects "Roll Name". With reduced motion on there is only a softer flash.
- Delete buttons, error messages, a damaged saved name, the Beta badge and the keyboard focus ring use a deep red from the same family as the gem, in both the dark and light themes.
- Roll 10 More and the cookie buttons brighten their border and text when you point at them, like the icon buttons; they no longer fill with bronze.
- The cookie banner is shorter and plainer: "With your OK, cookies help us track usage and catch errors. Learn more", with No on the left and OK on the right (Tab reaches them in that order). On phones it no longer covers the footer's links: it stays at the bottom of the screen while you scroll but sits below the footer at the end of the page. The privacy notice says it doesn't collect anything that identifies you, instead of "personal information", since it records general location. The privacy notice also says that accepting helps ensure everything is working as intended. It now has the same No and OK buttons beside Close, and they stay: the one you chose fills, and the dialog closes a moment later. Opening Privacy from the footer shows your choice and lets you change it (choosing No stops sending at once). Behind the privacy notice and the name picker the page is now darker and slightly blurred, and a click outside either one closes it.
- Lineages are named without the species, followed by the word "lineage": "I want to make a female elf of sun lineage." Saved and copied names say the same: "Aelar (male elf · moon lineage)". The elf "any lineage" choice is gone, so every name has a lineage; sun, moon and wood still draw on every surface elf name, leaning to their own. Names saved with "any lineage" still show, with "any" in the picker until another lineage is chosen. The species picker no longer shows "more coming soon", and the pickers' arrows sit closer to their words.
- The "neutral" gender is now called "unisex" wherever it is shown: the picker ("I want to make a unisex elf name"), a saved name's line ("unisex elf · any lineage") and the README. It still means what it did: the name is built only from parts that both female and male names use. Generated names, older saved names and the analytics value are unchanged.
- Messages no longer appear in a notice at the bottom of the screen that hid after a few seconds (and sat under the cookie banner on phones). Each message now shows where it belongs, in an amber box (a heads-up) or a red one (something went wrong), and stays until the next action there: under the name card's buttons for the name card (a roll that no name fits, now with the locks nudged; a choice that isn't available; a name the browser wouldn't save or copy), under Roll 10 More for its list, and inside a saved name's own row for that name (damaged, or a removal, Undo or copy the browser refused). A refused copy shows the name selected, ready for Ctrl+C. Blocked site storage is explained inside Saved names and History. Screen readers hear every message through one live region.
- Removing a saved name, with its bin icon or by unsaving it with the bookmark, leaves the name in its row, faded and struck through, with "Unsaved · Undo" that has no timer and is not lost when another message appears; Undo puts it back in its place. Saved names now uses wider columns (two on a desktop, one on a phone) so a long name never wraps beside its buttons.
- When the name lists don't load, the name card no longer goes blank with a notice that disappears. It shows a loader (ruby drops orbiting a core) and "Loading the name lists…", then once "The name lists didn't load. Retrying…", and tries again by itself after 2, 5, 10 and 30 seconds, or as soon as the connection comes back. After the last try it explains the fix (Ctrl+F5) with a Reload link. Meanwhile Roll Name, Save, Copy and Roll 10 More are grayed and dashed and say "Not yet" when pressed; saved names and history stay listed and can be copied. A quick load shows no loader at all.
- Copy and Save now say what they did on the button itself: Copy turns into a check and "Copied", and the bookmark says "Saved" or "Unsaved" at every press, then each goes back after two seconds. A saved name's copy button does the same. On a narrow screen the word appears just under its button instead.
- Saved names now warns before it fills: from 90 the count turns amber and saving says how many spaces are left ("Saved · 3 left"); at 100 the count reads "100 of 100 · full" in red, and the bookmark of an unsaved name is grayed, dashed and says "Full". Pressing it explains that the list is full (unsave a name to make room), with a link to Saved names, instead of failing; the bookmark comes back as soon as a name is removed. Undoing a removal can no longer take the list past 100: the Undo stays and says the list is full.
- With every part of a name locked, Roll Name (or the spacebar) no longer silently shows the same name or adds a new part: it keeps the name and says "Every part is locked. Unlock a part to roll a new name." in the amber box, with the locks nudged. Roll 10 More says the same under its button.
- A roll that fails with nothing locked now says "Couldn't make a name. Try rolling again." instead of blaming locks that aren't there. If the name lists load but the first roll fails, Copy and Save say "No name yet. Press Roll Name to make one." rather than asking you to wait for the lists. A copy that the browser answers only after you have rolled again no longer reports on the new name, and a refused copy for a saved name that another tab has just unsaved no longer stops with an error.
- The new motion (the loader, the erased row, the restore glow, the lock nudge, the confirmations) switches off for people who ask their system for less motion.
- Clearing History now asks first (Clear becomes Cancel and Delete), and afterwards "History cleared · Undo" stays under the list until you leave the page; Undo puts the cleared names back after any viewed since.
- The comment check (`npm run check:comments`) no longer compares each file's comment lines with a recorded count (`comment-ceiling.json` is gone), so adding or deleting a comment no longer needs an unrelated edit. It still fails on a comment over two lines or one naming a ticket, the maintainer or a private file. It now treats "owner" as a reference to the maintainer only in "project owner" or "repository maintainer", not in ordinary technical wording. Tooling only; the page is unchanged.
- The comment check now also fails on a private rule or decision ID (such as "D14" or "Q7") in a comment, and `check:comments` reads the strings and test titles in `js/` and `tests/` for tickets and private IDs. The dwarf comments and test titles that cited them now cite the book and page only.
- The "new species" test is renamed to what it proves: adding a lineage through the registry and display path. A note in the test lists what a real second species still needs (its data file passing `check:data`, the species selector asserted, a backward-compatible meaning for the saved record's `generatorType`). Tests only; no visible change.
- The version stamper and the release check now share one definition of a local script import, so an unstamped side-effect `import "./x.js"` or literal `import("./x.js")` can no longer ship without its `?v=` stamp (the stamper added stamps only to `from` imports, and the check re-ran the stamper, so it could not notice). Release tooling only; no visible change.
- The generator tests no longer use a helper that accepted 150 or 600 attempts as "300". Each asserts only the specified failure (an error, or null) for an impossible choice; the exact limit of 300 stays guarded by the shared retry test. Tests only; no visible change.
- The data check (`npm run check:data`) now confirms that each generator finds every name table it needs exactly once in its share of the data, and names a missing or duplicate table (for example a file with no drow house table passed before and then failed to start). No visible change.
- A part's kind, not the wording of its label, now decides whether a locked part fits a prefix or suffix slot, and which drow table a picker slot lists. No visible change; saved names are unchanged.
- Behind the scenes, the drow generator no longer holds a path that draws a sex when a name is asked for in no style the page offers (the page always names one), and the two copies of the helper that guards a click handler are one. Names are made exactly as before. A new test reads 80 names rolled by the released 4.1.5 and 4.2.0 code (28 drow each) and checks that each still loads in History and Saved names, draws as it was saved, and has working pickers.

### Fixed

- "BETA" in its badge is centered top to bottom; it sat a little low.
- The keyboard focus ring round Roll Name now sits just outside its bronze setting, where it shows clearly; it was drawn on the bronze and hard to see.
- A name-shape change (the + and - buttons) that fails now says "That change isn't available for this name." and keeps the name, as the picker choices do, instead of "That didn't work, so we kept your last name."
- With the site open in two tabs, saving or unsaving a name in one tab no longer drops keyboard focus in the other. A focused button in Saved names, Roll 10 More or History stays focused when the lists redraw. If its row has gone (the other tab unsaved that name), focus moves to the Saved names heading, so Tab does not start again from the top of the page.
- Pressing the spacebar while the name picker or the privacy notice is open no longer rolls a new name behind it. Before, the name under the picker changed and was added to History, and picking a choice then edited the old name and replaced the new roll. The spacebar now does what it does in the dialog (scrolls the list, or presses the focused button).
- On an elf name saved by version 4.1.5 or earlier, the picker on a first-name part now lists the choices a roll could use (1,175 for the prefix and 168 for the suffix of one such name) and changes the name as asked. Before, it opened with no choices, so the click did nothing. The name loads and is drawn as before.
- On a drow name saved by version 4.1.5 or earlier, the picker on a first-name part now lists the choices a roll could use and changes the name as asked. Before, it opened with no choices and sent an error report (with consent).
- Screen readers now hear "a published name" (or "a name used by Ed Greenwood") after a dwarf name whose first name is a published one, which is every dwarf name unless Expanded Variety builds a new first name. Before, only an elf name built to match a published one said so.
- Choosing a dwarf prefix or suffix in the picker now follows the same joining rule as a roll: the picker lists only choices that can join with a letter Races of Stone allows and that sounds right next to its neighbors, and the joining letter already in the name stays while it still fits (before, about one shield dwarf edit in six made a join a roll would never make, such as Proxaz becoming Proxaff). Elf names are unchanged.
- In a duergar name, the parent after "Than" is a father, so it is never a name recorded as female; the picker lists only male names, unisex names and names with no recorded sex.
- A dwarf's parent may now share the dwarf's own first name (dwarves reuse names), whether rolled, locked or chosen in the picker. Before, a rolled phrase left the bearer's name out but the picker offered it.
- In Name Meanings and Sources, the "Published name" line of a built dwarf first name that is also published now shows the first name only ("Ulifarn"), not the words after it ("Ulifarn Than Droon", "Obrak Joterhun, son of Throdin,").
- A saved name whose cut-up word kept a count of the names it was cut from but lost the names themselves (only possible if the browser's stored data was edited or damaged) is now listed in red as damaged, like any other name that cannot be shown, instead of looking loadable and failing on every click.
- The "repeats are normal" note no longer has a live region of its own, so a screen reader no longer reads it over the new name. It is now said once, through the page's one announcer, when a lineage or gender choice brings it up.

- If the page's own script can't load or start (a stale cached copy, a blocked request, a network error part-way through), the name card no longer says "Loading the name lists" forever. After 10 seconds it says "The page didn't load.", explains the fix (Ctrl+F5) and offers Reload. When the script does start, even slowly, this never appears.
- An unexpected error while using the name card no longer leaves it half-updated. If drawing the card, building its + and - buttons, changing the name's shape or offering the other kind of surname fails, the card keeps your last name and its locks and says so under the buttons ("That didn't work, so we kept your last name."). If that name can't be drawn again either, it rolls a new one and says so; if nothing can be drawn, the card says it stopped working and offers Reload. The page now switches to a new name only once it has been drawn.
- The same protection now covers the buttons in Roll 10 More, History and Saved names: a name row's bookmark, copy, remove and Undo, and History's Clear, Cancel, Delete and Undo. An unexpected error there keeps your last name and says so under the name card's buttons, instead of leaving the page unchecked.
- A name file that downloads but is in an older version (a stale cached copy) is now retried once, bypassing the cache, like a failed download. Before, it went straight to the "refresh with Ctrl+F5" notice with no name shown. If the retried copy is also wrong, the notice appears as before. The release's live-site check now also compares the served name data with the release file, so a current page over old data no longer passes.
- A component cut from more than five published names no longer shows its five names and their books as if they were all of them. The breakdown now says, for example, "cut from 18 names in 24 books; examples: ...", lists the books of the examples as "in the examples", and words the button to open the rest as examples. Names saved by earlier versions show the examples label without totals.
- The drow house list, under Published, now shows the book each house comes from (it showed nothing). A source that is Ed Greenwood's own book, such as The Border Kingdoms, now says "Ed Greenwood's own".
- With the site open in two tabs or windows, saving, removing or undoing a name in one no longer erases names saved in the other, or brings back a name removed there. Each tab's saved list also updates when the other changes it.
- Removing a saved name no longer says "Removed" with an Undo when the browser refused the change (storage full or turned off). The name stays in the list, the count stays, the error message stays, and focus stays on the Remove button so you can try again.

- Choosing a name from the Roll 10 More list now sets the lineage and gender controls to match that name and clears the locks of the name it replaces, as History and Saved names already did. Before, the next roll and the structure buttons used the settings of the name loaded earlier.

- A damaged saved or history record no longer stops the page from starting or a name from loading. Each record is checked on its own: a damaged history entry is skipped and the rest load; a damaged saved name stays in the list in red, and clicking it says it is damaged and can still be copied or removed.

- A name saved by 4.1.5 with a space just before the family name (every two-word elf name it saved) no longer fails to draw when shown from Saved names or History: the page threw an error and left the previous name's words on screen. A stored name that would still draw an empty word, such as one ending in a space, is now treated as damaged like any other (listed in red, not loaded).

- Sources for English family names now credit only the published names that really have that word. For example, the "oak" in Shadowoak no longer credits Cloak & Dagger and Undermountain: Halaster's Lost Apprentice, whose Greencloak and Turncloak end in "cloak", not "oak". The same fix stops those names, and Elvish names such as Starym, from steering which words each lineage favors.
- A drow name published with an apostrophe and also without one is now credited to the book that prints the spelling shown. Shi'nayne credits Lair Assault: Spiderkiller (4e) and Shinayne credits The Drow of the Underdark (2e); the same holds for L'rac / Lrac and Prid'eesoth / Prideesoth.
- Drow names built from the tables no longer include a common drow word that was written with an apostrophe in the glossary. The check now ignores apostrophes on both sides, so "Quellar" is refused like "Qu'ellar" (nine glossary words were never matched). The README now says the rule about house names beginning with L covers houses the generator builds; the published houses keep their printed spellings.
- The component picker now lists every component that fits the slot with the rest of the name kept, including the one shown. Before, it could leave out a choice that needed a different joining letter (for Leeskawinda, "ah", which gives Ahskawinda) and, on a feminine drow name, the masculine form a roll may use (the "nar" of Greynitra Nullnar). A feminine drow slot now lists both forms of each table entry.
- Choosing a component in the picker now changes only that component, using the same joining letter the list was checked with; it no longer re-rolls the name behind the scenes. Choosing the one already shown does nothing.
- When two table entries share a spelling (the elf suffix "ro", Summer, and "ro", Walker), the picker marks only the one in the name as current, and choosing the other shows its own meaning.

## [4.2.0] - 2026-11-22

### Fixed

- Names that came only from fan products or community-written content (Dungeon Masters Guild titles, Convention-Created Content) are no longer offered as published names (111 names). Wizards' own Adventurers League adventures and the RPGA's Living campaigns still count.
- Ed Greenwood's own book The Border Kingdoms is now a source, credited to him as the Realms' creator, like his forum answers.
- Every book is now credited by its published name and edition only, such as "Sea of Fallen Stars (2e)" or "Dungeon #157". The name data no longer carries file names, scan or copy labels, or version tags, and copies of the same book are credited as one.
- Elvish family names that happen to contain an English word, such as Starym, Mistrivvin and Merlistar, are no longer treated as English names: they show "Meaning unknown", no longer count towards the share of English family names (16 names), and are no longer given as examples of an English word ("star" as in Starym). A name now counts as English only when the whole name is made of English words. The same rule lets Expanded Variety cut about 25 more Elvish first names into components, such as Chandra and Elistar, and treats a few English names it missed, such as Snowmane, as English. The misprinted family name Nightwhispher is now shown as Nightwhisper.
- Names from the scan that binds Forgotten Realms accessories FR1 to FR16 are now credited to the book each page comes from, such as Hall of Heroes (1e) or Old Empires (2e), instead of "Forgotten Realms FR1-FR16" (20 names).

### Changed

- The intro now says names are built from official and licensed Forgotten Realms material; authors' answers and general D&D books are credited in the lore section. Search and link previews mention Realmslore and general D&D books.
- The intro line sits evenly between the title and the name card.
- The name breakdown now credits every book each part comes from, on a smaller line under that part: up to two books in full, otherwise the first and "and N more", which opens the rest. Books are listed by a fixed rule: official books before Ed Greenwood's own forum answers and books, then the source that gives the most names.
- A component cut from published names now says so ("cut from Aeril, Aquaril and 3 more names"), and the separate "Tables" row is gone: each table component credits its own books, also on names saved by earlier versions. The elf tables are credited to Races of the Wild (3.5e) and Dragon #251, and the drow tables to Dragon #267; magazines are named by issue.
- Each table meaning now sits over its own component, and a family name made of two English words shows them over the name, such as _evening-bow_.
- A family name made of two English words now gets a row per word in the breakdown, naming the published family names that word appears in and their books ("bow" as in Crystalbow, Slenderbow and Strongbow).
- Drow house components are labeled "House name prefix" and "House name suffix", like the elf family name rows.
- A joining letter's row credits its rule on the source line ("rule from Dragon #251"), like the other rows.
- Ed Greenwood's forum answers are credited as "Forum answer by Ed Greenwood (Realms creator)", also on names saved by earlier versions.
- A component cut from a published name, on a neutral name, now cites the first five names it comes from in alphabetical order.
- Many more published elf and drow names, from a full read of the source books (the name lists are roughly three times larger), each checked against the book's setting rules. Names that were misread from scans have been corrected or removed; plurals, index entries and names from other worlds (Greyhawk, Dark Sun, Eberron) or from Shakespeare are out; half-elves and the 1991-93 TSR trading cards are left out for now.
- A name printed in several styles (capitals, curly or straight apostrophes, accents) is now shown once, in the form most books print. Where books print a name both with and without an apostrophe, such as Druu'giir and Druugiir, both are kept.
- The lore section is now "Etymology & Realmslore". A new first note, "Sources and Canon", explains how the Forgotten Realms Wiki ranks sources, where Ed Greenwood's own word stands, and why names from his forum answers and his own books are labeled. "Elves of the Realms" is now "Elves (Tel’Quessir)".

### Maintenance

- Code comments are cut to the short reasons and rules someone changing the code needs (about 1,000 lines down to about 730), and a new check fails the build if a comment runs over two lines (except documentation of a public interface), names a ticket or the maintainer, or a file's comment count grows. The page works exactly as before.
- The name data file is about half the download it was: the openings and endings Expanded Variety cuts from published names are now worked out by the page when it loads instead of being shipped in the file. Names are built exactly as before.
- The name data check now also fails if a data file mentions a folder on the computer that builds it.
- Every elf lineage, drow included, now comes from one name data file, with each book listed once and every book a name appears in kept. The lineage list, its labels and each lineage's script come from one description in the code, so the page itself has no drow-specific code. Names saved or in the history from earlier versions still load.
- The elf and drow name generators and the name display were tidied inside, with names built exactly as before: shared helpers replace copied code, and each part of the display is drawn by its own function.
- The tests now notice any change to which names each lineage builds from, how the books' lineage words map to the lineages, and the order sources are credited in.

## [4.1.5] - 2026-10-31

### Fixed

- With Expanded Variety on, a drow name ending in an accented vowel (such as -rené or -lué) is now counted with the right number of syllables, so long female names are no more common than the long-name rule intends.

### Changed

- The page now asks for all of its scripts up front, so it can finish loading sooner.
- The "Privacy" and "Learn more" links are now buttons (they open the privacy notice). They look the same, and assistive technology announces them as buttons.

### Maintenance

- The code checks now enforce which parts of the code may depend on which, and validate the name data files on every run.
- Elf and drow name generators are now chosen in one place, which keeps adding another species simpler.
- Fewer parts of the code are excluded from mutation testing, and a check stops new exclusions creeping in.
- The stylesheet, release tooling and tests were tidied: repeated rules shared, unused code removed, and tests no longer reach into private code.

## [4.1.4] - 2026-10-30

### Fixed

- With Expanded Variety on, an elf name made only of components from published names no longer credits the Races of the Wild name tables in its breakdown, since none of its parts or meanings came from them.

## [4.1.3] - 2026-10-27

### Added

- Every component picker now says that only components that follow the naming rules and work with your locked components are shown, so a short list no longer looks like missing data.

### Fixed

- Rolling with a locked part no longer makes long (four-syllable) names more common than a roll with nothing locked, for elves and drow.
- The surname picker's title now matches the list shown: "Choose the family name" (or "house") on the Published tab, and "Choose the family name prefix" (or "house prefix") on the Constructed tab, instead of staying on the prefix wording.
- The Lore Gem (Selu’kiira) note now cites the correct page of Cormanthyr: Empire of the Elves (p. 153; it said p. 152).

### Maintenance

- The weekly Lighthouse check of espruar.com now fails on any drop in the accessibility score, which is 100 today; it allowed a drop to 90 before.
- Added automated checks over many repeatable rolls that every elf and drow name matches its parts, that locks hold, and that a + / − button is shown exactly when it works.
- The live-site check after a deploy now retries while the previous deployment is still being served, and a re-run of the deploy no longer fails on a duplicate artifact name.

## [4.1.2] - 2026-10-23

### Maintenance

- The test pipeline now checks for unused code and dependencies with Knip, alongside the existing duplication check.
- Added regression coverage to keep older saved names intact when saving another name.
- CI now uses the same complete check command available locally, enforces coverage floors, lints release tooling, and
  cancels superseded test runs instead of letting them hang or consume runner time.
- Page-flow tests now use repeatable random input, so the same behavior is exercised on every run.
- Standardized the generator's internal method names and structure-control identifiers for a more consistent API.

## [4.1.1] - 2026-10-23

### Fixed

- A surname built with a joining letter (such as Kerelar) now shows as one word. It was drawn as two, with two + buttons.
- Showing a name again from the history or your saved names no longer carries over the locks from the name on screen.
- The Privacy link works even when your browser blocks site storage.
- Saved names and history from older versions, or damaged in storage, no longer break the lists; anything that cannot be shown again is still listed.
- Drow components taken from published names (Expanded Variety) now show the books those names come from, as elf ones do.
- The Published and Constructed switch in the surname picker is now a pair of toggle buttons, so screen readers announce which list is shown and the keyboard works as expected.

### Changed

- Error reports sent to Google Analytics (only with your consent) now say only where an error happened and its type, never its message.

### Maintenance

- Development tools updated (ESLint 10, Vitest 5, jsdom 30, Prettier 3.9) and unused ones removed (pa11y, markdownlint, husky, lint-staged); `npm audit` now reports no vulnerabilities. None of these ship to visitors.
- The test pipeline runs on Node 24, fails on high or critical dependency advisories instead of ignoring them, and pins each GitHub Action to an exact commit.
- Dependabot opens one grouped update a week for npm packages and one for GitHub Actions, skipping releases less than a week old.
- A weekly Lighthouse check of espruar.com fails if the accessibility score drops below 90.
- The version script also updates `package-lock.json` and turns the changelog's [Unreleased] entry into the release; one current release guide (`.github/RELEASING.md`) replaces three outdated setup guides.
- The site is published from the approved website files only, through GitHub Pages' own deployment, and each deploy checks that every other repository file (package.json, tests, scripts) returns 404 on espruar.com.

## [4.1.0] - 2026-10-22

### Added

- Change a name's structure without rolling, for elves and drow. A small **+** or **-** beside the first name adds or removes its last suffix, another beside the surname does the same for a surname built from the tables (elves), and a dashed **+** between the names adds a compound name (a second given name), with a **-** to remove it. A button shows only when the changed name can be built with every part you have kept, and a locked part is never moved or removed.
- Surnames (and drow houses) now open with **Published** and **Constructed** tabs. Choose a published family name or house by name, or build one from a prefix you choose, without rolling and hoping.
- Two usage events, `name_structure_changed` and `surname_kind_changed` (see ANALYTICS.md).

### Changed

- Rolling with a locked component can now change the shape of the name (for example from a two-part to a three-part given name) as long as the locked component still fits. Before, a lock kept the shape fixed.
- Choosing a component in the part picker no longer adds an entry to the history; only rolling does.
- On desktop the site title is larger and as wide as the card, with the Beta badge beside it in capitals, and the intro text is wider.

## [4.0.7] - 2026-10-22

### Fixed

- With Expanded Variety on, a name could use letters that a name table already has, but without that entry's meaning, and the part picker listed the same letters twice (for example "nis", once as "Dawn" and once with no meaning). Those entries are now left out of the published-name components, for elves and drow.
- The "Name meanings and sources" heading no longer flickers to a different wording while rolling; it always reads the same.

### Changed

- On desktop the page is wider, and the name shrinks to fit its card, so a long last name no longer wraps and shifts the page. On narrow screens, such as phones, the last name always goes on its own line.
- More space between Roll Name and the "Written in" line.
- The lore section is now "Etymology & Lore". Elves of the Realms holds the notes that apply to all elves, with Surface elves, Drow, Espruar and a new "The Lore Gem (Selu’kiira)" note nested under it.

## [4.0.6] - 2026-10-22

### Fixed

- Version stamps (`?v=4.0.6`) are now in the site's own files, so they reach visitors. In 4.0.5 they were added only to a build folder the site isn't served from, so cached old files could still be mixed with new ones. The release check now fails if any stamp is missing or doesn't match the package version, and the version script writes them on each bump.
- The version script no longer puts the new changelog entry above the changelog's intro text.

### Added

- A notice when the browser is blocking site storage, so people know saved names, history and settings won't be kept.

### Changed

- The analytics banner goes back to its plain, descriptive names (cookie-banner), per the project's naming conventions. Brave and Firefox may still hide it with their own content blocking; nothing on the site depends on it.

## [4.0.5] - 2026-10-22

### Changed

- The page starts downloading its scripts and name lists straight away, so it loads faster on a first visit.
- Release builds add a version to every script, stylesheet and data link, so a browser with an older cached copy no longer mixes old and new files.
- If the name lists fail to load, the page retries once without the browser cache, and the error message now says to press Ctrl+F5 and has a Reload button.
- The Lato font is now hosted with the site instead of loaded from Google Fonts, which removes a delay before the page draws (notably in Firefox) and a request to a third party.
- The analytics banner is renamed so Brave and Firefox content blocking no longer hides it.

## [4.0.4] - 2026-10-22

### Fixed

- Elf names no longer join components into a doubled "y" (as in "Ri'cyythess"), which no published elf name has.

## [4.0.3] - 2026-10-22

### Added

- A preview image and title for links shared on Reddit, Discord, Facebook and X.
- A home-screen icon for phones, and search-engine files (robots.txt and a sitemap).

### Changed

- A clearer search description of what the generator does.
- The Roll Name gem is now cut like a cushion stone: a flat face ringed by bevelled facets.

## [4.0.2] - 2026-10-22

### Changed

- Links are now antique bronze to match the rest of the page.
- The site title is larger on phones.

## [4.0.1] - 2026-10-21

### Changed

- Roll Name is now a selu'kiira, the elven lore gem: a sheen of light passes over it while idle, and on hover it glows
  with motes of light rising off the stone.
- Elvish family names and drow houses with no published meaning now say "Meaning unknown".
- The footer is set apart as its own band, and links are easier to read in both light and dark mode.

## [4.0.0] - 2026-10-21

A ground-up rebuild of the generator, focused on elves and drow and grounded in the naming systems published for them.

### Added

- Surface-elf names built from the elven name tables in _Races of the Wild_ (first published in _Dragon_ #251), with
  the meaning of every component shown above each word.
- Family names from published Forgotten Realms families, including the translations the _Player's Handbook_ gives,
  plus new family names built from the same tables.
- Drow names from the _Dragon_ #267 tables with their published meanings, published Forgotten Realms houses, and the
  drow naming taboos from _The Drow of the Underdark_.
- A neutral option alongside female and male.
- Choose any component of a name from every option that fits, or lock it while the rest changes.
- Expanded Variety: mix in components taken from published Forgotten Realms names.
- Name meanings and sources for every name, Roll 10 More, history kept in your browser, saved names with Undo, and
  each name shown in the Espruar alphabet.
- A new look: one charcoal and red theme with a parchment light mode, Pixel Sagas fonts and a d20 site icon.

### Changed

- Dwarves, gnomes, halflings and orcs are not available in this version. Each is being reviewed against published
  sources before it returns; not every one is guaranteed to come back.
- Analytics (only with consent) now records which features are used, never the names themselves.

### Removed

- Name complexity and syllable controls, and per-species themes.

## [3.3.0] - 2025-12-12

### Added

- **History Section**: Added a new "History (Last 10 Names)" accordion section that displays the last 10 generated names, allowing users to click on any name to restore it as the current generated name
- **Spacebar Keybind**: Added spacebar keyboard shortcut to generate a new name (works when not focused on form inputs)
- **Desktop Helper Text**: Added "Click or Press Spacebar" helper text under the Generate Name button on desktop (hidden on mobile)

### Changed

- **Gnome Name Randomization**: Enhanced anti-repeat logic for Gnomish name generation to prevent immediate repetition of personal names, clan names, and nicknames
- **Mobile Name Display**: Fixed name overflow on mobile devices - names now wrap properly instead of running off the screen
- **Mobile UI**: Hidden title sword icons on mobile devices for cleaner mobile experience

### Fixed

- **Mobile Overflow**: Fixed issue where long names would overflow horizontally on mobile devices
- **Gnome Repetition**: Addressed repetition issues in Gnome name generation with improved anti-repeat tracking

## [3.2.2] - 2025-12-12

### Fixed

- **High Elf Name Generation**: Fixed issue where Drow-tagged components (including famous characters like Drizzt and Jarlaxle) were appearing in High Elf, Sun Elf, Moon Elf, and Wood Elf names
- **Famous Character Names**: Famous character names (like Drizzt, Jarlaxle) are now used as complete names when selected in simple mode, preventing awkward combinations
- **Famous Name Frequency**: Reduced frequency of famous character names appearing for non-Drow Elven subraces (95% bias against selection)

## [3.2.1] - 2025-12-12

### Fixed

- Version number correction in index.html

## [3.2.0] - 2025-12-12 - "The Name Generator Level-Update"

### Added

- **Massive Component Expansion**: Added 531 new components across all generators (+133% overall)
    - **Elven Components**: Added 65 new components including Drow houses (Do'Urden, Baenre, Agrach Dyrr), famous character names (Drizzt, Jarlaxle, Coran, etc.), and expanded Drow-specific components
    - **Dwarven Names**: Added famous Dwarf characters (Bruenor, Pwent, Gundren, etc.) from BG2, BG3, and Salvatore novels; expanded clan names
    - **Gnomish Names**: Added 57 personal names from Volo's Guide & Mordenkainen's Tome; expanded clan names from 5 to 33 (+560%); expanded nicknames from 5 to 49 (+880%)
    - **Halfling Names**: Added 58 personal names from Mordenkainen's Tome; expanded family names from 10 to 63 (+530%); expanded nicknames from 10 to 65 (+550%)
    - **Orc Names**: Added 24 personal names from Volo's Guide; added 12 clan names; expanded epithets from 30 to 82 (+173%)

- **Pattern-Based Naming Systems**: Implemented pattern-based name generation for Gnomes, Halflings, and Orcs
    - All pattern-based names clearly marked with "(pattern-based)" in meanings
    - Official sources properly attributed
    - Follows official D&D naming conventions

- **Drow Generation Improvements**: Major formula enhancements
    - Root repetition prevention (max 2 occurrences per name)
    - Adjusted component selection weighting for Drow-specific components
    - Neutral fallback for Drow selection
    - Adaptive minimum syllables (4-6 for Drow females)
    - Simple-mode guard (prevents prefix.root === suffix.root)
    - Famous component guard (prevents too many famous+famous combinations)
    - Lore accuracy: Prevented Drow from using Moon Elf components

### Changed

- **Component Quality**: All pattern-based names now clearly marked; official sources properly attributed
- **Source String Formatting**: Removed .md extensions, combined duplicate sources, improved readability
- **Display Improvements**: Fixed double parentheses in component breakdowns
- **Name Generation Logic**:
    - Gnome clan names now use single components (not combined) to prevent overly long names
    - Halfling/Gnome personal names prevent combining two complete names
    - Proper capitalization for clan/family names

### Fixed

- **Long Name Issue**: Prevented combining complete names (e.g., "Qualnusderukoskai" → "Qualnus" or "Derukoskai")
- **Double Parentheses**: Fixed breakdown display showing "(pattern-based)" instead of "((pattern-based))"
- **Source Deduplication**: Fixed duplicate source strings in generated name meanings
- **Clan Name Capitalization**: Fixed lowercase clan names (e.g., "crystalwhistle" → "Crystalwhistle")

### Updated

- Test suite for all generator improvements
- Documentation with comprehensive improvement metrics
- All JSON data files cleaned and structured appropriately

## [3.1.5] - 2025-12-07

### Patch

- Consolidated desktop tabs into a single stack, fixed their anchor to the container, and adjusted z-index to sit behind content; narrowed secondary tabs while keeping left alignment.
- Tweaked desktop tab offset for precise alignment and consistent small-tab borders (including Mail).
- Mobile “More” menu now overlays above the nav bar instead of pushing it upward.
- Prevented ALFA badge flicker by keeping it in-DOM with visibility toggling.

## [3.1.3] - 2025-12-07

### Patch

- Added contact “Mail” tab and modal with mailto and zero-backend note.
- Clarified ALFA/BETA tooltips, help cursors, and favorites icon/label alignment.
- Updated disclaimer and MIT license popover styling/copyright language.
- Fixed Gnomish component breakdown so personal/nickname/clan render separately.
- Softened popover backgrounds and refined small-tab styling.

## [3.1.0] - 2025-12-07

### Added

- **Gnomish (Gnim) Generator (ALFA)**: Personal + clan + optional nickname; rock/forest/deep subraces; copper/green theme and icons.
- **Halfling (Hin) Generator (ALFA)**: Personal + family + optional nickname; Lightfoot/Strongheart, Stout, Ghostwise; dagger theme.
- **Orc Generator (ALFA)**: Personal + epithet (no surname); Mountain/Gray/Half-Orc/Orog flavoring; vibrant orc-green theme.
- **Data & Loaders**: Gnomish, Halfling, Orc JSON pools and loaders (`loadGnomishGeneratorData`, `loadHalflingGeneratorData`, `loadOrcGeneratorData`).
- **Tests**: Unit coverage for all three new generators; integration updates to load and switch Gnomish/Halfling/Orc tabs.

### Changed

- **UI/UX**: Mobile bottom nav is full-width with “More” overflow; Orc controls simplified (shared pool); Orcish kindred lore refreshed with examples.
- **Favorites & Badges**: Filters/icons for Gnomish, Halfling, Orc; badges show ALFA for new species.
- **Metadata**: Descriptions now highlight Espruar depth and multi-species support.

### Fixed

- Mobile nav height/position regressions after adding new tabs.

## [3.0.2] - 2025-12-04

### Changed

- **Updated Dwarven Clan Name Algorithm** - Clan names can now mix English words and Dethek components (e.g., "Stonegrim", "Bronguard", "Hammerdel")
- **Added Potential Combination Numbers** - Updated dropdown labels to show combination counts:
    - Elven Complexity: Auto (Over 5M), Simple (Over 260K), Complex (Over 10B)
    - Dwarven Name Type: Full Name (Over 29M), First Name (Almost 3k), Clan Name (Almost 10k)

## [3.0.1] - 2025-12-04

### Fixed

- **Meta Tags for Social Sharing** - Updated Open Graph and Twitter Card meta tags to include Dwarven generator
- **SEO Metadata** - All meta descriptions now mention both Elven and Dwarven naming systems

### Added

- **Domain-Based Defaults** - dethek.com (or dethek subdomain) automatically defaults to Dwarven tab
- **URL Parameter Support** - `?generator=dwarven` or `?tab=dwarven` to force generator type

## [3.0.0] - 2025-12-04 - "Dwarf Update"

### Added

- **Dwarven Name Generator (Beta)** - Complete Dethek naming system implementation
    - Support for Gold Dwarves, Shield Dwarves, and Duergar subraces
    - First name, clan name, and full name generation
    - Gender-specific name generation (Male/Female/Neutral)
    - Dwarven phonetic rules with consonant cluster smoothing
- **Unified Generator Architecture** - Single codebase managing both Elven and Dwarven generators
- **Tab System** - Seamless switching between generators
    - Desktop: Vertical tabs on right side of container
    - Mobile: iOS-style floating bottom navigation bar
- **Enhanced Favorites System**
    - Generator type badges (⚔️ Elven / ⚒️ Dwarven) for visual identification
    - Filter buttons (All / Elven / Dwarven) for easy navigation
    - Unified storage supporting both generator types
    - Automatic migration from legacy separate storage
- **Dwarven Educational Content** - Complete lore section with 4 accordions:
    - Dwarven Races of Faerûn (including obscure subraces)
    - Understanding Dwarven Names
    - Dwarven Pronunciation Guide
    - A Brief History of the Khazad (with timeline)
- **External Link Indicators** - U+29C9 (⧉) icons on Ko-fi and GitHub tabs
- **Test Logging System** - Automatic tracking of test updates and runs
- **Remember Last Generator** - LocalStorage preference for default tab
- **Domain-Based Defaults** - dethek.com automatically defaults to Dwarven tab
- **URL Parameter Support** - `?generator=dwarven` or `?tab=dwarven` to force generator type

### Changed

- **Site Renamed** - "Elven Name Generator" → "Faerûn Name Generator"
- **Theme Simplification** - Removed Sun Elf, Wood Elf, and Drow themes
    - Single Moon Elf theme for Elven generator
    - Dedicated Dwarven theme (gold/steel palette)
- **Educational Content Reorganization**
    - "Elven Races of Faerûn" moved to first position
    - Elven history section restructured to match Dwarven format
    - Both histories now include detailed timelines
- **Mobile Responsive Design** - Complete overhaul
    - Fixed bottom navigation bar (iOS-style)
    - Proper tab spacing and alignment
    - Beta badge repositioned for mobile
    - Generate button margins adjusted
- **Accessibility Improvements**
    - Comprehensive ARIA attributes throughout
    - Filter buttons with `aria-pressed` states
    - Accordion `aria-controls` linking
    - Tab icons marked as decorative
    - External links indicate "Opens in new window"
- **Dwarven Phonetic Rules** - Prevents unpronounceable consonant clusters
    - Triple consonant reduction (e.g., "Auddd" → "Audd")
    - Harsh cluster smoothing (preserves valid "unn" patterns)
- **Footer Links** - Ko-fi and GitHub tabs added to navigation

### Fixed

- Tab positioning and z-index issues
- Active tab visual states on mobile
- Dwarven settings showing Elven controls
- Generate button icon updates for Dwarven subraces
- Favorites filter functionality
- Toast notification positioning (moved up after theme button removal)

### Updated

- Test suite for unified architecture
- FavoritesManager tests for generator type tagging
- Accessibility tests for new ARIA attributes
- Documentation and copy throughout site

## [2.7.3] - 2025-12-03

### Added

- Accessibility tests for ARIA attributes and screen reader support
- Hover effect on generator accordions (brightens/darkens background based on theme)

### Changed

- Improved TTS phonetic pronunciation for multiple names (Queesastra, Ah-rahn-ee-ehl, Ayl-ih-rah-dorr, Tanenfelle, Corastra, Zhaunanidorei, Valastra, Myreathala, Vaelellathir, Anariel, Alador, Menalathar, Quessamith, Liatana)
- Sun Elf theme accordion hover effect now darkens instead of brightens (better contrast on light background)

## [2.7.2] - 2025-12-03

### Changed

- Various minor updates and fixes

## [2.0.0] - 2025-01-XX

### Added

- Complete refactor with modular ES6 architecture
- Wood Elf support
- Drow support (Beta)
- Complex Mode implementation (3+ component names)
- Light/Dark theme system
- Phonetic pronunciation display
- Favorites system with localStorage
- Testing framework (Vitest)
- Automated versioning system

### Changed

- Migrated from single-file to modular architecture
- Improved code organization and maintainability
- Enhanced name generation algorithm

---

## Version Numbering Guide

- **Major (X.0.0)**: Complete refactors, major architectural changes
    - Example: v1 → v2 (complete refactor)
- **Minor (x.X.0)**: Major feature additions
    - Example: Adding phonetic voice reader, new subrace support
- **Patch (x.x.X)**: Bug fixes, minor enhancements, small updates
    - Example: UI tweaks, performance improvements, small fixes
