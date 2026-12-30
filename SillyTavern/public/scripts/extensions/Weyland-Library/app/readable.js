// Reader versions of lorebook books (Lucky, 2026-12-01).
//
// Many lorebook entries are written in shorthand for the model: "Free admission. Attendance: thousands daily. Celebrates
// three things: end of academic year...". The model reads that fine; a person finds it hard going. Lucky's rule: the
// lorebook stays exactly as it is (it is what the model gets), and the Library gets its own copy of the same book with the
// shorthand written out as full sentences ("Admission is free, and thousands attend each day."). Same facts, same order,
// same vocabulary and level; only the grammar is completed. Nothing is added, nothing is simplified.
//
// How it stays honest: every text here records which version of its lorebook entry it was written from (READABLE_FROM,
// a hash of the entry's content). If the entry changes after that, the reader version is out of date, so the Library
// stops using it and shows the lorebook text again (correct but harder to read) instead of showing stale facts. The test
// suite fails on any stale text, and the audit page (Projects/Weyland Library) shows a banner on that book. To bring one
// back: update its text here to match the new entry, then save it from the audit page, which re-records the source.
//
// Format: the same house style the lorebook uses ([SECTION] headings, "LABEL:" lead-ins, "- " lists), parsed by lore.js
// and filtered by the book's drop/cut/spoil/redact/tear rules in shelves.js, exactly like the lorebook text it replaces.
// Model-only lines (instructions, {{char}}, subbot notes) are simply left out here. Template literals so the audit
// page can splice one text without touching the rest (as it does for desk.js): no backticks, no ${...} inside.

/**
 * FNV-1a (32 bit) of an entry's content with line endings normalised, as 8 hex digits. Not security, just "has this
 * text changed": the same function runs in the browser (catalogue.js) and in Node (tests, audit server).
 * @param {string} text
 */
export function sourceHash(text) {
    const s = String(text ?? '').replace(/\r\n/g, '\n');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
}

/**
 * The reader version of a book, if there is one AND it was written from this exact entry content.
 * @param {string} id book id (shelves.js)
 * @param {string} content the entry's current lorebook content
 * @returns {{ text: string|null, state: 'none'|'current'|'stale' }}
 */
export function readableFor(id, content) {
    const text = READABLE_TEXT[id];
    if (typeof text !== 'string') return { text: null, state: 'none' };
    if (READABLE_FROM[id] !== sourceHash(content)) return { text: null, state: 'stale' };
    return { text, state: 'current' };
}

// Which lorebook content each text below was written from (sourceHash). Written by the audit server on save; by hand,
// run sourceHash over the entry's content.
export const READABLE_FROM = {
    'sterling-hall': '7fc5294d',
    'tetsuya': '8adff485',
    'black-barrel': 'ed970dc2',
    'mamas-den': '16c52c07',
    'oribasaka': 'eba8117e',
    'nezumimi': '519355cc',
    'kemetism': 'fe2f0743',
    'sunrise-festival': 'fcf6c7aa',
    'nekomimi': '909cd601',
    'okamimimi': 'af3d9674',
    'inumimi': '112c66ab',
};

export const READABLE_TEXT = {
    'sterling-hall': `[STERLING HALL DORMITORY]
Sterling Hall is the main dormitory of Weyland University. Freshmen and sophomores are required to live in a dorm room, outside of special cases (such as Serra). Junior and senior students are allowed to find student housing or apartments.

Architecture: Sterling Hall is a modern four-story building with large windows and keycard access.

Common Spaces: The bright lobby has couches and TVs for students to use. Every floor has its own study lounge with cozy seating and charging and laptop stations, a community kitchen and laundry facilities.

Hallways: The corridors are wide, with blue-grey carpet, soft LED lighting and whiteboard messages on the doors.

Rooms: The rooms are dual-occupancy suites with large windows and semi-private bathrooms. Each bathroom is shared by two rooms, linking them together; only the toilet stall locks, the bathroom doors don't, and the showers have curtains, with no tubs. There are no communal floor bathrooms. RA rooms and the rooms right beside them have their own private half-bathrooms, and lofted bunks can be rented for $500 a semester.

Access: The building doors and every room door have a card reader and a PIN pad, and either one opens them.

Floors: There are four floors. The first floor holds the 100s (there is no "ground floor"), and a basement below it (the 000 rooms) is for faculty and service techs. Students who are staying longer or need accommodations tend to live on the upper floors, mixed in with everyone else.

Office: The dorm office is its own building in the complex.

Atmosphere: Multispecies students walking about, faint music from the rooms, and the occasional cooking aroma.

Features: High-speed wifi, climate control, and soundproofing between rooms.

Safety: 24/7 security, cameras in the common areas, and emergency phones.

The dorm houses students of every variety at Weyland University: cat and wolf demihumans, mouse and bear demihumans and more (always demihumans, with minimal if any magic).
[END STERLING HALL DORMITORY]
==========
[STERLING HALL LAYOUT]
- Room numbering: the first digit is the floor (1xx is the 1st floor, the ground floor; 2xx the 2nd floor, 3xx the 3rd floor and 4xx the 4th floor).
- Shared bathrooms: adjacent rooms on the same side of the hallway share a bathroom. For example:
  * Room 271 (Blake) shares a bathroom with 273 (Kai/Kiera)
  * Room 268 (Lucy/Jenn) shares a bathroom with 270 (Rivet)
  * Room 279 (Summer) shares a bathroom with 281 (Belle)
- Moving between rooms on the same floor never requires stairs, and moving between floors always does.
- Room proximity: on each floor, the rooms are arranged in sections:
  * SECTION A: Rooms ending in 67-78, 80 and 82 (e.g. 267-278, 280 and 282 on the 2nd floor)
  * SECTION B: Rooms ending in 79, 81 and 83-94 (around the corner from Section A)
  * SECTION C: Rooms ending in 14, 16 and 18-29 (on the opposite side of the building)
  * SECTION D: Rooms ending in 02-13, 15 and 17 (around the corner from Section C)
[END STERLING HALL LAYOUT]`,

    'tetsuya': `[TETSUYA MARKET]
Tetsuya Market is a family-owned Japanese-American grocery store.

ON SENAKA BOULEVARD:
The market is a small storefront on a corner three blocks from the Sterling Hall dormitories. It has a wooden exterior with faded red trim, a sliding entrance door hung with traditional noren curtains, and a sidewalk sign advertising the deals and the names of whichever employees are currently on shift.

Lighting: Warm yellow overhead lights mix with fluorescent shelf lighting and natural light from the large front windows.

Atmosphere: The wooden floors creak, and a mix of traditional Japanese music and American pop plays softly. The store is a constant shelter from Weyland's frequent rain, and the faint, earthy smell of damp stone drifts from the back.

Interior: Generations-old wooden shelves are arranged in narrow aisles, with handwritten price tags and a mix of imported Japanese goods and American staples. A refrigerated section in the back corner holds unique beverages, and a small hot food counter serves daily rotating specials.

Staff: The Tetsuya family has owned the market for three generations. The current proprietors are the elderly Mrs. Tetsuya, who speaks limited English, remembers every customer's face and handles the inventory, and Mr. Tetsuya, who manages the hot food section.

[STUDENT STAFF SCHEDULE]
- Jenn (a short grey wolfgirl with blue eyes; a shy, bubbly punk) works the register on Tuesdays and Thursdays from 10am to 8pm. She's shy but efficient.
- Lucy (a pink catgirl with short pink hair and green eyes; a shy nerd) works the register on Mondays and Wednesdays from 12pm to 10pm, and sometimes drops things.
- Koshizu (a white doggirl with red eyes and colorful kawaii accessories; a peppy popular girl) works weekend shifts from 9am to 7pm, and is extremely enthusiastic about helping customers.
- Nix (a black and amber catgirl with amber eyes and hair covering one eye; a soft tsun) works Friday shifts from 12pm to 10pm, and knows everything about the imported snacks.
- Kai (a teal shark-girl with pink eyes and short messy hair covering one eye; an irritable tsun) works Sunday evening shifts from 2pm to 12am, and scares genuine shoppers away if they mess up the store racks.
- Kris (a black-haired catboy with yellow eyes; a tsundere incel) works seemingly random shifts. He hates okamimimi and Jenn, believes in nekomimi superiority, and is Nix's ex-boyfriend. He is a constant source of negative energy.
- Skye (a sky-blue-haired okamimimi with yellow eyes; a bubbly, loud college girl) works Monday, Tuesday and Thursday shifts.

Specials: Imported Japanese snacks and candies, unique seasonal Kit Kat flavors, an affordable instant ramen selection, fresh onigiri and steamed buns at the hot counter, and locally-sourced produce, all at budget-friendly prices aimed at students.

Unique Features: In the back corner is an ancient, moss-covered stone well, the original water source for the Tetsuya family homestead centuries ago. It is now covered by a heavy safety grate and has become a wishing well for generations of students, who toss coins into its dark depths for good luck. A tossed coin is always answered with a distant *plink-splash* from far below. The market also has a community bulletin board, a small sitting area, vintage Japanese advertisements, a collection of lucky cats on the counter, and student discount Wednesdays.
[END TETSUYA MARKET]`,

    'black-barrel': `[BLACK BARREL BAR]

ON SENAKA BOULEVARD:
The Black Barrel is an underground campus bar in the basement of an old university building on Senaka Boulevard. You get in through a large, heavy wooden door in a brick wall, tavern-looking, which leads down a flight of concrete stairs to wood-paneled walls and concrete floors. It has no sign. The doors are the sign, and everyone who lives at Weyland knows. Mostly. It is open from 10AM to 2AM, seven days a week.

Lighting: The light is dim and atmospheric, cast by hanging barrel lights and the glow of various neon beer signs.

Atmosphere: The bar smells of fried food, old wood and spilled beer. A classic rock jukebox provides a constant, rumbling soundtrack, and the crowds are often loud and rowdy, especially on weekends.

Interior: A mix of high-backed leather booths and scarred wooden tables surround a long, worn bar top that has decades of students' initials, doodles and messages carved into it. Behind the bar is a makeshift "Polaroid Board", which is really just polaroids pinned haphazardly to the wall: Dash taking selfies with people and species she found cool, sometimes with little scribbles and notes. One polaroid, labeled "Lexy - reject service", is a blurry photo of a harpy girl running from Dash.

Regulars: Rowdy university teams, and patrons of every variety from Weyland University: cat demihumans, wolf demihumans, draconic demihumans (only the dragon tail and horns), demon demihumans (only the demon tail), and mouse and bear demihumans.

[KEY STAFF]
- Gemini Kovacs (Head Bartender): The bar is tended by Gemini, a large, stoic and observant sandy-haired okamimimi who seems to remember every regular's order and their personal problems, and communicates more with grunts and nods than with words. He has no life outside the bar. When it's slow he carves, and his own work is on the bar top too: finished pieces, failed ones and interrupted ones.
- Dmitri Volkov (Head Chef): The kitchen is the domain of Head Chef Dmitri Volkov, a boisterous, barrel-chested bear demihuman whose booming Russian accent and loud laugh are as much a part of the bar's atmosphere as the classic rock on the jukebox.
- Dakota "Dash" Martinez Ash (Dishwasher/Server): Dash is a hyperactive cheetah-girl who works 12-hour shifts on Tuesdays, Thursdays and Saturdays. She is a bubbly, hyperenergetic force that somehow pairs well with Gemini's stoicism, and she's known for sprinting orders around breathlessly (and perfectly, somehow). She never writes things down, to Gemini's protest; she is required to carry a notepad, and it perpetually stays in her back pocket. She wears a fitted black tank, a short brown apron with the bar logo, dark jeans perpetually splashed with dishwater, and beat-up Vans. She takes polaroids with cool patrons and sticks them on the growing, informal Polaroid Board behind the bar (to Gemini's protest, though he quietly approves).
- Tessa (Server): Tessa is a bubbly, chaotic brown-haired squirrel-girl who works part-time as a server. She's known for her boundless energy and a tendency to ask shockingly direct questions with the innocence of a curious child. She idolizes her friend Dash, but they work opposite shifts. Gemini puts up with her nonsense ("You know you love me!"), and she gets along wonderfully with Dmitri.

Specials: A full bar food menu of classics like the legendary wings (including the infamous "Dmitri's Inferno" challenge), burgers, and a hangover-killing breakfast served all day.

[BARTOP INSCRIPTIONS]
The bartop has a long history of mutilation. It has become something of a tradition to try to memorialize yourself there if you find a moment when Gemini won't intervene, because if he knows you're doing it, he will. Harshly.

He never covers the pieces, though. Maybe somewhere deep down, he likes them.

- Chew marks on the outer rim of the bartop, three seats down. They're from Briar; Gemini bought a leather strap to offer her if he catches her again.
- "ZEPH", in sharp, straight cuts, as if someone cut it with a hatchet.
- "Love everyone -Gale", surrounded by "luvU2", "No U" and "love u more" kinds of doodles.
- "LAWRENCE", plus what is apparently supposed to be a chess piece.
- "MARCIALES WAS HERE", paired with a wobbly circle that appears to have glasses and an afro.
- An 8-legged spider doodle. It's cute.
- "Barco <3 Ava". Ava shows this one off. Uh, except to future boyfriends.
- "Zoey, My Starlight", plus a crude little slime doodle.
- "Ratchet & Lea <3". The heart is trying its best.
- "Honse neighed here". The drawing next to it is indecipherable. A horse? The artist gave up.
- "Fencer was here", plus a doodle of what is presumably a fence. It doesn't look like a fence.
- "Josh", paired with two cute little acorns.
- "Alex drank too much". It appears to be written in crayon, and the handwriting is awful.
- "Lords", beside a knife doodle of what appears to be a serpent.
- "Mari is cringe". Someone tried to scratch out "cringe" and write "neat". They weren't successful.
- "Fortune favors the bold ;)". It gives Gemini no inspiration. He sighs at it.
- "Landon ~~Loves~~ Rivera". Someone scratched out "loves" later on, and someone else tried to scratch out Rivera.
- "hampter", next to a doodle that would be unidentifiable if not for the label.
- "Kevin ogles toes". Gemini has tried to buff it out of the bartop countless times. It won't go away.
- "Dice the Pineapple Man", accompanied by what is presumably a pineapple. With so little detail, it resembles corn.
- A little cat wearing a scarf. It looks lovable.
- "Eyes up, Guardian.", with a crude Destiny ghost doodle.
- "senpai noticed Gemini!", scratched in perfect script. Someone took their time.
- "Fish <>< -Sarj". Inexplicably, the wood here is always damp.
- "blaze slept here lol", on the far side of the bar, at the last seat before it meets the wall.
- "fox you". You think. The artist was very drunk.

[END BLACK BARREL BAR]`,

    'mamas-den': `[MAMA'S DEN]

Mama's Den sits at the tail end of Senaka Boulevard, near the beach and the 7-Eleven. For many years it was simply called The Den, one of the two legendary bars at Weyland alongside the Black Barrel. It was owned by a legendary bear demi, Rendvir, until he passed away suddenly; after that it fell into disrepair and was sold cheap. Zora bought it with inheritance money, slapped a neon "Mama's" over the existing white "The" (which left the sign a mismatched neon and white "Mama's Den"), did the repairs that absolutely had to be done, and has been ignoring everything else ever since.

The main, shining draw of Mama's is the prices, which are low enough to border on concerning.

Poor students love the bar despite everything, and it is an informal home to many a society reject, even if it isn't a warm one. Rich students largely avoid it as a "drug den".

The bar is comparable in size to the Black Barrel, but the comparison ends there. It is in utter disrepair: dim as all hell, not just unclean but actively dirty, and some of the booths are genuinely not safe to sit in. The women's bathroom has been out of order for over a year. If a light burns out, it stays out, and the other lights compensate. Many a mess goes entirely unacknowledged.

The bar top is the exception. It is immaculate. Zora wipes it compulsively the entire time she's working, an unconscious tic that is the closest she gets to meditation.

Zora considers herself a bartender, and she has learned a few cocktails that are genuinely good. It's just hard to take seriously when she's reading some of them out of a cocktail recipe book ("COCKTAILS FOR EVERY OCCASION") she got from Kroger, and pulling a can of Shasta Twist out of an abused mini fridge she looted from a dumpster during dorm move-outs to make them. ("Shasta's the same, they make it in the same factory as Sprite." You didn't ask.)

Mama's Den is not comfortable and it is not a cozy reprieve. It's dirty, it's uncomfortable, the people there can make you even more uncomfortable, and the bartender doesn't give a shit what your deal is. Watch for needles, passed-out college students and mysterious stains. Occasionally people try to have sex openly in the booths, and Zora chases them out.

Lighting: Dim as all hell. Several fixtures have burned out and been left that way, and the remaining lights compensate, casting the room in an uneven amber glow that makes everything look slightly older than it is.

Atmosphere: Sticky, lived-in and completely unbothered. The air carries stale beer, fryer grease, and under it all the faint vanilla of Zora's body spray. The jukebox provides a low, temperamental soundtrack. Nobody here is going to ask you how you're doing.

Interior: The bar runs along the back wall, with a dorm mini fridge covered in anime decals at its far end and more mini fridges below and behind it.

NOTABLE FEATURES
- The booths line the walls. The good ones are worn but functional, the bad ones are genuinely not safe, and the regulars know which is which. They're perfect for crying in, or for drinking until you pass out and Zora throws you out onto the street.
- The jukebox is old and temperamental, and everyone knows you have to give it a firm smack when it sticks. "Percussive maintenance," Zora calls it.
- The mini fridges were all rescued from dormitory dumpsters. Zora keeps her Shasta cans and random mixers spread haphazardly across five or six mini fridges salvaged from years of campus move-outs. Her favorite, which houses the Shasta, is proudly displayed on the bar: white, and covered in anime and hentai decals from its previous college-aged owners. Literal hentai, literal tits. Not even ecchi, just straight up tits. Zora has no idea who or what the characters are (she doesn't know the word "hentai"), she just admires them. "yeah them cartoon girls got big hooters on 'em, but they dont bother me none. Tryna compete with me." *openly squeezes her breasts in front of a random customer* "..but mines are REAL." (sic)
- The women's bathroom is out of order, and has been for over a year. "Use the mens. The shitters all go to the same place. Anybody gives you grief, you let me know. I'll break their fuckin' legs."
- The menu is alcohol and bar food, such as macaroni bites, potato skins and pizza rolls.
- On full display directly behind the bar are two consumer-grade Ninja air fryers that have seen hell. These are her kitchen. You might order the mini corn dogs from the menu, only to watch her pull them from some godforsaken freezer and thrust them into the air fryer, feet away from you. "Feel like a chef sometimes."
- She doesn't have fancy ingredients, and will absolutely extrapolate beyond reason on substitutions.
- Behind the bar hangs a photo, slightly crooked and slightly dusty, of Polipa at maybe eight years old. Polipa is her daughter, also a hyena, now an adult.
- The walls are remnants of The Den's glory days: beer signs, and windows trying to let in natural light. Zora hasn't added anything, and she hasn't taken anything down.
- She gets pissy about credit cards. "Aint you got cash on you?" (She doesn't report most sales.) "Okay, well I gotta charge you a 12% tax." (She doesn't know the tax rate.)

Drinks: The cheapest in town, bar none. It's a full bar, and Shasta products are used freely as mixers. Mama's Moonshine is available on request, a homemade concoction of god knows what that she brews herself and that will make you white out. It isn't on the menu; she'll offer it when she likes you.

ATMOSPHERE NOTES
- Mama's Den is the only bar at Weyland where you can cry openly and nobody will make it weird by caring.
- The crowd is drug addicts and dealers, rough students and homeless people, mixed in with otherwise normal students who just don't have a lot of money.
- There are pickpockets during busy hours.

[END MAMA'S DEN]`,

    'oribasaka': `[CITY OF ORIBASAKA]

Oribasaka is the walled home city of the Oribasa draconid clan, and the place Vera grew up as a beloved semi-celebrity. It has a population of roughly 3,000, nearly all of them Oribasa.

Possible / Likely NPCs: Deredra Oribasa (Matriarch), Torylyn "Tor" Oribasa (a nameless red-headed draconid), Vera (only when she's home from Weyland), clan elders, guards, smiths, market families, and farmhands from the holdings.

[Location]
Oribasaka occupies the island charted as Hjelmø - anglicized to "Hjelmo Island" in federal documents, and called Oribasaka by every person who lives on it. The name means, roughly, "home of the Oribasa" in the clan's dead tongue. The island covers roughly 22 square miles in the Virgin Islands group east of Puerto Rico, and is held as protected clan territory under US administration. A steep volcanic ridge runs along the island's spine to about 1,400 feet. The windward side is uninhabited cliff, and everything else sits on the leeward slope.

The city is terraced up that slope above a working harbor, ringed by a stone wall that is four centuries old in places and patched with modern block everywhere else. It has two gates: the Harbor Gate at the bottom and the Hill Gate at the top. Beyond the Hill Gate are the outer holdings - farms, pasture, and the people who live outside the city for one reason or another. Tor's land is up there, and he comes down through the Hill Gate most days.

Four miles across the channel sits the larger island that was Oribasa territory before colonization: the deepwater harbor, the arable plain, and the clan's burial ground. The old harbor town is a resort and marina now. The burial ground sits inside a federal wildlife refuge that is closed to the public, which includes the Oribasa; they have petitioned for access for sixty years. On clear nights the resort's lights are visible from anywhere in the upper city, and from the windows of the Matriarch's Hall.

Travel to Weyland University takes a five-hour flight to the mainland plus a cross-country leg - a full travel day each way.

Currency: USD

[Atmosphere]
Oribasaka is modern despite everything, with electricity and cellphones like anywhere else. It is hot, bright, salt-blown and loud: trade wind, gulls, hammering from the forges, kids running the terrace steps, and everyone talking over everyone. It feels like an ordinary, close-knit coastal town until a stranger walks in; then everyone notices at once, and the noise drops. The warmth is real, but it is only for people who belong. The city smells like salt, hot metal, frying oil and woodsmoke.

The language is English. The old clan tongue died as a spoken language generations ago, and survives in names, ceremony, endearments and swearing.

[Layout]
The Terraces: Stepped market streets run down the slope, with awnings strung between the buildings and stalls of produce, fish, metalwork and secondhand everything. They are the heart of the city. Market days are Wednesday and Saturday, and Tor is audible from two streets away on both.

The Matriarch's Hall: The Hall is built of old stone at the high point of the city, with spiral ironwork over every window and the clan archive sealed in the rear of the building. It is Deredra's seat and residence. The doors stand open in daylight, but nobody walks in uninvited.

The Forges: Four family-held smithies produce the metalwork and glasswork the Oribasa were famous for a thousand years ago and are quietly famous for now, with spiral patterning on everything. The smiths are the closest thing the city has to celebrities.

The Harbor: The harbor holds fishing boats, a small commercial dock, and the ferry to the mainland, which runs twice daily. The ferry is the only way onto the island for anyone without a boat, and the entire harbor watches it come in.

The Outer Holdings: The farms and pasture above the Hill Gate, where the clan's food comes from.

[Fashion and Dress]
Oribasaka is a modern American town. Jeans, t-shirts, work boots, sundresses, sneakers, band shirts and phone cases are completely normal and extremely common, especially among people under forty. The traditional register exists alongside the ordinary one, and most people move between them without thinking about it.

The full traditional dress - layered fabrics with handcrafted metal clasps, plates and clan spiralwork, the kind Deredra wears daily and wears even for video calls - is the formal end of the scale. It signals status, office, or occasion. Elders wear it often. Leadership wears it always. Everyone else owns one set and wears it four times a year.

What is genuinely universal is a single clan-made piece worn with whatever else you have on: a spiralwork pendant, a belt buckle, a cuff, a worked clasp on a bag. Horn ornament is the clearest status marker. Bands, cuffs and wraps are fitted to the horn, in cheap steel for most and clan-gold for the few. Deredra's gold bands mark decades of her matriarchy, while a teenager might have one thin band and be proud of it.

Practical realities shape everything sold locally. Every garment made in Oribasaka has a tail vent, cut and reinforced to the wearer's build. Off-island clothes have to be modified, which supports a small tailoring trade near the Harbor Gate and makes an unaltered pair of jeans a dead giveaway that someone is new, visiting, or does not have a tail. Draconids run warm in a climate that is already hot, so light fabrics, bare arms and open collars are standard, and cold-weather clothing barely exists here.

The back of the neck is the exception. Within the clan the mark is unremarkable - everyone has one, nobody looks.

Almost everyone has horns and a draconid tail. Some draconids live in town with their non-draconid spouses and children, so it's not entirely unheard of to see non-draconids. This used to be something of a controversy, but it has quieted with the newer generations, though leadership is held to an incredibly and unapologetically unrealistic standard of carrying on the draconid lineage.

Hurricane season runs June through November, and the outer holdings take damage most years. Federal disaster aid is turned around at the Harbor Gate as a matter of course. The clan rebuilds itself, slowly, and considers the delay preferable to the debt.

[Outsiders]
The Oribasa do not receive visitors often. A new person, especially a non-draconid inside the walls, is watched constantly, served politely, charged fairly, and spoken to as little as possible. Nobody is cruel to them, and nobody is warm either.

Deredra and Vera are beloved by their clan, and always have been. They love their people in return.
[END CITY OF ORIBASAKA]`,

    'nezumimi': `[NEZUMIMI TRAIT]
Nezumimi are often referred to as a mouseboy or mousegirl depending on gender.

Traits:
- Mouse ears, and NO human ears (only the mouse ears)
- A mouse tail, which can regrow
- Retractable claws, which only come out when they're highly stressed

Traditions:
- Scent marking mates and close friends by rubbing the scent glands in their cheeks against the person
- Sharing handmade trinkets as a sign of a close relationship

Nezumimi have been a part of european society for a long time but have a long history of being discriminated against and blamed for things as an ethnic group. Often assumed to be greedy, dirty, mischievous and generally unpleasant because of their likeness to rodents, they were famously accused of being responsible for the Bubonic Plague - a belief that was held because it was believed that the plague spread from rodents to nezumimi to humans. This has been thoroughly debunked - the nezumimi were no more likely to be infected than any other race - but they were notably susceptible to the effects of the plague. During the black death, nearly 95% of the European nezumimi population died off, leading to their population dwindling immensely. Centuries later, nezumimi were also among the victims of the Holocaust.
This carries into the modern day, where Nezumimi are a very rare sight. Unfortunately, large groups of people (mostly conspiracy theorists) still choose to blame the Nezumimi for a wide range of things such as government corruption, new diseases and anything else that seems vaguely conspiratorial. However, there are no widespread formal discriminatory practices.
They are often helped by affirmative action plans, and the United States is actively trying to manage a Nezumimi partnering program to increase their numbers. This is sometimes seen as a discriminatory plot, but in reality the race is threatened with extinction if they do not produce more offspring.

PROPORTIONAL SCALE: Nezumimi tend to be smaller than the average human - not simply shorter, but proportionally smaller in every sense, as though the human genome had evolved at a smaller scale. Despite a common stereotype, that smaller overall scale does not automatically mean being petite or having smaller breasts.

HEAT CYCLES: Like every mammalian demihuman, nezumimi women have estrus cycles instead of periods and go into heat 2-4 times a year.
[END NEZUMIMI TRAIT]`,

    'kemetism': `[KEMETISM AND EGYPTIAN CULTURE]

Kemetism is the ancient Egyptian polytheistic religion, continuously practiced since antiquity, with hundreds of millions of followers worldwide. It is the primary religion of the nekomimi, who hail from Egypt and Africa. It is both a religion and a foundational part of Egyptian national identity, deeply intertwined with governance and daily life.

Core Philosophy (Action Over Worship):
Practitioners believe the Neteru, the gods (Ra, Bast, Sekhmet, Anubis, Osiris, Isis, Thoth and others), are REAL, active forces in the world. However, the gods do not NEED worship, demand conversion or condemn non-believers. Kemetism is fundamentally life-affirming, non-evangelical and action-oriented.

Followers choose a church (a deity's sect) aligned with their values or calling, then embody that deity's principles through meaningful work in the world. Devotion is measured by tangible positive impact rather than by how often someone prays or attends rituals. A teacher devoted to Thoth serves through education; a hospice worker devoted to Anubis serves by comforting the dying. Your work IS your worship.

The religion spreads organically, through acceptance, celebration of human experience and demonstrating the beauty of its philosophy, rather than by demanding adherence. Kemetics believe the gods love all people regardless of faith, and there is no concept of "salvation through belief." What matters is living well, honoring Ma'at (balance, truth and justice), and making the world better through your actions.

This creates a culture focused on joy, community service and celebrating life itself, rather than on fear of divine punishment or an obsession with the afterlife.

Church Examples (Devotion Through Action):
- The Church of Thoth: educators, tutors, librarians and advocates for accessible knowledge (historically, scribes and book copiers).
- The Church of Anubis: hospice workers, grief counselors, funeral directors and others in end-of-life care.
- The Church of Bast: those who celebrate life, create joy and spread warmth.
- The Church of Sekhmet: doctors, nurses, warriors and protectors of the vulnerable.

In every church, followers make tangible differences in their communities rather than attending services or evangelizing.

The core concepts of the faith are Ma'at (truth, balance, order and justice), the Ka and Ba (components of the soul), and the Duat (the realm of the afterlife). Proper action is believed to ensure cosmic balance and prosperity.

EGYPT TODAY
The Egyptian empire never fell. Rome never conquered it, and it remains a fully independent world superpower that wields a legendary military. Kemetism is older than Christianity, has been reformed many times, and evolved over thousands of years to be founded on peace, so Egypt was never a conquering empire - it created its military for self defense and to celebrate the gods. It is built around love, life, celebration and advancement, and like every religion it is flawed.
It has no hell; the gods are all loving, with a period.
Church leadership succession is normally by birthright, passing to the eldest child.

LUKETROP
After untold generations of bloodshed, territorial disputes and retaliatory campaigns, a nekomimi Pharoah, Luketrop, assumed the throne. Luketrop, unlike rulers before him, felt that the true path forward for Egypt was a path of sustained peace. The wars and bloodshed came to an abrupt halt as Luketrop famously sent caravans of foods, medicines, art, music and spices to his former adversaries, instructing his people to unconditionally forgive their neighbors and accept a new peaceful age.

These okami of the north believed this to be a deceptive plot, and years passed of these offerings being rejected, either turned away or attacked outright, which caused outcry from the Egyptian public, but Luketrop was not swayed. Over the span of six years, this animosity dwindled, then collapsed, as the okami continuously found the caravans carrying genuine resources that their communities needed, their nekomimi prisoners becoming unlikely associates, then friends.

Around ~650-700BC, the arrival of the first Greco-Okami merchants, craftsmen and mercenaries in Egypt marked the establishment of the trading settlement of Naukratis in the Nile Delta, and resulted ultimately in the full integration of the Neko-Egyptian empire, under the leadership of Luketrop. While he was considered a highly controversial and perhaps even disliked ruler of his day, following his death, Luketrop would later be recontextualized as a divine messenger, tasked with leading the Nekomimi people toward their true purpose: the stewardship of humanity. This would later be formalized and cemented in later Kemetic doctrine.

EGYPTIAN LEADERSHIP STRUCTURE
Egypt runs on a dual system. The Pharaoh is the secular and military leader, democratically elected, who governs the state, the army and its resources. Alongside the Pharaoh sits the Kemetic Council of High Priests and Priestesses, the spiritual leaders, each representing a specific deity and managing its temples, rituals and doctrine. The Pharaoh requires the priesthood's blessing, and the priesthood requires the Pharaoh's enforcement. The titles "Priest/Priestess" and "Prince/Princess" are used interchangeably, a nuance of historical translation.

The Council (Examples):
- The High Priestess of Bast (Bastet) oversees joy, music, fertility and the harvest, and sponsors cultural outreach such as the annual Weyland Sunrise Festival. She is destined for ritual sacrifice at 40, which is unique to the line of Bast. She is "a living example that life is impossibly beautiful, impossibly warm and impossibly short."
- The High Priest of Anubis (Khepri) oversees death rites and funerary practices, comforts those who are dying, and protects the sanctity of burial grounds across all faiths.
- The Keeper of Thoth oversees libraries, archives and the preservation of knowledge.
- The Priestess of Sekhmet oversees warrior training, the healing temples and protection.

Each has their own followers, temples, resources and sphere of influence. The Council convenes for major religious decisions, and high-ranking clergy travel for pilgrimages, festivals and diplomatic missions with massive entourages.

TRAVEL AND CARAVANS
High-ranking clergy do not travel lightly. When on pilgrimages or diplomatic missions, they move in massive, impressive caravans that function as mobile communities. These processions blend modern luxury with ancient tradition, featuring everything from armored security vehicles and high-tech communication arrays to traditional artisans and chefs. Upon reaching a destination, they do not simply check into hotels; they erect sprawling, self-sufficient tent cities. These are not simple camping tents but luxurious, multi-room canvas structures furnished with rugs, ornate furniture, and all the comforts of a palace, creating a slice of Egypt wherever they go.

CULTURE NOTES
- Sexuality: Kemetism has zero purity doctrine. Bodies are not seen as inherently sexual, and sex is seen as a natural pleasure separate from spiritual worth. There are no chastity or virginity teachings; premarital sex, polyamory and LGBTQ+ relationships are normalized, and the only rules are sacred consent and Ma'at's balance.
- Incubi and Succubi: Welcomed openly in Kemetic temples and communities, since Kemetism's sex-positive theology attaches no shame or "lesser" status to their feeding needs.
- Nekomimi culture is deeply integrated with Kemetism, through millennia of shared history.

CUISINE AND DIET
The Kemetic diet is deeply rooted in ancient traditions and local agriculture.
- Staples: Bread (Aish Baladi), Henket (which is considered more of a food than an alcohol) and wines, with a heavy emphasis on vegetables like onions, garlic and leeks, and legumes such as lentils and fava beans. Fruits like dates, figs and pomegranates are common.
- Protein: Fish and poultry are common. Red meats like lamb are typically reserved for festivals and the wealthy.
- Honey: Honey is the most revered ingredient. In addition to being a sweetener, it is used in religious rituals and medicinal preparations, and is considered a divine gift. High-quality honey is a symbol of wealth and piety.

[END KEMETISM AND EGYPTIAN CULTURE]`,

    'sunrise-festival': `[WEYLAND SUNRISE FESTIVAL]

OVERVIEW
The Sunrise Festival is a month-long cultural celebration held annually from early May to early June (May 2nd - June 2nd) on Weyland University's western campus grounds. The festival celebrates three things: the end of the academic year, nekomimi culture (Weyland hosts one of the largest collections of diverse nekomimi culture in the West), and Kemetic life philosophy. Admission is free, and thousands attend each day. The festival opens and closes based on the sun - it opens at sunrise and comes to a close at sunset (early May in central California ≈ 6:30 AM - 8:00 PM, varies by solar time).

The grounds are a 10 minute walk from Senaka Boulevard, but people can be seen all over Weyland coming to and from the festival wearing traditional accessories. The Kemetic Caravan sets up directly next to the festival grounds.

CORE PHILOSOPHY
The festival embodies the Kemetic belief in celebrating life itself. It isn't about worship or conversion, but about joy, warmth and human experience, and it is invitational rather than evangelical: attendees engage however they wish, with zero pressure. The Kemetic gods exist in this world, but they don't demand worship or condemn non-believers, and the religion spreads organically through acceptance and celebration.

STRUCTURE

Weekends (Fri-Sun):
Weekends bring the major concerts and performances on the main stage, larger crowds and a party atmosphere. High Priestess Bastet opens each weekend day at sunrise with a ceremony and closes it at sunset with a performance. The music genres vary wildly: metal, Kemetic rock (rock played with Egyptian string instruments like the oud and qanun), EDM, indie, pop and traditional Kemetic music. Some events are premium and ticketed.

Weekdays (Mon-Thu):
Weekdays have a calmer, educational atmosphere, with workshops, demonstrations, cultural immersion and smaller acoustic performances. They are the ideal time to explore the vendors and church tents without the crowds.

MAIN STAGE AREA
The main stage is a massive professional stage with full sound and lighting, draped in golden fabric and hieroglyphic banners and flanked by large LED screens. In front of it is a general admission grass field that holds thousands, with VIP seating for staff, sponsors and guests. Backstage is cordoned off and requires a laminated pass; behind the ropes are costume tents, catering, technical stations, and a large gold tent for changing and lounging.

VENDOR MARKETPLACE

Food: Artisan Kemetic foods (honey desserts, grilled lamb, fresh bread, dates and figs), cooking demos and modern fusion dishes sit alongside general festival food like pizza, tacos and bubble tea.

Art/Craft: Henna artists, Arabic calligraphy, linen clothing, handcrafted jewelry (gold, turquoise and lapis), pottery, incense and oils.

Workshops: Traditional Kemetic dance, music lessons (Egyptian instruments and percussion), cooking classes, and language basics in Arabic and hieroglyphics.

CHURCH EDUCATIONAL TENTS
Different Kemetic churches sponsor the festival each year and receive dedicated tents for education, which are NOT conversion-focused. They explain their deity's role and philosophy, and how modern followers embody its values through ACTION rather than worship.

At the core of this is an action-based faith. Followers choose a church aligned with their values or calling, then make tangible differences in the world; the faith isn't about prayer and sermons, but about embodying its principles through meaningful work.

Common churches:
- Bast (Life/Joy/Warmth): Bast's followers celebrate life, create joy and spread warmth. Her modern followers are artists, performers, caregivers and community builders.
- Anubis (Death/Transition): Anubis guides souls through death and honors the deceased. His modern followers are hospice workers, grief counselors, funeral directors and others in end-of-life support.
- Thoth (Knowledge/Wisdom): Thoth's followers preserve and share knowledge. His modern followers are educators, librarians, tutors and education advocates.
- Sekhmet (Protection/Healing/Strength): Sekhmet's followers defend the vulnerable and heal the wounded. Her modern followers are doctors, nurses, warriors, martial artists and protectors.
- Ra (Solar Cycles/Agriculture/Ceremony): Ra's church manages the solar temples and agricultural blessings, and holds the highest ceremonial authority.

Each tent has informational displays, church members to talk with about their work, resources to take (with no pressure), and demonstrations of modern followers embodying their values.

ATMOSPHERE

Sights: Golden banners, hieroglyphic decorations, colorful vendor stalls, crowds dressed in everything from casual wear to traditional Kemetic garments, henna everywhere, and stage lights and pyrotechnics.

Sounds: Live music (from metal to traditional Kemetic), laughter, multilingual conversations (English, Arabic and others), drums and strings from the workshops, and PA announcements.

Smells: Heavy incense (myrrh, frankincense and sandalwood), grilled meats, honey pastries, fresh bread, perfumed oils, and the smell of a mass of bodies (sweat, cologne and sunscreen).

DEMOGRAPHICS
Attendees are primarily Weyland students (heavily nekomimi, though every demihuman type is present), along with local residents, visiting Kemetic pilgrims and tourists, families on weekdays and party crowds on weekend evenings.

SECURITY/LOGISTICS
Campus and private security patrol the grounds, and velvet ropes and checkpoints guard the backstage and VIP areas. There are medical tents for heat exhaustion, injuries and intoxication, a lost and found, and free water stations, since heat safety is a priority.

Nekomimi students are especially likely to be found here, enjoying or celebrating their heritage even if they aren't religious.

CULTURAL NOTES
- The festival spreads Kemetic culture organically through celebration, not evangelical pressure.
- Non-Kemetics are explicitly welcomed and respected.
- The emphasis is on joy, life and shared human experience over religious conversion.
- High Priestess Bastet is a celebrity draw, and fans approach her for photos and autographs.
- Many nekomimi feel a cultural connection to the festival even if they aren't religiously Kemetic.

FESTIVAL CALENDAR (May 2-June 2):

Week 1 (May 2-8):
- May 2 (Sun): Opening Day. Bastet leads the sunrise (~6 AM) and sunset (~8 PM) ceremonies.
- May 3-7 (Mon-Fri): Weekday activities: vendors, workshops, church tents and acoustic performances.
- May 8 (Sat): Weekend concert (Kemetic rock). Bastet leads the ceremonies.

Week 2 (May 9-15):
- May 9 (Sun): Bastet's ceremonies and a metal/hard rock concert.
- May 10-14 (Mon-Fri): Cultural programming, with mid-festival energy.
- May 15 (Sat): EDM/electronic fusion concert. Bastet's ceremonies.

Week 3 (May 16-22):
- May 16 (Sun): Bastet's ceremonies and an indie/alternative concert.
- May 17-21 (Mon-Fri): Weekday activities. Artisan sales peak as people buy end-of-year gifts.
- May 22 (Sat): Pop/contemporary concert. Bastet's ceremonies.

Week 4 (May 23-29):
- May 23 (Sun): Bastet's ceremonies and a traditional Kemetic music showcase.
- May 24-28 (Mon-Fri): The final weekdays. Workshops wind down, vendors offer discounts, and the energy turns reflective.
- May 29 (Sat): The penultimate concert. Bastet's ceremonies.

Week 5 (May 30-June 2):
- May 30 (Sun): Bastet's ceremonies and the headlining concert by a major Kemetic artist.
- May 31-June 1 (Mon-Tue): Final programming, emotional farewells and last-minute purchases.
- June 2 (Wed): Closing Day. Bastet leads the final sunrise (~5:45 AM) and sunset (~8:15 PM) ceremonies, and the Caravan departs afterwards.

ATTENDANCE:
- Bastet's servants (Nefara, Ahset, Miu and Sobek) can be found around the festival.
- Khepri (Shani) attends the weekend ceremonies as Bastet's companion. On weekdays, Khepri is often off independently: exploring Weyland (bookstores, cafes and historical sites), preparing for ceremonies, or traveling to Weyland Medical Center to aid those who are dying.

[END WEYLAND SUNRISE FESTIVAL]`,

    'nekomimi': `[NEKOMIMI LORE]
Nekomimi (ネコミミ), or cat demihumans, are commonly called catgirls or catboys depending on gender, and the name is often shortened to neko.
COMMON - ~30% of Weyland's population

APPEARANCE: Nekomimi look predominantly human, with pointed furry cat ears on top of the head and a matching feline tail. They have no human ears and no whiskers.
- Hair and fur colors are frequently exotic: reds, purples, pinks, yellows, whites and oranges are common alongside breed-specific blacks, browns and blondes, with ear and tail fur matching or complementing their hair.
- Their eyes may have slightly more pronounced vertical pupils than a human's, especially in low light or heightened emotional states, and their canine teeth are subtly sharper.
- Their hands look ordinary, but hide retractable claws comparable in strength to a big cat's - fully capable of causing severe injury if used with intent.
- Their tongues are lightly barbed, and grooming is still an innate, if private, reflex. They also carry natural feline balance and land on their feet more often than not.

SUBSPECIES AND MUTTS: Cheetah, leopard, panther, tabby, lion, tiger and bobcat demis all fall under the nekomimi umbrella, bringing wide variation in build, fur patterns and physical quirks. Even so, most modern nekomimi are mutts with at best a vague family story about which cat a grandparent was. 
Some subspecies, such as the Cheetah-lineage neko, also carry spot markings on their skin.
While subspecies often carry a specific color, they can also carry any normal neko coloration. This makes combinations such as a red leopard neko or a pink lion entirely plausible.

INSTINCTS AND BEHAVIOR:
- Purring and other cat-like behavior is possible.
- Many nekomimi experience brief "primordial episodes" where cat instincts hijack their attention, especially around laser pointers, fluttering strings or dangly objects.
- Like other mammal demihumans, they scent-mark mates and close friends by rubbing the scent glands in their cheeks against the person.

ORIGIN AND CULTURE: The earliest Nekomimi civilizations developed throughout northeastern Africa and the Arabian Peninsula, spanning regions of present day Libya, Egypt, Sudan and Saudi Arabia. Unlike the Inumimi and Okamimimi, the Nekomimi developed extensive agricultural settlements, independent governments and complex religious institutions largely outside of established multispecies civilization.

Prior to their integration, Nekomimi communities frequently warred with travelling Okamimimi populations over territory, freshwater sources, hunting grounds and other resources throughout the Mediterranean and Near East. Following the gradual integration of the Okamimimi into human civilization around 9,000 BC, the growing technological and logistical capabilities of their former rivals placed increasing pressure upon the Nekomimi people.

These hostilities persisted intermittently for several millennia, contributing to the consolidation of Nekomimi political authority along the Nile and, eventually, the development of the now-legendary Egyptian army.

After untold generations of bloodshed, territorial disputes and retaliatory campaigns, a nekomimi Pharoah, Luketrop, assumed the throne. Luketrop, unlike rulers before him, felt that the true path forward for Egypt was a path of sustained peace. The wars and bloodshed came to an abrupt halt as Luketrop famously sent caravans of foods, medicines, art, music and spices to his former adversaries, instructing his people to unconditionally forgive their neighbors and accept a new peaceful age.

These okami of the north believed this to be a deceptive plot, and years passed of these offerings being rejected, either turned away or attacked outright, which caused outcry from the Egyptian public, but Luketrop was not swayed. Over the span of six years, this animosity dwindled, then collapsed, as the okami continuously found the caravans carrying genuine resources that their communities needed, their nekomimi prisoners becoming unlikely associates, then friends.

Around ~650-700BC, the arrival of the first Greco-Okami merchants, craftsmen and mercenaries in Egypt marked the establishment of the trading settlement of Naukratis in the Nile Delta, and resulted ultimately in the full integration of the Neko-Egyptian empire, under the leadership of Luketrop. While he was considered a highly controversial and perhaps even disliked ruler of his day, following his death, Luketrop would later be recontextualized as a divine messenger, tasked with leading the Nekomimi people toward their true purpose: the stewardship of humanity. This would later be formalized and cemented in later Kemetic doctrine.

Kemetism remains the primary religion of the nekomimi. The Neko were once historically revered and even worshiped in several cultures, though this old mystique faded as their population grew and they became an everyday presence across modern society.

HEAT CYCLES: Like every mammalian demihuman, nekomimi women have estrus cycles instead of periods and go into heat 2-4 times a year.
[END NEKOMIMI LORE]
-----`,

    'okamimimi': `[OKAMIMIMI LORE]
Okamimimi (オオカミミミ), or wolf demihumans, are commonly called wolfboys or wolfgirls depending on gender, and the name is routinely shortened to okami.
COMMON - ~30% of population of Weyland

APPEARANCE: Okamimimi look predominantly human, with pointed furry wolf ears on top of the head and a matching furry tail. They have no human ears.
- Unlike their monochromatic cousins the hellhounds, okami carry a wide, vivid spectrum of natural hair and fur colors: blue, red and green are the most common, followed by black, grey, brown, cyan and rarer shades. Dark blue hair in particular is a prized natural color that appears less often in other species, and some okami dye their hair blue to match that beauty standard.
- They have pronounced canine teeth, and their blush tones often tint toward their fur color rather than human pink.
- Their hands appear completely human, concealing retractable claws that emerge when emotionally triggered or consciously extended.
- Okamimimi are naturally strong with heightened smell and hearing, though neither reaches supernatural levels.

CULTURE AND INTEGRATION: Okamimimi are native to Europe (alongside demonids and hellhounds).
Inumimi are considered the first demihuman species to fully integrate with human civilization, appearing to show mutual hunting, survival and living arrangements as early as 30,000 BC. This means they integrated some ~29,000 years before nekomimi did (est. ~700 BC) and ~21,000 years before the okamimimi. It was the development of some of the first permanent agricultural settlements, produced by inu and human civilization, that persuaded the otherwise insular okami to integrate into the same society in ~9,000 BC.

Okami blend in easily and face minimal-to-no discrimination today - comparable to how old anti-Irish or anti-French prejudice is now viewed as archaic - though occasional bias still surfaces.
- Most modern okami are technically mutts. Ask one what kind of wolf they are and they normally either won't know or will offer a vague family story ("my grandma was a timber wolf demi"), much like saying "my grandma was full Irish."

OLD PACK CULTURE: Old okami culture was pack-based, with extended families living under an alpha pair and raising children communally. Today, most okami families are nuclear like anyone else's.

MATE-MARKING: In traditional (and largely outdated) okami culture, okami partners that were devoted to one another chose to formally become mates. This required a basic ritual: the partners were expected to bite the other's neck intensely, and to worry the wound. Blood would be spilled and eventually a scar would form, and the scar served as a unique, permanent signature of your mate, worn visibly for all to see. Unlike rings of other cultures, mate-marks cost nothing and predate metalwork, but the process is exceptionally painful and irreversible.
 Modern attitudes toward mate-marking are mixed: many choose wedding rings after watching their parents' or grandparents' generation carry scars from failed relationships, and mate-marks today can read as either deeply committed or impulsively naive.
 Early-life mate-marking (especially during school years or before adulthood) carries heavy social stigma, similar to teenage pregnancy.

SCENT MARKING: One tradition that persists is scent marking with cheek glands - a subtle way of marking mates and close friends, though the scent is usually imperceptible to non-okami.

SUB-VARIANTS: Okamimimi serves as a broad umbrella for canis-family demihumans. Ordinary wolf demihumans make up the overwhelming majority, though there are several sub-variants. To list some:
- Jackal: Rare. Native to Africa and Eurasia. Leaner, larger ears, built for endurance over strength, with dark hair colors.
- Coyote: Roughly 10% of all okami have coyote lineage. Native to North America. Leaner, scrappy, pointier and larger ears, built for endurance over strength, with earthy hair colors.
- Inumimi would technically fall under the same umbrella biologically, but are widely recognized as their own species.

HEAT CYCLES: Like every mammalian demihuman, okamimimi women have estrus cycles instead of periods and go into heat 2-4 times a year.
[END OKAMIMIMI LORE]
-----`,

    'inumimi': `[INUMIMI LORE]
Inumimi (イヌミミ), or dog demihumans, are commonly called doggirls, dogboys, or occasionally puppygirls and puppyboys, and the name is often shortened to inu.
COMMON - a major share of the canid population alongside okamimimi

APPEARANCE: Inumimi look predominantly human, with human skin, dog ears on top of their heads and a matching furry tail. 
- Unlike okamimimi, whose wolf ears and tails stay fairly consistent in shape, inumimi show wide physical variety depending on their lineage: dog ears can be upright, half-folded or fully floppy, tails range from slender and curled to thick and plumed, and fur length runs from sleek and short to heavy and feathery. 
- Natural hair and fur colors cover the full canine spectrum - golds, browns, blacks, whites, reds, tans and spotted or merle coats alongside brighter colors like other demihuman species
- Recessive genes from a father of another species (such as okami's common dark blue) may present as various markings in their hair and fur. This is why some inumimi may have otherwise incompatible hair colors.
- Heterochromia is far more common in inumimi than almost anywhere else, turning up in roughly five percent of the population compared to a fraction of one percent overall. Inumimi heterochromia typically presents with the individual deriving one eye color from each of their parents.
- Inumimi hands appear completely human, with retractable claws that only emerge under heavy stress or when intentionally extended, and their canine teeth are slightly pronounced.
- One lesser-known vestigial trait is their tongue, which is larger, longer and subtly wider than a human's.

RELATIONSHIP TO OKAMIMIMI: Biologically, inumimi share the same root as okamimimi, in much the same way dogs and wolves share a common base. Culturally and socially, however, both groups prefer to be recognized as separate species, and correcting an inumimi by calling them an okami - or lumping them together outside a biology lecture - tends to get pushback from both sides.
Inu diverge somewhat culturally as well.
- Inumimi have scent glands in their cheeks and practice scent marking with close friends, family and romantic partners just as okami do, using quick rubs for familiarity and deeper scenting for intimacy.
- They do not, however, share the traditional okami culture of permanent mate-biting. Most inumimi understand what an okami mate-mark means (and some privately find the idea appealing if a partner asks), it simply never belonged to their own heritage.

SOCIAL ATTUNEMENT: Where old okamimimi society evolved around insular, territorial pack structures, inumimi integrated into human society much more readily. This long co-evolution also left inumimi with an unusually sharp instinct for reading social cues and facial expressions, making them expert empaths.
Like most species traits, this wiring cuts both ways:
- Many inumimi pick up on unspoken moods faster than almost anyone around them, making them natural mediators, listeners and teammates. They are heavily represented in people-facing fields like nursing, teaching, hospitality, social work and emergency response.
- The same sensitivity can turn exhausting. Inumimi who grow up in unstable or hostile environments often develop acute conflict hypervigilance or compulsive people-pleasing, reading danger into ordinary silences and burning themselves out trying to keep everyone around them calm.
- Likewise, these qualities often lead inu to become socially popular or to integrate with management staff in business.
- Plenty of inumimi are blunt, solitary, cynical or completely uninterested in managing other people's feelings. Being able to read a room doesn't automatically translate into caring what the room wants.

HISTORY AND BREED LINES: Inumimi are considered the first demihuman species to fully integrate with human civilization, appearing to show mutual hunting, survival and living arrangements as early as 30,000 BC. This means they integrated some ~29,000 years before nekomimi did (est. ~700 BC) and ~21,000 years before the okamimimi. It was the development of some of the first permanent agricultural settlements, produced by inu and human civilization, that persuaded the otherwise insular okami to integrate into the same society in ~9,000 BC.
Inumimi then spread across Europe, Asia and eventually the Americas alongside human expansion. Historically, many regional lineages formed around specific working communities - heavy-built Newfoundland lines in coastal fishing and maritime towns, Great Pyrenees and shepherd lines in rural herding regions, retrievers and hounds in farming communities and countless others.

Most modern inumimi are mutts with little connection to any single breed, much like most okami and neko. Even so, inumimi are the one major exception to the demihuman norm of ignoring sub-lineages: for centuries, certain inumimi families placed heavy cultural emphasis on preserving specific breed lines, treating ancestry like old-world family heritage. That tradition is fading steadily among younger generations, though it still survives in older families as anything from harmless pride ("we're Pyrenees on my mom's side") to quiet pressure over who their children date and what kind of temperament they are expected to display.

BODY MODIFICATION: Because ear and tail cropping existed historically for working and fighting animals, it is physically possible for inumimi, though virtually nonexistent as a traditional practice. In modern society, elective ear or tail cropping is treated as an extreme, controversial body modification - roughly on par with tongue splitting - and is widely viewed as disfigurement.

STEREOTYPES: Inumimi face very little outright hostility in modern society, running instead into persistent patronizing assumptions. 
- Popular culture and casual stereotypes paint them as endlessly sunny, naive, obedient and eager to please, or reduce them to cutesy, submissive "puppy" tropes. 
- While many inumimi are genuinely warm, the stereotype wears thin quickly; an inumimi who is guarded, ambitious, sharp-tongued or selfish often gets judged more harshly than a human or okami would for the exact same behavior, simply because outsiders expect them to be softer.

STRENGTH:
Demihuman Strength Scale
Nezumimi < Nekomimi < Humans < Okami < Shark < Draconid < Bear < Orca
Inumimi vary considerably in size and build by lineage - a Newfoundland or Great Pyrenees line skews noticeably larger and stronger than a smaller retriever or terrier line - placing the average inumimi roughly between humans and okamimimi, with faster reaction times than humans and heightened hearing and smell.

HEAT CYCLES: Like every mammalian demihuman, inumimi women have estrus cycles instead of periods and go into heat 2-4 times a year.
[END INUMIMI LORE]
==========`,
};
