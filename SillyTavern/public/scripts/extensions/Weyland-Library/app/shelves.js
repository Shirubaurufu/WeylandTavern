// What the Weyland Library holds, and where each book sits.
//
// The Library never keeps its own copy of the lore. Every book is a World Info entry in the shipped "Weyland" lorebook,
// read live (index.js loads it), so a lore fix that reaches a player through post-install.js shows up here too.
// This file is only the CATALOGUE: which entries are books, which floor and shelf they sit on, a cover plate, and a few
// words of our own (a subtitle, the names other books link to). An entry that is not listed here is never shown.
// That is deliberate: the lorebook is written for the model and also holds commands, subbots, outfit codes and lore the
// cast must not know (Atrisuka, the Bloom). Curating by hand is the only way to be sure none of that reaches a reader.
//
// Books are matched by the entry's `comment` (its name in the World Info editor). uids are kept as a fallback because
// a renamed entry would otherwise silently drop off the shelf; tests check both against the shipped lorebook.
//
// Fields:
//   id        stable slug, used for reading progress and bookmarks (never change one, or players lose their stamps)
//   comment   World Info entry name; uid = its uid in default/content/worlds/Weyland.json
//   title / subtitle   what the spine and the cover say (subtitles are plain facts taken from the entry itself). A
//             trailing "(...)" gets its own spine line: "The Zhen (Eastern Draconids)" (spineLines in catalogue.js)
//   spine     (optional) the two spine lines by hand, when the automatic break would split a name ("Black Barrel" / "Bar")
//   wing / group       which floor and which shelf on it
//   plate     a background from data/default-user/backgrounds used as the cover painting (optional), or an assets/plates
//             picture. Tapping the cover opens the whole picture; `plateCaption` is its caption there.
//   frame     (drawn or portrait plates) a CSS object-position for the cover window, chosen by looking at the picture:
//             the cover is framed (picture above the title, not under it) and never cuts a face (Lucky, 2026-11-26:
//             "be deliberate about framing images"). Species pairs start at the top; Vampires opens on Summer's fangs.
//   aliases   names in OTHER books that should link here (the title always counts)
//   mature    adults-only biology; hidden until the reader turns on "Mature entries" in Settings
//   drop      extra regexes for model-only lines this entry needs cut (the generic rules live in lore.js)
//   spoil     regexes for lines folded behind "tap to reveal" (cast secrets the lorebook knows and players find in play)
//   redact    regexes for fragments shown as a black redaction bar (the words never reach the reader; Dushenki's surgery)
//   tear      regexes for lines cut out of the book and replaced by a "torn page" note; `tornTo` names the forbidden
//             book that holds the real story (Oribasa History's Atrisuka section, Lucky 2026-11-25: a big spoiler)
//   hideKeys  regexes for trigger words that must not show as index terms (they would spoil the torn page)
//   gallery   [file, caption] pairs: more backgrounds of the same place, shown between the sections of the book
//             (Lucky, 2026-11-25: "if we have multiple shots of a location... mix those images in with the reading")
//   own       the reading text comes from desk.js instead of the entry (the 18+ anatomy rewrites); the entry must
//             still exist, so a lorebook that drops it drops the book too
//   forbidden a Locked Case book: lore the cast must not know. Never on a floor, never in search or cross-references,
//             only readable once the reader's card unlocks the case (see FORBIDDEN_KEY)
//   warn      a content note shown at the top of the page, before any text (Lucky, 2026-12-03: "a trigger warning over
//             lorebooks that have graphic depictions"). Only for books that DESCRIBE it (Protogens' surgery, the
//             Dushenki's infant surgery, the Atrisuka's cannibalism, makohire anatomy's history of assault), not books
//             that only mention a war or a crime in passing; a note on every book would teach readers to skip it.
//   standalone  (with `own`) a book with NO lorebook entry at all: library-only reading the model should never be fed
//             (Mirror Weyland's Lost would fire on every "the lost..."; the world-shape overview is background for people,
//             not the model). `keys` gives its index-card terms. comment/uid are null. Added 2026-11-25.

export const WINGS = [
    {
        id: 'basics', floor: 'G', floorName: 'Ground floor', title: 'Weyland Basics', place: 'The Atrium Desk',
        blurb: 'Start here: how this world works, who lives in it, and the campus you are walking onto.',
        cloth: '#6c4226', foil: '#f2d598',
        groups: [
            { id: 'intro', title: 'The world & you' },
            { id: 'core', title: 'Core campus & city' },
        ],
    },
    {
        id: 'places', floor: '1', floorName: 'First floor', title: 'Places', place: 'Maps & Grounds',
        blurb: 'University buildings, Senaka Boulevard, late-night haunts, and the places people drive hours to reach.',
        cloth: '#2f4c3c', foil: '#d9b46a',
        groups: [
            { id: 'uni-halls', title: 'University halls & dining' },
            { id: 'uni-grounds', title: 'Labs, grounds & parking' },
            { id: 'town-food', title: 'Cafes & food' },
            { id: 'town-night', title: 'Nightlife & hangouts' },
            { id: 'town-streets', title: 'Streets & edges' },
            { id: 'beyond', title: 'Beyond Weyland' },
        ],
    },
    {
        id: 'peoples', floor: '2', floorName: 'Second floor', title: 'Peoples', place: 'Natural History',
        blurb: 'Every kind of demihuman you might share a lecture hall with, and a few you probably never will.',
        cloth: '#5b2024', foil: '#e2bf7a',
        groups: [
            { id: 'start', title: 'Start here' },
            // Ranked by rarity across all demihumans so aquans, draconids, etc. aren't cordoned off as non-demihumans
            // (Lucky, 2026-12-03). Keeps every shelf around 2-6 books instead of one crowded 12-book row.
            { id: 'common', title: 'Common' },
            { id: 'uncommon', title: 'Uncommon' },
            { id: 'rare', title: 'Rare' },
            { id: 'very-rare', title: 'Very Rare' },
            // One people made of several species, so they get a shelf together instead of being split up (Lucky, 2026-12-28).
            { id: 'kyonese', title: 'The Kyonese' },
            { id: 'traits', title: 'Traits' },
            { id: 'adult', title: 'Behind the desk', mature: true },
        ],
    },
    {
        id: 'cultures', floor: '3', floorName: 'Third floor', title: 'Cultures', place: 'Faith & Custom',
        blurb: 'What people believe, what they celebrate, and the magic that is mostly good for lighting candles.',
        cloth: '#22314f', foil: '#cfd6e6',
        groups: [
            { id: 'faith', title: 'Faith & the unseen' },
            { id: 'daily', title: 'Campus & daily life' },
            { id: 'traditions', title: 'Peoples & traditions' },
        ],
    },
    {
        id: 'histories', floor: '3', floorName: 'Third floor, northeast corner', title: 'Histories', place: 'The Deep Stacks',
        blurb: 'The oldest shelves in the building. Somebody up here reads them all night.',
        cloth: '#5a3d24', foil: '#e8cf9c',
        groups: [
            { id: 'history', title: 'How we got here' },
        ],
    },
];

export const BOOKS = [
    // ---- Places: university halls & dining
    { id: 'weyland-library', comment: 'Weyland University Library', uid: 263, wing: 'places', group: 'uni-halls', title: 'Weyland University Library', subtitle: 'Open all night, never goes dark', plate: 'library.avif', aliases: ['the library', 'Weyland University Library'],
        bind: { cloth: '#5c2b21', foil: '#f2d28b', style: 'ornate' },
        gallery: [['library nook.avif', 'A reading nook between the stacks'], ['assets/plates/library-nooks.avif']] },
    { id: 'sterling-hall', comment: 'Sterling Hall Dormitory', uid: 138, wing: 'places', group: 'uni-halls', also: [{ wing: 'basics', group: 'core' }], title: 'Sterling Hall', subtitle: 'The main dormitory', plate: 'Sterling_Hall_Outside_1.avif', aliases: ['Sterling Hall', 'Sterling'], drop: [/assume control of subbots/i],
        bind: { cloth: '#75382a', foil: '#f0d8a8', style: 'bands' },
        gallery: [
            ['Sterling_Hall_Outside_2.avif', 'Sterling Hall from the quad'], ['Sterling_Hall_Outside_3.avif', 'A courtyard'],
            ['Common_Room.avif', 'A common room'], ['Sterling_Hall_Inside_1.avif', 'A lounge on a stormy night'], ['Sterling_Hall_Inside_2.avif', 'A lounge by day'],
            ['Sterling_Hall_Inside_3.avif', 'A shared kitchen'], ['Sterling_Hall_Hallway_1.avif', 'A residence hallway'], ['Sterling_Hall_Hallway_2.avif', 'Another floor, same carpet'],
            ['Stairwell.avif', "One of Sterling's stairwells"], ['laundry.avif', 'A laundry room'], ['shared bathroom.avif', 'A shared bathroom'],
            ['dorms.avif', 'A standard double'], ['dorms 2.avif', 'An empty double'], ['dorms 3.avif', 'A double at night'],
            ['blake room 3.avif', "Blake's room"], ['belle room 2.avif', "Belle and Dash's room"], ['bianca room 3.avif', "Bianca's room"], ['briar room.avif', "Briar's room"],
            ['cairo room.avif', "Cairo's room"], ['indigo room 2.avif', "Indigo's room"], ['kai room.avif', "Kai and Kiera's room"], ['koshizu room.avif', "Koshizu's room"],
            ['lucy room 3.avif', "Lucy's room"], ['mika room.avif', "Mika's room"], ['nix room 4.avif', "Nix and Sunny's room"], ['summer room 3.avif', "Summer's room"],
            ['vera room 1.avif', "Vera's room"], ['willow room.avif', "Willow's room"],
        ] },
    { id: 'lecture-halls', comment: 'Lecture Halls', uid: 17, wing: 'places', group: 'uni-halls', title: 'Lecture Halls', plate: 'lecture hall.avif', aliases: ['Kennedy Lecture Halls', 'lecture halls'],
        bind: { cloth: '#2c4438', foil: '#e0c78d', style: 'band' },
        gallery: [['Lecture Hall 2.avif', 'A tiered lecture hall'], ['classroom.avif', 'A smaller classroom'], ['Art Class.avif', 'The art studio']] },
    { id: 'kyomi', comment: 'Kyomi Dining Hall', uid: 202, wing: 'places', group: 'uni-halls', title: 'Kyomi Dining Hall', subtitle: 'The main campus dining hub', plate: 'Kyomi.avif', aliases: ['Kyomi'],
        bind: { cloth: '#3c5944', foil: '#ead9ae', style: 'field' } },
    { id: 'brodlak', comment: 'Brodlak Dining Hall', uid: 203, wing: 'places', group: 'uni-halls', title: 'Brodlak Dining Hall', subtitle: 'Comfort food in an old residence hall', plate: 'Brodlak.avif', aliases: ['Brodlak'],
        bind: { cloth: '#7d4528', foil: '#f0cf99', style: 'ribs' } },

    // ---- Places: labs, grounds & parking
    { id: 'kodo-bowl', comment: 'Kodo Bowl', uid: 84, wing: 'places', group: 'uni-grounds', title: 'Kodo Bowl', plate: 'Kodo_Bowl.avif', aliases: ['Kodo Bowl', 'Kodo'],
        bind: { cloth: '#3a5749', foil: '#e3d1a3', style: 'field' } },
    { id: 'research-center', comment: 'Weyland Research Center', uid: 50, wing: 'places', group: 'uni-grounds', title: 'Weyland Research Center', plate: 'Weyland Research Center.avif', aliases: ['Weyland Research Center', 'Research Center'],
        bind: { cloth: '#2a3d4f', foil: '#c7dce8', style: 'dossier' },
        gallery: [['observe.avif', "An observation room"]] },
    { id: 'marine-wing', comment: 'WRC - Marine Wing', uid: 51, wing: 'places', group: 'uni-grounds', title: 'The Marine Wing', subtitle: 'The research center\'s sea-facing labs', plate: 'Lab.avif', aliases: ['Marine Wing'],
        bind: { cloth: '#1c4654', foil: '#b8e2ed', style: 'dossier' } },
    { id: 'observatory', comment: 'Weyland Observatory', uid: 183, wing: 'places', group: 'uni-grounds', title: 'Weyland Observatory', subtitle: 'Still a construction site', plate: 'construction.avif', aliases: ['Observatory'],
        bind: { cloth: '#1f2947', foil: '#d7def2', style: 'band' },
        gallery: [['assets/plates/observatory-beam.avif']] },
    // The Art & Skill Workshop (W#174) and Japanese in America (W#280) were two-sentence books, so they are tips on the
    // Returns Cart instead (weyland-waiting-tips/loreTips.js; Lucky, 2026-11-25: books that short "belong as tips").
    { id: 'purple-lot', comment: 'Purple Lot', uid: 288, wing: 'places', group: 'uni-grounds', title: 'The Purple Lot', subtitle: 'Student parking, a long walk away', plate: 'assets/plates/purple-lot.avif', frame: '50% 50%', plateCaption: "The parking office at the edge of the lot", aliases: ['Purple Lot'],
        bind: { cloth: '#453152', foil: '#dfc9f0', style: 'band' } },

    // ---- Places: cafes & food
    { id: 'sakurai', comment: 'Sakurai Cafe', uid: 123, wing: 'places', group: 'town-food', also: [{ wing: 'basics', group: 'core' }], title: 'Sakurai Cafe', subtitle: 'Cafe & music bar', plate: 'Sakurai Cafe Night.avif', aliases: ['Sakurai Cafe', 'Sakurai'],
        bind: { cloth: '#7a3c4b', foil: '#f7d5dc', style: 'ornate' },
        // "The bar" (sakurai cafe.avif) taken out of the gallery, Lucky 2026-11-30. The background itself stays in the game.
        gallery: [['Sakurai Cafe Day.avif', "Sakurai in the daytime"], ['sakurai cafe outside.avif', "Out front"]] },
    // Lucky, 2026-11-30: the downstairs shot is the cover now; the old cover (rustwood cafe.avif) is no longer shown.
    { id: 'rustwood', comment: 'Rustwood Cafe', uid: 125, wing: 'places', group: 'town-food', title: 'Rustwood Cafe', plate: 'Rustwood Cafe 2.avif', plateCaption: "Downstairs at Rustwood", aliases: ['Rustwood Cafe', 'Rustwood'], spoil: [/secretly baked/i],
        bind: { cloth: '#422a1d', foil: '#e6be8a', style: 'ribs' },
        gallery: [
            ['assets/plates/rustwood-pumpkin.avif'],
            ['assets/plates/jericho-night.avif', 'Jericho after dark', { before: /^History/ }],
        ] },
    { id: 'red-lantern', comment: 'Red Lantern Ramen', uid: 36, wing: 'places', group: 'town-food', title: 'Red Lantern Ramen', plate: 'ramen.avif', aliases: ['Red Lantern Ramen', 'Red Lantern'],
        bind: { cloth: '#8c2820', foil: '#f7d388', style: 'band' },
        // Keep the shop in-world: the music note points at another game's soundtrack.
        cut: [/\s*\(fallout-esque[^)]*\)/i] },
    { id: 'tetsuya', comment: 'Tetsuya Market', uid: 34, wing: 'places', group: 'town-food', title: 'Tetsuya Market', plate: 'tetsuya.avif', aliases: ['Tetsuya Market', 'Tetsuya'],
        bind: { cloth: '#30574a', foil: '#e3e8c5', style: 'field' },
        gallery: [['Tetsuya_Aisle_FIn-1.avif', "The snack aisle"]] },
    { id: 'bellucis', comment: 'Bellucis', uid: 273, wing: 'places', group: 'town-food', title: 'Bellucis', plate: 'Restaurant.avif', aliases: ['Bellucis'],
        cut: [
            /The salad is endless because he doesn't know how to stop making it\.\s*An order lost in translation comes out as whatever he thought you meant, which is usually better than what you asked for\.\s*/g,
            /\s*Has never once been seen eating\./g,
            /\s*His favorite server is Kai, because her scowl looks to him like professional focus\./g,
        ],
        drop: [/^(?:[-*•]\s*)?(?:Kai Manoke \(Server\)|Sam Gentry \(Busser\))\s*:/i, /^\[Specials\]/i],
        bind: { cloth: '#6b2528', foil: '#f0d6a3', style: 'bands' } },

    // ---- Places: nightlife & hangouts
    { id: 'black-barrel', comment: 'Black Barrel Bar', uid: 124, wing: 'places', group: 'town-night', also: [{ wing: 'basics', group: 'core' }], title: 'Black Barrel Bar', spine: ['Black Barrel', 'Bar'], plate: 'BBB.avif', aliases: ['Black Barrel Bar', 'Black Barrel'],
        bind: { cloth: '#29201c', foil: '#e0aa58', style: 'ribs' },
        gallery: [
            ['assets/plates/astrid-bar.avif', 'Astrid at the Black Barrel', { before: /^Regulars:/ }],
            ['BBB Backroom.avif', "The back room"],
        ] },
    { id: 'exchange', comment: 'Weyland Exchange', uid: 127, wing: 'places', group: 'town-night', title: 'Exchange', plate: 'exchange.avif', aliases: ['Weyland Exchange'],
        bind: { cloth: '#282254', foil: '#d7c4ff', style: 'band' },
        gallery: [['exchange 2.avif', "The DJ booth"]] },
    { id: 'mamas-den', comment: "Mama's Den", uid: 247, wing: 'places', group: 'town-night', title: "Mama's Den", plate: 'Mamas Den.avif', aliases: ["Mama's Den"],
        bind: { cloth: '#542c1d', foil: '#e8b97a', style: 'bands' },
        gallery: [['Mama Den.avif', "Mama's Den from the street"]] },
    // No cover yet: the only warehouse background (Warehouse.avif) is a clean modern storage depot, not a derelict tile
    // factory. The [NOTE: ...] line is Lucky's direction to the model (users have never seen the place), so it stays in
    // the lorebook and is dropped here (2026-12-18). `spine` keeps the "The" that spines normally drop: "Kiln" alone reads wrong (Lucky, 2026-12-22).
    { id: 'kiln', comment: 'The Kiln', uid: 296, wing: 'places', group: 'town-night', title: 'The Kiln', spine: ['The Kiln'], subtitle: 'An old tile factory at the edge of town', aliases: ['The Kiln', 'Kiln'],
        drop: [/^\[NOTE:/i],
        gallery: [
            ['assets/plates/kiln-last-stop.avif', 'The Last Stop', { before: /^Inside the smells/ }],
            ['assets/plates/kiln-market.avif', 'Secondhand electronics at the flea market', { before: /^Lighting:/ }],
            ['assets/plates/kiln-back.avif', 'A former office in the Back', { before: /^Fight Nights:/ }],
        ],
        bind: { cloth: '#4a2a20', foil: '#e2a774', style: 'dossier' } },
    { id: 'somnia', comment: 'Somnia', uid: 244, wing: 'places', group: 'town-night', title: 'Somnia', subtitle: 'The SyncDeck lounge', plate: 'somnia 1.avif', aliases: ['Somnia'], drop: [/FOCUS ON YOUR EXPERIENCE/i, /might not be spawned/i],
        bind: { cloth: '#30224a', foil: '#c7d4ff', style: 'dossier' },
        cut: [/\s*\(and should be described\)/i, /\s*If its the first time someone is syncing, I'd advise[^.]*\./i, /When a session begins, FOCUS ON[^.]*\.\s*/i],
        gallery: [['somnia 2.avif', 'The front desk'], ['somnia 3.avif', 'The bar'], ['somnia 4.avif', 'The lounge'], ['somnia 5.avif', 'A sync kiosk']] },

    // ---- Places: streets & edges
    { id: 'weyland-city', comment: 'Weyland City', uid: 120, wing: 'places', group: 'town-streets', also: [{ wing: 'basics', group: 'core' }], title: 'The City of Weyland', subtitle: 'A rainy campus town on the coast', plate: 'weyland uni rain.avif', aliases: ['Weyland City'],
        bind: { cloth: '#2b454c', foil: '#d8e6e8', style: 'bands' },
        gallery: [['Quad.avif', "The quad"], ['campus grounds.avif', "The campus grounds"]] },
    { id: 'senaka', comment: 'Senaka Boulevard', uid: 32, wing: 'places', group: 'town-streets', also: [{ wing: 'basics', group: 'core' }], title: 'Senaka Boulevard', subtitle: 'The red-brick main street', plate: 'Senaka_Boulevard.avif', aliases: ['Senaka Boulevard', 'Senaka'],
        bind: { cloth: '#7a3326', foil: '#f0cfa0', style: 'band' } },
    { id: 'seven-eleven', comment: '7-Eleven', uid: 56, wing: 'places', group: 'town-streets', title: 'The Beachside 7-Eleven', subtitle: 'Gas, snacks, ocean', plate: '711 Night.avif', aliases: ['7-Eleven'],
        bind: { cloth: '#1f5440', foil: '#f2c272', style: 'field' },
        gallery: [['711 Day.avif', "The same 7-Eleven by day"], ['seven eleven.avif', "Inside"]] },
    { id: 'soft-pike', comment: 'Soft Pike Trailer Park', uid: 58, wing: 'places', group: 'town-streets', title: 'Soft Pike Trailer Park', subtitle: 'Trailers at the edge of the woods', plate: 'Soft Pike Night.avif', aliases: ['Soft Pike'],
        bind: { cloth: '#394533', foil: '#d6ccb2', style: 'field' },
        gallery: [['Soft-Pike-Entrance.avif', "The entrance"], ['Soft Pike Day.avif', "Soft Pike by day"], ['soft pike.avif', "The old trailers by the woods"]] },

    // ---- Places: beyond Weyland
    { id: 'moonvale', comment: 'Moonvale', uid: 176, wing: 'places', group: 'beyond', title: 'Moonvale', plate: 'Japanese Countryside.avif', aliases: ['Moonvale'],
        bind: { cloth: '#334d46', foil: '#e3e5cc', style: 'field' },
        gallery: [['Small Japanese Town.avif', "The village"], ['Japanese Forest.avif', "The woods outside town"]] },
    { id: 'tomoryu-estate', comment: 'Tomoryu Estate', uid: 241, wing: 'places', group: 'beyond', title: 'The Tomoryu Estate', subtitle: 'Kanto Region, Japan', plate: 'Japanese Estate Exterior Shrines.avif', aliases: ['Tomoryu Estate'],
        bind: { cloth: '#7d2922', foil: '#f2cf88', style: 'ornate' },
        gallery: [['Japanese Estate Garden.avif', "The garden"], ['Japanese Estate Engawa.avif', "The engawa"], ['Japanese Estate Interior Shrines.avif', "The shrine room"], ['Japanese Estate Dining Room.avif', "The dining room"]] },
    { id: 'kemetic-caravan', comment: 'Kemetic Caravan', uid: 221, wing: 'places', group: 'beyond', title: 'The Kemetic Caravan', plate: 'caravan ring night.avif', aliases: ['Kemetic Caravan', 'the caravan'],
        bind: { cloth: '#1f3f6b', foil: '#f5cc6c', style: 'ornate' },
        gallery: [['caravan ring day.avif', "The ring by day"], ['caravan outer night.avif', "The outer ring at night"], ['caravan outer day.avif', "The outer ring by day"], ['Inner Ring Kitchen.avif', "An inner-ring kitchen"]] },
    // (The Temple of Anubis picture belongs to Kemetism only, not the caravan. Lucky, 2026-12-06.)
    { id: 'karaveia-dun', comment: 'Karaveia Dun', uid: 257, wing: 'places', group: 'beyond', title: 'Karaveia Dun', plate: 'Karaveia Dun Entrance.avif', aliases: ['Karaveia Dun', 'Norivka'],
        bind: { cloth: '#3b3342', foil: '#d9d0e6', style: 'ribs' },
        gallery: [['Karaveia Dun Halls.avif', "The halls"], ['Karaveia Dun Communal Area.avif', "A communal area"], ['Karaveia Dun Dining Area.avif', "The dining hall"], ['Karaveia Dun Greenhouse.avif', "The greenhouse"], ['Karaveia Dun Hot Springs.avif', "The hot springs"], ['Karaveia Dun Residence.avif', "A residence"]] },
    { id: 'oribasaka', comment: 'City of Oribasaka', uid: 260, wing: 'places', group: 'beyond', title: 'Oribasaka', aliases: ['Oribasaka'], drop: [/SHOW, DONT TELL/i, /^IMPORTANT: Oribasaka is a modern/i, /^(?:\[Who you might meet\]|Who you might meet\s*:|Possible\s*\/\s*Likely NPCs\s*:)/i],
        bind: { cloth: '#5c2026', foil: '#ebc686', style: 'ribs' } },
    { id: 'siberia', comment: 'Siberia', uid: 284, wing: 'places', group: 'beyond', title: 'Siberia', plate: 'assets/plates/siberia.avif', frame: '50% 20%', plateCaption: "A checkpoint in the Siberian snow", aliases: ['Siberia'],
        bind: { cloth: '#374754', foil: '#d4e2eb', style: 'dossier' },
        gallery: [['assets/plates/siberia-city.avif', "A Siberian city at dusk in the dead of winter"], ['assets/plates/siberia-taiga.avif', "The taiga, and one house for miles"]] },
    // Siberian Culture and the Dushenki moved to Cultures > Peoples & traditions (Lucky, 2026-11-25: neither is a place).

    // ---- Weyland Basics & Peoples
    // Lucky (2026-11-25): the library can carry "the shape of it" (the world overview), minus "baffled scientists".
    { id: 'world-shape', comment: null, uid: null, wing: 'basics', group: 'intro', also: [{ wing: 'peoples', group: 'start' }], title: 'The Shape of the World', subtitle: 'Our world, about 98% of it', plate: 'assets/plates/world-shape.avif', frame: '50% 35%', plateCaption: "An ordinary afternoon downtown", own: true, standalone: true,
        bind: { cloth: '#6e4526', foil: '#f7dba2', style: 'ornate' },
        keys: ['alternate timeline', 'somehow'], aliases: [] },
    // Species books carry Lucky's field-guide sketches (a demihuman pair beside the animal, 2026-11-25), assets/plates.
    { id: 'demihumans', comment: 'Human and Demihuman Lore', uid: 135, wing: 'basics', group: 'intro', also: [{ wing: 'peoples', group: 'start' }], title: 'Humans & Demihumans', plate: 'assets/plates/demihumans.avif', frame: '50% 0%', plateCaption: "A human father, a demihuman mother, their child", aliases: ['demihumans'],
        // Reads Lucky's own reader text from desk.js (2026-12-04); the lorebook entry stays as the model's fuller version.
        own: true,
        bind: { cloth: '#5e2a28', foil: '#f2d399', style: 'bands' } },
    // Common
    { id: 'nekomimi', comment: 'Nekomimi Lore', uid: 105, wing: 'peoples', group: 'common', title: 'Nekomimi', subtitle: 'Cat demihumans', aliases: ['Nekomimi'],
        bind: { cloth: '#7d5430', foil: '#f5dfb8', style: 'field' },
        plate: 'assets/plates/nekomimi.avif', frame: '50% 0%', plateCaption: "Nekomimi, beside a house cat",
        gallery: [
            ['assets/plates/neko-box.avif'],
            ['assets/plates/neko-nap.avif'],
            ['assets/plates/neko-blanket.avif'],
            ['assets/plates/neko-charging.avif'],
        ] },
    { id: 'okamimimi', comment: 'Okamimimi Lore', uid: 101, wing: 'peoples', group: 'common', title: 'Okamimimi', subtitle: 'Wolf demihumans', aliases: ['Okamimimi'],
        bind: { cloth: '#4a4642', foil: '#e6dfd5', style: 'field' },
        plate: 'assets/plates/okamimimi.avif', frame: '50% 0%', plateCaption: "Okamimimi, beside a wolf",
        gallery: [
            ['assets/plates/okami-campus.avif'],
            ['assets/plates/okami-pancakes.avif'],
            ['assets/plates/okami-coffee.avif'],
            ['assets/plates/okami-asleep.avif'],
        ] },
    { id: 'inumimi', comment: 'Inumimi Lore', uid: 140, wing: 'peoples', group: 'common', title: 'Inumimi', subtitle: 'Dog demihumans', aliases: ['Inumimi'],
        bind: { cloth: '#6e472b', foil: '#f0d6ad', style: 'field' },
        plate: 'assets/plates/inumimi.avif', frame: '50% 0%', plateCaption: "Inumimi, beside a retriever",
        gallery: [
            ['assets/plates/inu-storm.avif'],
            ['assets/plates/inu-baseball.avif'],
            ['assets/plates/inu-armchair.avif'],
            ['assets/plates/inu-cleo.avif', 'Cleo in the sunflower field', { before: /^History and Breed Lines:/ }],
            ['assets/plates/inu-tractor.avif'],
            ['assets/plates/inu-snow.avif'],
        ] },
    { id: 'kitsune', comment: 'Kitsune Lore', uid: 111, wing: 'peoples', group: 'common', title: 'Kitsune', subtitle: 'Fox demihumans', aliases: ['Kitsune'],
        bind: { cloth: '#8a4424', foil: '#f7d8a6', style: 'ornate' },
        plate: 'assets/plates/kitsune.avif', frame: '50% 0%', plateCaption: "Kitsune, beside a fox",
        gallery: [
            ['assets/plates/kitsune-roadtrip.avif'],
            ['assets/plates/kitsune-snowball.avif', '', { before: /^Tail Significance:/ }],
            ['assets/plates/kitsune-shrine.avif'],
        ] },
    // Uncommon
    { id: 'washimi', comment: 'Washimi Lore', uid: 113, wing: 'peoples', group: 'uncommon', title: 'Washimi', subtitle: 'Raccoon demihumans', aliases: ['Washimi'],
        bind: { cloth: '#434a52', foil: '#dbe2e8', style: 'field' },
        plate: 'assets/plates/washimi.avif', frame: '50% 0%', plateCaption: "Washimi, beside a raccoon",
        gallery: [
            ['assets/plates/washi-watch.avif'],
            ['assets/plates/bianca-darkroom.avif', 'Bianca in her darkroom', { before: /^Culture and Stereotypes/ }],
        ] },
    { id: 'nezumimi', comment: 'Nezumimi Lore', uid: 119, wing: 'peoples', group: 'uncommon', title: 'Nezumimi', subtitle: 'Mouse demihumans', aliases: ['Nezumimi'],
        bind: { cloth: '#61564a', foil: '#ebe2d5', style: 'field' },
        plate: 'assets/plates/nezumimi.avif', frame: '50% 0%', plateCaption: "Nezumimi, beside a mouse",
        gallery: [
            ['assets/plates/nezu-pip.avif', 'Pip checking a pendant', { before: /^Traditions$/ }],
            ['assets/plates/nezu-ivo.avif', 'Ivo at dusk', { before: /^Proportional Scale:/ }],
        ] },
    { id: 'haienamimi', comment: 'Haienamimi Lore', uid: 42, wing: 'peoples', group: 'uncommon', title: 'Haienamimi', subtitle: 'Hyena demihumans', aliases: ['Haienamimi'],
        bind: { cloth: '#785d35', foil: '#f0ddb6', style: 'field' },
        plate: 'assets/plates/haienamimi.avif', frame: '50% 0%', plateCaption: "Haienamimi, beside a spotted hyena",
        gallery: [['assets/plates/hyena-boxing.avif'], ['assets/plates/hyena-phones.avif'],
            ['assets/plates/hyena-bar.avif']] },
    { id: 'risumimi', comment: 'Risumimi Lore', uid: 295, wing: 'peoples', group: 'uncommon', title: 'Risumimi', subtitle: 'Squirrel demihumans', aliases: ['Risumimi'],
        bind: { cloth: '#7a3f24', foil: '#f2d3ad', style: 'field' },
        plate: 'assets/plates/risumimi.avif', frame: '50% 0%', plateCaption: "Risumimi, beside a squirrel",
        gallery: [
            ['assets/plates/risu-sam.avif', 'Sam on duty at Sterling Hall', { before: /^The Risu Nervous System:/ }],
            ['assets/plates/risu-marnie.avif', 'Marnie and the strawberry preserves', { before: /^Culture:/ }],
        ] },
    { id: 'ursamimi', comment: 'Ursamimi Lore', uid: 283, wing: 'peoples', group: 'uncommon', title: 'Ursamimi', subtitle: 'Bear demihumans', aliases: ['Ursamimi'],
        bind: { cloth: '#4a3222', foil: '#e6cca8', style: 'ribs' },
        plate: 'assets/plates/ursamimi.avif', frame: '50% 0%', plateCaption: "Ursamimi, beside a bear",
        gallery: [
            ['assets/plates/ursa-lev.avif', 'Lev in class', { before: /^Build:/ }],
            ['assets/plates/ursa-banya.avif', '', { before: /^Origin:/ }],
            ['assets/plates/ursa-fishing.avif'],
        ] },
    { id: 'avians', comment: 'Avian Demihumans', uid: 281, wing: 'peoples', group: 'uncommon', title: 'Avian Demihumans', aliases: ['avian demihumans'],
        bind: { cloth: '#2c544b', foil: '#d9ebe4', style: 'field' },
        plate: 'assets/plates/avians-field.avif', frame: '65% 20%',
        gallery: [['assets/plates/avian-rain.avif', 'Caught in the rain', { before: /^Bodies$/ }]] },
    // Rare
    { id: 'aquans', comment: 'Aquans', uid: 292, wing: 'peoples', group: 'rare', title: 'Aquans', subtitle: 'The peoples of the sea, and their old cities', plate: 'assets/plates/aquans.avif', frame: '50% 50%', plateCaption: "The carved doors of an old aquan city", aliases: ['aquan', 'aquans', 'Aquans'],
        bind: { cloth: '#1c4b59', foil: '#c7e8f0', style: 'ornate' },
        gallery: [
            ['assets/plates/shani-aquarium.avif', 'Shani at the aquarium', { before: /^History:/ }],
            ['assets/plates/aquan-dane.avif', 'Dane on the pier', { before: /^Today:/ }],
        ] },
    { id: 'makohire', comment: 'Makohire Lore', uid: 107, wing: 'peoples', group: 'rare', title: 'Makohire', subtitle: 'Shark demihumans', aliases: ['Makohire'],
        bind: { cloth: '#253c4f', foil: '#cbe0f0', style: 'field' },
        plate: 'assets/plates/makohire.avif', frame: '50% 0%', plateCaption: "Makohire, beside a shark",
        // Points at the Reproduction entry, and is the one crude line on an open shelf. (With the 18+ shelf on, that
        // entry is the Makohire Anatomy book.)
        drop: [/Makohire Reproduction entry/i],
        gallery: [
            ['assets/plates/kai-tidepool.avif', 'Kai at low tide', { before: /^Strength/ }],
            ['assets/plates/kai-lecture.avif', 'Kai and Kiera in class', { before: /^Blood Response:/ }],
            ['assets/plates/shani-aquarium.avif', 'Shani at the aquarium', { before: /^History/ }],
            ['assets/plates/mako-couch.avif', '', { before: /^Societal Position:/ }],
            ['assets/plates/shani-hammock.avif', 'Shani in the hammock', { before: /^Heat Cycles:/ }],
        ] },
    { id: 'shachihire', comment: 'Shachihire Lore', uid: 109, wing: 'peoples', group: 'rare', title: 'Shachihire', subtitle: 'Orca demihumans', aliases: ['Shachihire'],
        bind: { cloth: '#192a38', foil: '#e1ebf2', style: 'band' },
        plate: 'assets/plates/shachihire.avif', frame: '50% 0%', plateCaption: "Shachihire, beside an orca",
        gallery: [['assets/plates/shachihire-seawall.avif'], ['assets/plates/orca-deck.avif']] },
    { id: 'draconids', comment: 'Draconid Lore', uid: 115, wing: 'peoples', group: 'rare', title: 'Western Draconids', aliases: ['Draconid', 'Draconids', 'Western Draconids'],
        bind: { cloth: '#1f4534', foil: '#e8c77b', style: 'ribs' },
        plate: 'assets/plates/draconids.avif', frame: '50% 0%', plateCaption: "Draconids, beside a dragon",
        gallery: [
            ['assets/plates/draconid-sol.avif', 'Sol at sunset', { before: /^Physically, draconids/ }],
            ['assets/plates/draconid-campfire.avif'],
        ] },
    { id: 'hellhounds', comment: 'Hellhound Lore', uid: 209, wing: 'peoples', group: 'rare', title: 'Hellhounds', subtitle: 'Canis Infernus', plate: 'assets/plates/hellhounds.avif', frame: '50% 0%', plateCaption: "Hellhounds", aliases: ['Hellhound', 'Hellhounds'],
        bind: { cloth: '#5e1a1a', foil: '#f0b878', style: 'ribs' },
        gallery: [
            ['assets/plates/hellhound-snow.avif'],
            ['assets/plates/hellhound-couch.avif', '', { before: /^permanent, non-retractable/ }],
            ['assets/plates/hellhound-diner.avif'],
            ['assets/plates/hellhound-reading.avif', '', { before: /^Hellhounds often form/ }],
            ['assets/plates/rosa-stage.avif', 'Rosa on stage', { before: /^In the modern era/ }],
            ['assets/plates/eve-bar.avif', 'Eve at the bar', { before: /^Hellhounds don/ }],
        ],
        // Lucky (2026-11-25): the anthro form is a big spoiler, so every line about it is torn out (the full story is
        // "Hellhounds - Second Form" in the Locked Case), and the two lines that would hint at it lose the hint.
        tear: [/^2\. Anthropomorphic Form/i, /^A Hellhound can consciously initiate/i, /^- Appearance: significantly taller/i, /^- Physiological Changes: In this form/i,
            /^3\. The Nature of Transformation/i, /^The transformation process is entirely voluntary/i, /^- The shift itself is gross/i, /^- Control: It is a fully controlled/i,
            /^Central to the prejudice against Hellhounds is their ability to shapeshift/i, /^For most hellhounds the anthro form/i],
        tornTo: 'hellhound-form',
        cut: [/ \(Default State\)/, /In demihuman form (?=they're barely bigger)/],
        drop: [/^1\. Demihuman Form/i, /^The demihuman form is the natural, default state/i] },
    { id: 'lamia', comment: 'Lamia/Gorgon Lore', uid: 210, wing: 'peoples', group: 'rare', title: 'Lamia & Gorgons', subtitle: 'A temple-kept bloodline', aliases: ['Lamia', 'Gorgon', 'Gorgons'],
        bind: { cloth: '#2f4d36', foil: '#f0cc75', style: 'ornate' },
        plate: 'assets/plates/lamia-tree.avif', frame: '60% 25%',
        gallery: [
            ['assets/plates/lamia-rain.avif'],
            ['assets/plates/lamia-sefu.avif', 'Sefu beside the lotus pond', { before: /^Population and Exclusivity$/ }],
            ['assets/plates/lamia-glass.avif'],
        ] },
    // Very Rare
    { id: 'demonids', comment: 'Demonid Lore', uid: 117, wing: 'peoples', group: 'very-rare', title: 'Demonids', aliases: ['Demonid', 'Demonids'],
        bind: { cloth: '#381c30', foil: '#e6bfd6', style: 'ornate' },
        plate: 'assets/plates/demonids.avif', frame: '50% 0%', plateCaption: "Demonids",
        gallery: [
            ['assets/plates/demonid-yarn.avif'],
            ['assets/plates/demonid-church.avif'],
            ['assets/plates/demonid-knit.avif'],
            ['assets/plates/demonid-tea.avif'],
        ] },
    { id: 'fukuroumimi', comment: 'Fukuroumimi Lore', uid: 261, wing: 'peoples', group: 'very-rare', title: 'Fukuroumimi', subtitle: 'Owl demihumans', aliases: ['Fukuroumimi'], tawny: true,
        bind: { cloth: '#4f3e2c', foil: '#ebd5ae', style: 'field' },
        plate: 'assets/plates/fukuroumimi.avif', frame: '50% 0%', plateCaption: "Fukuroumimi, beside an owl",
        gallery: [
            ['assets/plates/fukumi-cafe.avif', '', { before: /^In recent generations/ }],
            // Pinned higher up (Lucky, 2026-12-06): left to the automatic spread it sat beside the tale's ending.
            ['assets/plates/fukumi-window.avif', '', { before: /^Societal Position:/ }],
            ['assets/plates/tawny-rain.avif', 'Tawny on a rainy night', { before: /^Culture$/ }],
        ],
        // The settler's tale is drawn as a scrap of journal paper with the trail picture under it, and the book ends there:
        // the lines after the tale explaining what "probably" happened are the model's, not the reader's (Lucky, 2026-12-06).
        // The lorebook entry (W#261) still has them.
        scrap: { from: /^They say two young lads/, to: /^Takes a long time for the moss/, img: ['assets/plates/fukumi-trail.avif'] },
        drop: [/^While the tales could never know it/, /^She probably /, /^and replayed how she could have/, /^And yet, should another man come/],
        seeAlso: ['avians'] },
    { id: 'anthros', comment: 'Anthros', uid: 291, wing: 'peoples', group: 'very-rare', title: 'Anthros', plate: 'assets/plates/anthros.avif', frame: '50% 0%', plateCaption: "Anthros, a fox and a tiger", aliases: ['anthro', 'anthros', 'Anthros'],
        bind: { cloth: '#6b4728', foil: '#f2d6a0', style: 'bands' } },
    { id: 'lohng-yahn', comment: 'Lòhng Yàhn Lore', uid: 272, wing: 'peoples', group: 'very-rare', title: 'Lòhng Yàhn', aliases: ['Lòhng Yàhn'],
        bind: { cloth: '#25384a', foil: '#e8c488', style: 'band' },
        plate: 'assets/plates/lohng-sofa.avif', frame: '50% 20%',
        gallery: [
            ['assets/plates/lohng-harbor.avif'],
            ['assets/plates/lohng-driver.avif'],
            ['assets/plates/hong-kong.avif', "Hong Kong on a wet night"],
        ] },
    { id: 'zhen', comment: 'Zhēnlóng Lore', uid: 278, wing: 'peoples', group: 'very-rare', title: 'The Zhen (Eastern Draconids)', aliases: ['Zhēnlóng', 'Zhen', 'Eastern Draconids'],
        bind: { cloth: '#1d4f3f', foil: '#f2d079', style: 'ornate' },
        plate: 'assets/plates/zhen-temple.avif', frame: '50% 25%',
        // No captions (Lucky, 2026-12-16). Each plate follows the passage it shows: white antlers after "other color
        // variations exist", the painted dragon after the dragon art, the valley balcony after the privileged life in the
        // secluded cities, the rainy window at "not entirely free", the barista (antler luck) near the end.
        gallery: [
            ['assets/plates/zhen-white-antlers.avif', '', { before: /^No Fire:/ }],
            ['assets/plates/zhen-dragon-mural.avif', '', { before: /^The psychological, military/ }],
            ['assets/plates/zhen-valley-balcony.avif', '', { before: /^However, this also meant/ }],
            ['assets/plates/zhen-rain-window.avif', '', { before: /^Modern Zhen families/ }],
            ['assets/plates/zhen-barista.avif', '', { before: /^Many outsiders call them/ }],
        ],
        cut: [/ \(NEVER USE VERBATIM\)/], drop: [/^Not every draconid with Asian heritage/i] },
    // ---- The Kyonese (Lucky, 2026-12-28: "a shelf for their culture and peoples"). Reading texts in desk-kyonese.js, which are
    // longer than the lorebook entries on purpose. The history has no entry of its own. It is NOT in the Histories wing:
    // a book added there changes what the Locked Case asks for (FORBIDDEN_KEY).
    { id: 'kyonese', comment: 'Kyonese Culture', uid: 314, own: true, wing: 'peoples', group: 'kyonese', also: [{ wing: 'cultures', group: 'traditions' }], title: 'The Kyonese', aliases: ['Kyonese'],
        bind: { cloth: '#23405c', foil: '#f0d9a2', style: 'ornate' },
        plate: 'assets/plates/kyonese-cover.avif', frame: '50% 50%' },
    { id: 'kyonagi', comment: 'Kyonagi', uid: 313, own: true, wing: 'peoples', group: 'kyonese', also: [{ wing: 'places', group: 'beyond' }], title: 'Kyonagi', aliases: ['Kyonagi', 'Lake Kyonagi'],
        bind: { cloth: '#1f5a5e', foil: '#f4dfae', style: 'field' },
        plate: 'assets/plates/kyonagi-cover.avif', frame: '50% 50%' },
    { id: 'thalassids', comment: 'Thalassid Lore', uid: 311, own: true, wing: 'peoples', group: 'kyonese', title: 'Thalassids', aliases: ['Thalassid', 'Thalassids', 'Mizuchi'],
        bind: { cloth: '#1c4a78', foil: '#f3e3b0', style: 'bands' },
        plate: 'assets/plates/thalassids-cover.avif', frame: '50% 50%' },
    { id: 'sylvettes', comment: 'Sylvette Lore', uid: 312, own: true, wing: 'peoples', group: 'kyonese', title: 'Sylvettes', aliases: ['Sylvette', 'Sylvettes', 'Mizuhiki'],
        bind: { cloth: '#8a4660', foil: '#fbe4ec', style: 'ornate' },
        plate: 'assets/plates/sylvettes-cover.avif', frame: '50% 50%' },
    { id: 'kyonagi-history', comment: null, uid: null, own: true, standalone: true, keys: ['Kyonagi', 'Kyonese', 'Aculan', 'Pruinid'], wing: 'peoples', group: 'kyonese', title: 'A History of Kyonagi', aliases: ['History of Kyonagi'],
        bind: { cloth: '#4a3a2c', foil: '#e6cf9a', style: 'ribs' },
        plate: 'assets/plates/kyonagi-history-cover.avif', frame: '50% 50%' },
    { id: 'windigo', comment: 'Windigo Lore', uid: 7, wing: 'peoples', group: 'very-rare', title: 'Windigo', subtitle: 'Also called Wendigo, or Leshen', aliases: ['Windigo', 'Wendigo', 'Leshen'],
        bind: { cloth: '#323d35', foil: '#d4dbd0', style: 'ribs' },
        cut: [/\s*Their lips, nipples \(on feminine forms\), and genitalia are a contrasting dark color[^.]*\./],
        plate: 'assets/plates/windigo.avif', frame: '50% 0%', plateCaption: "Windigo",
        gallery: [
            ['assets/plates/windigo-raven.avif'],
            ['assets/plates/windigo-sedge.avif', 'Sedge and a butterfly', { before: /^Physiology$/ }],
            ['assets/plates/windigo-stream.avif'],
            ['assets/plates/windigo-book.avif'],
            ['assets/plates/windigo-river.avif'],
            ['assets/plates/windigo-firefly.avif'],
        ] },
    { id: 'vampires', comment: 'Vampire Lore', uid: 103, wing: 'peoples', group: 'traits', title: 'Vampires', subtitle: 'A trait in the blood', aliases: ['vampire', 'Vampire', 'Vampires', 'vampirism'],
        bind: { cloth: '#54151e', foil: '#e8c2c7', style: 'ornate' },
        plate: 'assets/plates/vampires.avif', frame: '50% 35%', plateCaption: "A vampire’s fangs",
        gallery: [['assets/plates/vampire-spoon.avif']] },
    { id: 'incubi', comment: 'Incubus and Succubus Lore', uid: 186, wing: 'peoples', group: 'traits', title: 'Incubi & Succubi', plate: 'assets/plates/incubi.avif', frame: '50% 30%', plateCaption: "A succubus in her ethereal form", aliases: ['incubi', 'succubi', 'Incubi', 'Succubi'],
        bind: { cloth: '#4a1d3d', foil: '#f0c2e4', style: 'ornate' },
        gallery: [['assets/plates/incubus-lucan.avif', 'Lucan, three coffees later', { before: /^Effects on Partners$/ }]] },
    // Lucky (2026-11-25): "this is one I'd make images and quotes for ... an entry people won't forget". The reading text
    // is his rewrite of the lorebook entry (desk.js, with the chest-plate diagram inline); keep the two in step. The
    // conversion's specifics are redaction bars (desk.js R(); this regex turns them black).
    { id: 'protogens', comment: 'Protogens', uid: 285, wing: 'peoples', group: 'traits', title: 'Protogens', plate: 'assets/plates/protogens.avif', frame: '50% 20%', plateCaption: "A protogen in field armor", aliases: ['protogen', 'protogens', 'Protogens'], own: true,
        bind: { cloth: '#29323a', foil: '#9fd8eb', style: 'dossier' },
        gallery: [
            ['assets/plates/protogen-smile.avif'],
            ['assets/plates/protogen-tail.avif', 'A reclaimed protogen, Rin2, brushing her tail.', { before: /^Today$/ }],
            ['assets/plates/protogen-window.avif'],
            ['assets/plates/yue-lin-sweater.avif', 'Yue-Lin', { before: /^For the handful of non-militarized protogen/ }],
        ],
        warn: 'Describes forced surgery on living people, kidnapping, sexual slavery and war crimes.',
        redact: [/⟦x+⟧/g] },
    // Behind the desk (18+, off by default). Heat cycles is read straight from the lorebook. The two "Reproduction" entries
    // (Makohire uid 18, Shachihire uid 19) are written as instructions to the model ("DESCRIBE ... IN EXPLICIT DETAIL"),
    // so the Library shows its own readable rewrite of them instead (desk.js, `own`; Lucky 2026-11-25).
    { id: 'heat-cycles', comment: 'Demihuman Heat Cycles', uid: 275, wing: 'peoples', group: 'adult', title: 'Heat Cycles', subtitle: 'Demihuman biology', plate: 'assets/plates/heat-cycles.avif', frame: '50% 40%', plateCaption: "A sleepless night before a heat", mature: true, drop: [/^Never introduce a heat/i],
        bind: { cloth: '#69222e', foil: '#f2c8cf', style: 'bands' } },
    { id: 'makohire-anatomy', comment: 'Makohire Reproduction', uid: 18, wing: 'peoples', group: 'adult', title: 'Makohire Anatomy', subtitle: 'Why sharkgirls have two', plate: 'assets/plates/makohire-anatomy.avif', frame: '50% 40%', plateCaption: "A makohire surfer", mature: true, own: true,
        bind: { cloth: '#213a4d', foil: '#c5e2f2', style: 'dossier' },
        warn: 'Discusses a history of sexual violence.' },
    { id: 'shachihire-anatomy', comment: 'Shachihire Reproduction', uid: 19, wing: 'peoples', group: 'adult', title: 'Shachihire Anatomy', subtitle: 'Built for the open ocean', plate: 'assets/plates/shachihire-anatomy.avif', frame: '50% 45%', plateCaption: "A shachihire in open water", mature: true, own: true,
        bind: { cloth: '#182b3a', foil: '#d6e8f2', style: 'dossier' } },

    // ---- Cultures
    // Lucky (2026-11-25): Magic and Religion each get a Library version written for readers (desk.js, `own`) beside the
    // expanded lorebook entries. Pictures are existing backgrounds for now.
    { id: 'religion', comment: 'Religion', uid: 133, wing: 'cultures', group: 'faith', title: 'Religion', subtitle: 'Many partial truths', aliases: [], own: true, plate: 'chapel.avif',
        bind: { cloth: '#2d3252', foil: '#e8d7a6', style: 'ornate' },
        gallery: [['Church Wedding.avif', 'A Christian church on a wedding day'], ['Temple of Bastet.avif', 'The Temple of Bastet'], ['Japanese Estate Interior Shrines.avif', 'A household shrine'], ['Graveyard.avif', 'Something happens when we die']] },
    { id: 'magic', comment: 'Magical Abilities', uid: 132, wing: 'cultures', group: 'faith', title: 'Magic', aliases: [], own: true, plate: 'Lab.avif',
        bind: { cloth: '#2f2752', foil: '#d7ccff', style: 'ornate' },
        gallery: [['Weyland Research Center.avif', 'The Weyland Research Center'], ['Japanese Estate Exterior Shrines.avif', 'An old family estate in the Fox Saint’s line']] },
    { id: 'seishism', comment: 'Seishism', uid: 243, wing: 'cultures', group: 'faith', title: 'Seishism', subtitle: 'Shinto animism meets a single creator', plate: 'Mountain Tori Gates.avif', aliases: ['Seishism', 'Seishist'],
        gallery: [['assets/plates/seishism-misogi.avif', 'Misogi, ritual cleansing in water', { before: /^Common purification practices/ }], ['assets/plates/seishism-morning.avif', 'Morning, Dad', { before: /^Guardian Spirits and the Shrine Tradition/ }]],
        bind: { cloth: '#872b23', foil: '#f5d9a8', style: 'bands' } },
    { id: 'tamamo', comment: 'Tamamo-No-Mae the Fox Saint', uid: 242, wing: 'cultures', group: 'faith', title: 'Tamamo-no-Mae', subtitle: 'The Fox Saint', plate: 'assets/plates/tamamo.avif', frame: '60% 50%', plateCaption: "Tamamo-no-Mae", aliases: ['Tamamo-no-Mae', 'Tamamo-No-Mae', 'Fox Saint'],
        bind: { cloth: '#8c4b20', foil: '#f7dba0', style: 'ornate' },
        // The same picture the Magic book uses ("Fire in the family line"); Lucky's file name for it is "tamamo bloodline - ancestor".
        gallery: [['assets/plates/magic-fox-fire.avif']] },
    { id: 'kemetism', comment: 'Kemetism and Egyptian Culture', uid: 208, wing: 'cultures', group: 'faith', title: 'Kemetism', subtitle: 'And Egyptian culture', plate: 'Temple of Bastet.avif', aliases: ['Kemetism', 'Kemetic'],
        bind: { cloth: '#1c3e6b', foil: '#f2ca68', style: 'ornate' },
        gallery: [['Temple of Anubis.avif', "The Temple of Anubis"], ['assets/plates/kemetic-temple.avif', "A temple hall of Bastet"], ['assets/plates/kemetism-thoth.avif', 'After hours with a follower of Thoth', { before: /^The Church of Thoth/ }]] },
    // Retitled "Demonology and Spirits" (Lucky, 2026-12-06): the field studies both. "Demonology" stays an alias so it
    // still links from other books.
    { id: 'demonology', comment: 'Demonology', uid: 207, wing: 'cultures', group: 'faith', title: 'Demonology and Spirits', plate: 'assets/plates/demonology-cover.avif', frame: '50% 50%', plateCaption: "An interview room, set up and waiting", aliases: ['Demonology'],
        bind: { cloth: '#2b2d36', foil: '#d9c5c5', style: 'dossier' },
        gallery: [['assets/plates/demonology.avif', "A summoning circle left in a classroom overnight"], ['assets/plates/spirit-rain.avif']] },
    // Campus & daily life
    { id: 'student-life', comment: 'Weyland Student Life', uid: 289, wing: 'cultures', group: 'daily', also: [{ wing: 'basics', group: 'intro' }], title: 'The Student Handbook', subtitle: 'Office of Student Affairs & Residence Life', plate: 'assets/plates/student-life.avif', frame: '50% 40%', plateCaption: "A fall festival on campus", aliases: ['Weyland Wolves'], own: true,
        gallery: [
            ['Senaka_Boulevard.avif', '', { before: /^Our Walking Campus:/ }],
            ['assets/plates/okami-campus.avif'],
            ['assets/plates/student-bar.avif'],
        ],
        bind: { cloth: '#203554', foil: '#f0d494', style: 'band' } },
    // Lucky (2026-11-25): just "High School", and no named Weyland High (the lorebook line is gone too).
    { id: 'high-school', comment: 'High School and Education', uid: 286, wing: 'cultures', group: 'daily', title: 'High School', subtitle: 'Why everyone starts college at 21', plate: 'assets/plates/high-school.avif', frame: '50% 50%', plateCaption: "Changing a tire in auto shop", aliases: [],
        bind: { cloth: '#2c4d38', foil: '#e6e0c2', style: 'field' },
        // Lucky, 2026-11-30: high school isn't all shop class, so the book also shows the lockers and a lab.
        gallery: [['assets/plates/high-school-lockers.avif', "Between classes at the lockers"], ['assets/plates/high-school-lab.avif', "Biology lab"]] },
    { id: 'scenting', comment: 'Scent Marking', uid: 282, wing: 'cultures', group: 'daily', title: 'Scent Marking', plate: 'assets/plates/scenting.avif', frame: '50% 30%', plateCaption: "A cheek rub", aliases: ['scent marking', 'scenting', 'mate marks'],
        bind: { cloth: '#6b4d38', foil: '#f2dec2', style: 'field' } },
    { id: 'costumes', comment: 'Costumes and Cultural Appropriation', uid: 290, wing: 'cultures', group: 'daily', title: 'Costumes & Appropriation', plate: 'assets/plates/costumes.avif', frame: '50% 30%', plateCaption: "Costume cat ears, beside a real nekomimi", aliases: [],
        bind: { cloth: '#6b2c40', foil: '#f0d1da', style: 'band' } },
    // Peoples & traditions
    { id: 'sunrise-festival', comment: 'Sunrise Festival', uid: 225, wing: 'cultures', group: 'traditions', title: 'The Sunrise Festival', plate: 'sunrise.avif', aliases: ['Sunrise Festival'],
        gallery: [['assets/plates/sunrise-opening.avif', 'Bastet opens the Sunrise Festival', { before: /^Main Stage Area/ }], ['assets/plates/sunrise-metal.avif', 'Metal night at the Sunrise Festival', { before: /^May 9 / }]],
        bind: { cloth: '#945324', foil: '#fae09e', style: 'ornate' } },
    { id: 'oribasa-clan', comment: 'Oribasa Clan', uid: 249, wing: 'cultures', group: 'traditions', title: 'The Oribasa Clan', plate: 'assets/plates/oribasa-clan.avif', frame: '50% 40%', plateCaption: "An Oribasa brand, long healed", aliases: ['Oribasa'],
        gallery: [['assets/plates/oribasa-storyteller.avif', 'The matriarch tells the clan history', { before: /^Clan Marking:/ }]],
        bind: { cloth: '#611e24', foil: '#edc985', style: 'ribs' } },
    { id: 'koumenese', comment: 'Koumenese Culture and History', uid: 258, wing: 'cultures', group: 'traditions', title: 'The Koumenese', subtitle: 'The bat people of Karaveia Dun', plate: 'Karaveia Dun Halls.avif', aliases: ['Koumenese'],
        bind: { cloth: '#393247', foil: '#ded6ed', style: 'bands' },
        gallery: [['assets/plates/koumenese-wings.avif'], ['assets/plates/koumenese-language.avif', 'Reading the old tongue in Karaveia Dun', { before: /^Language/ }]] },
    { id: 'siberian-culture', comment: 'Siberian Culture and Architecture', uid: 294, wing: 'cultures', group: 'traditions', title: 'Siberian Culture', plate: 'assets/plates/siberian-culture.avif', frame: '50% 50%', plateCaption: "Wooden lace around a winter window", aliases: ['Siberian culture', 'pelmeni', 'Baikal'],
        bind: { cloth: '#455461', foil: '#e3ecf2', style: 'bands' },
        gallery: [['assets/plates/siberia-hearth.avif', "A great tiled stove, the heart of a wealthy house"]] },
    // Lucky (2026-11-25): the old surgery is blacked out in the Library version, not described.
    { id: 'dushenki', comment: 'Dushenki (Silent Servants)', uid: 293, wing: 'cultures', group: 'traditions', title: 'The Dushenki', subtitle: "Siberia's silent servants", plate: 'assets/plates/dushenki.avif', frame: '50% 35%', plateCaption: "A dushenka with her notebook", aliases: ['dushenki', 'dushenka', 'silent servants'],
        bind: { cloth: '#3b3c40', foil: '#d6d4cf', style: 'dossier' },
        gallery: [['assets/plates/dushenki-sink.avif', 'A shared joke at the sink', { before: /^The old way/i }], ['assets/plates/dushenki-potatoes.avif', 'Potato duty', { before: /^Today:/i }]],
        warn: 'Describes surgery on infants, abduction and forced childbearing.',
        redact: [/cut through the front of the baby's throat and cut or seared the cords while the family held it down/] },

    // ---- Histories (the deep stacks)
    { id: 'origin', comment: 'Origin of Weyland University', uid: 157, wing: 'histories', group: 'history', also: [{ wing: 'basics', group: 'core' }], title: 'The Founding of Weyland', plate: 'weyland uni rain 2.avif', aliases: ['Weyland University'],
        bind: { cloth: '#543520', foil: '#f0d499', style: 'ribs' } },
    { id: 'great-expansion', comment: 'The Great Expansion', uid: 134, wing: 'histories', group: 'history', title: 'The Great Expansion', subtitle: 'The colonization of the Americas', plate: 'assets/plates/great-expansion.avif', frame: '50% 50%', plateCaption: "A native town burns as the galleons arrive", aliases: ['Great Expansion'],
        bind: { cloth: '#5e2e1e', foil: '#e8c487', style: 'ribs' } },
    // Lucky (2026-11-25): Japan's colonization "deserves its own lorebook potentially and certainly belongs in the library".
    { id: 'pacific-exile', comment: 'The Japanese Colonization of the Americas', uid: 279, wing: 'histories', group: 'history', title: 'The Pacific Exile', subtitle: 'How Japan came to the west coast', aliases: ['The Japanese Colonization of the Americas', 'Pacific Exile'],
        bind: { cloth: '#253c4d', foil: '#e6d0a3', style: 'bands' },
        gallery: [['assets/plates/pacific-exile.avif', "The first ships off the California coast"]] },
    { id: 'draconid-history', comment: 'Draconid History', uid: 114, wing: 'histories', group: 'history', title: 'Western Draconid History', plate: 'assets/plates/draconid-history.avif', frame: '50% 40%', plateCaption: "A draconid city above the sea", aliases: [],
        bind: { cloth: '#21402e', foil: '#ebc97f', style: 'ribs' } },
    // The Atrisuka section is the whole spoiler (Lucky, 2026-11-25), so it is cut out of the open book and the trigger
    // word stays off the index card. The real story is in the Locked Case.
    { id: 'oribasa-history', comment: 'Oribasa History', uid: 250, wing: 'histories', group: 'history', title: 'Oribasa History', plate: 'assets/plates/oribasa-history.avif', frame: '50% 70%', plateCaption: "The clan history, as the matriarchs keep it", aliases: [],
        bind: { cloth: '#571e22', foil: '#ebd094', style: 'ornate' },
        tear: [/^THE ATRISUKA CONFLICT\b/i], tornTo: 'atrisuka', hideKeys: [/atrisuka/i],
        gallery: [['assets/plates/oribasa-ancient.avif', '', { beforeType: 'torn' }]] },

    // ---- The Locked Case (forbidden texts). Lore the cast does not know; major spoilers by design.
    // Unlocked by the reading card (FORBIDDEN_KEY), behind a warning, and kept out of floors, search and links.
    { id: 'atrisuka', comment: 'Atrisuka History', uid: 251, wing: 'forbidden', group: 'case', forbidden: true, title: 'The Atrisuka', subtitle: 'What the Oribasa record leaves out', plate: 'assets/plates/atrisuka.avif', frame: '50% 45%', plateCaption: "A carved face, chiseled away",
        warn: 'Describes cannibalism and genocide.',
        drop: [/^Only discuss if truly relevant/i, /^Veralynn Oribasa does NOT know/i],
        cut: [/^This entry contains buried draconid history\.\s*/im] },
    { id: 'bloom', comment: 'Bloom Lore', uid: 44, wing: 'forbidden', group: 'case', forbidden: true, title: 'The Bloom', plate: 'assets/plates/bloom.avif', frame: '50% 50%', plateCaption: "Bloom flesh losing its shape",
        drop: [/^CRITICAL: This entry fired/i] },
    // Lucky (2026-11-25): "a big spoiler lorebook for Baphomet... In the library version, briefly describe what Baphomet
    // was in real life". The lorebook entry (uid 287) is written for the model, so the reading text is in desk.js.
    { id: 'baphomet', comment: 'Baphomet', uid: 287, wing: 'forbidden', group: 'case', forbidden: true, own: true, title: 'Baphomet', subtitle: 'The vessel was supposed to work', plate: 'assets/plates/baphomet.avif', frame: '50% 50%', plateCaption: "Baphomet, after the old woodcuts" },
    // Lucky (2026-11-25): "Hellhound's anthro form should be considered a secret/big spoiler". Retold from W#209 in desk.js. Retitled from "The Other Form", 2026-12-01 (Lucky).
    // Library-only (standalone): the lorebook already has the facts in W#209, and one entry can only feed one book.
    { id: 'hellhound-form', comment: null, uid: null, wing: 'forbidden', group: 'case', forbidden: true, own: true, standalone: true, title: 'Hellhounds - Second Form', plate: 'assets/plates/hellhound-form.avif', frame: '50% 25%', plateCaption: "A hellhound in the second form", keys: ['hellhound', 'anthro form'] },
];

/**
 * What opens the Locked Case: enough stamps on the reading card, including every book in the deep stacks (so the reader
 * has read the official Oribasa record before the missing page). Lucky's ask (2026-11-25): "if a user gets far enough
 * in their library card, they get to access the forbidden texts".
 */
export const FORBIDDEN_KEY = { stamps: 24, wing: 'histories' };

// Never shown, whatever the catalogue says: the lorebook's own markers for lore the cast must not know.
// (See CLAUDE.md "Secret / suppressed lore".) A listed entry that later gains one of these drops off the shelf.
// Forbidden books are the one exception: they ARE that lore, and the Locked Case exists to hold them.
export const SECRET_MARKERS = [/IF THIS MISFIRES/i, /SUPPRESSED LORE/i, /DO NOT MENTION/i];

export function wingById(id) { return WINGS.find(w => w.id === id) || null; }
export function bookById(id) { return BOOKS.find(b => b.id === id) || null; }

/** A World Info entry -> its catalogue record (by name first, uid as the fallback), or null. */
export function catalogueFor(entry) {
    if (!entry) return null;
    // Name first; the uid only rescues an entry whose name was edited (the shipped uids never change).
    return BOOKS.find(b => b.comment === entry.comment) || BOOKS.find(b => b.uid === entry.uid) || null;
}

export function isSecret(content) {
    const text = String(content || '');
    return SECRET_MARKERS.some(re => re.test(text));
}

/**
 * A loaded World Info book ({ entries: {...} }) -> every catalogued book's entry, keyed by book id:
 * { content, key, uid, comment }. Used by index.js (inside WeyPhone) and by the app's sandbox mode alike.
 * A book whose entry is missing (an old install, a renamed entry) is simply absent; disabled entries are skipped; one
 * whose entry now carries a secret marker is withheld even though it is catalogued.
 */
export function pickEntries(world) {
    const entries = Object.values(world?.entries || {});
    const out = {};
    // Names first, uids only for books no name matched, so a uid can never pull in a second copy of a book.
    for (const pass of ['name', 'uid']) {
        for (const e of entries) {
            if (!e || e.disable) continue;
            const book = pass === 'name' ? BOOKS.find(b => b.comment === e.comment) : catalogueFor(e);
            if (!book || out[book.id] || (!book.forbidden && isSecret(e.content))) continue;
            out[book.id] = { content: String(e.content || ''), key: Array.isArray(e.key) ? e.key.slice() : [], uid: e.uid, comment: e.comment };
        }
    }
    // Library-only books have no entry to find; they are always present (their text is in desk.js).
    for (const b of BOOKS) if (b.standalone && !out[b.id]) out[b.id] = { content: '', key: (b.keys || []).slice(), uid: null, comment: null };
    return out;
}
