import { converter } from '../script.js';
import { renderDormDirectory } from './dorm-directory.js';
import { setHelixKey, unlockDownloaderWithKey } from './weyland-access-keys.js';
import { describeKeyProblem } from './weyland-key-format.js';
import { SlashCommandParser } from './slash-commands/SlashCommandParser.js';
import { SlashCommand } from './slash-commands/SlashCommand.js';
import { ARGUMENT_TYPE, SlashCommandArgument } from './slash-commands/SlashCommandArgument.js';

let timelineLoaded = false;
let welcomeTrackerCountdownInterval = null;
let welcomeTrackerExpiryTimeMs = null;
let welcomeTrackerActivePanel = null;

function stopWelcomeTrackerCountdown() {
    clearInterval(welcomeTrackerCountdownInterval);
    welcomeTrackerCountdownInterval = null;
    welcomeTrackerExpiryTimeMs = null;
    welcomeTrackerActivePanel = null;
}

function formatMillisecondsToTime(ms) {
    if (ms < 0) {
        ms = 0;
    }

    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (num) => String(num).padStart(2, '0');

    if (hours > 0) {
        return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }

    return `${pad(minutes)}:${pad(seconds)}`;
}

const WELCOME_HELIX_USAGE_PROXY = '/api/weyland/helix-usage';

async function fetchWelcomeHelixUsageData(apiKey) {
    // Fetch per-key usage through Weyland's server proxy (the provider's new backend blocks
    // browser CORS from non-helixmind origins). Returns { used, limit, remaining } computed
    // server-side. The welcome panel shows only the count — the "next message" countdown
    // lives solely on the API screen — so there is no oldest-record lookup here.
    const response = await fetch(WELCOME_HELIX_USAGE_PROXY, {
        method: 'GET',
        headers: { 'X-Helix-Key': apiKey },
        cache: 'no-store', // never serve a stale cached usage count
    });

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    const parsedResponse = await response.json();
    const used = Number(parsedResponse?.used);
    const limit = Number(parsedResponse?.limit);

    const currentUsage = Number.isFinite(used) ? used : 0;
    const totalLimit = (Number.isFinite(limit) && limit > 0) ? limit : Infinity;

    // null => refreshWelcomeTrackerUsage renders "Ready" and hides the next-message line.
    return {
        current_usage_count: currentUsage,
        total_limit: totalLimit,
        oldest_ms: null,
    };
}

function startWelcomeTrackerCountdown(welcomePanel, expiryTimeMs) {
    stopWelcomeTrackerCountdown();
    welcomeTrackerExpiryTimeMs = expiryTimeMs;
    welcomeTrackerActivePanel = welcomePanel;

    const nextMessageTimeText = welcomePanel.querySelector('#hm-next-message-time-text');
    if (!nextMessageTimeText) {
        return;
    }

    const updateTimerDisplay = () => {
        const panel = welcomeTrackerActivePanel;
        const timerText = panel?.querySelector('#hm-next-message-time-text');
        if (!panel || !timerText || welcomeTrackerExpiryTimeMs === null) {
            return;
        }

        if (!welcomePanel || welcomePanel.style.display === 'none' || welcomePanel.hidden) {
            return;
        }
   

        const remainingMs = welcomeTrackerExpiryTimeMs - Date.now();
        if (remainingMs <= 0) {
            stopWelcomeTrackerCountdown();
            timerText.textContent = 'Refreshing...';
            void refreshWelcomeTrackerUsage(panel);
            return;
        }
        timerText.textContent = `${formatMillisecondsToTime(remainingMs)}`;
    };

    updateTimerDisplay();
    welcomeTrackerCountdownInterval = setInterval(updateTimerDisplay, 1000);
}

async function refreshWelcomeTrackerUsage(welcomePanel) {
    const ctx = SillyTavern?.getContext?.();
    const messagesUsedText = welcomePanel.querySelector('#hm-messages-used-text');
    const nextMessageTimeText = welcomePanel.querySelector('#hm-next-message-time-text');
    const helixApiKey = ctx?.variables?.global?.get('HMKey') ?? null;

    if (!messagesUsedText || !nextMessageTimeText) {
        return;
    }

    if (!helixApiKey || typeof helixApiKey !== 'string' || helixApiKey.trim() === '') {
        messagesUsedText.textContent = 'Key Error';
        nextMessageTimeText.textContent = 'Key Error';
        stopWelcomeTrackerCountdown();
        return;
    }

    messagesUsedText.textContent = 'Loading...';
    nextMessageTimeText.textContent = 'Loading...';

    try {
        const data = await fetchWelcomeHelixUsageData(helixApiKey);

        if (typeof data.total_limit === 'number' && Number.isFinite(data.total_limit)) {
            messagesUsedText.textContent = `${data.total_limit -data.current_usage_count} / ${data.total_limit}`;
        } else {
            messagesUsedText.textContent = `${data.current_usage_count}`;
        }

        if (data.current_usage_count === 0 || data.oldest_ms == null) {
            nextMessageTimeText.textContent = 'Ready';
            const nextMessageContainer = welcomePanel.querySelector('#hm-next-message-container');
            if (nextMessageContainer instanceof HTMLElement) {
                nextMessageContainer.style.display = 'none';
            }
            stopWelcomeTrackerCountdown();
            return;
        }

        const nextMessageContainer = welcomePanel.querySelector('#hm-next-message-container');
        if (nextMessageContainer instanceof HTMLElement) {
            nextMessageContainer.style.display = 'inline';
        }

        const oldestMessageTimestampMs = data.oldest_ms;
        const calculatedExpiryTimeMs = oldestMessageTimestampMs + (24 * 60 * 60 * 1000);

        if (calculatedExpiryTimeMs <= Date.now()) {
            nextMessageTimeText.textContent = 'Next Message In: Slot Open!';
            stopWelcomeTrackerCountdown();
            return;
        }

        startWelcomeTrackerCountdown(welcomePanel, calculatedExpiryTimeMs);
    } catch (error) {
        console.error('Welcome tracker: error fetching Helix usage data:', error);
        messagesUsedText.textContent = 'Messages Used: Error';
        nextMessageTimeText.textContent = 'Next Message In: Error';
        stopWelcomeTrackerCountdown();
    }
}

// "Change key" used to wipe the stored key on the spot, so a misclick left the player with no key and a typo in the
// replacement left them with a broken one. Now it only swaps the panel to the entry box; the current key keeps working until
// a new one has been accepted by HelixMind (setHelixKey), and only then are the old ones removed.
let trackerKeyChangeMode = false;

function beginTrackerKeyChange(welcomePanel) {
    trackerKeyChangeMode = true;
    updateTrackerKeyUI(welcomePanel);
    const keyInput = welcomePanel.querySelector('#tracker-key-input');
    if (keyInput instanceof HTMLInputElement) {
        keyInput.focus();
    }
}

function cancelTrackerKeyChange(welcomePanel) {
    trackerKeyChangeMode = false;
    const keyInput = welcomePanel.querySelector('#tracker-key-input');
    if (keyInput instanceof HTMLInputElement) {
        keyInput.value = '';
    }
    updateTrackerKeyUI(welcomePanel);
}

function updateTrackerKeyUI(welcomePanel) {
    const ctx = SillyTavern?.getContext?.();
    const key = ctx?.variables?.global?.get('HMKey');
    const unset = welcomePanel.querySelector('#hm-key-unset');
    const set = welcomePanel.querySelector('#hm-key-set');
    const hasKey = typeof key === 'string' && key.trim().includes('helix');
    const changing = hasKey && trackerKeyChangeMode;

    // Wording and the Cancel button only apply while replacing a key that already works
    const prompt = welcomePanel.querySelector('#hm-key-prompt');
    const cancel = welcomePanel.querySelector('#cancel-tracker-key');
    if (prompt) {
        prompt.textContent = changing
            ? 'Paste your new HelixMind key. Your current key stays in use until the new one is accepted.'
            : 'Provide your API key to enable the message cooldown tracker. Your key begins with "helix-" and that should be included below.';
    }
    if (cancel instanceof HTMLElement) {
        cancel.style.display = changing ? '' : 'none';
    }

    if (hasKey && !changing) {
        if (unset) {
            unset.style.display = 'none';
        }
        if (set) {
            set.style.display = '';
        }
        void refreshWelcomeTrackerUsage(welcomePanel);
    } else {
        stopWelcomeTrackerCountdown();
        if (unset) {
            unset.style.display = '';
        }
        if (set) {
            set.style.display = 'none';
        }
    }
}

async function setHelixTrackerKeyFromInput(welcomePanel) {
    const input = welcomePanel.querySelector('#tracker-key-input');
    const typedKey = input instanceof HTMLInputElement ? input.value.trim() : '';
    if (!typedKey) {
        return;
    }

    const setButton = welcomePanel.querySelector('#set-tracker-key');
    if (setButton instanceof HTMLButtonElement) {
        setButton.disabled = true;
    }

    try {
        const { status, hadKey } = await setHelixKey(typedKey);
        if (status === 'ok' || status === 'unchecked') {
            if (input instanceof HTMLInputElement) {
                input.value = '';
            }
            trackerKeyChangeMode = false;
            if (status === 'ok') {
                toastr.success(hadKey ? 'HelixMind key updated' : 'HelixMind key saved');
            } else {
                toastr.warning(describeKeyProblem('unchecked'), '', { timeOut: 12000 });
            }
            updateTrackerKeyUI(welcomePanel);
            return;
        }
        // Nothing was changed: a rejected or mistyped key never replaces the one that works
        toastr.error(describeKeyProblem(status, { hadKey: hadKey || trackerKeyChangeMode }), '', { timeOut: 15000 });
    } finally {
        if (setButton instanceof HTMLButtonElement) {
            setButton.disabled = false;
        }
    }
}

// Restores side characters that Startup Commands switched off when the monthly enrollment lapsed.
const SIDE_CHARACTER_RESTORE = '/if left={{getglobalvar::ResetSideCharacters}} right=On rule=eq {:/setglobalvar key=SideCharacters On | /setglobalvar key=ResetSideCharacters Off :}';

// Weyland (2026-11-18): the outer guard checks PPP1 (Platinum), not PP1 (Plus). With PP1 it skipped every comparison once Plus
// was verified, so the home screen's "Unlock Platinum" box rejected every real Platinum key ("Incorrect Paw Patrol Key").
const PP_VERIFY_COMMAND = '/if left={{getglobalvar::PPP1}} right=true rule=neq {:/if left={{getglobalvar::LuckyAdminKey}} right=true {:/setglobalvar key=PP1 true | /setglobalvar key=PPP1 true | ' + SIDE_CHARACTER_RESTORE + ' :} | /if left={{getvar::answer}} right={{getglobalvar::A7b~3C9$Dq}} rule=eq else={:/if left={{getvar::answer}} right={{getglobalvar::9$DqA7b~3C}} rule=eq else={:/if left={{getvar::answer}} right="" rule=neq {:/if left={{getvar::answer}} right="L^ckyA&minK@yP#w" rule=neq else={:/setglobalvar key=LuckyAdminKey true | /setglobalvar key=PPP1 true | /setglobalvar key=PP1 true | ' + SIDE_CHARACTER_RESTORE + ' :} {:/incglobalvar Incorrect | /if left={{getglobalvar::Incorrect}} right=1000 rule=gte {:/setglobalvar key=69420 true :} :} :} :} {:/setglobalvar key=PP1 true | /setglobalvar key=PPP1 true | ' + SIDE_CHARACTER_RESTORE + ' | /:Weyland.NewEntries :} :} {:/setglobalvar key=PP1 true | ' + SIDE_CHARACTER_RESTORE + ' | /:Weyland.NewEntries :} :}';

function isPawPatrolVarTruthy(value) {
    return value === true || value === 'true';
}

function getPawPatrolEnrollmentState(ctx) {
    return {
        plus: isPawPatrolVarTruthy(ctx?.variables?.global?.get('PP1')),
        platinum: isPawPatrolVarTruthy(ctx?.variables?.global?.get('PPP1')),
    };
}

/**
 * The one place a monthly Paw Patrol key is checked. The home screen, first-time setup (/wtverifykey), Mien's Plus outfit
 * button and the Downloader's key box all come through here; setup used to carry its own copy of the comparison, which is
 * how the copies drifted apart.
 * A key that unlocks Plus or Platinum is also handed to the Downloader, whose own password box takes the same text, so Alpha
 * and Beta characters show up without typing it twice. The Downloader has already done that itself: it passes downloader: false.
 * When the tier changes, 'weyland:paw-patrol' fires on document so whatever is on screen can catch up (this panel, Mien, the
 * portrait in the open chat).
 * 'already' = this month's key for a tier that is on already.
 * @param {string} rawKey
 * @param {{ downloader?: boolean }} [options]
 * @returns {Promise<{ outcome: 'empty' | 'wrong' | 'already' | 'plus' | 'platinum' | 'admin', downloaderUnlocked: boolean }>}
 */
export async function verifyPawPatrolKey(rawKey, { downloader = true } = {}) {
    const ctx = SillyTavern.getContext();
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!key) {
        return { outcome: 'empty', downloaderUnlocked: false };
    }

    const before = getPawPatrolEnrollmentState(ctx);
    // The command below calls these "wrong": it skips everything on Platinum, and on Plus the Plus key changes nothing.
    // The Downloader's box is typed into by players who are verified already, so it has to know the difference.
    const isMonthly = name => String(ctx.variables.global.get(name) ?? '') === key;
    if ((before.plus && isMonthly('A7b~3C9$Dq')) || (before.platinum && isMonthly('9$DqA7b~3C'))) {
        return { outcome: 'already', downloaderUnlocked: downloader && await unlockDownloaderWithKey(key) };
    }

    await ctx.executeSlashCommandsWithOptions('/flushvar answer');
    ctx.variables.local.set('answer', key);
    try {
        await ctx.executeSlashCommandsWithOptions(PP_VERIFY_COMMAND);
    } finally {
        // Mien asks for the key inside a chat, where a chat variable is saved into the chat file. Don't leave the key there.
        await ctx.executeSlashCommandsWithOptions('/flushvar answer');
    }
    const after = getPawPatrolEnrollmentState(ctx);

    let outcome = 'wrong';
    if (!before.platinum && after.platinum) {
        outcome = isPawPatrolVarTruthy(ctx.variables.global.get('LuckyAdminKey')) ? 'admin' : 'platinum';
    } else if (!before.plus && after.plus) {
        outcome = 'plus';
    }

    // The admin override is not a monthly password, so the CDN would only answer 404
    const downloaderUnlocked = downloader && (outcome === 'plus' || outcome === 'platinum') && await unlockDownloaderWithKey(key);
    if (outcome !== 'wrong') document.dispatchEvent(new CustomEvent('weyland:paw-patrol', { detail: { outcome } }));
    return { outcome, downloaderUnlocked };
}

SlashCommandParser.addCommandObject(SlashCommand.fromProps({
    name: 'wtverifykey',
    returns: 'wt-pass-<result>',
    unnamedArgumentList: [
        SlashCommandArgument.fromProps({ description: 'monthly Paw Patrol key', typeList: [ARGUMENT_TYPE.STRING], isRequired: true }),
    ],
    helpString: 'Checks a monthly Paw Patrol key and unlocks that tier. Returns wt-pass-plus, wt-pass-platinum, wt-pass-admin, wt-pass-wrong or wt-pass-empty.',
    callback: async (_args, value) => {
        const result = await verifyPawPatrolKey(String(value ?? ''));
        const { downloaderUnlocked } = result;
        // Setup only knows the tier names, so a key that is on already answers with the tier it belongs to
        const outcome = result.outcome !== 'already' ? result.outcome
            : getPawPatrolEnrollmentState(SillyTavern.getContext()).platinum ? 'platinum' : 'plus';
        // First-time setup only sees the outcome text, so the Downloader result is reported here (the home screen does the same)
        if (downloaderUnlocked) {
            toastr.info(`${outcome === 'platinum' ? 'Alpha and Beta' : 'Beta'} characters are unlocked in the Character Downloader.`);
        } else if (outcome === 'plus' || outcome === 'platinum') {
            toastr.warning('Your key was accepted here, but the Character Downloader did not take it. Enter the same key in the Downloader\'s key box.', '', { timeOut: 12000 });
        }
        return `wt-pass-${outcome}`;
    },
}));

function updatePawPatrolLoginUI(welcomePanel) {
    const ctx = SillyTavern?.getContext?.();
    const unset = welcomePanel.querySelector('#pp-key-unset');
    const plus = welcomePanel.querySelector('#pp-key-plus');
    const platinum = welcomePanel.querySelector('#pp-key-platinum');
    const { plus: hasPlus, platinum: hasPlatinum } = getPawPatrolEnrollmentState(ctx);

    if (hasPlatinum) {
        if (unset) {
            unset.style.display = 'none';
        }
        if (plus) {
            plus.style.display = 'none';
        }
        if (platinum) {
            platinum.style.display = '';
        }
        return;
    }

    if (platinum) {
        platinum.style.display = 'none';
    }

    if (hasPlus) {
        if (unset) {
            unset.style.display = 'none';
        }
        if (plus) {
            plus.style.display = '';
        }
        return;
    }

    if (unset) {
        unset.style.display = '';
    }
    if (plus) {
        plus.style.display = 'none';
    }
}

// A key entered in Mien or the Downloader while the home screen is showing behind it
document.addEventListener('weyland:paw-patrol', () => {
    const welcomePanel = document.querySelector('.welcomePanel');
    if (welcomePanel) updatePawPatrolLoginUI(welcomePanel);
});

async function applyPawPatrolKeyFromInput(welcomePanel, input, mode) {
    const ctx = SillyTavern?.getContext?.();
    if (!ctx) {
        console.error('SillyTavern context not available');
        return;
    }

    const trimmedKey = input instanceof HTMLInputElement ? input.value.trim() : '';
    if (!trimmedKey) {
        return;
    }

    const applyButton = mode === 'platinum'
        ? welcomePanel.querySelector('#apply-pp-platinum-key')
        : welcomePanel.querySelector('#apply-pp-key');

    if (applyButton instanceof HTMLButtonElement) {
        applyButton.disabled = true;
    }

    try {
        const { outcome, downloaderUnlocked } = await verifyPawPatrolKey(trimmedKey);

        if (input instanceof HTMLInputElement) {
            input.value = '';
        }

        if (outcome === 'platinum' || outcome === 'admin') {
            toastr.success('Paw Patrol Platinum Verified!');
        } else if (outcome === 'plus') {
            toastr.success('Paw Patrol Plus Verified!');
        } else if (outcome === 'already') {
            toastr.info('That key is already active.');
        } else {
            toastr.error('Incorrect Paw Patrol Key');
        }
        if (downloaderUnlocked) {
            toastr.info(`${outcome === 'platinum' ? 'Alpha and Beta' : 'Beta'} characters are unlocked in the Character Downloader.`);
        }

        updatePawPatrolLoginUI(welcomePanel);
    } catch (error) {
        console.error('Paw Patrol login: error verifying key:', error);
        toastr.error('Verification Failed');
    } finally {
        if (applyButton instanceof HTMLButtonElement) {
            applyButton.disabled = false;
        }
    }
}

async function clearPawPatrolEnrollment(welcomePanel) {
    const ctx = SillyTavern?.getContext?.();
    if (!ctx) {
        console.error('SillyTavern context not available');
        return;
    }

    const keyInput = welcomePanel.querySelector('#pp-key-input');
    const platinumKeyInput = welcomePanel.querySelector('#pp-platinum-key-input');

    await ctx.executeSlashCommandsWithOptions(
        '/flushglobalvar PP1 | /flushglobalvar PPP1 | /flushglobalvar LuckyAdminKey | /flushvar answer',
    );

    if (keyInput instanceof HTMLInputElement) {
        keyInput.value = '';
    }
    if (platinumKeyInput instanceof HTMLInputElement) {
        platinumKeyInput.value = '';
    }

    toastr.info('Paw Patrol Status Cleared');
    updatePawPatrolLoginUI(welcomePanel);
}

function setupPawPatrolLogin(welcomePanel) {
    const applyButton = welcomePanel.querySelector('#apply-pp-key');
    const applyPlatinumButton = welcomePanel.querySelector('#apply-pp-platinum-key');
    const keyInput = welcomePanel.querySelector('#pp-key-input');
    const platinumKeyInput = welcomePanel.querySelector('#pp-platinum-key-input');

    if (applyButton && applyButton.dataset.ppKeyBound !== 'true') {
        applyButton.dataset.ppKeyBound = 'true';
        applyButton.addEventListener('click', () => {
            void applyPawPatrolKeyFromInput(welcomePanel, keyInput, 'plus');
        });
    }

    if (keyInput && keyInput.dataset.ppKeyBound !== 'true') {
        keyInput.dataset.ppKeyBound = 'true';
        keyInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                void applyPawPatrolKeyFromInput(welcomePanel, keyInput, 'plus');
            }
        });
    }

    if (applyPlatinumButton && applyPlatinumButton.dataset.ppKeyBound !== 'true') {
        applyPlatinumButton.dataset.ppKeyBound = 'true';
        applyPlatinumButton.addEventListener('click', () => {
            void applyPawPatrolKeyFromInput(welcomePanel, platinumKeyInput, 'platinum');
        });
    }

    if (platinumKeyInput && platinumKeyInput.dataset.ppKeyBound !== 'true') {
        platinumKeyInput.dataset.ppKeyBound = 'true';
        platinumKeyInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                void applyPawPatrolKeyFromInput(welcomePanel, platinumKeyInput, 'platinum');
            }
        });
    }

    const resetButton = welcomePanel.querySelector('#pp-reset-enrollment');
    if (resetButton && resetButton.dataset.ppKeyBound !== 'true') {
        resetButton.dataset.ppKeyBound = 'true';
        resetButton.addEventListener('click', () => {
            void clearPawPatrolEnrollment(welcomePanel);
        });
    }

    updatePawPatrolLoginUI(welcomePanel);
}

function setupTrackerKeyButton(welcomePanel) {
    const setButton = welcomePanel.querySelector('#set-tracker-key');
    const clearButton = welcomePanel.querySelector('#clear-tracker-key');
    const keyInput = welcomePanel.querySelector('#tracker-key-input');

    if (setButton && setButton.dataset.trackerKeyBound !== 'true') {
        setButton.dataset.trackerKeyBound = 'true';
        setButton.addEventListener('click', () => {
            void setHelixTrackerKeyFromInput(welcomePanel);
        });
    }

    if (keyInput && keyInput.dataset.trackerKeyBound !== 'true') {
        keyInput.dataset.trackerKeyBound = 'true';
        keyInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                void setHelixTrackerKeyFromInput(welcomePanel);
            }
        });
    }

    if (clearButton && clearButton.dataset.trackerKeyBound !== 'true') {
        clearButton.dataset.trackerKeyBound = 'true';
        clearButton.addEventListener('click', () => {
            beginTrackerKeyChange(welcomePanel);
        });
    }

    const cancelButton = welcomePanel.querySelector('#cancel-tracker-key');
    if (cancelButton && cancelButton.dataset.trackerKeyBound !== 'true') {
        cancelButton.dataset.trackerKeyBound = 'true';
        cancelButton.addEventListener('click', () => {
            cancelTrackerKeyChange(welcomePanel);
        });
    }

    updateTrackerKeyUI(welcomePanel);
}

// This function will be called when the DOM is fully loaded
function initWelcomeInfoPanel() {
    console.log('Initializing Welcome Info Panel');

    // Function to set up the info panel functionality
    function setupInfoPanel() {
        console.log('Setting up info panel');

        // Get references to elements
        const welcomePanel = document.querySelector('.welcomePanel');
        if (!welcomePanel) {
            console.log('Welcome panel not found, waiting...');
            // If panel isn't loaded yet, try again shortly
            if (!document.body.getAttribute('skipped-welcome-screen')) {
                setTimeout(setupInfoPanel, 500);
            }
            return;
        }

        const infoButtons = welcomePanel.querySelectorAll('.welcomeInfoButtons button.info_button');
        const navButtons = welcomePanel.querySelectorAll('.infoNavigation .info_button');
        const infoSections = welcomePanel.querySelectorAll('.infoSection');

        console.log('Found buttons:', infoButtons.length, 'nav buttons:', navButtons.length);

        setupTrackerKeyButton(welcomePanel);
        setupPawPatrolLogin(welcomePanel);

        // Function to show a specific info section
        function showInfoSection(infoType) {
            console.log('Showing info section:', infoType);

            // Enter info mode
            welcomePanel.classList.add('infoMode');

            // Hide all info sections
            infoSections.forEach(section => {
                section.style.display = 'none';
            });

            // Reset active state on nav buttons
            navButtons.forEach(btn => {
                btn.classList.remove('active');
            });

            // Show the selected section and fetch content
            if (infoType === 'character') {
                document.getElementById('characterInfo').style.display = 'block';
                welcomePanel.querySelector('.infoNavigation .info_button[data-info-type="character"]').classList.add('active');
                // Instead of fetching markdown, embed the webpage
                embedWebpage('character');
            } else if (infoType === 'dorm') {
                const dormSection = document.getElementById('dormInfo');
                dormSection.style.display = 'block';
                welcomePanel.querySelector('.infoNavigation .info_button[data-info-type="dorm"]').classList.add('active');
                // The searchable Sterling Hall directory (dorm-directory.js). If its data can't be
                // reached at all, the plain floor-plan page still shows.
                renderDormDirectory(dormSection).catch((error) => {
                    console.warn('Dorm directory unavailable, showing the plain floor plans:', error);
                    delete dormSection.dataset.ddReady;
                    fetchAndRenderMarkdown('dorm');
                });
            } else if (infoType === 'world') {
                document.getElementById('worldInfo').style.display = 'block';
                welcomePanel.querySelector('.infoNavigation .info_button[data-info-type="world"]').classList.add('active');
                fetchAndRenderMarkdown('world');
            } else if (infoType === 'timeline') {
                document.getElementById('timelineInfo').style.display = 'block';
                welcomePanel.querySelector('.infoNavigation .info_button[data-info-type="timeline"]').classList.add('active');
                fetchAndRenderGoogleDoc();
            } else if (infoType === 'help') {
                document.getElementById('CommandsInfo').style.display = 'block';
                welcomePanel.querySelector('.infoNavigation .info_button[data-info-type="help"]').classList.add('active');
                fetchAndRenderMarkdown("Commands");
            } else if (infoType === 'version') {
                document.getElementById('Version_InfoInfo').style.display = 'block';
                welcomePanel.querySelector('.infoNavigation .info_button[data-info-type="version"]').classList.add('active');
                fetchAndRenderMarkdown("Version_Info");
            }
        }

        // Add click handlers to main info buttons
        infoButtons.forEach(button => {
            console.log('Adding click handler to button:', button.getAttribute('data-info-type'));
            button.addEventListener('click', function(e) {
                e.preventDefault();
                const infoType = this.getAttribute('data-info-type');
                console.log('Info button clicked:', infoType);
                showInfoSection(infoType);
            });
        });

        // Add click handlers to navigation buttons
        navButtons.forEach(button => {
            button.addEventListener('click', function(e) {
                e.preventDefault();
                const infoType = this.getAttribute('data-info-type');
                console.log('Nav button clicked:', infoType);

                if (infoType === 'back') {
                    // Go back to main welcome panel
                    welcomePanel.classList.remove('infoMode');
                } else {
                    // Show the selected info section
                    showInfoSection(infoType);
                }
            });
        });

        console.log('Info panel setup complete');
    }

    // Set up observers to detect when the welcome panel is added to the page
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.addedNodes && mutation.addedNodes.length > 0) {
                for (let i = 0; i < mutation.addedNodes.length; i++) {
                    const node = mutation.addedNodes[i];
                    if (node.classList && node.classList.contains('welcomePanel')) {
                        console.log('Welcome panel added to the page');
                        setupInfoPanel();
                        return;
                    }
                }
            }
        });
    });

    // Start observing the chat container for when the welcome panel is added
    const chatContainer = document.getElementById('chat');
    if (chatContainer) {
        observer.observe(chatContainer, { childList: true, subtree: true });
        console.log('Observer started on chat container');
    } else {
        console.log('Chat container not found, will try again when document is ready');
    }

    // Also try to set up right away in case the panel is already there
    setupInfoPanel();
}

/**
 * Embeds a webpage into the specified container using an iframe
 * @param {string} type The type of content (currently only 'dorm')
 */
function embedWebpage(type) {
    if (document.getElementById(`${type}IframeOverlay`)) {
        return;
    }

    const container = document.getElementById(`${type}Info`);
    if (!container) {
        console.error(`Could not find container for ${type}Info`);
        return;
    }
    
    container.innerHTML = '';

    // Create a fixed overlay wrapper that escapes the message box bounds
    const overlay = document.createElement('div');
    overlay.id = `${type}IframeOverlay`;
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 9999;
        background: var(--SmartThemeBlurTintColor, #1a1a1a);
        display: flex;
        flex-direction: column;
    `;

    // Optional: a thin close/back bar at the top so users can return
    const topBar = document.createElement('div');
    topBar.style.cssText = `
        display: flex;
        align-items: center;
        padding: 6px 12px;
        background: var(--SmartThemeBodyColor, #111);
        border-bottom: 1px solid var(--SmartThemeBorderColor, #444);
        flex-shrink: 0;
    `;

    const backBtn = document.createElement('button');
    backBtn.textContent = '← Back';
    backBtn.style.cssText = `
        background: transparent;
        border: 1px solid var(--SmartThemeBorderColor, #666);
        color: var(--SmartThemeBodyTextColor, #fff);
        padding: 4px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 0.9em;
    `;

    backBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        overlay.remove();
        const welcomePanel = document.querySelector('.welcomePanel');
        if (welcomePanel) welcomePanel.classList.remove('infoMode');
    });
    
    topBar.appendChild(backBtn);

    const iframe = document.createElement('iframe');
    iframe.src = 'https://cast.weybooru.com/';
    iframe.style.cssText = `
        width: 100%;
        height: 100%;
        border: none;
        flex: 1;
    `;

    overlay.appendChild(topBar);
    overlay.appendChild(iframe);

    // Attach to body so it's completely outside the message box DOM
    document.body.appendChild(overlay);

    console.log(`Embedded webpage for ${type} as full-screen overlay`);
}

async function fetchAndRenderGoogleDoc() {
    if (timelineLoaded) {
        console.log("Timeline already loaded, not re-fetching.");
        return;
    }

    console.log("Attaching Shadow DOM and fetching timeline...");
    const container = document.getElementById('timelineInfo');
    if (!container) {
        console.error("Timeline container not found!");
        return;
    }

    const googleDocUrl = 'https://docs.google.com/document/d/e/2PACX-1vRHGk69-Q9vXH8rhM2ucoFKuh1KFpYd8_sbfnMWOiTmle4Sh-qyukgfYi5r2WqFPKLyyq_Lxsek3L7X/pub?embedded=true';

    try {
        const shadowRoot = container.attachShadow({ mode: 'open' });
        const response = await fetch(googleDocUrl);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const docHtml = await response.text();

        // --- THE SLEDGEHAMMER ---
        // Create a <style> element with our new, more aggressive override rules.
        const overrideStyles = document.createElement('style');
        overrideStyles.textContent = `
            /* THE BIG FIX: Use the universal selector (*) to force EVERYTHING to have a transparent background. */
            * {
                background-color: transparent !important;
            }

            /* Keep this rule: It forces ALL text elements to inherit the main page's text color. */
            p, li, h1, h2, h3, h4, h5, h6, span, a {
                color: inherit !important;
            }
        `;

        // Inject the fetched HTML and our new override styles into the Shadow DOM
        shadowRoot.innerHTML = docHtml;
        shadowRoot.appendChild(overrideStyles);

        console.log("Timeline loaded into Shadow DOM with UNIVERSAL style overrides.");
        timelineLoaded = true;

    } catch (error) {
        console.error("Error loading timeline into Shadow DOM:", error);
        container.innerHTML = `<p>Failed to load the timeline. Please try again later.</p>`;
    }
}

// The API panel's tracker (WT-HelixUsage) announces a new count after "Test Message", which spends a
// message without being a chat generation. Keep the home screen's "Messages Available" in step.
document.addEventListener('weyland:helix-usage-changed', () => {
    const welcomePanel = document.querySelector('.welcomePanel');
    if (welcomePanel && welcomePanel.querySelector('#hm-key-set')?.style.display !== 'none') {
        void refreshWelcomeTrackerUsage(welcomePanel);
    }
});

// Initialize when the DOM is fully loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWelcomeInfoPanel);
} else {
    initWelcomeInfoPanel();
}

function sortCharacterCardsByName() {
    console.log("Attempting to sort character cards by name...");
    const grid = document.querySelector('.character-grid');

    if (!grid) {
        console.error("Character grid container not found for sorting.");
        return;
    }

    // 1. Grab all the card elements
    const cards = grid.querySelectorAll('.character-id-card');

    // 2. Convert the NodeList of cards into a real Array
    const cardsArray = Array.from(cards);

    // 3. Sort the array
    cardsArray.sort((cardA, cardB) => {
        // Find the name value inside each card
        const nameA = cardA.querySelector('.id-name .id-value').textContent.trim();
        const nameB = cardB.querySelector('.id-name .id-value').textContent.trim();

        // Use localeCompare for proper alphabetical sorting
        return nameA.localeCompare(nameB);
    });

    // 4. Re-append the cards to the grid in the new sorted order
    // Appending an existing element moves it, so this reorders the grid
    cardsArray.forEach(card => grid.appendChild(card));

    console.log("Character cards sorted successfully.");
}

/**
 * Fetches markdown content from GitHub and renders it to HTML
 * @param {string} type The type of content to fetch (character, dorm, world)
 */
function fetchAndRenderMarkdown(type) {
    // One click can reach this twice (the info panel attaches its click handlers every time it is
    // set up), and each run used to convert the whole page again. A second call for a page that is
    // already loading now shares the first one's work.
    if (!markdownLoads.has(type)) {
        markdownLoads.set(type, loadAndRenderMarkdown(type).finally(() => markdownLoads.delete(type)));
    }
    return markdownLoads.get(type);
}

/** @type {Map<string, Promise<void>>} */
const markdownLoads = new Map();

const MARKDOWN_FETCH_TIMEOUT_MS = 15000;
// Last good copy of each page, so the lore still opens when GitHub can't be reached.
const markdownCacheKey = (type) => `weyland-wiki-${type}`;

function readCachedMarkdown(type) {
    try {
        return localStorage.getItem(markdownCacheKey(type)) || '';
    } catch {
        return '';
    }
}

function cacheMarkdown(type, markdown) {
    try {
        localStorage.setItem(markdownCacheKey(type), markdown);
    } catch {
        // Private mode or a full quota: the cache is only a convenience.
    }
}

/**
 * Fetches the page, retrying once. Without a timeout, a connection that never answers made the
 * page hang until the browser gave up (20-30 seconds), then show the generic failure.
 * @param {string} url
 */
async function fetchMarkdownText(url) {
    let lastError;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const response = await fetch(url, { signal: AbortSignal.timeout(MARKDOWN_FETCH_TIMEOUT_MS) });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.text();
        } catch (error) {
            lastError = error;
            console.warn(`Attempt ${attempt} to fetch ${url} failed:`, error);
            if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
    throw lastError;
}

function renderMarkdownInto(type, markdownContent, note = '') {
    // Convert markdown to HTML using SillyTavern's converter
    const htmlContent = converter.makeHtml(markdownContent);
    console.log(`Converted ${type} markdown to HTML`);

    // Insert the HTML into the appropriate section
    const container = document.getElementById(`${type}Info`);
    if (container) {
        container.innerHTML = htmlContent;
        if (note) {
            const noteElement = document.createElement('p');
            noteElement.style.opacity = '0.7';
            noteElement.textContent = note;
            container.prepend(noteElement);
        }
        console.log(`Inserted ${type} HTML content into page`);
        if (type === 'character') {
            setupCharacterFilter();
            sortCharacterCardsByName();
        }
        else if (type === 'world') {
            setupWorldLoreFilter();
        }
    } else {
        console.error(`Could not find container for ${type}Info`);
    }
}

async function loadAndRenderMarkdown(type) {
    // The base URL to your GitHub repository's raw content
    const baseUrl = 'https://raw.githubusercontent.com/FFFox-ST-Manager/Weylandpedia/main/';
    const url = `${baseUrl}${type}.md`;

    try {
        console.log(`Fetching ${type} content from: ${url}`);
        const markdownContent = await fetchMarkdownText(url);
        console.log(`Received markdown content for ${type}`);
        cacheMarkdown(type, markdownContent);
        renderMarkdownInto(type, markdownContent);
    } catch (error) {
        console.error(`Error fetching ${type} content:`, error);
        const container = document.getElementById(`${type}Info`);
        if (!container) return;

        const saved = readCachedMarkdown(type);
        if (saved) {
            try {
                renderMarkdownInto(type, saved, 'Could not reach the latest version, so this is your last saved copy.');
                return;
            } catch (renderError) {
                console.error(`Error rendering saved ${type} content:`, renderError);
            }
        }
        container.innerHTML = `<p>Failed to load ${type} information. Please try again later.</p>`;
        const retry = document.createElement('button');
        retry.className = 'menu_button';
        retry.type = 'button';
        retry.textContent = 'Try again';
        retry.addEventListener('click', () => {
            container.innerHTML = `<div class="loading">Loading ${type} information...</div>`;
            fetchAndRenderMarkdown(type);
        });
        container.appendChild(retry);
    }
}

function setupCharacterFilter() {
    const searchInput = document.getElementById('characterSearchInput');
    const characterCards = document.querySelectorAll('.character-id-card'); // Or '.character-card' if you used the older class

    // If we can't find the search bar or cards, don't do anything.
    if (!searchInput || characterCards.length === 0) {
        console.log("Search input or character cards not found, skipping filter setup.");
        return;
    }

    searchInput.addEventListener('input', () => {
        // 1. Get the search term, convert to lower case for case-insensitive matching
        const searchTerm = searchInput.value.toLowerCase();

        // 2. Loop through each character card
        characterCards.forEach(card => {
            // 3. Find the character's name within the card
            const nameElement = card.querySelector('.id-name .id-value');
            const characterName = nameElement ? nameElement.textContent.toLowerCase() : '';

            // 4. Check if the character's name includes the search term
            if (characterName.includes(searchTerm)) {
                // If it matches, make sure the card is visible
                card.style.display = 'block'; // Or 'flex' if you use that for layout
            } else {
                // If it doesn't match, hide the card
                card.style.display = 'none';
            }
        });
    });
}

function setupWorldLoreFilter() {
    console.log("Attempting to set up world lore filter...");
    const searchInput = document.getElementById('worldLoreSearchInput');
    const contentContainer = document.getElementById('worldInfo');

    if (!searchInput || !contentContainer) {
        console.error("World lore search input or content container not found!");
        return;
    }

    const allHeaders = contentContainer.querySelectorAll('h2');
    if (allHeaders.length === 0) {
        console.warn("No H2 headers found in world lore to filter.");
        return;
    }

    searchInput.addEventListener('input', () => {
        const searchTerm = searchInput.value.toLowerCase();

        // Iterate over each H2 header, treating it as the start of a section
        allHeaders.forEach(header => {
            let sectionElements = [header];
            let sectionText = header.textContent.toLowerCase();
            let currentNode = header.nextElementSibling;

            // Collect all elements belonging to this section
            // A section ends when we hit the next H2 or there are no more elements
            while (currentNode && currentNode.tagName !== 'H2') {
                sectionElements.push(currentNode);
                sectionText += currentNode.textContent.toLowerCase();
                currentNode = currentNode.nextElementSibling;
            }

            // Now, check if the collected text for the entire section contains the search term
            if (sectionText.includes(searchTerm)) {
                // If it matches, show all elements in this section
                sectionElements.forEach(el => el.style.display = ''); // Reset to default display
            } else {
                // If it doesn't match, hide all elements in this section
                sectionElements.forEach(el => el.style.display = 'none');
            }
        });
    });
}
