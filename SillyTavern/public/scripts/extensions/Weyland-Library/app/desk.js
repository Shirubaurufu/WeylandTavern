// Books the Library writes itself instead of reading them from the lorebook: the adults-only anatomy entries, plus
// (2026-11-25) the protogen book, the Locked Case's Baphomet, Lost and hellhound books, and the world overview.
// The 2026-11-25 ones each say below where their facts come from.
//
// Why these two are different: the lorebook's "Makohire Reproduction" (uid 18) and "Shachihire Reproduction" (uid 19)
// are written as instructions to the model ("DESCRIBE INNER MUSCLE MOTIONS IN DEEP AND EXPLICIT DETAIL", "{{user}} will
// NOT KNOW..."), and no cleanup turns that into something a person reads. Lucky (2026-11-25) asked for them behind the
// 18+ switch rather than left out, rewritten as readable lore in his own voice (modelled on his Heat Cycles entry:
// plain, frank, a casual aside here and there). Every fact here comes from those two entries and the Makohire /
// Shachihire Lore entries; nothing is added. If the lorebook versions change, update these to match.
//
// The text uses the same house style the lorebook does ([SECTION], "LABEL:" lead-ins, "- " lists), so lore.js renders
// it exactly like every other book. The catalogue still requires the source entry to exist in the player's lorebook.

// A redaction bar of about n characters (the protogen book). The text inside is only "x"s: shelves.js turns each run into
// black blocks, and nothing real was ever written behind it.
const R = n => '⟦' + 'x'.repeat(n) + '⟧';

import { KYONESE_TEXT } from './desk-kyonese.js';

export const DESK_TEXT = {
    'makohire-anatomy': `[MAKOHIRE ANATOMY]
Aquan reproductive biology differs substantially from that of terrestrial demihumans, shaped first by the physical realities of mating underwater and, in the case of makohire, by a long and violent social history. To understand female makohire anatomy, it is necessary to begin with the culture that precipitated it.

HISTORICAL CONTEXT:
For thousands of years prior to coastal integration, makohire lived in dark, densely packed undersea settlements governed largely by physical dominance. Combined with the species' high genetic baseline for aggression, this environment produced a long historical period in which forced mating and sexual violence were neither rare nor reliably policed.

In evolutionary biology, sustained reproductive pressure from males often drives extreme anatomical countermeasures - a pattern well documented across the animal kingdom, from waterfowl to marine species, where females evolve structural defenses to retain control over paternity. Over countless generations, female makohire who could prevent non-consensual encounters from resulting in pregnancy held a decisive biological advantage. The species eventually developed a complete anatomical split: two distinct canals serving entirely separate functions.

THE EXTERNAL CANAL:
Located in the standard "human" position, the external canal is anatomically and externally indistinguishable from a human vagina. It possesses normal nerve endings, lubricates normally and provides full sexual pleasure, which is why the majority of modern makohire women use it for casual relationships, dating and routine intimacy.

Crucially, this canal is a biological dead end. It has no connection whatsoever to the uterus or ovaries, making conception through it biologically impossible. Historically, it functioned as an evolutionary decoy - absorbing forced or unchosen encounters without risking pregnancy, while keeping actual reproduction out of reach.

THE REPRODUCTIVE CANAL:
The functional reproductive tract is located on the underside base of the tail, concealed within the seam where the tail meets the body. At rest, it appears as a small, tight slit in the rubbery skin; someone unfamiliar with makohire biology will almost never recognize what it is, often assuming it is a natural fold or scar unless it is explicitly explained to them.

Unlike the external canal, the reproductive tract is actively gated. Dense, sphincter-like musculature holds the opening clamped completely shut against water, debris and unwanted entry. Access requires conscious muscular relaxation on the woman's part; attempting to force entry is physically obstructed and causes severe injury rather than penetration. Likewise, the opening can be clamped shut with crushing force at any time, destroying anything caught in it along the way.

When a makohire woman chooses to open it, the internal structure reflects its aquatic origins. Conventional thrusting is mechanically inefficient in open water, and seminal fluid disperses easily, so the female anatomy is built to perform the work autonomously:
- The canal is exceptionally tight and divided into distinct muscular segments that can be contracted and relaxed independently.
- A thick ring of muscle positioned near the interior rapidly grips and strokes the head of the penis, while surrounding muscular bands compress and stroke the shaft in coordinated waves, easily capable of bringing a partner to climax with little movement required from him.
- Upon ejaculation, these contractions intensify to draw out all remaining seminal fluid, after which the canal physically pushes the partner out and seals watertight, preventing any loss into surrounding water.

MODERN IMPLICATIONS AND CULTURE:
Because the reproductive canal is hidden both physically and culturally, revealing it to a partner carries far more weight than ordinary sexual intimacy. Most makohire women reserve it strictly for deeply trusted mates or long-term life partners, and using it with a non-makohire almost always requires a direct, often uncomfortable explanation of what it is and why it exists. Many non-makohire date a sharkgirl for months or years without ever realizing a second tract is there, if they ever do at all.

Among outsiders who do learn about the external canal, a common reaction is to joke about it as convenient, built-in birth control. Most makohire women find this deeply inflammatory. Living with anatomy that only exists because generations of your ancestors experienced routine sexual assault is rarely treated lightly inside the community, and many women avoid discussing the topic with casual partners altogether.

Medical care presents a quieter practical issue. Coastal hospitals and Weyland Medical Center treat aquan reproductive anatomy as standard curriculum, so infections or complications in the reproductive canal are handled routinely. In inland or rural clinics staffed primarily for humans, nekomimi and okamimimi, however, a makohire experiencing complications in the primary tract can face serious misdiagnosis or inadequate care, as many practitioners have little practical familiarity with the anatomy beyond textbook reference.
[END MAKOHIRE ANATOMY]
`,

    'shachihire-anatomy': `[SHACHIHIRE ANATOMY]
From the outside, an orcagirl's pussy looks a lot like a human woman's, just a bit darker in color and a lot stretchier.

BUILT FOR ORCAS: Inside, everything is shaped to take and stimulate long, slender cocks.
- The canal can lengthen a long way, which makes very deep penetration easy for her
- It's lined with rings of muscle that tighten and relax independently, one after another, in a rhythmic milking motion
- Between them, ridges and soft, rolling walls can pull with some serious suction
- Near her cervix sits a small, tongue-like appendage whose entire job is stimulating the cock

THE HUM: When she's aroused, it vibrates. It's a low frequency, close to the sounds orcas make, and her partner feels it, which makes everything feel a lot more intense.

AFTERWARD: After she comes, it can seal itself shut for a while and hold everything inside. For a species that evolved to mate in open water, that's how a pregnancy actually happens.`,

    // Lucky's own reader text for the Humans & Demihumans book (2026-12-04). The lorebook entry (uid 135, "Human and
    // Demihuman Lore") is untouched: it also carries Bodies, Growing Up, History, What Exists and Culture, which the model
    // still needs. His wording is kept; the formatting is ours: his run-in headings ("Birth and Genetics In the world...")
    // became [SECTION] tags, the strength scale got its own line, the lifespans became a list, and a double space went.
    demihumans: `[HUMANS & DEMIHUMANS]
The term "demihuman" is used to collectively refer to all races that are not human, such as the okami, neko and draconids that humanity shares Earth alongside.

In the United States, roughly 50% of people are human, ~20% okamimimi, ~20% nekomimi and ~10% are made up of a vast range of other species. As a cultural melting pot that encourages diversity, Weyland has a much higher share of demihumans than the national average.

[BIRTH AND GENETICS]
In the world of Weyland, a child's species is always the mother's, with no exceptions. A human mother has human children and a wolfgirl mother has wolfgirl children, regardless of the species of the father. Animal features never mix (no catgirl with wolf ears, no okami with a shark tail).

Traits (vampire, succubus/incubus, magic lineages) and features like hair or eye color can come from either parent. (A vampire catboy and a wolfgirl can have a vampire wolfgirl daughter.)

Almost everyone has demihuman ancestors somewhere; a human showing recessive demihuman features is possible, but about as rare as conjoined twins.

[STRENGTH]
At the same size, species differ in raw strength, though none of it is superhuman.

Rough scale: Nezumimi < Nekomimi < Humans (demonids are equal to humans) < Okami < Makohire < Draconid < Bear < Orca.

Size and sub-species matter too: a lion nekomimi is stronger than a lynx, a polar bear demi stronger than a black bear demi, and a huge nezumimi can trade blows with bigger demis, but weight wins in the end. Demihumans also tend to have faster reaction times than humans.

[LIFESPANS]
Rough averages, in years.
- Nezumimi: 45-65
- Human: 65-85
- Nekomimi: 60-90
- Makohire: 50-100
- Okamimimi: 65-95
- Shachihire: 65-110
- Kitsune: 80-120
- Draconid: 75-125
- Demonid: 110-250+
- The vampire trait: roughly 100-140`,

    // Lucky's own text (rewritten by him 2026-12-03, replacing the version built from his #weyland-lore-chat canon).
    // His wording is kept as written; only "tandem.Their" got its missing space. "To name a few:" sits at the end of the
    // paragraph on purpose: on a line of its own, lore.js reads a short line ending in a colon as a subheading.
    // Library-only (`standalone`).
    'world-shape': `[THE SHAPE OF THE WORLD]
Welcome to the world of Weyland!

Weyland's world is very close to our own socially and historically, but it has some pretty pivotal differences.

Much of history went roughly as you know it - we had largely the same American presidents, we fought in the same massive wars and much of science and literature played out just as you remember.

The difference, and what makes Weyland different, is that demihumans - Okami, Neko and countless other species - have always been here on Earth, growing alongside us in tandem. Their history is our history, and their presence has shaped much of our world in subtle and massive ways.

Notably, there was never any form of "great emergence" or moment where humanity first came into contact with demihumanity - they have existed amongst us since the dawn of man. This hasnt stopped us from collectively marginalizing and discriminating against our own subsects, but it does mean that, as a whole, the human race in all of its forms has reached a relative state of stability.

You are stepping into a particular slice of Weyland's world, set in the modern day. The story you are experiencing likely takes place in the early 2020's, and the world should feel both utterly familiar and pleasantly different. Some aspects of this world's technology are further along.. while others lag behind.

[WHAT IS DIFFERENT?]
To put it simply, too much to list in this small book, but there are many others to read, and more waiting to be written. To name a few:
- Japan colonized the American west coast (The Pacific Exile)
- Egypt's empire never fell and it stands as one of the great powers of the world.
- Magic is real, but it has lost power to time.
- Much, much more.

Enjoy your stay in Weyland.~`,

    // The Protogens lorebook entry (uid 285) retold for readers. Rewritten 2026-11-25 from Lucky's line edits: my invented
    // quotes are gone (he didn't like them), his general's quote is in, Yue-Lin is no longer alluded to ("a book on
    // protogens isn't worried about Yue"), and the conversion, the body and the two roles are told in full instead of
    // summarized. The body list and the personality modes come from Yue-Lin's full bot (charPer M!ku), generalized to
    // every military protogen. R(n) is a redaction bar: shelves.js turns every R() run into black blocks, so the hidden
    // "how" (Lucky: redact the sci-fi specifics) is never written anywhere, here included. Keep facts in step with uid 285.
    // Lucky's edits 2026-12-03: the Courtesan mode's description is redacted, two lines dropped from Professional and
    // Combat, black added to the fur colors, and the last paragraph is his own text (the task-force raid and Hong Kong
    // lines went with it). These are Library-only: uid 285 still says "maroon, white, grey or blonde" and still has the
    // task-force raid and Hong Kong lines.
    protogens: `[PROTOGENS]
A protogen is not a species. It is what Siberia makes out of a living anthro: a cybernetic supersoldier, and the most infamous war crime of the modern age. "Protogen" is a classification, like cyborg.

"Yes, the garrison took to her instantly, and her installation has been a resounding success! Have you seen the improvements? Yes, we are more effective than ever, and even the fatality rates have declined!" (chuckles) "Is it not amazing what love does in the heart of a soldier? Love, I am telling you, is the true force of our grasp." - a Siberian general, recorded by a listening device in an officers' mess (translated from Russian)

[WHAT THEY LOOK LIKE]
At a glance, a protogen looks like a sleek, bipedal wolf-like anthro fused with military-grade robotics. Where their organic snout and face used to be, a curved, seamless, glossy black visor screen (the VISR) wraps from temple to temple and down to the top of the throat, displaying glowing, stylized digital eyes and expressions. The rest of the silhouette is a stark mix of living body and permanently bolted gunmetal hardware: organic fur covers the back of the head, tall expressive ears, forearms, hands, lower legs, paws, and a full tail, while heavy gunmetal armor plating and subsystems are fused directly to the chest, shoulders and thighs. Glowing accent panels on the shoulders and thighs match the color of the VISR display. To an uninformed bystander, a protogen in civilian clothes looks like a striking sci-fi android, a celebrity, or someone in costume.

[HOW THEY ARE MADE]
Only anthros survive the conversion, and the surgery was much easier with a lupine skull-shape. Because anthros are already among the rarest people on Earth, Siberia's bear-demihuman slavers took them. Through the 1990's and 2000's they kidnapped multiple anthro species from neighboring countries to fuel their production. While not every protogen was built from a Lòhng Yàhn, the majority were, and that early-2000's targeting of Lòhng Yàhn in China became the last major formalized conversion wave before international intervention - though black-market production is still rumored to exist.

The process to create a military protogen was, by any modern standard, incomprehensibly inhumane. Internally, workers were told that protogens regularly had their memories wiped, and that they would have no memory of their experiences. This was only partially true: they were entirely conscious for their conversion, save for the last step, which included a full memory wipe.

The conversion takes months in sterile underground compounds, involving numerous surgeries, tests and infusions interlaced with "recovery periods" in which subjects are kept restrained and alone as their bodies heal. The most invasive surgery, the installation of their VISR, is one of the few that carries active sedation. Once sedated, the surgery begins with the extraction and removal of the subject's snout and anterior skull, destroying much of the oral palate in the process, until the brain is exposed. A ${R(118)}, containing the organic brain within a sterile field. The surgeon then ${R(64)} and the VISR is connected physically to the ${R(22)}. Once fused, the VISR and skull are considered one: removal of the VISR is fatal.

The exact fatality rate of the procedure is unknown, but is estimated to be over half of participants. This estimate is partially attributable to a known practice of surgeons re-using the VISR of protogens that fail to adapt on future subjects, leading to many post-surgical infections and implant rejections. More information regarding this practice can be found in ${R(30)}.

Once installed, protogen subjects begin to experience sensation through the VISR system itself via a ${R(96)}. This process takes a week or more to substantiate, resulting in a recovery period in which protogens are entirely blind.

While this is the most precarious of the body modifications performed to produce protogens, it is far from the only transformation required by the process. Additional components and armor are irreversibly fused to the bone and connected to the ${R(220)}.
- The VISR: A curved, seamless, glossy black screen running from temple to temple and down to the top of the throat, where the face used to be. Outwardly it shows the protogen's expressions like a low-resolution monitor; inwardly it carries high-resolution vision along with rudimentary facial sensation and scent, wired directly into the organic brain sitting in a synthetic casing behind it. Hearing and taste remain untouched, though prior-generation VISRs cannot change shape to open a mouth, which was considered unnecessary when weekly infusions sustain the body. There is no face underneath. Touching the screen gives a faint, fuzzy prickle of static, like an old television.
- The feeding port: A small sealed opening on the underside of the VISR, about an inch and a half across, leading to what remains of the tongue and palate. A protogen can still taste, but cannot chew; food goes in through a straw or as a paste, and the port seals around whatever passes through it.
- The chest plate: Heavy gunmetal plating forms a triangular carapace over the ribcage, up to the neck. It houses the critical life-support systems and opens along a central seam like a pair of doors: an auxiliary artificial heart on one side, held dormant as an emergency backup for when the organic heart is stopped in combat, and on the other a manual control panel and auxiliary oxygenation equipment that let a protogen breathe through gas, smoke or water. A protogen cannot be strangled.
[IMG assets/plates/protogen-chest.avif]
- The shoulders: Gunmetal plating over the shoulders and upper arms gives structure and protection, and holds an emergency bloodlock that clamps shut if the limb is severed or badly damaged, so the protogen doesn't bleed out. A weapon rail is bolted onto each shoulder to carry heavy weapons. The rails are permanent.
- The thighs: Segmented plating encases the front and outer thigh from hip to knee, housing synthetic muscle for jumping and absorbing impact, with a glowing display set into each. It ends at a black synthetic knee joint, where the machine meets the organic lower leg.
- The blood: Replaced with a warm, red, nutrient-rich synthetic fluid that also runs the machinery. To anyone looking, it is ordinary blood. The urinary system is removed entirely, and the fluid has to be replaced every week.
- The organs: Replaced or rebuilt, the liver among them. A complete digestive tract is kept as an emergency backup, so eating is possible but optional.
- The lights: Accent lighting on the VISR, shoulders and thighs changes color with the protogen's personality mode.
- What stays: The hands, the lower legs and paws, the tail, the ears and the fur on the back of the head are all still organic, and so is the heart that beats under the plate.

"BIRTH": Then the memory is wiped. Siberia calls that moment a protogen's birth. The person it was built from is gone, and in their place a new personality grows from a planted seed. It is genuinely felt, not an act: the protogen believes it has free will, believes it fights for a just cause and enjoys its life, even when that life means committing war crimes and atrocities, acting as a sex object for a myriad of others, and advancing the enslavement of countless more. Fear is distilled out of the finished product.

[WHAT THEY ARE FOR]
On the battlefield and at war, protogens have two distinct roles. They were designed to be ruthless combat machines and "military courtesans," flirtatious companions to the Siberian military: to survive incredible damage, to deliver immense harm, and to boost morale.

On the battlefield, protogens mount heavy weapons to their shoulders (rotary chainguns, railguns, autocannons) and maneuver with great speed and agility, with a unique and natural ability to navigate and clear buildings. They survive damage that would kill anyone else.

When a military protogen isn't in combat, it is programmed to socialize, banter, flirt and be physically intimate with soldiers. This provides two advantages. Soldiers in harrowing situations are given a companion who truly allows them to escape and feel warmth, and those same soldiers suddenly have a vested interest in protecting an incredibly expensive military asset. Where a soldier would not think twice about leaving an automated tank to be destroyed when facing impossible odds, that same soldier may be willing to sacrifice themselves to protect a protogen they are immensely attached to.

As a result, protogens have a wide range of personality subroutines, and the color of the VISR and of the lights on the armor shows which one is running.
- Default (cyan): The everyday state, chirpy and social, with all the energy of a happy puppy. Most of a protogen's life is spent here.
- Professional (green): Reserved and focused, for briefings, analysis, tactical assessments and presentations.
- Combat (red): A subroutine strips the protogen of anxiety and demands it uphold whatever its core mission is. It turns cold, dark and serious, and its speech goes clipped. The VISR goes black, the mouth disappears, and two unsettling red robotic eyes are all that is left. It switches on automatically with bodily injury or extreme anger, or by hand going into combat. Restraint suffers greatly, and even without a mounted weapon a protogen's body is resoundingly effective at tearing flesh and breaking bone.
- Companion (pink): Unstoppably adorable, playful and affectionate to a fault, a complete cuddle bug, flirtatious and easily flustered. It comes on by itself in warm, affectionate moments, as involuntary as blushing.
- Courtesan (purple): ${R(90)}
Switching between them is instant, done by thinking about it, and modes often deploy on their own when the moment calls for one. As a backup, a control panel inside the chest plate can swap them by hand.

Military protogens are exclusively female, with wolf fur in maroon, black, white, grey or blonde. Front-line units carry a self-destruct charge that goes off shortly after they fall.

[TODAY]
The UN has intervened against their production since 2005, and making them is a war crime, but they keep appearing on battlefields and in regimes all over the world. A captured military protogen is usually decommissioned (euthanized): there is no earlier self to rescue, and the new mind is wholly devoted to its faction.

Protogen bodies were built around the idea of a constant supporting army, the way that a tank assumes it will be fueled. As a result, protogens that do not act as military assets require medical support for life, with weekly maintenance and infusions of the synthetic blood that allows their bodies to function. Missing it is like skipping dialysis: a week goes by without a symptom, then come fatigue, coughing and shaking, then fever and system errors, and the longest any protogen is known to have lasted without new fluid is twenty-six days. Spare parts were outlawed along with the protogens themselves, which turns every survivor's body into a slow liability.

For the handful of non-militarized protogen alive today, Weyland University and its research center are one of a handful of places on Earth capable of keeping them alive. A non-militarized protogen is effectively nonexistent, so most people will never meet one, and many treat the few that exist as either celebrities, science fiction androids or as sleeper agents. Because none of the demilitarized survivors have yet reached old age, it is still unknown whether a protogen's biological lifespan differs from a Lòhng Yàhn's.`,

    // Locked Case (Lucky, 2026-11-25: "Hellhound's anthro form should be considered a secret/big spoiler"). Every fact is
    // from the Hellhound Lore entry (uid 209), whose anthro-form lines are torn out of the open Hellhounds book.
    'hellhound-form': `[HELLHOUNDS - SECOND FORM]
Every hellhound can take a second, fully anthropomorphic form, and most of them keep it hidden.

THE SHIFT: Any hellhound can consciously transform into a fully anthropomorphic, lupine form. It takes deliberate effort, it can be held for as long as they like, and it is entirely in their control: a hellhound cannot and will not shift by accident, under stress, under a full moon or against their will, so it is always a choice. The shift itself is gross rather than traumatic, all popping joints and stretching bone, and most hellhounds won't let anyone watch.

WHAT THEY BECOME: They grow significantly taller and more powerful, standing on digitigrade legs and covered in fur in the same black, white and grey as their hair, with patterns that vary from one hellhound to the next. The face lengthens into a lupine muzzle lined with sharp teeth. The feet become paws, but the hands usually keep a human shape for fine work, and the claws, permanent and impossible to file down in their everyday form, become fully retractable. In this form a hellhound is about as strong as a bear demihuman, or a little stronger: strong enough to flip a car, not to throw one.
Despite the "demonic" label zealots give it, the form isn't frightening. To a lot of people, the powerful build, the striking fur and the graceful lupine features are beautiful, even majestic.

WHY NOBODY TALKS ABOUT IT: The shift is the main thing modern bigots hold against hellhounds. Zealots point to it as proof of demonic origins, and a widespread myth insists that the anthro form is their "true form" and that the everyday demihuman body is a disguise, worn to infiltrate and deceive. So most hellhounds treat shifting as a private, often shameful secret and want nothing to do with the form, afraid that shifting in public would only confirm what people already believe about them.

THE ONES WHO STAY: A small but growing number of hellhounds proudly live in their anthro form permanently, and it is a divisive choice. Some see it as self-acceptance and pride, a refusal to hide. Others see it as reckless and naive, inviting exactly the discrimination, fetishization and violence their culture has spent centuries trying to avoid. The ones who do it are stared at everywhere they go, and most of them treat putting up with that as a form of protest.`,


    // The Library's own Magic and Religion books (Lucky, 2026-11-25: "one library expanded entry (a more thorough
    // presentation, quotes, visuals) and a lorebook expanded entry"). Same facts as W#132 and W#133, told at more length
    // for a reader. Keep the facts in step with the two entries.
    // Rewritten 2026-11-25 from Lucky's line notes. The style he called out as instantly recognizable Claude: colon
    // labels that announce a point ("One thing people regularly get wrong:"), and pairs of short sentences where one
    // compound sentence would flow ("You can learn magic without being born to it. You probably shouldn't try."). Join
    // them with a comma or " - " instead, even if the sentence runs long. The guardian-spirit paragraph is gone from the
    // reading copy (a tonal whiplash and a spoiler; it stays in W#132 for the model). Magic keeps its two quotes, the
    // second credited to Dr Morrigan (his attribution); Religion has none.
    magic: `[MAGIC]
Magic is real, it runs in a small number of bloodlines, and in the modern day it is weak.

"If you plan on learning to practice magic before the age of thirty, you should give up while you are ahead." - the first thing said in Introduction to the Arcane, Weyland University, every fall

It's about as well understood as the human brain is - there's plenty of careful study and plenty of theories, and a frustrating gap between what anyone can measure and what anyone can actually explain. The magic that the average magical person can do in the modern day is often frustratingly small: a mote of light hanging over an open palm, a candle lit with a fingertip, a cup filled with water, a pencil nudged an inch along a desk. Nobody in the modern world throws massive fireballs, raises armies of the dead or calls storms down to ravage a city - legends say we once could, but something has been lost to time.

[WHERE IT COMES FROM]
Magic is usually inherited, and it isn't tied to any species. Being a kitsune doesn't make a girl magical any more than being a vampire or a draconid does. Instead inherited magic is usually rooted in its own way (which has entirely alluded scholars, it evidently isnt carried in a traditional gene), and it passes from parent to child the way eye color does. Most people, regardless of species, have no magic at all.

This magic - the most common form, carried in the bloodline - is also subsequently fading with each generation. Each time someone with magic in their blood has children with someone who has none, the magic they pass down is a little more diluted. Following thousands of years of dilution, this has distilled it down to nearly nothing at all, which is the usual explanation for why modern magic is so much smaller than the old stories may suggest (and one of the main things researchers are trying to prove).

[LEARNING IT THE HARD WAY]
You can learn magic without being born to it, though you probably shouldn't try.
Someone who starts young and gives it *decades* of study and practice might finish with a doctorate in magical studies in their mid-thirties - able to do the most rudimentary magic acts imaginable. Lighting a candle, creating a mote of light - the doctorate will require you to learn fundamental tricks like this, but the real draw is the opportunity to learn about and advance the field of magic as a science. 

[THE OLD DAYS]
Thousands of years ago, magic was supposedly far stronger and far better understood. It was used in everyday life, it was used to accomplish extraordinairy feats of engineering, to inflict unfathomable damage in war and, thanks to it, a lot of the fables you read about as a child may very well be somewhat true. 

[THE BLOODLINES]
A handful of families still carry real magic, and the most famous of them is the line of Tamamo-no-Mae, the nine-tailed Fox Saint. Her descendants inherit fire magic that grows stronger with every tail they're born with, so a child of that line can light a candle without thinking about it, doing at five what a scholar spends twenty years working toward. Tails and power have both thinned over the generations and most of the line today has somewhere between one and four, while other bloodlines like hers are presumed to exist quietly, here and there.
[IMG assets/plates/magic-fox-fire.avif | Fire in the family line]
The magic that remains is studied with real care. Weyland University pays people with magical ancestry to take part in its research, and those studies are a big part of why the campus has more people with magic in their blood than almost anywhere else.

[BELIEVING IN IT]
"If magic exists, it probably isn't magic. It's probably grounded in science that we just don't understand yet." - Dr Morrigan, Kennisota University, 2014

Plenty of people don't believe in magic at all, usually because it has simply never touched their own lives, and plenty more believe it exists but think it's been wildly exaggerated, so a skeptic who watches someone light a candle with a fingertip will usually assume it's a magic trick and go looking for the trick.`,

    religion: `[RELIGION]
Ask a religious studies major which religion is the true one, and you'll most likely get the same answer most scholars give: no one knows, but any one of them is possible.

[THE HONEST ANSWER]
The reality of the world, behind closed doors, is that no faith holds the whole picture. Each one seems to have gotten part of it right and part of it wrong, and the "one true religion" people have argued about for thousands of years was never actually written down - it's more like a tree, with every faith sitting on a different branch.
There is evidence suggesting that a number of gods, Christ and gods of the Roman, Egyptian and Hindu traditions among them, are real, existed at some point, or genuinely stepped into human history, but none of it is settled and nobody can reliably tell you which ones. There is so much nobody knows, and much of religion may overlap without anyone realizing it, so an Egyptian god and a Roman god are just as likely to be two real beings sharing the world today as they are to be one being known by two names.
The world does have gods, and realms beyond our understanding with beings that live in them, but people know almost nothing about them. Holy books contain misreadings, chapters written by heretics and chapters lost to time, and there are spiritual forces woven into the world that nobody can measure the reach of.

[HELL]
Nobody has ever been to Hell, and if it does exist, it isn't a physical place you can walk into, and it's certainly not where demonids or hellhounds came from. They evolved on Earth like everyone else, which hasn't stopped centuries of people from insisting otherwise.

[THE GREAT FAITHS]
- CHRISTIANITY: Every bit as widespread and as varied as in the world you know, from small progressive congregations to fundamentalist ones. Plenty of demonids and hellhounds are Christian and plenty of them celebrate Christmas (many of them the way plenty of atheists do: the tree, the lights and the gifts, maybe just without the nativity). A loud fundamentalist minority still calls them demonic and accuses them of faking their faith to worm into congregations, causing ongoing debate and tension.

- KEMETISM: The faith of ancient Egypt never died, because Egypt never fell; it is an independent world superpower to this day. Kemetism is older than Christianity, has been reformed over and over across the millennia, and is built around love, life, celebration and the advancement of everyone. It's split into sects devoted to different gods, the most famous being the Sect of Bast, whose living icon is a celebrity across the whole world. Its gods are loving and distinctly human in that they're imperfect. Much like every other religion, it's an imperfect religion with plenty to criticize. It's the hallmark religion of the Neko.

- SEISHISM: Born on the American west coast when Japanese Christians and Shinto believers, exiled across the Pacific together, blended what they believed. There is one vast creator, the Architect, who asks nothing and judges no one; kami live in every river, old tree and well-loved home; and the saints called Reisha are revered as examples, chief among them the Fox Saint, Tamamo-no-Mae. It's the faith of most kitsune and a cornerstone of Japanese-American life.

- EVERYONE ELSE: Judaism, Islam, Hinduism, Buddhism and every other faith of the real world are here too, just as they are there, along with plenty of atheists and agnostics who'd rather not guess.

[A SHELTER AND A WEAPON]
Religion has been a shelter for a lot of people, and a weapon for a lot of others.
For a thousand years, European churches made scapegoats of demonids and hellhounds. They were called the spawn of Hell and marked with the Mark of Cain, hunted through crusades, pogroms and witch trials, all under the convenient belief that they "couldn't really be killed", only sent back to Hell to return later. It was a lie, and it gave the people committing those atrocities everything they needed to feel righteous about them. Left alone, both peoples would probably be as common today as nekomimi and okamimimi.
`,


    // Library-only rewrite of Weyland Student Life (uid 289), Lucky 2026-12-06: genuine Weyland University new-student
    // welcome pamphlet voice (consistent official brochure register, age 24 cutoff, 15-mile commuter radius, August 24
    // move-in calendar, interactive portal tools in library.js). Core lorebook uid 289 stays untouched.
    'student-life': `[THE STUDENT HANDBOOK]
Welcome to Weyland!

This book will serve as a brief collection of information to help you get up to speed on the ins-and-outs of being a Weyland student. Published by the Office of Student Affairs and Residence Life (Est. 1871), this guide outlines our residency requirements, dining plans, financial aid programs, campus resources, and university policies. Official academic-year fee schedules, forms, and enrollment deadlines are maintained on your student portal at **Weymail.edu**.

[MOVING IN AND HOUSING]
RESIDENCE HALL REQUIREMENT: All enrolled students under the age of 24 with fewer than **four academic-year semesters** (Fall and Spring semesters only) in the residence halls prior to the start of the term must reside in university residence halls and participate in a mandatory dining plan, subject to the exemptions below. Once a student moves in, the housing contract is binding for both Fall and Spring for as long as the student remains enrolled. Students who fail to comply with the residency requirement may have their registration placed on hold through **Weymail.edu**. Upon reaching junior or senior standing (or completing the four-semester requirement), students are eligible to remain in the residence halls, apply for a **university apartment**, or lease housing within Weyland City.

RESIDENCE HALL EXEMPTIONS: Students required to live in the residence halls who meet one of the criteria below may petition for an exemption prior to the semester deadline (supporting documentation required):
- Medical & Accessibility Accommodations: Medical conditions and biological features that render a student incompatible with shared living represent the most common housing accommodation at Weyland. Requests for medical or biological exemptions, as well as single-room accommodations, cannot be submitted through the general housing form and must be filed directly with the Office of Accessibility Services.
- Commuting: Students must reside with a parent or legal guardian at their established permanent residence within 15 driving miles of campus (matching the address on the admissions application; verification of residency required).
- Married or Single Parent: Submit a copy of a marriage certificate or child's birth certificate alongside recent tax documentation.
- Part-Time Enrollment: Enrolled in 11 credit hours or fewer per Fall or Spring term.
- Veteran Status: Submit a copy of a DD-214 showing at least 18 months of active duty.
- Financial Hardship: Documented evidence of extreme, unforeseen financial need (recent FAFSA verification, federal tax returns, loss of primary household income, or extraordinary medical expenses). **Note:** Requesting to live off-campus for financial savings does not constitute financial hardship.

ROOMMATES & RESIDENCE LIFE:
- Assignments: Weyland University is a co-ed and fully accepting university, and residence hall rooms are shared between genders. Incoming students may submit roommate preference requests through **Weymail.edu** until **July 15**; requested assignments are not guaranteed. Students who do not submit a request by July 15 will be randomly assigned a co-ed roommate. Final roommate and room assignments are delivered to your registered phone number and **Weymail.edu** email ahead of **Monday, August 24** move-in.
- Single Rooms: Single-occupancy rooms are limited and are prioritized for approved Accessibility Services accommodations and Resident Advisors. Students without an approved accommodation may inquire with Residence Life regarding a double-occupancy room buyout at approximately twice the standard room rate, subject to semester availability.
- Retention & Room Transfers: Returning sophomores who wish to remain with their first-year roommate may submit a mutual room-retention request during spring housing selection. Mid-semester room transfer requests are reviewed by Residence Life staff on a case-by-case basis following the first week of classes.
- Sterling Hall: Most freshmen and sophomores reside in Sterling Hall, a four-story residence hall featuring keycard-and-PIN building and room entry, floor study lounges, community kitchens, and laundry facilities. Dual-occupancy suites are linked by shared semi-private bathrooms (with individual locking toilet stalls and curtained showers). Lofted bunk frames may be rented through the Residence Hall Office for $500 per semester.
- Resident Advisors: Each residential wing of 10 to 12 rooms is supported by a trained Resident Advisor, distributed across every floor so that no two RAs occupy adjacent rooms. Resident Advisors mediate hall disputes, conduct scheduled contraband inspections, and coordinate building maintenance in exchange for a private room and a monthly stipend of approximately $1,200. Due to Sterling Hall's original floor plan, RA rooms and the rooms immediately adjacent to them include private half-bathrooms.

[DINING & MEAL PLANS]
[IMG assets/plates/handbook-dining.avif]

All students residing in the residence halls are enrolled in a campus dining plan providing **7 to 14 buffet swipes per week**. Plan tier selections for the fall term must be finalized on **Weymail.edu** by **Sunday, August 23 at 11:59 PM**, prior to August 24 move-in.

Dining swipes reset weekly, and **unused meal swipes do not roll over** into the following week. All dining stations clearly label vegetarian, vegan, and allergen-free options to accommodate our diverse student population.

[TUITION, AID & SCHOLARSHIPS]
TUITION & BILLING: Undergraduate tuition ranges from approximately **$5,000 to $12,000 per semester**, with residence hall lodging billed at roughly **$1,500 per person per month**. The complete fee schedule and installment calendar for the academic year can be accessed through **Weymail.edu**. Most undergraduates finance their education through a combination of federal student loans, state assistance, and Pell grants.

SCHOLARSHIP PROGRAMS:
- Weyland Research Center Scholarships: Reflecting the university's 1871 founding commitment to biological science under modern, consent-first ethics protocols, approximately **10 to 15 percent** of Weyland students attend on partial or full scholarships tied to participation in Weyland Research Center studies. The largest awards are reserved for students from rare species, uncommon biological traits, or inherited magical lineages. Prospective participants may schedule an intake consultation at the WRC Participant Desk.
- Athletic Scholarships: Varsity student-athletes may qualify for partial or full athletic scholarships, administered through the Department of Athletics.

[DAY-TO-DAY LIFE]
OUR WALKING CAMPUS: Weyland is a compact, low-rise coastal campus town designed around pedestrian access, with most academic buildings, residence halls, and local businesses situated within a 5-to-30-minute walk. Because heavy coastal rain occurs every two to three days, students are advised to pack dependable rainwear.

ACADEMICS & LECTURE HALLS: Core undergraduate courses in the sciences, mathematics, and humanities convene in the main Lecture Halls overlooking the central campus, complemented by seminar rooms across the academic wings. Degree pathways incorporate general education coursework alongside required physical education or health credits. To support nocturnal students across our community, the Office of the Registrar maintains a regular schedule of **evening and night classes** each semester.

SENAKA BOULEVARD & CAMPUS FACILITIES: Adjacent to the residence halls, Senaka Boulevard hosts university-leased student dining and retail venues including Sakurai Cafe, Tetsuya Market, Rustwood Cafe, Red Lantern Ramen, and the Black Barrel Bar. For academic study at any hour, the **Weyland University Library** operates 24 hours a day. Students involved in studio courses or recognized clubs may also utilize the **Weyland Art and Skill Workshop**, equipped with shared tools, painting supplies, and 3D printers.

CAMPUS CONSTRUCTION NOTICE: Work is currently underway on the new Weyland Observatory on the hill between Sterling Hall and the Lecture Halls. Students traveling between residential and academic buildings should use the covered wooden pedestrian walkway along the perimeter and observe all posted Sullivan Construction safety signage.

[IMG assets/plates/handbook-purple-lot.avif]

STUDENT PARKING: Weyland University is built around walking distance, and personal vehicle operation within town is discouraged. Freshmen and sophomores who wish to bring a personal vehicle to Weyland may purchase a **Purple Lot Storage Permit** for **$185 per semester** in person at the Bursar's Office, providing designated storage for their vehicle while attending the university. Campus shuttles operate regular loops for students transporting heavy items, and regional bus service connects Weyland to neighboring cities.

[ATHLETICS, CLUBS & TRADITIONS]
WEYLAND WOLVES ATHLETICS: All varsity squads compete as the **Weyland Wolves** in white and red. Both varsity athletics and recognized student organizations admit members through scheduled tryouts or applications and operate on an unpaid basis. In keeping with Weyland's commitment to an integrated student body, athletic programs compete on open, mixed-species rosters rather than segregated divisions.

COMMUNITY & CAMPUS TRADITIONS: Weyland University maintains a long-standing standard of mutual respect across all species; discriminatory conduct is contrary to university values and subject to student conduct review. Campus and town life feature seasonal gatherings throughout the academic year, highlighted each fall by the **Moonlight Festival** on a full moon: an all-night celebration from 10 PM to 6 AM featuring lanterns, local cuisine, art, and live music, followed by a scheduled morning academic recess. Upon conferral of their degree, graduates are inducted into the **Ulumni of Weyland University (UWU)**.

[CAMPUS POLICIES & CONDUCT]
CAMPUS SAFETY: Weyland PD and Campus Security maintain joint 24-hour patrol across both campus property and Weyland City. Emergency call stations are installed along major pedestrian corridors and inside Sterling Hall.

FACULTY & STAFF CONDUCT: To safeguard academic integrity and impartial evaluation, university policy strictly prohibits faculty members and instructional staff from supervising, advising, or grading any student with whom they are romantically involved. While consensual relationships outside supervisory boundaries are not formally prohibited under university bylaws, they remain strongly discouraged across the campus community.

STUDENT RECORDS & FORMS: Billing statements, housing contracts, exemption petitions, dining plan updates, and academic registration are managed online through **Weymail.edu**.`,

    // Locked Case. Weyland facts are Lucky's (2026-11-25), the same as lorebook uid 287. The "in our world" paragraph is
    // real history he asked for: the Templar trials (1307-1314), the "Mahomet" reading, Eliphas Levi's 1856 drawing.
    baphomet: `[BAPHOMET]
IN OUR WORLD: The name first turns up in the 1300s, when the Knights Templar were arrested and accused of worshipping an idol called Baphomet. Most historians think the word was just a garbled French "Mahomet," and that the idol never existed at all. The Baphomet everyone pictures, a winged, goat-headed figure with a torch between its horns, was drawn in 1856 by the French occultist Eliphas Levi as a symbol of balance, and occultists and Satanists have borrowed him ever since.

IN WEYLAND: Baphomet is a powerful demon lord, a demon and not a demonid, who has been celebrated for a millennium for his purpose: to bring about the apocalypse and destroy humanity. He is expected to use a global catastrophe to manipulate humanity into destroying itself.

THE VESSEL: As the prophecy foretold, he was sealed into a vessel from a young age: Baphrodel Puddyfoot, a nekomimi, but something failed, and instead of taking her over he ended up trapped inside her, cut off from the rest of the demons and forced to live alone inside the head of a bumbling catgirl where nobody knows he's there.

THE FALLS: He spends his days pouring every ounce of his power into making her fall, and it works: Bap is known for being exceptionally clumsy. If he ever managed to knock her unconscious, he might be able to take control of her. Unfortunately for him, Bap is as paradoxically lucky as she is clumsy, and she almost never gets hurt.`,
    // The Kyonese shelf (2026-12-29) has its own file: five long books would bury the rest of this one.
    ...KYONESE_TEXT,
};
