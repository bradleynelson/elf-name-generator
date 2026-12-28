# Usage analytics (GA4)

The site uses Google Analytics 4 through gtag.js (Measurement ID `G-8T9GFW6PVK`). All of it lives in
`js/analytics.js`; `js/app.js` calls `track(event, params)` at the points where a visitor does something.

## When anything is sent

- **Consent:** gtag.js loads only after the visitor presses Accept on the cookie banner (stored as
  `analytics_consent` in their browser). Before that, or after Decline, nothing is sent and nothing is queued.
- **Production only:** gtag.js loads only on `heraldsholdfast.com`. espruar.com, the old address, sends nothing. Local development, the dev
  repository and automated tests never send data to the property.
- **Debugging:** add `?analytics_debug` to the URL. On production, events are flagged for GA4 DebugView
  (`debug_mode`). Anywhere else, events are written to the browser console instead of being sent.
- **Failures:** if gtag.js is blocked or throws, the call is ignored; the generator keeps working.
- **Never sent:** generated names, any part of a name (prefixes, suffixes, family names), saved names, or anything a
  visitor types. Every parameter value is a fixed, lowercase value from the lists below.

Our own code sends no page views; Google's tag sends them (see "Google's automatic events").

## Google's automatic events

These appear in the reports beside ours, but Google's tag sends them; nothing in `js/` does.

| Event                       | Plain meaning                                                                                                                                                                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session_start`             | A visit began                                                                                                                                                                                                                                                    |
| `first_visit`               | Someone's first visit in that browser                                                                                                                                                                                                                            |
| `page_view`                 | The page was opened, or its address changed                                                                                                                                                                                                                      |
| `user_engagement`           | The page was on screen for a while                                                                                                                                                                                                                               |
| `scroll`                    | Someone reached the bottom of the page                                                                                                                                                                                                                           |
| `form_start`, `form_submit` | Until 2026-12-24 only: someone used the gender, species or lineage menu, or pressed Close in the component picker or the privacy dialog. "Form interactions" is off since then (Admin → Data streams → Enhanced measurement); our own events already cover these |

## Events

| Event                      | Sent when                                                                                                                                                                                                                                                                                          | Parameters (besides the common ones)                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `name_generated`           | The visitor rolls: Roll Name, the spacebar, or Roll 10 More. Not sent for the name shown on page load, or when a setting change shows a new name                                                                                                                                                   | `roll_type`, `name_count`, `trigger`                                                           |
| `name_copied`              | A copy to the clipboard succeeds (not just the click)                                                                                                                                                                                                                                              | `copy_source`                                                                                  |
| `name_saved`               | A bookmark adds a name to saved names: on the name card, or beside a name in Roll 10 More or History                                                                                                                                                                                               | `save_source`                                                                                  |
| `component_picker_opened`  | The visitor opens the options list for a component                                                                                                                                                                                                                                                 | `component_position`, `component_type`                                                         |
| `component_selected`       | The visitor picks an option and the new name is shown                                                                                                                                                                                                                                              | `component_position`, `component_type`, `component_origin`                                     |
| `component_lock_changed`   | The visitor locks or unlocks a component                                                                                                                                                                                                                                                           | `component_position`, `component_type`, `locked`                                               |
| `name_structure_changed`   | The visitor presses a + or - beside the first name, the compound name or the surname, or a dwarf name phrase's, before or after the clan, or an orc's second name, or a human's family name or Calishite parent's name                                                                             | `structure_control`, `structure_value`                                                         |
| `part_kind_changed`        | The visitor switches a part to another kind in its picker's tabs: a dwarf, human, orc or Tymanther dragonborn first name, an elf surname or a drow house (Published, Constructed), a dwarf name phrase's form, a shield dwarf's surname (Clan, Earthfast), an orc's second name (Surname, Epithet) | `component_position`, `part_kind`                                                              |
| `expanded_variety_changed` | The visitor turns Wild Magic on or off                                                                                                                                                                                                                                                             | `setting_value`                                                                                |
| `name_sources_opened`      | The visitor opens "Name Origins & Sources" (not on close)                                                                                                                                                                                                                                          | —                                                                                              |
| `lore_link_opened`         | The visitor presses the link at the end of "Name Origins & Sources" to the species' Etymology & Realmslore (not the Back to Top link there)                                                                                                                                                        | —                                                                                              |
| `name_setting_changed`     | The visitor changes gender or lineage                                                                                                                                                                                                                                                              | `setting_name`, `setting_value`                                                                |
| `species_changed`          | The visitor picks another species                                                                                                                                                                                                                                                                  | —                                                                                              |
| `exception`                | An error reaches the page (GA4's standard event)                                                                                                                                                                                                                                                   | `description` (area and error type, such as `generator_typeerror`; never the message), `fatal` |

`species_changed` is sent when the visitor picks another species in the picker (with the common parameters, so it
carries the new species and its first lineage).

### Common parameters (on every usage event)

| Parameter          | Values                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `species`          | `elf`, `dwarf`, `human`, `orc`, `dragonborn`                                                                                                                                                                                                                                                                                                                                                                                              |
| `generation_mode`  | `standard`, `expanded` (Wild Magic on; `standard` where it is switched off, as for dragonborn of Bahamut)                                                                                                                                                                                                                                                                                                                                 |
| `character_gender` | `unisex`, `female`, `male`                                                                                                                                                                                                                                                                                                                                                                                                                |
| `lineage`          | `any`, `sun_elf`, `moon_elf`, `wood_elf`, `drow`, `shield_dwarf`, `gold_dwarf`, `wild_dwarf`, `duergar`, `orc`, `tymanther`, `bahamut`, `faerunian`, `aglarondan`, `arkaiun`, `bedine`, `calishite`, `chondathan`, `chultan`, `damaran`, `deep_imaskari`, `durpari`, `ffolk`, `halruaan`, `illuskan`, `kozakuran`, `lantanese`, `mulan`, `netherese`, `rashemi`, `reghed`, `shaaran`, `shou`, `tashalan`, `turami`, `ulutiun`, `uthgardt` |

Settings are read when the event is sent, so a setting change carries the new value.

**Unisex was `neutral` up to 4.7.0**, in `character_gender` and in the `setting_value` of a gender change; it is `unisex`
from 4.7.1, live on 2026-12-26. A report that reaches back that far shows both: add them together.

### Event parameters

| Parameter            | Values                                                                                                                                        | Meaning                                                                                                                                                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roll_type`          | `single`, `list`                                                                                                                              | One name, or the Roll 10 More list                                                                                                                                                                                                              |
| `name_count`         | number                                                                                                                                        | Names produced by the roll (1, or up to 10 for a list)                                                                                                                                                                                          |
| `trigger`            | `button`, `spacebar`                                                                                                                          | How the roll was asked for                                                                                                                                                                                                                      |
| `copy_source`        | `current`, `saved`, `saved_all`, `list_all`, `list`, `history`                                                                                | The name card, a saved name, all saved names, all of Roll 10 More, or one name in Roll 10 More or History                                                                                                                                       |
| `save_source`        | `current`, `list`, `history`                                                                                                                  | The name card's bookmark, or one beside a name in Roll 10 More or History                                                                                                                                                                       |
| `component_position` | `first_name`, `family_name`, `name_phrase`                                                                                                    | Drow houses, dwarf and dragonborn clans and orc surnames count as `family_name`; a dwarf name phrase's qualifier or parent, an orc epithet and a Calishite's parent, are `name_phrase`                                                          |
| `component_type`     | `prefix`, `suffix`, `whole`, `joint`                                                                                                          | `whole` is a published name chosen whole; `joint` is a word that brings in a phrase ("mac"), which has only a lock                                                                                                                              |
| `component_origin`   | `table`, `split`, `published`, `common_words`, `derived`                                                                                      | Where the chosen option comes from; `derived` is a female orc name made from a published male one                                                                                                                                               |
| `structure_control`  | `first_name_length`, `surname_length`, `compound_name`, `name_phrase`, `name_phrase_before_clan`, `second_name`, `family_name`, `parent_name` | Which button was pressed; `name_phrase` is the dwarf phrase + / - after the clan (until 4.4.1, the only one, for either side)                                                                                                                   |
| `structure_value`    | `on`, `off`                                                                                                                                   | The change made: a suffix or compound name added is `on`, removed is `off`                                                                                                                                                                      |
| `part_kind`          | `published`, `constructed`; `parentage`, `blood`, `place`; `clan`, `parent_surname`; `surname`, `epithet`                                     | The kind switched to: a first name's or surname's, a dwarf name phrase's form, a shield dwarf's surname (a clan, or a parent's name after "mac"), or an orc second name's kind (until 4.4.1 sent as `surname_kind_changed` with `surname_kind`) |
| `locked`             | `on`, `off`                                                                                                                                   | The lock's new state                                                                                                                                                                                                                            |
| `setting_name`       | `gender`, `lineage`                                                                                                                           | Which setting changed                                                                                                                                                                                                                           |
| `setting_value`      | gender or lineage values above; `on` / `off` for Wild Magic                                                                                   | The new value                                                                                                                                                                                                                                   |

## GA4 setup (manual, in the GA4 admin)

GA4 shows a parameter in reports only once it is registered, and only from that day on. **After a release that sends
a new parameter, register it** (Admin → Custom definitions → Create custom dimension, scope **Event**) with an English
name and a description, and add it here. A new value of a registered parameter, such as a new species or lineage,
needs nothing.

| Parameter            | Name shown in GA4                                           | Registered |
| -------------------- | ----------------------------------------------------------- | ---------- |
| `species`            | Species                                                     | 2026-10-21 |
| `lineage`            | Lineage                                                     | 2026-10-21 |
| `character_gender`   | Character gender                                            | 2026-10-21 |
| `generation_mode`    | Wild Magic mode                                             | 2026-10-21 |
| `roll_type`          | Roll type                                                   | 2026-10-21 |
| `trigger`            | Rolled with                                                 | 2026-10-21 |
| `copy_source`        | Copied from                                                 | 2026-10-21 |
| `save_source`        | Saved from                                                  | 2026-12-24 |
| `component_position` | Component position                                          | 2026-10-21 |
| `component_type`     | Component type                                              | 2026-10-21 |
| `component_origin`   | Component origin                                            | 2026-10-21 |
| `locked`             | Lock on or off                                              | 2026-10-21 |
| `setting_name`       | Setting changed                                             | 2026-10-21 |
| `setting_value`      | Setting changed to                                          | 2026-10-21 |
| `structure_control`  | Plus or minus button                                        | 2026-10-23 |
| `structure_value`    | Part added or removed                                       | 2026-10-23 |
| `part_kind`          | Name part kind                                              | 2026-12-24 |
| `surname_kind`       | Old surname kind (not sent after 4.4.1)                     | 2026-10-23 |
| `description`        | description (not renamed: the weekly error report reads it) | 2026-11-22 |
| `name_count`         | Names rolled (a custom **metric**, unit Standard)           | 2026-10-21 |

- **Key event:** `name_copied` (since 2026-10-23); copying is the clearest sign a name was useful.
- **Verify:** open the production site with `?analytics_debug`, accept the cookie banner, and watch Admin → DebugView
  while rolling, copying, locking and picking. Each action should show exactly one event.

## Answering the reporting questions

**Which species are used:** Reports → Games reporting → Engagement → Events. Press the small **+** beside the "Event
name" heading, choose **Species**, then type `name_generated` in the table's search box. Choose **Lineage** for
lineages. `species_changed` counts only switches in the picker, so it misses everyone who stays on elves.

| Question                                  | How                                                                                                                                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Unique users who generate or copy      | Reports → Engagement → Events: Total users for `name_generated` and `name_copied`                                                                                                              |
| 2. Names per active user                  | Sum of `name_count` (custom metric) ÷ Active users; or Event count per user for `name_generated`                                                                                               |
| 3. Share who open pickers, select or lock | Total users for `component_picker_opened`, `component_selected`, `component_lock_changed` ÷ Active users                                                                                       |
| 4. Share who turn on Wild Magic           | Users with `expanded_variety_changed` where `setting_value` = `on`, ÷ Active users                                                                                                             |
| 5. Interest in sources and meanings       | Users and event count for `name_sources_opened`                                                                                                                                                |
| 6. Popular species, lineages, settings    | `name_generated`, as above, or any event broken down by `species`, `lineage`, `character_gender`, `generation_mode`                                                                            |
| 7. Do customizers copy more?              | Explore → Free form or Segment overlap: a user segment "did `component_selected` or `component_lock_changed`" against the rest, compared on users with `name_copied` (or event count per user) |

No custom user IDs are used; these all rely on GA4's own user and event counts.
