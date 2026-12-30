// Weyland-NaraNet/app/tourScript.js
//
// Nara's App Tour: THE script. One copy, played by the real tour inside NaraNet (app/tour.js) and by the dev
// script editor (dev/tour-editor.html, which never ships). Edit lines here, or in the editor and bake its
// export in. Card ids in the editor are positional (t.N, t.N.o1.t.K), so adding or removing an item shifts the
// ids after it and orphans any saved review notes on them: give a line a face with n(text, face) instead of a new
// v() item, and put screen directions in the cue's second argument instead of a new cue.
//
// Screen directions (read only by the real tour; the editor shows just the text):
//   cue(text, { tab, spot, look, toasts, close, map })
//     tab     'home' | 'mix' | 'status' | 'usage'  switch to that tab
//     spot    a selector (or a list: the first one on screen wins), '@model' = the model the player put on
//             the map; null or missing = no spotlight (the app is dimmed instead)
//     look    selectors to outline with NO dim ("take all of this in"); '@screen' = the visible part of the
//             open tab, '@modelRow' = the row of the model they picked in the core sheet
//     clear   true = scroll the spot/frame clear of Nara herself, not only of the text box (when it fits)
//   Where Nara stands is set per line, never worked out automatically: v({ side, mirror, fade }) or
//   n(text, { art, side, mirror, fade, ... }). side 'left' | 'right' slides her to that edge until her near eye is
//   just inside it (both eyes always stay on screen); mirror flips her left to right; fade makes her see-through.
//     toasts  true = the three error toasts are up
//     close   true = close whatever sheet is open (the tour's core-model sheet keeps its picks on the tour map)
//     map     'hide' = the tour's own empty map replaces theirs (theirs is untouched), 'show' = theirs again
//   A cue replaces the whole screen state, like a new stage direction: no spot, no toasts, no sticker, unless it
//   says so. cue('') clears everything.
//   tap(you, { target, zone, prepare, light, wrong, after }) and act choose options: the real element the player
//     must tap. zone = a bigger area that counts as tapping it; prepare = a named setup step the app runs first
//     ('extOpenRouter'); light = frame it instead of dimming the rest; wrong = { zone, say }: a tap there gets
//     that line as a toast; after = screen directions applied once the tap is done.
//   v({ ..., blur: true }): blur the app behind her (cleared by the next cue).
//   v({ ..., focus: true }): she has the stage again (spot and frames cleared, the app dims behind her).
//   More per-line staging (v() or n(text, {...}), carried on until changed):
//     x, y    nudge her by a share of the phone's width / height (y up hides her behind a top box, down behind a
//             bottom one); hide: true = no picture for the line; zoom: 1.3 = 30% bigger; dim: 'deep' = much darker app.
//   n(text, { cue: {...} }): the line sets the screen itself, like a cue() right before it (no new item needed).
//   cue extras: align 'top' | 'bottom' = scroll the spot to the top / bottom of the free space; span: [selectors] =
//     the spotlight covers all of them as one area (the spot only decides the scrolling).

// Every face the tour can use. vn-* are the Message Hacker portraits; chibi-* are NaraNet's tab chibis
// (different outfits and props, and the head sits smaller in the frame, so check scale when one is used).
export const FACES = [
  'vn-warm', 'vn-talk', 'vn-think', 'vn-smug', 'vn-stars', 'vn-scream', 'vn-fisheye', 'vn-deadpan', 'vn-scowl', 'vn-cry', 'vn-wipe',
  'chibi-network', 'chibi-mix', 'chibi-course-correction', 'chibi-status', 'chibi-community-limit', 'chibi-usage', 'chibi-switchboard',
  'chibi-unplug', 'chibi-no-data', 'chibi-rec-07', 'chibi-rec-09', 'chibi-rec-10', 'chibi-rec-06', 'chibi-rec-04',
];

// ---- script helpers (keep the TOUR readable) ----
// n(text, face): the optional face is set as the line shows and carries on, like a v({ art }) just before it would.
// It exists so a face can be given to a line without adding an item to the list (which would renumber card ids).
export const n = (t, face) => (face ? ['nara', t, face] : ['nara', t]);
// cue(text, at): `at` = what the real app does (see the header). The editor only shows the text.
export const cue = (t, at) => (at ? ['cue', t, at] : ['cue', t]);
// sticker(text, tab): `tab` (network | mix | status | usage) slaps it centred on that tab of the mock screen.
export const sticker = (t, tab = '') => ['sticker', t, tab];
export const TAB_INDEX = { network: 1, mix: 2, status: 3, usage: 4 };
export const v = o => ({ vis: o });
export const tap = (you, extra = {}) => ({ choose: [{ you, act: true, ...extra }] });

/* =====================================================================================
   THE TOUR. Lucky's own lines are marked // L (word for word from his notes).
   ===================================================================================== */
export const TOUR = [
  { mark: 'intro', label: 'Intro' },
  v({ art: 'vn-warm', size: 'huge', pos: 'center', box: 'bottom', tint: null, over: true }),
  cue('Tour opens. Nothing floating behind her this time. Nara is blown way up, in front of the text bubble, her chest fading into its top edge.', { tab: 'home' }),
  n('HEY! Hey hey! Sorry um- Hi! \nMy name is **NARA**!\nYou might know me already, but basically you and me are best friends!'), // L
  v({ art: 'vn-talk', size: 'normal', over: false }),
  cue(''),
  n('**Welcome to NaraNet!** I basically made this app so that people like YOU could fiddle with models a little more and maybe even make the whole thing a little fun!'), // L
  v({ art: 'vn-think' }),
  n('Really fast, do you mind if I show you around? I\'m warning you, it can be [[***SCARY***]] without an adorable guiiiiide!~'), // L
  { choose: [
    { you: 'Sure, show me around', set: { tour: 'yes' }, then: [
      v({ art: 'vn-stars', fx: 'pop' }),
      n('HELL YEAH! I ***like*** you! I totally knew we were best friends! Called it!'),
      v({ art: 'vn-scream', fx: 'shake' }),
      n('Okay okay okay. Follow me!!'),
    ] },
    { you: 'Nah, I\'m good', set: { tour: 'no' }, then: [
      v({ art: 'vn-warm', fx: 'shake' }),
      n('AWWWwww!! Are you suuuuUUUuure? I\'m a really cute guide!! Pleeease?'), // L
      { choose: [
        { you: '...okay, fine', set: { tour: 'yes' }, then: [
          v({ art: 'vn-scream', fx: 'pop' }),
          n('YAY! Yayayayyy! I thought for sure you were gonna be a dummy and skip the cutest lesson of your entire life! You scared me!'), // L
        ] },
        { you: 'Still no', set: { tour: 'no' }, then: [
          v({ art: 'vn-smug', pos: 'left', mirror: true }),
          cue('Spotlight on the settings gear, top right. Box and Nara stay low and to the left so the gear is clear.', { spot: '#openSettings' }),
          n('aww. Ooookay. Well you have fun!! You can always summon me with the settings menu if you change your mind.~'), // L
          v({ art: 'vn-warm', mirror: false }),
          n('Be goOOood!~'), // L
          { end: 'Tour skipped. NaraNet opens normally.' },
        ] },
      ] },
    ] },
  ] },

  // ---------------- NETWORK ----------------
  { mark: 'network', label: 'Network' },
  v({ art: 'vn-talk', size: 'normal', pos: 'center', box: 'bottom', side: null, mirror: false, fade: false }),
  cue('', { tab: 'home' }),
  { if: ['returning', 'yes'], then: [
    n('Oh! **You already have a map** I guess?? \nUmmm- I\'m gonna hide it for a sec and \nwe\'re pretending you\'re NEW, okay? \nJust **ROLEPLAY like a NEW PERSON**', 'chibi-status'),
    cue('Their map is set aside (saved, not deleted). The map is empty now.', { tab: 'home', map: 'hide' }),
  ] },
  cue('Network tab. No dim: a frame around the whole visible page and one around the Network tab button. Nara scoots right until her eye nearly touches the phone\'s edge.\n\n(When describing models, the focus should be on nara, background blurred)', { tab: 'home', map: 'hide', look: ['#t-home', '@screen'] }),
  // Facing (Lucky, 2026-12-08): she looks at what the line is about. Each pose faces one way in its art (vn-talk,
  // vn-think, vn-stars, chibi-network/status/usage/rec-06 look right; vn-smug, vn-deadpan, chibi-course-correction,
  // chibi-community-limit, chibi-switchboard, chibi-unplug look left); hanging upside down and mirror each reverse it.
  v({ art: 'chibi-network', side: 'right', mirror: true }),
  n('Okay so- first stop, this is the **Network** screen!\nThis is where you pick out your models!'),
  v({ art: 'vn-think', focus: true, side: null, mirror: false }),
  n('Oh- you know what **models** are, right?'),
  { choose: [
    { you: 'Yeah, I know', set: { knowsModels: 'yes' }, then: [
      v({ art: 'vn-smug' }),
      n('**Sweet**! I wont cover the turbo basics then.~'),
    ] },
    { you: 'Not really...', set: { knowsModels: 'no' }, then: [
      v({ art: 'vn-warm', blur: true }),
      n('Awwwwwe!! You\'re an AI roleplaying [[newb]]! Dont worry! I\'m gonna set you up!'),
      v({ art: 'vn-talk' }),
      n('Any time you send a message to a character in Weyland Tavern, a super smart AI does this whole analysis and then replies to you on behalf of that character. That AI is a **"model"**, also known as an "LLM".'),
      v({ art: 'vn-think' }),
      n('The important thing you need to know is that **LLM\'s are all totally different.**\nOne model might understand emotion really well, but have terrible memory. \nOthers are smarter, or funnier, and some are kinda dumb but really into offensive stuff..'),
      n('For roleplay, the best models are ones that understand emotion, are really intelligent, write good dialogue and have a great memory span.\nIdeally, thats what we all want!', 'vn-talk'),
      n('Buuuuuut things are more complicated than that! There is no one "best at everything" model, and the best models are **stupid expensive** to chat with.', 'vn-wipe'),
      n('Here on [[Weytav]], your subscription comes with access to a bunch of different models, each with their own strengths and weaknesses! It\'s up to you to try them out.', 'vn-talk'),
      v({ art: 'vn-smug' }),
      n('Thats a lot, huh? \nIt\'s honestly not that complicated - you\'re just **picking a writer to tell your story**!\nAnd you can swap between them any time you want!'),
    ] },
  ] },
  cue('Spotlight: the map up top. It is empty.', { spot: '#mapWrap' }),
  v({ art: 'vn-think', side: 'left' }),
  n('Okay- lets start here! This is your **map**. \nThis is where we are going to put our LLMs!\n((But its uhh.. pretty empty right now))'),
  cue('Spotlight: the little pencil at the top right of the map.', { spot: '#editCore' }),
  v({ art: 'vn-talk' }),
  n('See that little **pencil button**?\nWe use that to add models!\nCan you **tap on it** for me?~'),
  tap('(tap the pencil)', { target: '#editCore' }),
  cue('The Core models sheet slides up (a demo list, HelixMind only). No dim: the whole list shows, with a guiding frame around Sonnet 5. The box moves to the top and Nara hangs upside down off it, scooted far right.'),
  v({ art: 'vn-stars', box: 'top', pos: 'hang', side: 'right' }),
  n('((dont mind me up here))\nOkay so you SHOULD be able to see the models we have available right here!\n\nThe one I always recommend to newbs is Sonnet 5 to start out. Tap that!'),
  // Lucky (flag on the old 3-way pick): have them tap Sonnet 5, not any model. The next cards describe Sonnet.
  // Kept as the same choose slot so the card ids after it don't move.
  { choose: [
    { you: '(tap Claude Sonnet 5)', act: true, set: { model: 'Claude Sonnet 5' },
      target: ['#coreList [data-core="hm:claude-sonnet-5"]', '#coreList [data-core$=":claude-sonnet-5"]', '#coreList [data-core]'], zone: '.core-row',
      // light: a frame around the row, no dim (Lucky: the whole list should show). wrong: tapping another model.
      // after: once tapped, the frame stays on the row they picked while she talks about it.
      light: true,
      wrong: { zone: '#coreList .core-row', say: 'Oop, sorry, just for this demo, pick Sonnet 5 please!~' },
      after: { look: ['@modelRow'] } },
  ] },
  v({ art: 'vn-smug', mirror: true }),
  n('Claude **Sonnet** is from Anthropic - its suuuper smart and emotionally aware, but it usually wants to avoid stuff like violence.'),
  cue('Sheet closes. {model} pops onto the empty map with a little bounce. Spotlight on the WHOLE map (under the tabs down to the report card), kept for the next line too. Box back to the bottom.', { close: true, tab: 'home', spot: '#mapWrap' }),
  v({ art: 'vn-scream', box: 'bottom', pos: 'center', side: 'right', mirror: false, x: 0, fx: 'pop' }),
  n('Anyway- FUCKIN\' **BEHOLD**! \nYou just put Sonnet on your model map!'),
  v({ art: 'vn-talk' }),
  n('Oh, you actually arent limited to just one model by the way, you can fit up to six on there and flip between them if you ever want to change stuff up!'),
  n('Okay but in order to USE Sonnet, we gotta [[LOAD]] it first.\nThat\'s super easy - **just tap it!**\n((Emperor voice: Tap it. Tap it now.))', { side: 'right', x: 0, cue: { spot: '@model' } }),
  tap('(tap {model} on the map)', { target: '@model' }),
  v({ art: 'vn-stars', side: 'right', y: 0.05, fx: 'pop' }),
  n('[[DING!]] Done!\n{model} writes your replies now!', { cue: { spot: '#topo .hub', look: ['@model'] } }),
  v({ art: 'vn-warm' }),
  n('Seriously, thats it. One tap. It used to be WAY more annoying, trust me~'),
  cue('Page scrolls down. Spotlight: the big card under the map. Box goes to the top, Nara hangs off it pointing down at the card.', { spot: '#hero' }),
  v({ art: 'vn-talk', box: 'top', pos: 'hang', side: 'right', y: 0 }),
  n('Okay but wait - if you look down here, you can see {model}\'s lil report card!'),
  cue('Spotlight narrows to the reply time tile.', { spot: ['#hero .tiles .tile:nth-child(1)', '#hero'] }),
  n('Here, you\'ll see its **response speed**..'),
  cue('Spotlight: the "% stable" ring.', { spot: ['#hero .tiles .tile:nth-child(2)', '#hero'] }),
  n('..and because models aren\'t perfect, we also track how often they mess up! \nThis box tracks **how reliable your model is**.'),
  v({ art: 'vn-think' }),
  n('If that number starts lookin bad (less than ~70%), its probably just havin a rough day. Try a different one!'),
  cue('Spotlight: the "Your messages" card, scrolled to sit below her.', { spot: '#mine', clear: true }),
  v({ art: 'vn-talk', y: -0.13 }),
  n('Since your subscription has a limited amount of messages, you can also check your **message cap** right here!'), // L
  n('Every message comes back 24 hours after you send it. \nThat means that if you **send 5 messages** at **2PM** today..\n.. you get those **5 messages back** at **2PM** tomorrow!', 'chibi-rec-10'),
  v({ art: 'vn-smug', mirror: true, y: 0 }),
  n('If you ever need [[more]] messages, you should let me know. I have sources..'),

  // ---------------- MIX ----------------
  { mark: 'mix', label: 'Mix' },
  v({ art: 'vn-warm', size: 'normal', pos: 'center', box: 'bottom', side: null, mirror: false, fade: false }),
  cue('Spotlight: the Mix tab.', { spot: '#t-mix' }),
  n('Okayokay, you\'re doing fucking GREAT! \nThe next section is called "**Mix**", and its one of my absolute favorites!\nTap on **MIX** for me!'),
  tap('(tap Mix)', { target: '#t-mix' }),
  cue('Mix tab. No spotlight while she asks.', { tab: 'mix' }),
  v({ art: 'vn-think' }),
  n('Oh! Oh oh wait- first- \nhave you ever **mixed models** before?'), // L
  { choose: [
    { you: 'Yeah!', set: { mixed: 'yes' }, then: [
      v({ art: 'vn-scream', fx: 'shake' }),
      n('[[HELL YEAH-]] \nokay so you are gonna fuckin\' love THIS-'), // L
    ] },
    { you: 'Nope', set: { mixed: 'no' }, then: [
      v({ art: 'chibi-no-data' }),
      n('hehe. ***oh.*** I guess- I mean, the option was pretty hidden before, huh? ((or you\'re new??))'), // L
      v({ art: 'vn-warm' }),
      n('Well ummm... do you wanna learn?~'), // L
      { choose: [
        { you: 'Sure', set: { learnMix: 'yes' }, then: [
          v({ art: 'vn-stars', fx: 'pop' }),
          n('YeahHH! Lets **DO** this!\nMixing is [[fun as SHIT!]]\nIn a nerdy, quiet way!~'),
        ] },
        { you: 'Nah', set: { learnMix: 'no' }, then: [
          v({ art: 'vn-talk' }),
          cue('Spotlight: the Mix tab.', { spot: '#t-mix' }),
          sticker('fuck this', 'mix'),
          n('Oh! Okay! Yeah I mean thats fine.\nJust um- just ignore this tab here, okay? \nThis doesnt exist.'), // L
        ] },
      ] },
    ] },
  ] },
  { if: ['learnMix', 'no'], else: [
    cue('Spotlight: the Model Mixing switch.', { tab: 'mix', spot: '#mixCard' }),
    v({ art: 'vn-smug' }),
    n('Okay so - you see the lil mix switch? \nFlip that sucker [[ON]].'),
    tap('(flip Model Mixing on)', { target: '#routerSwitch2', zone: '#mixCard .switch-row' }),
    v({ art: 'chibi-mix', fx: 'pop' }),
    n('YEAH! Mixing is now **ENABLED!**\nThis adds a lot of flavor to your roleplays!'),
    cue('Spotlight: the mix list under the switch.', { spot: ['#pool', '#poolCard'] }),
    // She slides right for the mix list: the writers' names on the left are what these lines are about.
    v({ art: 'vn-talk', side: 'right', mirror: true }),
    n('**Mixing** makes it so that every message you send gets routed to a different model. \nIt\'s like having a **table of writers** who take turns telling the story!'),
    n('Some of the writers - er, models - are better at [[dark]] or ***funny*** or **lovey** stuff, so when they alternate, you get a nice variety of human emotion, which feels great!', { art: 'vn-warm', fade: true }),
    cue('Spotlight: the Shuffle / In order buttons.', { spot: '#poolCard .seg' }),
    v({ art: 'vn-think', fade: false, y: 0.12 }),
    n('You get to pick how the writers swap too!\n\n**Shuffle** picks one at random every time!'),
    cue('Spotlight: the sliders on each row.', { spot: ['#pool', '#poolCard'] }),
    // Standing, she covered the sliders completely: hang upside down off the top box instead (Lucky).
    n('These sliders let you choose **how often each one gets picked**. If you like one model more, give it a bigger slice!', { art: 'vn-talk', box: 'top', pos: 'hang', side: 'right', mirror: false, y: -0.15 }),
    cue('Spotlight back on Shuffle / In order.', { spot: '#poolCard .seg' }),
    n('**"In Order"** is a different mode!\nIt always tries your **top one first**, and only goes down the list if that one breaks!', { art: 'vn-think', box: 'bottom', pos: 'center', side: 'left', mirror: false, y: 0 }),
    cue('Page scrolls down. Spotlight: the Course Correction card. Box to the top, Nara hangs off it pointing down.', { spot: '#ccCard' }),
    v({ art: 'chibi-course-correction', box: 'top', pos: 'hang', side: 'right', mirror: true, hide: true }),
    n('Ohh and this guy! **Course Corrections!**\nThese allow you to add modifiers telling the AI to [[act a specific way.]]'),
    // A warning, not a feature: she takes the whole stage for it (Lucky: she used to vanish on this line).
    n('If you\'re **new**, I\'d **avoid them at first** - they can really send stuff off the rails.', { focus: true, box: 'bottom', pos: 'center', side: null, mirror: false, size: 'big', hide: false }),
    // The last two lines share one setup (keys spotlit below her, hanging on the right), so nothing slides or
    // fades between them (Lucky: the moving spotlight and see-through flicker here looked weird).
    cue('Spotlight: the course correction keys, scrolled below her. Box to the top, Nara hangs off it on the right.', { spot: ['#ccKeys', '#ccCard'], clear: true }),
    n('If you already know all about course corrects, you\'re gonna love this - \n**you can make them fire randomly here!**', { art: 'vn-talk', box: 'top', pos: 'hang', side: 'right', size: 'normal', mirror: false }),
    cue('Same spotlight as the line before.', { spot: ['#ccKeys', '#ccCard'], clear: true }),
    v({ art: 'vn-think', mirror: false }),
    n('Just be careful, okay? They\'re powerful!~'),
  ] },

  // ---------------- STATUS ----------------
  { mark: 'status', label: 'Status' },
  v({ art: 'chibi-status', size: 'normal', pos: 'center', box: 'bottom', side: null, mirror: false, fade: false }),
  cue('Spotlight: the Status tab.', { spot: '#t-status' }),
  n('Nexxxt! Tap **Status** for me!'),
  tap('(tap Status)', { target: '#t-status' }),
  cue('Status tab. Three little Weyland error toasts pop up, tilted: "Request rejected", "Community Model Maxed Out", "Provider Circuit Breaker Is Open".', { tab: 'status', toasts: true }),
  n('Okay so **STATUSSSS** TAB! Okay okay- have you ever sent a message and it hits you with one of THESE **jibblies** here??', 'chibi-no-data'), // L
  { choose: [
    { you: 'Yeah :((', set: { errors: 'yes' }, then: [
      v({ art: 'vn-stars' }),
      n('**SWEET!**  Okay so this tab is for those!\nIts actually watching errors as they pop up across the community...', { cue: {} }), // L
      cue('The error toasts fly off. Spotlight: the Model Stability list.', { spot: '#modelsCard' }),
      v({ art: 'vn-talk', side: 'right', mirror: true }),
      n('So you can look here if you\'re having trouble and you need to know if its **just you** or if a **bunch of people** are affected!', { art: 'vn-think', hide: true }),
      n('It updates every **five minutes**, so its pretty up to date!', { art: 'vn-talk', hide: false }),
      v({ art: 'vn-warm', side: null, mirror: false, focus: true }),
      n('Which okay, really fast,\nwhile I have you here..~'),
      n('You should know that most of the \ntime when a model goes down\nor reports errors, it comes back online\nALL by itself in **less than fifteen minutes!**', 'vn-talk'),
      v({ art: 'vn-scowl', zoom: 1.3, dim: 'deep' }),
      n('So if somethin breaks, [[PLEASE]] **wait like 20 minutes** before you go hollering in the Discord. Please. For **ME**! ((i mean, for Lucky))'),
      cue('Page scrolls down. Spotlight: the Community limits card, scrolled up so its top rows (Gemini, Sonnet 4.5) sit right under the tabs, clear of her. Box stays at the bottom for these lines; she may cover the lower rows.', { spot: '#limitsCard', align: 'top' }),
      v({ art: 'chibi-network', box: 'bottom', pos: 'center', side: null, mirror: false, zoom: 1, dim: null, y: 0.13, x: 0.06 }),
      n('Anyway ummm- oh yeah - THEEESE bars are the super expensive models! \n**We share these as [[one community!]]**'),
      n('When the community maxes one of these out, that model takes a lil nap for a few hours while it replenishes.', { art: 'chibi-community-limit', mirror: true, fade: true, y: 0, x: 0 }),
      v({ art: 'vn-talk', mirror: false, fade: false }),
      n('If a **community model** maxes out, that doesnt stop you from roleplaying! All the **other models should still be available.**'),
      v({ art: 'vn-smug', mirror: true, y: 0.14 }),
      n('Oh and go easy on [[Gemini]], okay? \nTreat it like hot sauce! \nMaybe a **little dash here and there**, don\'t use it for the whole meal! \n**That way everyone gets some.**\n((We would financially collapse if we didnt limit it!))'),
    ] },
    { you: 'Not yet', set: { errors: 'no' }, then: [
      cue('The error toasts go away. She has the stage (Lucky: no toasts once they say they have never seen one).'),
      v({ art: 'vn-deadpan' }),
      n('Mnm.'), // L
      v({ art: 'vn-deadpan', size: 'normal' }),
      n('...'), // L
      v({ art: 'vn-deadpan', size: 'normal' }),
      n('... so you\'re just kinda.. ***lying*** to me, huh? Or just like, tapping without looking.'), // L
      v({ art: 'vn-scowl' }),
      n('You know I\'m **self aware**, right? \nI\'m not paid for this! Not with Paypal,\nnot even **V-bucks**! ***Nothing.***\n((i dont play fortnite))'), // L
      v({ art: 'vn-cry', fx: 'shake' }),
      n('I\'m givin\' you this big tour in my free time \nbecause **I care about you**, you [[dummy]]! \nSo take it seriously!'), // L
      v({ art: 'vn-wipe' }),
      n('Sorry- sorry- I\'m- whew. I need to chill, um-'), // L
      v({ art: 'chibi-rec-10', fx: 'pop' }),
      n('What I MEANT to say is OF COURRRSE NOT! Of course you havent- havent seen one error message. ((Wait, is this a new user? Fuck.))'), // L
      cue('Error toasts gone. Spotlight: the Status tab.', { spot: '#t-status' }),
      sticker('FUCK THIS', 'status'),
      v({ art: 'vn-smug' }),
      n('I\'m so glad you have had everything work perfectly! In that case, you can just skip this tab, okay? You\'re too cool for this tab.'), // L
    ] },
  ] },

  // ---------------- USAGE ----------------
  { mark: 'usage', label: 'Usage' },
  v({ art: 'chibi-rec-06', size: 'normal', pos: 'center', box: 'bottom', side: null, mirror: false, fade: false, y: 0, zoom: 1, dim: null }),
  cue('Spotlight: the Usage tab.', { spot: '#t-usage' }),
  n('ahhhhhhh Im running out of breath! \nLets- fuck- lets do usage next! Tap **usage!**'),
  tap('(tap Usage)', { target: '#t-usage' }),
  v({ art: 'chibi-usage', fx: 'pop' }),
  n('((deep breaths))\nOkay.. okay wait. Hold on.. \nlemme put my glasses on for this one..'),
  // The tab shows made-up numbers during the tour, so the stats sit right under the tabs and she stands clear below
  // them. "Counted on this device" is the last line of a short page (it can't scroll above a bottom box): box up top.
  cue('Spotlight: the three numbers up top, scrolled clear below her.', { tab: 'usage', spot: '#s-usage .stats', clear: true }),
  n('These are your **messaging stats**! \nHow many messages you sent, how many went through, and how many failed.', { box: 'bottom', pos: 'center' }),
  cue('Scrolled down until "Counted on this device" sits near the bottom of the screen. One spotlight over BOTH the By model and By day cards: all of it counts.', { spot: '#s-usage p.fine', align: 'bottom', span: ['#byModelCard', '#byDayCard'] }),
  n('It only tracks it on THIS device, okay?\n((Fuck these glasses are giving me a headache-..))', { box: 'top', pos: 'hang', side: 'right', y: -0.17 }),
  cue(''),
  v({ art: 'vn-smug', box: 'bottom', pos: 'center', side: null, y: 0 }),
  n('Okay! Glasses off. \nI look way hotter without em, thats why I\'m taking em off.~ ((lucky they didnt ask tho))'),
  v({ art: 'chibi-no-data' }),
  n('Umm.. where were we..\n((need.. ibuprofen..))'),

  // ---------------- CONTROL OTHER APPS ----------------
  { mark: 'apps', label: 'Other apps' },
  v({ art: 'chibi-switchboard', size: 'normal', pos: 'center', box: 'bottom', side: null, mirror: false, fade: false }),
  cue('Spotlight: the little switchboard button, top right next to the gear.', { spot: '#openTasks' }),
  n('Oh! Oh, up top! \nOkay this **lil button** is sneaky useful. \n**Tap it!**'),
  tap('(tap the switchboard button)', { target: '#openTasks' }),
  cue('The Control Other Apps sheet opens. Spotlight: the whole sheet, its "Control Other Apps" title included (the title is what tells people what the rows are).', { spot: '#tasksVeil .sheet' }),
  v({ art: 'vn-talk', side: 'right', mirror: true }),
  n('There\'s a bunch of apps on your weyphone and stuff that can use models too!\nTexting, Copycat, **PawXai**, ***the memory engine***, [[Foxfire Fortunes]].. and more!'),
  n('This menu lets you **quickly swap those models** at a glance. \nIt\'s kinda niche, but I figured someone might like being able to do that!'),
  v({ art: 'vn-think' }),
  n('Like if you want to text characters on a fast and creative model..\n.. but you want [[Foxfire Fortunes]] to use a slower, more intelligent model.'),
  cue('Sheet closes.', { close: true }),

  // ---------------- OPENROUTER ----------------
  { mark: 'openrouter', label: 'OpenRouter' },
  v({ art: 'vn-think', size: 'normal', pos: 'center', box: 'bottom', side: null, mirror: false, fade: false }),
  cue('Spotlight: the EXT button, top left.', { spot: '#openExt' }),
  n('Thats- ***OH!*** Wait, almost forgot!\nDo you use ***OpenRouter?***'),
  { choose: [
    { you: 'Of course I do', set: { openrouter: 'yes' }, then: [
      v({ art: 'vn-scream', fx: 'pop' }),
      n('**YEAAAAAH!** [[FUCK YEAH!]]\nThat means I get to harass you more!'),
      v({ art: 'chibi-network' }),
      n('See EXT up there? **Tap that!**\nLast time I promise!'),
      tap('(tap EXT)', { target: '#openExt', prepare: 'extOpenRouter' }),
      cue('The External API sheet opens on OpenRouter (a demo account, filled in). No dim: a frame around the whole sheet.', { look: ['#extVeil .sheet'] }),
      // Box low, her on the right facing the sheet: a top box hid the sheet's header (the "OpenRouter" part).
      v({ art: 'vn-talk', box: 'bottom', pos: 'center', side: 'right', mirror: true }),
      n('We have a whole **OpenRouter** connection thing here!! Isn\'t that cool?!'),
      cue('Spotlight: the wallet card.', { spot: ['#extBody .wallet-card', '#extBody'] }),
      n('It even shows you your ***OpenRouter balance*** right here! I\'m thoughtful like that!~', 'vn-warm'),
      v({ art: 'vn-smug', mirror: false }),
      n('It\'ll also tell you how many **free requests** your OpenRouter account has for the day too!'),
      cue('Sheet closes. Spotlight: the map\'s pencil again. Box back to the bottom.', { close: true, tab: 'home', spot: '#editCore' }),
      v({ art: 'vn-stars', box: 'bottom', pos: 'center', side: null, mirror: false }),
      n('And now when you hit the pencil, your **OpenRouter models** are in there too! \nRight next to the Weyland ones! \nYou can **mix them in at the same time!**'),
      // (This cue took the place of a v() item, so the card ids after it don't move; her face rides on the line.)
      cue('Spotlight: the settings gear, where Message Hacker lives.', { spot: '#openSettings' }),
      n('[[LISTEN CAREFULLY.]]\nDO **NOT** OPEN ***"MESSAGE HACKER"***\nIN THE ***SETTINGS MENU*** OF **NARANET.**\n[[DO NOT. DONT.]]', 'vn-fisheye'),
    ] },
    { you: 'Um, no', set: { openrouter: 'no' }, then: [
      cue('Close-up. The screen goes dark red for one message.'),
      v({ art: 'vn-fisheye', size: 'big', pos: 'center', fx: 'slam', tint: 'red' }),
      n('[[***YOU SHOULD.***]]'), // L
      v({ art: 'vn-warm', size: 'normal', tint: null }),
      cue(''),
      n('But its okay! You **dont** ***NEED*** **it**, it\'s just a good backup. **NaraNet** is still helpful as heck with just your normal Weyland API!~'), // L
    ] },
  ] },

  // ---------------- WRAP ----------------
  { mark: 'wrap', label: 'Wrap up' },
  v({ art: 'vn-warm', size: 'normal', pos: 'center', box: 'bottom', tint: null, side: null, mirror: false, fade: false }),
  { if: ['returning', 'yes'], then: [
    cue('Their old map comes back.', { tab: 'home', map: 'show', spot: '#mapWrap' }),
    n('Oh! And here\'s your map back. Told ya~', { side: 'right' }),
  ] },
  // The cheer and the goodbye are hers (Lucky: center Nara); the gear only lights up on the line that names it.
  // (Same item count and order as before, so the card ids don't move: the cue and v() swapped roles in place.)
  cue('No spotlight: the cheer is all hers.'),
  v({ art: 'vn-scream', side: null, fx: 'pop' }),
  n('[[OOOOOOOooooooOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOooooooOoooOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOooooooooooo]]\n**THATS FUCKING IT!** Thats the whole tour!\nYou did SO GOOD!!~'),
  cue('Spotlight: the settings gear.', { spot: '#openSettings' }),
  n('I know you\'re gonna do great, but\nif you ever forget stuff, I live in here! \nJust tap ***Settings***, then **Nara\'s App Tour**!~', 'vn-talk'),
  v({ art: 'vn-warm', focus: true, size: 'huge', pos: 'center', box: 'bottom', side: null, mirror: false, over: true }),
  n('Okay **go play**! Come visit me in Weytav, okay? Pleeeease??? **Byeee bestie!~**'),
];
