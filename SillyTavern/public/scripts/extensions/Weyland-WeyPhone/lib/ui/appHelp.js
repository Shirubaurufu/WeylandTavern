const APP_HELP = {
    chronicle: {
        intro: 'Weyland’s local newspaper and campus bulletin.',
        bullets: ['Read city headlines and practical campus alerts.', 'Refreshes together with Chitter, Discorgi, and Yip Yap when you tap Sync.', 'One Sync uses one shared generation slot and updates all four social apps.', 'Shared cooldown: Standard gets 3 generations per 15 minutes, Paw Patrol Plus gets 3 per 10 minutes, and Platinum gets 3 per 5 minutes.'],
    },
    feed: {
        intro: 'A public social feed for Weyland’s cast and local accounts.',
        bullets: ['Browse posts, likes, and character profiles.', 'Registrar characters you imported may appear occasionally.', 'Refreshes as part of the four-app Sync.', 'Sync and newly generated character profiles use the shared cooldown: Standard gets 3 generations per 15 minutes, Plus gets 3 per 10 minutes, and Platinum gets 3 per 5 minutes.'],
    },
    chat: {
        intro: 'A live server-style view of Weyland community chatter.',
        bullets: ['Messages are grouped into channels.', 'Expect short conversations, announcements, and campus nonsense.', 'Refreshes as part of the four-app Sync.', 'Shared cooldown: Standard gets 3 generations per 15 minutes, Paw Patrol Plus gets 3 per 10 minutes, and Platinum gets 3 per 5 minutes.'],
    },
    board: {
        intro: 'Weyland’s anonymous local message board.',
        bullets: ['Expect confessions, complaints, missed connections, and gossip.', 'Posts are anonymous and are not organized conversations.', 'Refreshes as part of the four-app Sync.', 'Shared cooldown: Standard gets 3 generations per 15 minutes, Paw Patrol Plus gets 3 per 10 minutes, and Platinum gets 3 per 5 minutes.'],
    },
    messages: {
        intro: 'Private text conversations with available Weyland contacts.',
        sections: [
            {
                heading: 'General',
                bullets: [
                    'The arrow adds your message to the thread without calling a model. Queue as many separate texts as you want.',
                    'Consecutive texts from the same person share one timestamp when each gap is five minutes or less. The stamp belongs to the last message in the group.',
                    'Right-click a message on desktop or press and hold on mobile to edit its text, change its scene time, or delete just that message. This works for your texts and character replies; each message keeps its own exact time.',
                    'In Unlinked and Observe, the refresh button sends the queued burst through WeyPhone’s texting model.',
                    'Downloaded characters use their full card in one-person chats. Otherwise WeyPhone uses an available lorebook subbot. Group chats always use subbots.',
                ],
            },
            {
                heading: 'Unlinked',
                bullets: [
                    'The thread is completely isolated from the active roleplay.',
                    'It cannot read roleplay context and cannot add anything to the roleplay prompt.',
                    'Replies come from WeyPhone’s texting model when you tap refresh.',
                ],
            },
            {
                heading: 'Observe',
                bullets: [
                    'The contact can read the active roleplay as background context.',
                    'The thread cannot write its textlog back into the roleplay.',
                    'Replies still come from WeyPhone’s texting model when you tap refresh. This is useful when Kressa or another contact is commenting on a separate scene.',
                ],
            },
            {
                heading: 'Linked',
                bullets: [
                    'Linked connects the thread to its matching active roleplay. Compatible texts generated inside the roleplay are imported into WeyPhone automatically.',
                    'Queue your reply in WeyPhone, then continue roleplaying normally. Your next ordinary roleplay request receives the updated textlog invisibly in the background. Nothing extra appears in your visible roleplay history.',
                    'The main roleplay model writes the character’s response. Compatible phone output is imported back into the thread.',
                    'The latest eligible text batch remains hidden background context on each roleplay generation, even when no new text was added. This does not create a second model request or spend another message.',
                    'Scrub messages stops sending the current batch without deleting its WeyPhone bubbles. Texts added afterward begin a new batch.',
                    'Only the people in the text conversation know its contents unless somebody reveals them during the roleplay.',
                ],
            },
        ],
    },
    contacts: {
        intro: 'A directory of official Weyland cast members and imported Registrar characters.',
        bullets: ['Downloaded character cards are preferred for texting.', 'A matching Weyland or Registrar subbot is used when no card is installed.', 'Contacts with neither source are marked Not reachable.'],
    },
    calculator: {
        intro: 'A simple offline calculator.',
        bullets: ['Nothing here calls a model or spends a message.'],
    },
    notes: {
        intro: 'Private notes stored inside this WeyPhone.',
        bullets: ['Create, edit, and delete notes without generation.', 'Notes are included when you export a WeyPhone backup.'],
    },
    housing: {
        intro: 'An interactive directory of Weyland housing.',
        bullets: ['Browse dorms, rooms, and known residents.', 'The Registrar toggle can add community residents to the map.'],
    },
    kressa: {
        intro: 'Kressa, your Wolfgirl Assistant.',
        bullets: ['She can use Weyland lore and maintain multiple conversation threads.', 'Use Observe when you want her to comment on another character’s roleplay without affecting it.', 'Linked is available only while Kressa’s own character-card roleplay is open.', 'Her model and color palette are separate from ordinary Messages.', 'She always knows who you are.'],
    },
    pawxai: {
        intro: 'An SDXL-style prompt writer based on the latest roleplay scene.',
        bullets: ['Uses the latest three messages for context and depicts the final character message.', 'Generated prompts can be copied, deleted, or saved by character.', 'It writes prompts only. Image generation happens in the service of your choice.', 'A full prompt set uses one shared generation slot, whether it contains one prompt or ten. Paw Patrol tiers have shorter cooldown windows.'],
    },
    understudy: {
        intro: 'Copycat gives the latest character reply a fresh rewrite without replacing the original.',
        bullets: [
            'Useful when a reply is correct but flat, where the character reads too clean, too composed, or too polite for who they actually are.',
            'Pick a model with a looser prose style than the one writing your roleplay. Handing the passage back to the same model usually returns the same tidy prose.',
            'Pawpad holds the source reply, your Catnip note, and the rewrite once it arrives - compare it against the original, edit it, then use or discard it.',
            'Instincts is where you set narrator, scope, scene context and message modes. Scope decides what changes: everything, unflinching, dialogue, thoughts, narration, or dialogue and thoughts together - a narrow scope cannot alter anything outside those fragments.',
            'The Catnip note is the strongest instruction. It stays when you change messages or chats and can be reused throughout the current browser session.',
            'The Catnip Jar saves your custom instructions. Use fills the Catnip note box; if it already contains a note, confirm Overwrite or Cancel to keep it. Automatically apply includes the nip in every rewrite, including automatic rewrites.',
            'Instincts can include your enabled Author’s notes and active Course Correction. Both are off by default.',
            'Let it wander allows Copycat to change what happens instead of only rewording it. It is off by default and applies only to whole-passage rewrites.',
            'The second model is told that anything it knows only from the character profile has not been revealed yet, so a rewrite should not spill backstory or secrets into the narration.',

            'The date/time/location header and the closing expression codes are never sent to the second model and are restored exactly as they were.',
            'The rewrite stays editable. Nothing touches your chat until you tap Use this rewrite.',
            'Each rewrite consumes one message request.',
        ],
    },
    mien: {
        intro: 'A pocket expression gallery for the character in your active chat.',
        bullets: ['Choose among every installed outfit available for the character.', 'Browsing leaves your chat unchanged. Tap the portrait for a full-screen preview.', 'Tap Wear to tell the model which outfit to use in this chat. Tap Keep on to keep it even when the story changes outfits.', 'Everyone can look through bonus outfits. Putting one in the chat needs Paw Patrol Plus: tap Plus outfit to enter this month’s key. It counts everywhere in WeyTav until the next month starts.', 'Tap Set in chat to show one expression until the next character message.', 'If local sprites are missing, Mien checks each Registrar outfit gallery.'],
    },
    clock: {
        intro: 'A simple clock with timers and alarms.',
        bullets: ['Set timers and alarms right from this app.', 'If an alarm is set while you’re roleplaying, characters will be aware when it goes off.', 'Nothing here calls a model or spends a message.'],
    },
    weybooru: {
        intro: 'A shortcut to the Weybooru Viewer — browse and search Weyland community art.',
        bullets: ['Opens the same standalone viewer as the picture-frame button on the chat bar.', 'Requires the separate Weybooru Viewer extension to be installed and enabled.', 'Nothing here calls a model or spends a message.'],
    },
    registrar: {
        intro: 'A pocket field guide to the community’s Weyland: characters, locations and collections.',
        bullets: ['Add to My World imports NPC subbots and location lore, not full character cards or greetings.', 'Imports are activated for all your Weyland roleplays. Encounters still depend on the story and World Info budget.', 'My World manages imports made here. Update deliberately, pause the app’s additions, or remove an import; overlapping collection members are kept once.', 'Existing manually imported lorebooks are separate. Avoid activating the same content twice.', 'Collections include their publicly available characters and locations. Scenarios and private Discord content stay on the website.', 'Phone contacts remain a separate choice under Settings → Community Contacts.', 'Browsing and importing never calls a model or spends a message.', 'Edit characters, locations, and other submissions on the Registrar website. This app downloads and manages them; Update this import fetches a newer version.'],
    },
    narrative: {
        intro: 'PromptOS is an easy access panel for Weyland Tavern’s existing Storytelling Settings.',
        bullets: ['Changes the same global and current-chat variables used by the classic menu.', 'Prompt text remains in the existing Weyland Quick Replies and prompt entries; this app does not keep a second copy.', 'School Year and character scenarios open the original character-aware picker.', 'Nothing here calls a model or spends a message.'],
    },
    weystore: {
        intro: 'Choose which apps live on your WeyPhone.',
        bullets: ['Get adds an app to your home screen. Remove takes it off.', 'Removing an app never deletes anything. Threads, notes, saved posts and settings are kept, and the app comes back exactly as you left it.', 'My phone shows your whole home screen at once: drag apps and folders to arrange them, tap + or - to add or remove one, or pick a loadout.', 'Hold an app on the home screen (or right-click it) to jump straight to its page.', 'Messages, Contacts, Settings, PromptOS and the WeyStore are built in and always stay. Messages and Contacts keep their place in the dock.', 'Nothing here calls a model or spends a message.'],
    },
    settings: {
        intro: 'Controls for this WeyPhone.',
        bullets: ['Change wallpapers, models, app names, and device preferences.', 'Export or import the full phone when moving between installs.', 'Format WeyPhone erases its stored data and returns to first-time setup.'],
    },
};

const MESSAGE_BUDGET_BULLET = 'Budget rule: one generation request = one message spent. Actions that do not call a model spend nothing.';

// Apps with no model calls, plus Copycat which has its own concise message-cost bullet.
// The generic budget rule is noise on these help screens —
// either it restates a bullet they already carry ("Nothing here calls a model or spends a
// message") or it implies a cost that app simply cannot incur. Keyed by app key.
const NO_BUDGET_RULE_APPS = new Set(['contacts', 'notes', 'calculator', 'clock', 'housing', 'mien', 'registrar', 'understudy', 'narrative', 'weystore']);

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function getAppHelp(appKey) {
    const help = APP_HELP[appKey];
    if (!help) return null;
    const addBudgetRule = !NO_BUDGET_RULE_APPS.has(appKey);
    if (help.sections?.length) {
        const sections = help.sections.map(section => ({ ...section, bullets: [...(section.bullets ?? [])] }));
        if (addBudgetRule) {
            const general = sections.find(section => section.heading === 'General') ?? sections[0];
            general.bullets.push(MESSAGE_BUDGET_BULLET);
        }
        return { ...help, sections };
    }
    return { ...help, bullets: [...(help.bullets ?? []), ...(addBudgetRule ? [MESSAGE_BUDGET_BULLET] : [])] };
}

/** `paragraphs` is optional, for notices longer than one `body` paragraph (PromptOS's Course
 * Correction "?"). Text is escaped; the one markup allowed is ***word*** for bold italic emphasis. */
function noticeParagraph(text) {
    return `<p>${escapeHtml(text).replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')}</p>`;
}

export function renderNoticeDialog(container, { kicker = 'WeyPhone', title, body, paragraphs = [], bullets = [] }) {
    container.innerHTML = `
<div class="wp-app-help-backdrop" data-help-close></div>
<section class="wp-app-help-card" role="dialog" aria-modal="true" aria-labelledby="wp-app-help-title">
    <div class="wp-app-help-heading">
        <div>
            <div class="wp-app-help-kicker">${escapeHtml(kicker)}</div>
            <div id="wp-app-help-title" class="wp-app-help-title">${escapeHtml(title)}</div>
        </div>
        <button type="button" class="wp-app-help-close" data-help-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
    </div>
    ${[body, ...paragraphs].filter(Boolean).map(noticeParagraph).join('')}
    ${bullets.length ? `<ul>${bullets.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
</section>`;
    container.hidden = false;
}

/**
 * A yes/no question in the phone's own dialog box (#wp-app-help), so it shows over PromptOS on the phone
 * instead of SillyTavern's popup over the whole page behind it (Lucky, 2026-11-18: the "Move forward in the
 * story?" check was popping up on the main screen). Resolves true for the OK button; false for Cancel, the X,
 * or a tap on the backdrop. All three carry data-help-close, so the phone's own click handler (index.js)
 * closes the box as for any notice. Each box gets an id, and a click only answers the box it belongs to: a
 * box wiped by a screen redraw just never answers (nothing happens, the safe outcome), and its listener can't
 * answer a later box by mistake.
 */
let confirmSeq = 0;
// `body` is plain text (escaped); `bodyHtml` is markup the caller already made safe, like forwardConfirmText().
export function renderConfirmDialog(container, { kicker = 'WeyPhone', title, body, bodyHtml, okLabel = 'OK', cancelLabel = 'Cancel' }) {
    const id = `wp-confirm-${++confirmSeq}`;
    container.innerHTML = `
<div class="wp-app-help-backdrop" data-help-close data-confirm-for="${id}"></div>
<section class="wp-app-help-card" role="alertdialog" aria-modal="true" aria-labelledby="wp-app-help-title" data-confirm-id="${id}">
    <div class="wp-app-help-heading">
        <div>
            <div class="wp-app-help-kicker">${escapeHtml(kicker)}</div>
            <div id="wp-app-help-title" class="wp-app-help-title">${escapeHtml(title)}</div>
        </div>
        <button type="button" class="wp-app-help-close" data-help-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
    </div>
    ${bodyHtml ?? noticeParagraph(body ?? '')}
    <div class="wp-app-help-actions">
        <button type="button" class="wp-btn-sm" data-help-close data-confirm="cancel">${escapeHtml(cancelLabel)}</button>
        <button type="button" class="wp-btn-sm wp-app-help-ok" data-help-close data-confirm="ok">${escapeHtml(okLabel)}</button>
    </div>
</section>`;
    container.hidden = false;
    container.querySelector('[data-confirm="cancel"]')?.focus?.({ preventScroll: true });
    return new Promise(resolve => {
        const onClick = event => {
            const target = event.target;
            const mine = target?.closest?.(`[data-confirm-id="${id}"]`) || target?.closest?.(`[data-confirm-for="${id}"]`);
            if (!mine || !target.closest('[data-help-close]')) return;
            container.removeEventListener('click', onClick, true);
            resolve(target.closest('[data-confirm]')?.dataset.confirm === 'ok');
        };
        container.addEventListener('click', onClick, true);
    });
}

export function renderAppHelpDialog(container, { appKey, appLabel }) {
    const help = getAppHelp(appKey);
    if (!help) {
        container.hidden = true;
        container.innerHTML = '';
        return;
    }
    const details = help.sections?.length
        ? help.sections.map(section => `
            <section class="wp-app-help-section">
                <h3>${escapeHtml(section.heading)}</h3>
                ${section.bullets?.length ? `<ul>${section.bullets.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
            </section>`).join('')
        : (help.bullets?.length ? `<ul>${help.bullets.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '');
    container.innerHTML = `
<div class="wp-app-help-backdrop" data-help-close></div>
<section class="wp-app-help-card" role="dialog" aria-modal="true" aria-labelledby="wp-app-help-title">
    <div class="wp-app-help-heading">
        <div>
            <div class="wp-app-help-kicker">What is this?</div>
            <div id="wp-app-help-title" class="wp-app-help-title">${escapeHtml(appLabel)}</div>
        </div>
        <button type="button" class="wp-app-help-close" data-help-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
    </div>
    <p>${escapeHtml(help.intro)}</p>
    ${['understudy', 'registrar', 'pawxai', 'mien'].includes(appKey) ? `<button type="button" class="wp-btn-sm" data-app-tutorial="${appKey}"><i class="fa-solid fa-compass" aria-hidden="true"></i> Replay walkthrough</button>` : ''}
    ${details}
</section>`;
    container.hidden = false;
}
