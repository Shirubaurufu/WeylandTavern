import { buildCatnipFeedback, copycatOptionalDirections } from './lib/copycatInstructions.js';
import { showCatnipJar, closeCatnipJar } from './lib/ui/catnipJar.js';
import { MODULE_NAME, getSettings, resetSettings } from './lib/config.js';
import { getRequestHeaders, showSwipeButtons } from '../../../script.js';
import { resolveMasterPrompt, resolvePostHistoryInstructions, resolveCharacterPersonalityText, applySpecialCase } from './lib/promptResolution.js';
import { buildPhoneWorldInfoScanHistory, findLorebookCharacterEntry, resolveLorebookContactProfile, resolveWorldInfoTethered, resolveWorldInfoUntethered } from './lib/worldInfo.js';
import { createConversation, getConversation, appendMessage, editMessage, deleteMessage, deleteMessages, deleteConversation, getAllConversationSummaries, genTimestamp, discardTrailingReply, createMemory, editMemory, deleteMemory, setMemoryPinned, getPinnedMemories, setMemorySettings, countExchangesSince, getMemoryWindow, getLastGeneratedMemory, setTetheredSettings, setContactHistorySettings, findOrCreateDedicatedAppConversation, getThreadsFor, pruneOrphanedChatBuckets } from './lib/storage.js';
import { narratorSettingsSync } from '../../../script.js';
import { keepBetaOrder, promptOrderForCard, readPromptOrder } from './lib/promptOrder.js';
import { buildSystemPrompt, buildTextingSystemPrompt, buildGroupSystemPrompt, buildMessages, resolveProfileId, resolvePhoneProfileId, phoneSendRequest, resolveTaskOverride, resolveModelOverride, sendMessage, sendMessageWithFallback, reconstructHistoryAsPhoneFormat, resolveStoredMessageTime, applyMacroSubstitution, joinNonEmptySections, extractResponseText } from './lib/generation.js';
import { createPanelMarkup, renderHousingScreen, renderMessagesScreen, renderContactsScreen, filterNewMessageContacts, renderGroupComposeScreen, renderConversationScreen, renderThreadDetailsScreen, renderMessages, renderPanelAvatar, setRegenerateMenuItemsEnabled, renderMemoryScreen, populateConnectionProfileOptions, setRoleplayModePickerState, renderPhoneAppScreen, renderTwitterFollowingScreen, renderTwitterProfileScreen, renderTwitterFeedScreen, renderSavedPostsScreen } from './lib/panel.js';
import { formatRelativeTime, formatClockTime } from './lib/formatTime.js';
import { closeMessageTimeEditor, initMessageTimeGestures, showMessageTimeEditor } from './lib/ui/messageTimeEditor.js';
import { withTypingState } from './lib/generationTracking.js';
import { buildPortraitMap, buildPsaPortraitMap } from './lib/portraits.js';
import { mergeInstalledContacts } from './lib/installedContacts.js';
import { characterNamesEquivalent, displayCharacterName, findInstalledCharacterName, preferredContactDisplayName } from './lib/characterIdentity.js';
import { parseReply, parseGroupReply } from './lib/messageParsing.js';
import { TEXTING_MODE_INSTRUCTIONS, TEXTING_THOUGHTS_DISABLED } from './lib/textingModeInstructions.js';
import { FIRST_CONTACT_BLOCK } from './lib/firstContact.js';
import { isKnownByDefault } from './lib/knownContacts.js';
import { buildMemoryGenerationMessages, joinMemoriesForInjection, sendMemoryRequest } from './lib/memoryGeneration.js';
import { createSettledTrigger } from './lib/settledTrigger.js';
import { isMainRoleplayActive, resolveMainActiveLtmEntries, resolveMainHistorySlice, formatMainHistoryTranscript, buildTetheredViewBlock, convertMainChatToMessages, buildScanHistoryWithExtraText, KRESSA_ROLEPLAY_COMPANION_INSTRUCTIONS, KRESSA_POST_CHATLOG_ORIENTATION, KRESSA_PHONE_USER_INSTRUCTIONS, GROUP_OBSERVER_ORIENTATION } from './lib/tetheredContext.js';
import { getPhoneAppContent, setPhoneAppContent } from './lib/phoneApps.js';
import { toggleLike } from './lib/twitterLikes.js';
import { parseTwitterPosts } from './lib/twitterParsing.js';
import { PSA_ACCOUNTS } from './lib/twitterPrompts.js';
import { WEYLAND_ROSTER } from './lib/weylandRoster.js';
import { buildTwitterPrompt } from './lib/twitterPrompts.js';
import { buildUnifiedPrompt, UNIFIED_REFRESH_MAX_TOKENS } from './lib/unifiedPrompt.js';
import { parseUnifiedRefresh } from './lib/unifiedParsing.js';
import { APP_REGISTRY, getApp, getSyncApps, resolveAppLabel, emptyStateCopy } from './lib/appRegistry.js';
import { recordSyncNotifications, recordMessageNotification, getNotifications, getUnreadCounts, markNotificationRead, markAppNotificationsRead, clearNotifications } from './lib/notifications.js';
import { CHARACTER_UPDATES_KEY, characterUpdateNotification, dismissUpdates, markUpdatesAnnounced, pruneUpdateMemory, unannouncedUpdates, undismissedUpdates, updateSentence } from './lib/characterUpdates.js';
import { copyTextToClipboard } from './lib/clipboard.js';
import { initialBatteryLevel, batteryLevel, trackerBatteryLevel, describeBatteryMode } from './lib/battery.js';
import { refreshRemainingMessages, getQuotaSnapshot } from './lib/helixQuota.js';
import { PHONE_REQUEST_MAX_INPUT_TOKENS, PHONE_THREAD_MAX_TOKENS, limitPhoneRequestMessages } from './lib/requestBudget.js';
import { renderStatusBar } from './lib/ui/statusBar.js';
import { renderLockScreen } from './lib/ui/lockScreen.js';
import { renderShade } from './lib/ui/shade.js';
import { renderHomeScreen, setHomeFolderOpen } from './lib/ui/homeScreen.js';
import { renderWeyStoreScreen } from './lib/ui/apps/weystore.js';
import { applyLoadout, buildStoreModel, countStoreVisit, createHomeFolder, homeLayout, isAppInstalled, markAppSeen, membershipName, moveHomeApp, moveHomeFolder, removeEmptyHomeFolder, renameHomeFolder, setAppInstalled, storeNewsLeft } from './lib/weystore.js';
import { storeListing } from './lib/weystoreCatalog.js';
import { getCastEntries, searchCast } from './lib/castDirectory.js';
import { renderContactsAppScreen, renderContactDetailScreen } from './lib/ui/apps/contacts.js';
import { initialState as calcInitialState, reduceKeypress } from './lib/calculatorEngine.js';
import { renderCalculatorScreen, renderCalculatorSettingsScreen, updateCalculatorDisplay } from './lib/ui/apps/calculator.js';
import { createNote, getNotes, getNote, updateNote, deleteNote } from './lib/notesStorage.js';
import { renderNotesScreen, renderNoteEditorScreen } from './lib/ui/apps/notes.js';
import { createHostedRegistrar } from './lib/registrar.js';
import { markNaraUndone, renderAppNamesScreen, renderCharacterWallpapersScreen, renderFolderWallpapersScreen, renderSettingsScreen, WALLPAPER_PRESETS } from './lib/ui/apps/settings.js';
import { renderTextingSettingsScreen } from './lib/ui/apps/textingSettings.js';
import { renderCommunityBooksScreen, renderCommunityPickScreen, renderCommunityDeleteScreen } from './lib/ui/apps/communityContacts.js';
import { scanBookForCandidates, addCommunityContacts, getCommunityContacts, deleteCommunityContacts, communityLorebookNames, communityContactDirectoryEntry, communityPickableBookNames } from './lib/communityLorebook.js';
import { renderClockScreen, renderTimerEditorScreen, renderAlarmEditorScreen, renderClockAlertScreen, renderClockPickerScreen, ringDashoffset, pickerBasename } from './lib/ui/apps/clock.js';
import { startAlarmSound, unlockAudio } from './lib/clockAlert.js';
import { staticRoster, costumeProbeList, isNsfwGreeting } from './lib/clockCostumes.js';
import { createTimer, getVisibleTimers, getTimer, updateTimer, deleteTimer, formatDuration, timerFraction, TIME_MODE, effectiveTimeMode, getDefaultTimeMode, setDefaultTimeMode, createAlarm, getVisibleAlarms, getAlarm, updateAlarm, deleteAlarm, computeNextFire, isOneShot, RECURRENCE } from './lib/clockStorage.js';
import { currentRpMoment, rpMinutesBetween } from './lib/rpTime.js';
import { pushLogLine, getLogLines, clearLogLines } from './lib/debugLog.js';
import { createWeyPhoneBackup, parseWeyPhoneBackup, restoreWeyPhoneBackup } from './lib/settingsBackup.js';
import { findMostRecentRpTime } from './lib/rpClock.js';
import { installYearNudge } from './lib/yearNudge.js';
import { getTier, appVisibleForTier } from './lib/tier.js';
import { KRESSA_PALETTES, renderKressaSettingsScreen } from './lib/ui/apps/kressaSettings.js';
import { renderDiscorgiSettingsScreen } from './lib/ui/apps/discorgiSettings.js';
import { DISCORGI_CHANNELS } from './lib/discorgiChannels.js';
import { renderPawXaiScreen } from './lib/ui/apps/pawxai.js';
import { COPYCAT_PALETTES, renderUnderstudyScreen, renderUnderstudySettingsScreen, UNDERSTUDY_STATUS_LINES, formatCopycatReading } from './lib/ui/apps/understudy.js';
import {
    UNDERSTUDY_SCOPES,
    UNDERSTUDY_NARRATORS,
    UNDERSTUDY_STRUCTURAL_VARS,
    detectMessageModes as understudyDetectModes,
    buildStageDirections as understudyBuildStageDirections,
    splitMessage as understudySplitMessage,
    joinMessage as understudyJoinMessage,
    extractSpans as understudyExtractSpans,
    spliceSpans as understudySpliceSpans,
    parseSpanReplacements as understudyParseSpans,
    cleanFullRewrite as understudyCleanFull,
    buildUnderstudyMessages,
    effectiveUnderstudyScope,
    thoughtsModeOf as understudyThoughtsModeOf,
} from './lib/understudy.js';
import { PAWXAI_PALETTES, buildPawXaiMessages, deletePawXaiPrompt, findPawXaiSceneContext, normalizePawXaiSettings, parsePawXaiResponse, pawXaiSuffixEnabled, savePawXaiPrompt, togglePawXaiSuffix } from './lib/pawxai.js';
import { renderOnboarding, clampOnboardingPage, ONBOARDING_PAGES } from './lib/ui/onboarding.js';
import { renderAppHelpDialog, renderConfirmDialog, renderNoticeDialog } from './lib/ui/appHelp.js';
import { createAppTutorial, shouldShowAppTutorial } from './lib/ui/appTutorials.js';
import { findRegistrarBookNames, loadRegistrarLorebooks, registrarRosterEntry, sampleRegistrarRoster, syncRegistrarAutoContacts } from './lib/registrarLorebook.js';
import { toggleSaved, unsave, getSaved, savedIdSet } from './lib/savedPosts.js';
import { applyMienExpression, loadMienGallery, lockBonusFaces, lockedMienExpression, moveLockedMienExpression, resolveMienCharacter, sameFaceIn, selectMienOutfit, setLockedMienExpression } from './lib/mien.js';
import { renderMienScreen } from './lib/ui/apps/mien.js';
import { showPlusKeyDialog } from './lib/ui/plusKeyDialog.js';
import { SPRITE_ART_EVENT, announceSpriteArtChange, emptyLegacyArtState, fetchLegacyArtState, legacyArtView, legacyCredit, listenForOtherTabs, saveLegacyArtState } from './lib/legacyArt.js';
import { NARRATIVE_HELP, renderNarrativeSettingsScreen } from './lib/ui/apps/narrativeSettings.js';
import { cleanCustomFeedback, cleanCustomName, customShiftExample, DOSE_OPTIONS, OOC_MODE_VARIABLE, SMART_INTIMACY_VARIABLE, extractClothingDirective, extractHardModeDirective, extractHardModeOffDirective, extractLanguageDirective, extractNarratorPrompt, extractPovDirective, FOCUS_OPTIONS, NARRATOR_OPTIONS, POV_OPTIONS, PROMPT_OPTIONS, readCustomPreset, readNarrativeSnapshot, SHIFT_OPTIONS } from './lib/narrativeSettings.js';
import { renderCustomShiftScreen } from './lib/ui/apps/customShift.js';
import { renderGeminiFilterGuide } from './lib/ui/apps/geminiFilterGuide.js';
import { renderErrorHelpScreen, updateErrorHelpSearch } from './lib/ui/apps/errorHelp.js';
import { getErrorHelpCard } from './lib/errorHelpCatalog.js';
import { ERROR_HELP_EVENT } from '../../weyland-error-notice.js';
import { installGeminiBlockNotice } from './lib/ui/geminiBlockNotice.js';
// Only for Custom Preset's starting example (Slow Burn's player quote); quick-reply-ext owns the text.
import { SHIFT_BODIES } from '../quick-reply-ext/src/roleplayShifts.js';
import { CHARACTER_THOUGHTS_VARIABLE } from '../quick-reply-ext/src/characterThoughts.js';
import { FORWARD_CONFIRM_TITLE, forwardConfirmText, needsForwardConfirm } from '../quick-reply-ext/src/introTimelines.js';
import { buildTetherInjectionPlan, canCapturePhoneScopeIntoConversation, initialRoleplayModeForPhoneScope, locatePhoneScopes, reconcileTetherPrompts, resolvePhoneParticipantName, routePhoneScope, sameParticipants, TETHER_CONTEXT_MESSAGE_OPTIONS } from './lib/roleplayTether.js';
import { adoptLegacyRoleplayCapture, createCaptureId, ensureCaptureSource, inheritRoleplayThreads, installRoleplayCaptureEvents, pruneMissingRoleplayCaptures, reconcileRoleplayCapture } from './lib/roleplayCapture.js';
import { applyPhoneScale, forgetPhoneSpot, maxPhoneScale, screenScaleOf } from './lib/phoneScale.js';
import { keepPlaceFromBottom, watchKeyboard } from './lib/keyboardWatch.js';
import { getRoleplayMode, isConversationLinkedToChat, ROLEPLAY_MODES } from './lib/roleplayMode.js';
import { unlinkOtherThreadsWithSamePeople } from './lib/singleLinkedThread.js';
import { buildContactContextBlock, buildGroupContactContextBlock, buildPersonaContextBlock, resolveContactContext } from './lib/contactContext.js';
import { applySettingsPatch, createSettingsPatch, mergeWeyPhoneSettings, replaceSettingsInPlace, settingsChangedDuringRefresh } from './lib/settingsSync.js';
import { ravs } from '../quick-reply-ext/src/promptRegistry.js';
import { charPer } from '../quick-reply-ext/src/charper.js';
import { world_names } from '../../world-info.js';
import { applyPhoneCourseCorrection, phoneCourseCorrection, stripAnalysisProcedure } from './lib/phonePromptPolicy.js';
import { isGeneralMessagingContact } from './lib/contactVisibility.js';
import { formatGenerationCooldown, generationAllowance, generationRateTier, recordGenerationRequest } from './lib/generationRateLimit.js';

// One of the data-view values showScreen() sets on #wp-panel:
// 'home' | 'contacts' | 'conversation' | 'memory' | 'messages' | 'threads' | 'phone-app' |
// 'twitter-feed' | 'twitter-following' | 'twitter-profile' | 'external-app'
let currentView = 'home';
let currentConversationId = null;
let currentPhoneApp = null; // 'chronicle' | 'chat' | 'board' | null
let currentExternalAppKey = null; // key supplied through window.weyPhoneExternalApps
// WeyStore view state. `detailKey` is the app page that is open (null = one of the two tabs),
// `busyKey` the app whose Get button is mid-fill, `snack` the undo bar. The remembered scroll
// offsets put the player back where they were when they return from an app page.
let weystoreView = { tab: 'browse', detailKey: null, folderId: null, busyKey: null, snack: null, entering: false };
const weystoreScroll = { browse: 0, phone: 0 };
// Whether the NEW ribbons show during this visit to the store (STORE_NEWS in lib/weystoreCatalog.js).
let weystoreNews = false;
let weystoreVisit = null;
let weystoreInstallTimer = null;
let weystoreSnackTimer = null;
// Must match the fill animation on .wp-ws-cta-busy in lib/ui/apps/weystore.css.
const WEYSTORE_INSTALL_MS = 620;
const WEYSTORE_SNACK_MS = 6000;
// Set when a held home tile opened its store page: the click that follows the release would
// otherwise land on whatever the store drew under the finger.
let swallowNextScreenClick = false;
let currentSavedAppKey = null; // which app's saved-posts screen is open: 'feed' | 'chronicle' | 'chat' | 'board'
let currentTwitterProfileCharacter = null;
let currentThreadsFilter = null; // charName string — set when entering the 'threads' view
let currentThreadsAppKey = null; // dedicated-app identity retained while its thread picker is open
let contactsQuery = ''; // live search text in the Contacts app
let groupSelectionNames = [];
let groupDraftTitle = '';
let currentContactName = null; // cast entry name — set when entering 'contact-detail'
// Settings -> Community Contacts picker's in-progress state (session-only; nothing here persists
// until "Add Contacts" is pressed). selectedBooks/selectedCandidates are keyed the same way the
// UI module expects — see lib/ui/apps/communityContacts.js's JSDoc for the candidate key shape.
const communityPickerState = { selectedBooks: new Set(), candidates: [], selectedCandidates: new Set(), selectedDeletes: new Set() };
let calcState = calcInitialState(); // session-only, like a real calculator
let currentNoteId = null; // set when entering 'note-editor'
let currentPawXaiTab = 'generate';
let currentNarrativeTab = 'essentials';
// "A dose of..." armed in the Roleplay Shift card: the next shift tapped is dosed instead of set.
let narrativeDoseArmed = false;
// While a narrator pick is rebuilding prompts (several seconds), the picker shows the NEW narrator at once
// instead of sitting on the old one: { from, to, animated }. `animated` makes sure the entrance plays on the
// first draw only, so an unrelated redraw mid-rebuild does not replay it. Cleared in the handler's finally.
let narrativeNarratorPreview = null;
// The control that was just tapped, as "action|value|variable". Every PromptOS action redraws the whole screen,
// and cards change height, so the redraw re-anchors the scroll position on this control instead of letting
// it jump (see captureScrollAnchor in lib/ui/apps/narrativeSettings.js). Cleared after the final redraw.
let narrativeAnchorKey = '';
// How long the swing-open needs to finish (the slowest piece, the portrait settling, is about 0.9s).
const NARRATOR_MOTION_MS = 850;
// Custom Preset screen (session-only): null = the main PromptOS screen, otherwise
// { editing: null | { id?, name, text }, deletePendingId: null | id }.
let narrativeCustom = null;
// Gemini word-filter README (session-only): true while that page is open over PromptOS.
let narrativeGuide = false;
let narrativeErrorHelp = null;
// The screen's slide-in plays only when the player actually goes somewhere new (another view,
// phone app or conversation). Refreshes re-render the same screen and used to replay it, which
// looked like an app switch that never happened (Lucky, 2026-10-09). See showScreen.
let lastScreenKey = '';
let screenEnterTimer = null;
// Toggling a Storytelling Settings variable reruns a Quick Reply script, which can take several
// seconds with nothing else on screen changing. This guards against a second click landing
// mid-rebuild (which would read a stale "before" snapshot) while the busy spinner is showing.
let narrativeActionPending = false;
let currentPawXaiSavedCharacter = null;
let pawxaiGenerating = false;
// Understudy draft lives in module state, not settings: it is scratch work for one message
// and must not survive a reload or follow the user into another chat.
let understudyGenerating = false;
// Aborts the in-flight rewrite request (the Cancel button). A thinking model can sit for minutes,
// and without this the only way out was waiting or reloading the page.
let understudyAbort = null;
let understudyDraft = '';
let understudyError = '';
let understudyApplied = false;
let understudyTargetIndex = -1;
// How many rewrites have been run against the CURRENT message. Resets when the target moves,
// so a fresh reply starts at Copy 1 rather than continuing to climb forever.
let understudyTake = 0;
let understudyShowOriginal = false;
let understudySection = 'stage';
// The walkthrough shows controls beneath an existing draft without discarding that draft.
let understudyTutorialStep = '';
// The reading every take is derived from. Pinned when the target message changes, so
// "Another take" always re-performs the ORIGINAL rather than rewriting the previous take
// (which would drift further from the character with each pass).
let understudySourceBody = '';
// The reader's note for THIS message. Held in module state rather than read off the DOM at
// send time, because the textarea is unmounted while a take is generating and must come back
// with the note intact — it deliberately survives across takes on the same message.
// Reusable session-wide Catnip Note; target refreshes/chat switches reset drafts, not this input.
let understudyFeedback = '';
// Immutable identity of the reading every piece of understudy state belongs to:
// chat + message index + swipe. The index alone is not enough — swiping or regenerating the
// last message leaves its index unchanged while replacing its content, so keying on the index
// would leave the pinned source body describing a reading that is no longer on screen.
let understudyTargetKey = '';
// Which reading the note in the box was typed against. The note has to outlive a generation
// (it guides every take on the same message) but must not follow the user to the next one, and
// generation-time state cannot express that: by then the note has already been sent.
// Last run, for debugging. Also mirrored to window.copycatDebug so the whole exchange can be
// read from the console without shipping a UI for it.
let understudyLastRun = null;

/**
 * The reasoning block from a raw model response, or ''.
 *
 * lib/understudy.js strips these before anything is used; this reads the same shapes back out
 * for inspection. Kept local rather than exported from there, because that module's job is to
 * destroy reasoning and it should not also be the place that preserves it.
 *
 * @param {string} responseText
 * @returns {string}
 */
function understudyExtractReasoning(responseText) {
    const text = String(responseText ?? '');
    const closed = text.match(/<(?![^>]*\/)[^>]*(?:think|analysis)[^>]*>([\w\W]*?)<[^>]*\/[^>]*(?:think|analysis)[^>]*>/i);
    if (closed) return closed[1].trim();
    const open = text.match(/<(?![^>]*\/)[^>]*(?:think|analysis)[^>]*>([\w\W]*)$/i);
    return open ? open[1].trim() : '';
}
// Which stored swipe the next take performs from. Null means "whatever the chat is showing".
// Once a take is applied it becomes the displayed swipe, so without this the obvious next
// action - hit Run again - would silently rewrite the rewrite and drift further each pass.
let understudySourceSwipe = null;
// The model that actually returned the current draft, which is not necessarily the configured
// primary — a fallback retry would otherwise be recorded on the swipe under the wrong name.
let understudyDraftModel = '';
// Auto mode bookkeeping. lastIndex stops a message being processed twice — important
// because applying a take mutates the message, and reprocessing it would compound.
let understudyAutoLastIndex = -1;
let understudyAutoCounter = 0;
// Cycles the in-world status line while a rewrite is in flight. Safe to re-render on:
// nothing on the generating screen holds user input.
let understudyStatusIndex = 0;
let understudyStatusTimer = null;
let currentMienGallery = null;
let currentMienIndex = 0;
// Clock app state. currentClockTab picks the visible tab; the timer editor's draft is declared just
// below. timerRuntime holds LIVE run state (never persisted, like TinyClock's [JsonIgnore] fields),
// keyed by timer id → { state, endTime, remainingSeconds }. clockTickHandle is the countdown loop.
let currentClockTab = 'timers';
// The timer editor works on a DRAFT copy so nothing persists until Create/Save; back = discard.
let timerDraft = null;       // working copy being edited, or null when the editor is closed
let timerDraftIsNew = false; // true while adding (Create button), false while editing (Save/Delete)
const timerRuntime = new Map();
let clockTickHandle = null;
// Alarm editor draft, same discard-on-back model as timers.
let alarmDraft = null;
let alarmDraftIsNew = false;
// Going-off queue. currentAlert is the one on screen; alertSound is its looping-sound handle.
let alertQueue = [];
let currentAlert = null;
let alertSound = null;
// Real (wall-clock) alarm scheduler: id -> next-fire epoch ms (in memory, so missed-while-closed
// alarms are simply recomputed to their next future time rather than firing late on reopen).
const alarmNextFire = new Map();
let alarmTickHandle = null;
const ALARM_SNOOZE_MS = 5 * 60 * 1000;
// When an RP alarm fires, a one-shot system note is injected into the next roleplay generation so
// the story reacts to it (e.g. wakes {{user}}). Consumed + cleared by the generate interceptor.
const RP_ALARM_INJECT_KEY = 'weyphone_rp_alarm';
let pendingAlarmInjection = null;       // LATE one-shot note(s) for alarm(s) that already fired
let earlyInjectAlarmId = null;          // the single closest alarm currently getting the EARLY note
// Only the closest alarm within ~2 story-days gets the forward/early note (covers "today or
// tomorrow", so a sleep time-skip still rings on time). Anything further stays late-only until closer.
const EARLY_INJECT_WINDOW_MIN = 2 * 24 * 60;
// Sound/image picker: which field ('sound'), which editor to return to, the fetched list (null =
// loading), and a transient preview-audio handle.
let pickerField = null;
let pickerReturn = null;
let pickerItems = null;
let previewAudio = null;
// Image picker navigation: 'root' (greetings + character list) or 'char' (one character's costumes).
let imgLevel = 'root';
let imgChar = null;
let imgCharacters = [];
let imgCostumeData = null;
// Settings-app folder wallpaper gallery: 'Weyland' (greetings) or 'FFFox'; items null = loading.
let wallpaperFolder = null;
let wallpaperFolderItems = null;
let mienLoading = false;
let mienApplying = false;
// Mien's Wear / Keep on / Take off is running (quick-reply-ext's WeylandOutfits does the dressing).
let mienWardrobeBusy = false;
let mienError = '';
let mienAppliedLabel = '';
let mienLoadToken = 0;
let mienFullscreen = false;
let mienSettingsOpen = false;
// Legacy art switch (lib/legacyArt.js): the server's answer, and the side being switched to while the request runs.
let mienArt = emptyLegacyArtState();
let mienArtPending = '';
let tetherPromptKeys = new Set();
const phoneAppGeneratingIds = new Set(); // tracks which app keys currently have a generation in flight
// Per-profile drill-down generations only (the unified sync has its own 4096 budget).
const DEFAULT_PHONE_APP_MAX_TOKENS = 8000;
const DEFAULT_PAWXAI_MAX_TOKENS = 8000;

// Phone-shell UI state — pure theater plus a couple of real switches. Session-scoped, resets on
// reload. `locked` starts true so opening the phone always lands on the lock screen.
const phoneState = {
    locked: true,
    dimmed: false,
    shadeOpen: false,
    airplane: false, // real: disables every generation entry point
    dnd: false,      // real: mutes WeyPhone's info/warning toasts (errors still surface)
    sessionStart: Date.now(),
    batteryStart: initialBatteryLevel(),
};

// dnd-aware toast helper for WeyPhone's own chatter. Errors always get through.
function wpToast(kind, message, title = 'WeyPhone') {
    // Problems also go to the Settings log (tags stripped; some messages carry markup), so a
    // player who dismissed the popup can still copy what went wrong. Logged even under Do Not Disturb.
    if (kind === 'error' || kind === 'warning') pushLogLine(`${kind === 'error' ? 'Error' : 'Warning'}: ${String(message ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()}`);
    if (phoneState.dnd && kind !== 'error') return;
    toastr[kind](message, title);
}

function currentGenerationAllowance(context, settings, now = Date.now()) {
    return generationAllowance(settings.generationRateLimitEvents, generationRateTier(context), now);
}

function updateHeaderGenerationCounter(context, settings, visible = false) {
    const counter = document.getElementById('wp-header-rate-counter');
    if (!counter) return;
    const allowance = currentGenerationAllowance(context, settings);
    const show = visible && Number.isFinite(allowance.remaining);
    counter.textContent = show ? `${allowance.remaining}/${allowance.maxRequests}` : '';
    counter.classList.toggle('wp-visible', show);
}

function showGenerationCooldown(allowance) {
    wpToast(
        'info',
        `Try again in ${formatGenerationCooldown(allowance.retryAfterMs)}. ${allowance.label} allows ${allowance.maxRequests} generations every ${Math.round(allowance.windowMs / 60_000)} minutes.`,
        'Generation cooldown',
    );
}
let editingMessageIndex = -1;
let editingMemoryId = null;
let selectMode = false;
const selectedMessageIndices = new Set();
const generatingConversationIds = new Set();
// Separate, deliberately invisible tracking for the background memory-summarization job — never
// touches generatingConversationIds, never shows a typing indicator, never disables Regenerate.
const memoryGeneratingConversationIds = new Set();
let onboardingPage = 0;

// SillyTavern persists one complete settings snapshot. When the same account is open on a phone
// and desktop at once, a stale tab can therefore overwrite newer WeyPhone state. Keep a baseline
// for this tab, fetch the newest server snapshot before each write, and replay only the paths this
// tab changed. Notes/context typing still feels instant because writes are coalesced for 650 ms.
const WEYPHONE_SAVE_DELAY_MS = 650;
const SETTINGS_API_TIMEOUT_MS = 10_000;
let settingsSyncBaseline = null;
let settingsSaveTimer = null;
let settingsSaveChain = Promise.resolve();
let settingsSaveRetryCount = 0;
let settingsRefreshInFlight = null;

function initializeSettingsSync(settings) {
    settingsSyncBaseline = structuredClone(settings);
}

async function fetchSettingsApi(url, options) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), SETTINGS_API_TIMEOUT_MS) : null;
    try {
        return await fetch(url, { ...options, ...(controller ? { signal: controller.signal } : {}) });
    } finally {
        if (timeout) clearTimeout(timeout);
    }
}

async function readServerSettings() {
    const response = await fetchSettingsApi('/api/settings/get', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({}),
        cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`Could not read current settings (${response.status}).`);
    const payload = await response.json();
    if (typeof payload?.settings !== 'string') throw new Error('The server returned an unfamiliar settings payload.');
    const settings = JSON.parse(payload.settings);
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
        throw new Error('The server settings payload is invalid.');
    }
    return settings;
}

async function writeServerSettings(settings) {
    const response = await fetchSettingsApi('/api/settings/save', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify(settings),
        cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`Could not save WeyPhone settings (${response.status}).`);
}

// ---------------------------------------------------------------------------
// WeyPhone data store (data/<user>/weyphone/weyphone.json)
// ---------------------------------------------------------------------------
// WeyPhone's threads used to live inside settings.json. That meant every phone save rewrote the
// whole global settings file — shared with every other extension and all user settings — so chat
// data caused write amplification and sat in the blast radius of an unrelated bad write.
// The store below is the same shape as the old extension_settings.WeyPhone object; only the
// transport changed, so the merge-safe multi-tab logic in flushWeyPhoneSettings is untouched.

/** @returns {Promise<object|null>} stored payload, or null when nothing has been written yet. */
async function readWeyPhoneStore() {
    const response = await fetchSettingsApi('/api/weyphone/data', {
        method: 'GET',
        headers: getRequestHeaders(),
        cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`Could not read WeyPhone data (${response.status}).`);
    const payload = await response.json();
    const data = payload?.data;
    // null is meaningful — it is what triggers the one-time migration below. Anything that is not
    // a plain object is treated as "nothing stored".
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data;
}

async function writeWeyPhoneStore(data) {
    const response = await fetchSettingsApi('/api/weyphone/data', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify({ data }),
        cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`Could not save WeyPhone data (${response.status}).`);
}

/**
 * One-time move of an existing install's WeyPhone data out of settings.json and into its own file.
 *
 * Ordering is deliberately paranoid, because getting this wrong means a user opens the phone to
 * find every conversation gone:
 *   1. If the data file already exists, nothing to do — it is the source of truth.
 *   2. Otherwise take whatever is in settings.json (the legacy home) and WRITE it to the file.
 *   3. READ IT BACK and confirm it is really there.
 *   4. Only after that verification, clear the legacy copy out of settings.json.
 * If any step throws, we return the legacy data and leave settings.json completely untouched, so
 * the worst case is that the data briefly lives in both places — never in neither.
 *
 * @returns {Promise<object|null>} the payload WeyPhone should run on, or null for a fresh install.
 */
async function migrateWeyPhoneStore() {
    const stored = await readWeyPhoneStore();
    if (stored) return stored;

    // No file yet: either a brand-new install, or an existing user who predates the data file.
    let serverSettings;
    try {
        serverSettings = await readServerSettings();
    } catch (error) {
        console.warn('[WeyPhone] Could not read settings.json while checking for legacy data:', error);
        return null;
    }
    const legacy = serverSettings?.extension_settings?.[MODULE_NAME];
    const hasLegacyData = legacy && typeof legacy === 'object' && !Array.isArray(legacy)
        && Object.keys(legacy).length > 0;
    if (!hasLegacyData) return null; // fresh install — defaults will be created normally

    try {
        await writeWeyPhoneStore(legacy);
        const verified = await readWeyPhoneStore();
        if (!verified) throw new Error('data file was not readable after writing');

        // Verified present in the new home — now, and only now, drop the legacy copy so settings.json
        // stops carrying it. A failure here is harmless: the file already holds the real data.
        delete serverSettings.extension_settings[MODULE_NAME];
        await writeServerSettings(serverSettings);
        log('Migrated WeyPhone data out of settings.json into its own file');
        toastr.success('WeyPhone conversations moved to their own storage file.', 'WeyPhone');
        return verified;
    } catch (error) {
        // Leave settings.json exactly as it was. WeyPhone keeps working from the legacy copy and
        // migration is retried on the next load.
        console.error('[WeyPhone] Data migration failed — keeping existing settings.json copy:', error);
        toastr.warning('WeyPhone could not move its data to the new storage file; your conversations are safe and it will retry next time.', 'WeyPhone');
        return legacy;
    }
}

function queueWeyPhoneSave(context = SillyTavern.getContext(), { delay = WEYPHONE_SAVE_DELAY_MS, retry = false } = {}) {
    if (!retry) settingsSaveRetryCount = 0;
    if (settingsSaveTimer) clearTimeout(settingsSaveTimer);
    settingsSaveTimer = setTimeout(() => {
        settingsSaveTimer = null;
        settingsSaveChain = settingsSaveChain
            .catch(error => console.warn('[WeyPhone] Recovered from an interrupted save chain:', error))
            .then(() => flushWeyPhoneSettings(context));
    }, delay);
}

async function flushWeyPhoneSettings(context = SillyTavern.getContext()) {
    const live = getSettings(context.extensionSettings);
    if (!settingsSyncBaseline) initializeSettingsSync(live);
    const base = structuredClone(settingsSyncBaseline);
    const localSnapshot = structuredClone(live);
    const localPatch = createSettingsPatch(base, localSnapshot);
    if (!localPatch.length) return true;

    try {
        // Reads/writes the dedicated WeyPhone data file rather than rewriting the whole global
        // settings.json. The three-way merge below is unchanged — only where `remote` comes from
        // and where `merged` goes has moved, so multi-tab conflict handling behaves exactly as before.
        const remote = await readWeyPhoneStore();
        const merged = mergeWeyPhoneSettings(base, localSnapshot,
            remote && typeof remote === 'object' && !Array.isArray(remote) ? remote : base);
        await writeWeyPhoneStore(merged);

        // User input may have arrived while the two network requests were in flight. Preserve it
        // locally, mark the just-written merge as the new baseline, and schedule one more save.
        const latePatch = createSettingsPatch(localSnapshot, structuredClone(live));
        const liveAfterMerge = applySettingsPatch(merged, latePatch);
        replaceSettingsInPlace(live, liveAfterMerge);
        settingsSyncBaseline = structuredClone(merged);
        settingsSaveRetryCount = 0;
        if (latePatch.length) queueWeyPhoneSave(context, { delay: WEYPHONE_SAVE_DELAY_MS });
        return true;
    } catch (error) {
        console.warn('[WeyPhone] Merge-safe settings save failed:', error);
        settingsSaveRetryCount++;
        if (settingsSaveRetryCount <= 3) {
            queueWeyPhoneSave(context, { delay: settingsSaveRetryCount * 1500, retry: true });
        } else {
            toastr.error('WeyPhone could not save. Keep this tab open and check the server connection.', 'WeyPhone');
        }
        return false;
    }
}

async function refreshWeyPhoneSettings(context = SillyTavern.getContext()) {
    if (settingsRefreshInFlight) return settingsRefreshInFlight;
    settingsRefreshInFlight = (async () => {
        const live = getSettings(context.extensionSettings);
        if (!settingsSyncBaseline) initializeSettingsSync(live);
        const baselineAtRequestStart = structuredClone(settingsSyncBaseline);
        // Never pull over unsaved local work. Its merge-safe flush will read the same newest copy.
        if (createSettingsPatch(settingsSyncBaseline, live).length) {
            queueWeyPhoneSave(context, { delay: 0 });
            return false;
        }
        try {
            // Same dedicated data file the writer uses — see readWeyPhoneStore.
            const remote = await readWeyPhoneStore();
            if (!remote || typeof remote !== 'object' || Array.isArray(remote)) return false;
            // Lucy can finish generating, a mode can change, or a queued save can complete while
            // readServerSettings is awaiting the network. Applying the response captured before
            // that event would erase the reply and snap the mode back. Discard that stale read;
            // the normal merge-safe writer will reconcile the newer local state instead.
            if (settingsChangedDuringRefresh(baselineAtRequestStart, settingsSyncBaseline, live)) {
                if (createSettingsPatch(settingsSyncBaseline, live).length) {
                    queueWeyPhoneSave(context, { delay: 0 });
                }
                return false;
            }
            const changed = createSettingsPatch(live, remote).length > 0;
            if (!changed) return false;
            replaceSettingsInPlace(live, remote);
            // Apply migrations/default backfills after accepting the newer remote snapshot. Treat
            // those normalizations as local changes so older backups are upgraded on the server.
            settingsSyncBaseline = structuredClone(remote);
            const normalized = getSettings(context.extensionSettings);
            if (createSettingsPatch(settingsSyncBaseline, normalized).length) queueWeyPhoneSave(context);
            return true;
        } catch (error) {
            console.warn('[WeyPhone] Could not refresh settings from the server:', error);
            return false;
        }
    })().finally(() => { settingsRefreshInFlight = null; });
    return settingsRefreshInFlight;
}

const contactLorebookState = {
    signature: '',
    ready: false,
    loading: null,
    officialBook: null,
    registrarBooks: new Map(),
    registrarContacts: [],
    communityBooks: new Map(),
};
const registrarApp = createHostedRegistrar(() => {
    // Invalidate even when the managed book name is unchanged after an update/removal.
    contactLorebookState.signature = '';
    contactLorebookState.ready = false;
    // Imports/removals sync Contacts immediately, even while another phone app is open.
    void ensureContactLorebooks(SillyTavern.getContext()).catch(error =>
        console.error('[WeyPhone] Could not sync Registrar contacts:', error));
}, () => queueWeyPhoneSave());

/** Registrar record portraits for Registrar community characters, fed to every buildPortraitMap
 * call. Official roster names are never overridden, so a community character who shares a name
 * with the official cast can't replace the official face. */
function registrarPortraitOverrides() {
    const official = new Set(WEYLAND_ROSTER.map(character => character.name.toLowerCase()));
    return Object.fromEntries(contactLorebookState.registrarContacts
        .filter(contact => contact.image && !official.has(contact.name.toLowerCase()))
        .map(contact => [contact.name, contact.image]));
}

function contactLorebookSignature() {
    const settings = getSettings(SillyTavern.getContext().extensionSettings);
    return ['Weyland', ...findRegistrarBookNames(world_names), ...communityLorebookNames(settings)].join('|');
}

function contactLorebooksAreReady() {
    return contactLorebookState.ready && contactLorebookState.signature === contactLorebookSignature();
}

async function ensureContactLorebooks(context) {
    let signature = contactLorebookSignature();
    if (contactLorebookState.ready && contactLorebookState.signature === signature) return contactLorebookState;
    if (contactLorebookState.loading && contactLorebookState.signature === signature) return contactLorebookState.loading;

    contactLorebookState.signature = signature;
    contactLorebookState.ready = false;
    contactLorebookState.loading = (async () => {
        let officialBook = null;
        try {
            officialBook = await context.loadWorldInfo('Weyland');
        } catch (error) {
            console.warn('[WeyPhone] Could not read the Weyland lorebook for Contacts:', error);
        }
        const registrar = await loadRegistrarLorebooks({ worldNames: world_names, loadWorldInfo: context.loadWorldInfo });
        const communityBooks = new Map();
        const settingsForCommunity = getSettings(context.extensionSettings);
        // In-app Registrar imports become Contacts automatically (and leave when removed or
        // unloaded). Adding them changes which community books are referenced, so re-key this
        // load to the new signature rather than letting the next caller trigger a second load.
        if (syncRegistrarAutoContacts(settingsForCommunity, registrar.contacts)) {
            queueWeyPhoneSave(context);
            if (contactLorebookState.signature === signature) {
                signature = contactLorebookSignature();
                contactLorebookState.signature = signature;
            }
        }
        await Promise.all(communityLorebookNames(settingsForCommunity).map(async name => {
            try {
                const book = await context.loadWorldInfo(name);
                if (book?.entries) communityBooks.set(name, book);
            } catch (error) {
                console.warn(`[WeyPhone] Could not read community lorebook "${name}":`, error);
            }
        }));
        if (contactLorebookState.signature === signature) {
            contactLorebookState.officialBook = officialBook;
            contactLorebookState.registrarBooks = registrar.books;
            contactLorebookState.registrarContacts = registrar.contacts;
            contactLorebookState.communityBooks = communityBooks;
            contactLorebookState.ready = true;
        }
        return contactLorebookState;
    })().finally(() => {
        if (contactLorebookState.signature === signature) contactLorebookState.loading = null;
    });
    return contactLorebookState.loading;
}

function showOnboardingFromStart() {
    const onboardingEl = document.getElementById('wp-onboarding');
    if (!onboardingEl) return;
    onboardingPage = 0;
    renderOnboarding(onboardingEl, { pageIndex: onboardingPage });
    onboardingEl.style.display = 'flex';
}

function maybeShowOnboarding() {
    const settings = getSettings(SillyTavern.getContext().extensionSettings);
    if (!settings.ui?.onboarded) showOnboardingFromStart();
}

// WeyPhone has no user-facing max-tokens setting yet (milestone 1), so this is a fixed default
// passed to ConnectionManagerRequestService.sendRequest's required maxTokens argument. 1024 is
// still just a placeholder chosen to avoid visibly truncating conversational replies mid-
// sentence — not a final tuned value; replace once a real user-facing setting exists.
// Every WeyPhone reply cap is 8000 (Lucky, 2026-09-23). These are ceilings, not targets: each
// app prompt still sets its own length. Thinking models spend hidden
// reasoning out of the same budget, and a low cap is how a request comes back empty.
const DEFAULT_MAX_TOKENS = 8000;
// Memory entries are meant to be short (2-4 sentences) — a much smaller cap than regular replies.
const DEFAULT_MEMORY_MAX_TOKENS = 8000;

/**
 * Resolves the character record generateReply/generateMemory need for a WeyPhone conversation —
 * a plain context.characters lookup by name.
 * @param {{characters: Array<{name: string}>}} context
 * @param {string} charName
 * @returns {{name: string, avatar: string|null} | undefined}
 */
function resolveConversationCharacter(context, charName) {
    const installedName = findInstalledCharacterName(context.characters, charName);
    return installedName ? context.characters.find(character => character.name === installedName) : undefined;
}

function log(...args) {
    // The Settings app's log viewer always gets the line (session ring buffer); the console only
    // sees it when debug is on.
    pushLogLine(args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (settings.debug) {
        console.debug(`[${MODULE_NAME}]`, ...args);
    }
}

/**
 * Presentation-only contact rename (Settings app): how this character's name displays on the
 * user's phone. Storage keys, generation, and the character's own identity are untouched.
 * @param {{contactRenames?: Record<string, string>}} settings
 * @param {string} charName
 */
function resolveContactName(settings, charName) {
    return settings.contactRenames?.[charName] || displayCharacterName(charName);
}

function setHeaderContactTarget(panel, contactName = '') {
    panel.dataset.headerContact = contactName;
    for (const element of [document.getElementById('wp-panel-avatar'), document.getElementById('wp-panel-title')]) {
        if (!element) continue;
        element.classList.toggle('wp-header-contact-link', Boolean(contactName));
        if (contactName) {
            element.setAttribute('role', 'button');
            element.setAttribute('tabindex', '0');
            element.setAttribute('title', 'Open contact');
        } else {
            element.removeAttribute('role');
            element.removeAttribute('tabindex');
            element.removeAttribute('title');
        }
    }
}

function resolveKressaPaletteId(settings) {
    return KRESSA_PALETTES.some(palette => palette.id === settings.kressaPalette)
        ? settings.kressaPalette
        : 'twilight';
}

function applyKressaPalette(panel, settings) {
    panel.dataset.kressaPalette = resolveKressaPaletteId(settings);
}

function resolveCopycatPaletteId(settings) {
    return COPYCAT_PALETTES.some(palette => palette.id === settings.understudy?.palette)
        ? settings.understudy.palette
        : 'opening-night';
}

function applyCopycatPalette(panel, settings) {
    panel.dataset.copycatPalette = resolveCopycatPaletteId(settings);
}

function resolvePawXaiPaletteId(settings) {
    return PAWXAI_PALETTES.some(palette => palette.id === settings.pawxai?.palette)
        ? settings.pawxai.palette
        : 'orchid-night';
}

function applyPawXaiPalette(panel, settings) {
    panel.dataset.pawxaiPalette = resolvePawXaiPaletteId(settings);
}

async function resolveCharacterPrompt(context, character, { lorebookContact = false, lorebookName = 'Weyland', includeMasterPrompt = true } = {}) {
    const promptChoice = context.variables.global.get('PromptChoice') || 'Current Prompt';
    const ravEntry = includeMasterPrompt ? resolveMasterPrompt(ravs, promptChoice) : null;
    const htmlEnabled = context.variables.global.get('HTML!') === 'Enabled';
    const rpFocus = context.variables.global.get('RPFocus') || '';
    const postHistory = includeMasterPrompt ? resolvePostHistoryInstructions(ravEntry, { htmlEnabled, rpFocus }) : '';

    let personalityText;
    if (lorebookContact) {
        const profile = await resolveLorebookContactProfile({
            loadWorldInfo: context.loadWorldInfo,
            charName: character.name,
            lorebookName,
        });
        if (!profile?.personalityText) {
            throw new Error(`No ${lorebookName} lorebook subbot entry found for "${character.name}".`);
        }
        personalityText = profile.personalityText;
    } else {
        const basePersonality = resolveCharacterPersonalityText(charPer.get(character.name), character);
        if (!basePersonality) {
            throw new Error(`No personality data found for "${character.name}" in charper.js or its installed character card`);
        }
        personalityText = applySpecialCase(character.name, basePersonality, {});
    }

    // Social-app requests still use the selected master prompt. Texting resolves only the
    // character profile and supplies its standalone phone framing in generateReply.
    const systemPrompt = includeMasterPrompt ? `{{getglobalvar::Coach}}\n\n${ravEntry.teg}` : '';

    // Phone requests never carry the analysis procedure (see stripAnalysisProcedure) - only the
    // Coach slot survives, as the spot where applyPhoneCourseCorrection puts an opted-in correction.
    return {
        systemPrompt: stripAnalysisProcedure(systemPrompt),
        postHistory: stripAnalysisProcedure(postHistory),
        personalityText,
        descriptionText: character.description ?? '',
    };
}

async function resolveWorldInfo(context, history, additionalBookNames = [], characterNames = [], characterContext = '') {
    const personaLorebookName = context.powerUserSettings?.persona_description_lorebook || '';
    return resolveWorldInfoUntethered({
        loadWorldInfo: context.loadWorldInfo,
        history,
        personaLorebookName,
        additionalBookNames,
        characterNames,
        characterContext,
        isEntryOff: entry => globalThis.weylandLibrary?.isEntryOff?.(entry) === true,
    });
}

// Assembles the [TETHERED VIEW] block from the CURRENTLY active main roleplay, read live at
// generation time (no caching, no snapshot-on-toggle) — if the user switches which main chat is
// open between two WeyPhone sends, the next tethered reply reflects whatever is active NOW.
// Returns '' (not an error) whenever there's nothing to tether to, mirroring
// resolveMainActiveLtmEntries's own "no book bound yet" behavior — this function must never throw,
// since generateReply has no separate error path for "tethered assembly failed" vs "the whole
// reply failed."
async function buildTetheredContext(context, conversation, { kressaObserver = false, groupObserver = false } = {}) {
    if (getRoleplayMode(conversation) !== ROLEPLAY_MODES.OBSERVE) return '';
    if (!isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId })) return '';

    // Observers need the same scene-relevant lore and LTM grounding as the active roleplay. Kressa
    // remains Kressa because her own app prompt is still the acting character prompt; this material
    // is reference context only. Her transcript is capped separately below so it cannot become a
    // second full roleplay context window and tempt the model to continue the scene.
    const worldInfo = await resolveWorldInfoTetheredForMainChat(context);
    const ltmEntries = await resolveMainActiveLtmEntries({
        loadWorldInfo: context.loadWorldInfo,
        chatMetadata: context.chatMetadata,
        chatId: context.chatId,
    });

    // Weyland-LTM mirrors its coverage cursor into the chat's metadata (weyland_ltm_coverage), because
    // the settings copy can be wiped by another open tab saving an older settings.json. Use whichever
    // copy is newer: a wiped cursor reads as -1, which made this send the WHOLE chat as history.
    const ltmSettings = context.extensionSettings['Weyland-LTM'];
    const ltmFromSettings = ltmSettings?.__chatState?.[context.chatId];
    const ltmFromChat = context.chatMetadata?.weyland_ltm_coverage;
    const ltmCoverage = ltmFromChat && (Number(ltmFromChat.updatedAt) || 0) > (Number(ltmFromSettings?.coverageAt) || 0)
        ? ltmFromChat
        : (ltmFromSettings ?? ltmFromChat);
    const lastLtmMessageId = Number.isInteger(ltmCoverage?.lastLtmMessageId) ? ltmCoverage.lastLtmMessageId : -1;

    const historySlice = resolveMainHistorySlice({
        chat: context.chat,
        lastLtmMessageId,
        historyCap: conversation.tetheredHistoryCap,
    });
    const historyTranscript = formatMainHistoryTranscript(historySlice);

    return buildTetheredViewBlock({
        worldInfoText: worldInfo,
        ltmEntries,
        historyTranscript,
        postTranscriptInstructions: kressaObserver ? KRESSA_POST_CHATLOG_ORIENTATION
            : groupObserver ? GROUP_OBSERVER_ORIENTATION : undefined,
    });
}

// Scans World Info against the MAIN chat's own history (not WeyPhone's texting history) — this is
// the one-line fix to what tethered mode has actually meant since milestone 1: it already used
// the real getWorldInfoPrompt engine, but scanned it against the wrong conversation.
//
// Passes context.chatMetadata through to resolveWorldInfoTethered so it can snapshot/restore
// chatMetadata.timedWorldInfo tightly around the scan — see lib/worldInfo.js for why this is
// needed: a real (non-dry-run) WI scan against a synthetic history still writes real sticky/
// cooldown bookkeeping onto the shared main-chat chatMetadata object.
//
// `extraScanText` (Task 9) is optional extra text — e.g. a phone app's own fixed prompt text —
// appended as one more synthetic entry to a brand-new scan array via
// buildScanHistoryWithExtraText, so it gets a chance to trigger real WI retrieval alongside the
// real chat history, exactly mirroring how the real !Phone command's own fixed prompt text
// already does this. Never mutates mainHistory or context.chat — see buildScanHistoryWithExtraText.
async function resolveWorldInfoTetheredForMainChat(context, extraScanText) {
    try {
        const mainHistory = convertMainChatToMessages(context.chat);
        const scanHistory = limitPhoneRequestMessages(buildScanHistoryWithExtraText(mainHistory, extraScanText));
        const result = await resolveWorldInfoTethered({
            getWorldInfoPrompt: context.getWorldInfoPrompt,
            history: scanHistory,
            maxContext: Math.min(context.maxContext ?? PHONE_REQUEST_MAX_INPUT_TOKENS, PHONE_REQUEST_MAX_INPUT_TOKENS),
            chatMetadata: context.chatMetadata,
        });
        return [result.worldInfoBefore, result.worldInfoAfter].filter(Boolean).join('\n\n');
    } catch {
        return '';
    }
}

function updateRegenerateEnabled(conversation) {
    const menu = document.getElementById('wp-regenerate-menu');
    if (!menu) return;
    const isGenerating = generatingConversationIds.has(currentConversationId);
    const messages = conversation.messages;
    // A conversation ending on an unanswered user message (e.g. the last generation attempt
    // failed before any reply was ever appended) has nothing for discardTrailingReply to trim,
    // but there's still a real, unanswered attempt worth retrying — handleRegenerate below
    // special-cases this same condition to skip straight to generateReply.
    const endsOnPendingUserMessage = messages.length > 0 && messages[messages.length - 1].role === 'user';
    let cutIndex = messages.length;
    while (cutIndex > 0 && messages[cutIndex - 1].role === 'assistant') cutIndex--;
    const hasTrailingReplyToDiscard = cutIndex > 0 && cutIndex < messages.length;
    const context = SillyTavern.getContext();
    const linkedToCurrentRoleplay = isConversationLinkedToChat(conversation, context.chatId);
    const hasRegeneratable = endsOnPendingUserMessage || hasTrailingReplyToDiscard;
    const canScrub = messages.some(message => !message.capturedFromRoleplay && !message.suppressedFromRoleplay);
    setRegenerateMenuItemsEnabled(menu, {
        canRegenerate: hasRegeneratable && !isGenerating && !linkedToCurrentRoleplay,
        hasMessages: messages.length > 0,
        linked: linkedToCurrentRoleplay,
        canScrub,
    });

    // Queuing and requesting are separate operations. The arrow remains the local "add this
    // bubble" action, while refresh becomes available only when a trailing user burst is waiting
    // for a reply. Both lock during generation to keep the request snapshot deterministic.
    const requestButton = document.getElementById('wp-request-reply-button');
    if (requestButton) {
        requestButton.disabled = linkedToCurrentRoleplay || isGenerating || !endsOnPendingUserMessage;
        requestButton.title = linkedToCurrentRoleplay
            ? 'Replies arrive through the main roleplay'
            : (isGenerating ? 'Waiting for reply…' : 'Request a WeyPhone-model reply');
        requestButton.innerHTML = linkedToCurrentRoleplay
            ? '<i class="fa-solid fa-link"></i>'
            : `<i class="fa-solid fa-rotate${isGenerating ? ' fa-spin' : ''}"></i>`;
    }
    const queueButton = document.getElementById('wp-send-button');
    if (queueButton) queueButton.disabled = isGenerating;
}

function getSelectState() {
    return { active: selectMode, selectedIndices: selectedMessageIndices };
}

function rerenderConversationMessages() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) return;
    const isTyping = generatingConversationIds.has(currentConversationId);
    keepPlaceFromBottom(document.getElementById('wp-messages'));
    renderMessages(document.getElementById('wp-messages'), conversation.messages, editingMessageIndex, isTyping, getSelectState(), (conversation.participants?.length ?? 1) > 1, { suppressTimestampFallback: Boolean(settings.ui?.rpClockEnabled) });
    updateRegenerateEnabled(conversation);
}

// Re-renders the conversation view for `conversationId` only if the panel is still showing that
// exact conversation. Callers invoke this after an await (e.g. generateReply's own generation
// wait), by which point the user may have navigated away or deleted the conversation — so
// #wp-messages may no longer exist, or may belong to a different conversation entirely. Both cases
// are guarded here, making this a no-op rather than rendering into the wrong screen.
function rerenderIfStillViewing(conversationId, messages) {
    if (currentView !== 'conversation' || currentConversationId !== conversationId) return;
    const messagesEl = document.getElementById('wp-messages');
    if (!messagesEl) return;
    const isTyping = generatingConversationIds.has(conversationId);
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, conversationId);
    renderMessages(messagesEl, messages, editingMessageIndex, isTyping, getSelectState(), (conversation?.participants?.length ?? 1) > 1);
    if (conversation) updateRegenerateEnabled(conversation);
}

function recordIncomingDmNotification(context, settings, conversationId, conversation, incomingMessages) {
    if (currentView === 'conversation' && currentConversationId === conversationId) return false;
    const latest = [...incomingMessages].reverse().find(message => message?.role === 'assistant' && message.content);
    if (!latest) return false;
    const title = conversation.displayName
        || ((conversation.participants?.length ?? 1) > 1
            ? conversation.participants.join(', ')
            : (latest.speaker || conversation.charName || 'New message'));
    // A dedicated-app thread (Kressa) opens from its own home tile, not Messages, so its
    // notification has to badge that tile instead. Validate the tag against the registry first —
    // an unknown/stale appKey would badge no tile at all and could never be cleared, so fall back
    // to Messages in that case.
    const dedicatedAppKey = conversation.isDedicatedApp;
    const appKey = dedicatedAppKey && getApp(dedicatedAppKey) ? dedicatedAppKey : 'messages';
    recordMessageNotification(settings, context.chatId, {
        title,
        text: latest.content,
        conversationId,
        appKey,
        appLabel: resolveAppLabel(settings, appKey),
    });
    if (currentView === 'home') showScreen('home');
    renderShadeNow();
    renderLockScreenNow();
    return true;
}

// Toggles between the normal #wp-input-row and the #wp-select-actions bar, and (while active)
// keeps the selected-count label and Delete button's disabled state in sync. Called after every
// selection change and on entering/exiting select mode.
function updateSelectModeUI() {
    const inputRow = document.getElementById('wp-input-row');
    const selectActions = document.getElementById('wp-select-actions');
    if (inputRow) inputRow.hidden = selectMode;
    if (selectActions) selectActions.hidden = !selectMode;
    if (selectMode) {
        const countEl = document.getElementById('wp-select-count');
        const deleteBtn = document.getElementById('wp-select-delete');
        if (countEl) countEl.textContent = `${selectedMessageIndices.size} selected`;
        if (deleteBtn) deleteBtn.disabled = selectedMessageIndices.size === 0;
    }
    rerenderConversationMessages();
}

// Shared by showScreen('messages') and refreshVisibleScreen()'s messages branch — builds the
// conversation list's typing-decorated summaries and charName->portrait map, then renders.
function renderMessagesScreenNow(context, settings) {
    const screenBody = document.getElementById('wp-screen-body');
    if (!screenBody) return;
    const summaries = withTypingState(getAllConversationSummaries(settings)
        .filter(summary => !summary.roleplayTether || summary.roleplayChatId === context.chatId), generatingConversationIds)
        .map(summary => ({
            ...summary,
            displayName: summary.displayName || (summary.participants?.length > 1
                ? summary.participants.join(', ')
                : resolveContactName(settings, summary.charName)),
        }));
    const charNames = summaries.map(summary => summary.charName);
    const portraitMap = buildPortraitMap(context.characters, charNames, context.getThumbnailUrl, registrarPortraitOverrides());
    for (const summary of summaries) {
        if ((summary.participants?.length ?? 1) > 1) portraitMap[summary.charName] = { group: true };
    }
    renderMessagesScreen(screenBody, summaries, formatRelativeTime, portraitMap);
}

// Shared by showScreen('threads') and refreshVisibleScreen()'s threads branch — builds the filtered
// thread list's typing-decorated summaries and charName->portrait map, then renders. Returns the
// portraitMap (unlike renderMessagesScreenNow) so showScreen can reuse it for the panel avatar.
function renderThreadsScreenNow(context, settings) {
    const screenBody = document.getElementById('wp-screen-body');
    if (!screenBody) return null;
    const summaries = withTypingState(getThreadsFor(settings, currentThreadsFilter ?? ''), generatingConversationIds)
        .map(summary => ({ ...summary, displayName: resolveContactName(settings, summary.charName) }));
    const portraitMap = buildPortraitMap(context.characters, [currentThreadsFilter ?? ''], context.getThumbnailUrl, registrarPortraitOverrides());
    renderMessagesScreen(screenBody, summaries, formatRelativeTime, portraitMap);
    return portraitMap;
}

// Shared core of runUnifiedRefresh/runTwitterProfileGeneration — both run a flavor-content
// generation entirely read-only against the main roleplay's real context: no mutation of
// context.chat anywhere in this function or anything it calls (every context.chat access below is
// a READ). It builds a request from data it reads (character fields, World Info text, a NEW array
// from convertMainChatToMessages) and sends it via ConnectionManagerRequestService, the same path
// WeyPhone's own texting Messages app already uses.
//
// This read-only design deliberately replaces a prior milestone's push/quiet-generate/pop
// mechanism, which caused a real incident: a synthetic message got permanently saved to a user's
// real chat file when SillyTavern's own autosave fired mid-generation, before the pop could run.
// There is no live-array window to race here at all — context.chat itself is never touched.
//
// trackingSet.add()/rerender() MUST stay inside this try block — this project's established
// stuck-lock bug class (a tracking-Set mutation placed before try, leaking a stuck entry if
// anything before try throws) applies here exactly the same way it does to
// generatingConversationIds/memoryGeneratingConversationIds elsewhere in this file.
//
// Callers parameterize only what actually differs between the variants:
//   - trackingSet / trackingKey: the in-flight Set and its key.
//   - rerender(): re-renders the currently-visible screen this generation is for.
//   - buildPromptText(): returns the user-message/WI-scan prompt string, or null to abort silently
//     after the caller has already surfaced its own error toast (a profile's missing-roster case).
//   - commit(rawText, {context, settings}): parses the raw response and writes whatever caches /
//     notification records it produced. Returns true if anything usable was committed (triggers
//     the save), false to surface the generic "no usable content" warning.
//   - maxTokens: per-variant response budget.
//   - errorLabel: console.error label for the catch block.
async function runFlavorAppGeneration({ trackingSet, trackingKey, rerender, buildPromptText, commit, maxTokens, errorLabel }) {
    if (trackingSet.has(trackingKey)) return;
    if (phoneState.airplane) {
        wpToast('info', 'Airplane mode is on — no data connection.');
        return;
    }
    const context = SillyTavern.getContext();
    if (!isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId })) {
        wpToast('info', 'No active roleplay to pull content from right now.');
        return;
    }

    try {
        trackingSet.add(trackingKey);
        rerender();

        const settings = getSettings(context.extensionSettings);
        let allowance = currentGenerationAllowance(context, settings);
        if (!allowance.allowed) {
            showGenerationCooldown(allowance);
            return;
        }
        const mainCharacter = context.characters[context.characterId];
        if (!mainCharacter) {
            toastr.info('No active roleplay to pull content from right now.', 'WeyPhone');
            return;
        }

        const promptText = await buildPromptText({ context, settings });
        if (promptText === null) return; // buildPromptText already surfaced its own error toast

        const resolved = await resolveCharacterPrompt(context, mainCharacter);
        const worldInfoAfter = await resolveWorldInfoTetheredForMainChat(context, promptText);
        const mainHistory = convertMainChatToMessages(context.chat);

        const systemPromptText = buildSystemPrompt({
            // phoneHardModeEnabled is the saved key behind "Allow course corrections" (kept so existing opt-ins carry over).
            systemPrompt: applyPhoneCourseCorrection(resolved.systemPrompt,
                phoneCourseCorrection(context, ravs.get('Beta Prompt'), Boolean(settings.phoneHardModeEnabled))),
            worldInfoBefore: '',
            descriptionText: resolved.descriptionText,
            personalityText: resolved.personalityText,
            scenarioText: '',
            worldInfoAfter,
        });

        const messages = buildMessages({
            systemPromptText,
            history: mainHistory,
            userMessage: promptText,
        });

        // Same real-macro resolution as generateReply's system prompt and generateMemory's
        // opening message — resolves {{user}}, {{getvar::...}}, etc. in both the system prompt
        // (which may carry macros via resolved.systemPrompt/personalityText) and the final user
        // message (promptText, which can embed real {{user}}/{{getvar::MCY-2}} tokens in its roster
        // content). Guarded against double-substituting the same string in the (not normally
        // reachable) case where buildMessages produced only one message total.
        const userName = context.name1 || 'User';
        messages[0].content = applyMacroSubstitution({
            substituteParams: context.substituteParams,
            content: messages[0].content,
            userName,
            charName: mainCharacter.name,
        });
        const lastMessage = messages[messages.length - 1];
        if (lastMessage !== messages[0]) {
            lastMessage.content = applyMacroSubstitution({
                substituteParams: context.substituteParams,
                content: lastMessage.content,
                userName,
                charName: mainCharacter.name,
            });
        }

        const profileId = resolvePhoneProfileId(context, settings.connectionProfileId);
        // Same model precedence as texting: explicit Settings-app model
        // > live main-chat model > the profile's own snapshot.
        const flavorModel = resolveModelOverride({
            settingsModel: settings.modelOverride,
            liveModel: context.getChatCompletionModel?.(),
            task: 'phone',
        });
        allowance = currentGenerationAllowance(context, settings);
        if (!allowance.allowed) {
            showGenerationCooldown(allowance);
            return;
        }
        const result = await sendMessageWithFallback({
            sendRequest: (id, msgs, model) => phoneSendRequest(context, id, msgs, maxTokens, undefined, resolveTaskOverride('phone', model)),
            profileId,
            messages,
            model: flavorModel,
            fallbackModel: settings.fallbackModelOverride,
        });

        const rawText = extractResponseText(result);
        if (!commit(rawText, { context, settings })) {
            toastr.warning('The model did not return usable content this time.', 'WeyPhone');
            return;
        }
        // The cooldown counts usable output, not attempts. Provider failures, empty responses,
        // and responses the parser cannot commit therefore leave the allowance untouched.
        recordGenerationRequest(settings);
        queueWeyPhoneSave(context);
    } catch (error) {
        console.error(`[${MODULE_NAME}] ${errorLabel}:`, error);
        toastr.error(error.message, 'WeyPhone');
    } finally {
        trackingSet.delete(trackingKey);
        rerender();
    }
}

// The tracking key for the one-call sync — it fills every sync app at once, so the in-flight
// guard is a single shared key rather than per-app.
const UNIFIED_SYNC_KEY = 'unified-sync';

/**
 * The one-button, one-API-call refresh: a single generation produces content for every sync app
 * (Chronicle, Chitter, Discorgi, Yip Yap), split by parseUnifiedRefresh and written into the same
 * per-app caches the old per-app generations used. Users have a limited daily message budget —
 * this is deliberately the ONLY way flavor content regenerates (no per-app calls, no automatic
 * staleness regeneration).
 */
function runUnifiedRefresh() {
    let syncRoster = WEYLAND_ROSTER;
    return runFlavorAppGeneration({
        trackingSet: phoneAppGeneratingIds,
        trackingKey: UNIFIED_SYNC_KEY,
        rerender: () => rerenderAfterSync(),
        buildPromptText: async ({ context, settings }) => {
            const directory = await ensureContactLorebooks(context);
            const importedRoster = directory.registrarContacts
                .filter(contact => contact.profileText)
                .map(registrarRosterEntry);
            const registrarGuests = sampleRegistrarRoster(importedRoster, 2);
            syncRoster = [...WEYLAND_ROSTER, ...registrarGuests];
            return buildUnifiedPrompt({
                registrarRoster: registrarGuests,
                excludedDiscorgiChannels: settings.discorgiExcludedChannels,
            });
        },
        maxTokens: UNIFIED_REFRESH_MAX_TOKENS,
        commit: (rawText, { context, settings }) => {
            const { apps, failures } = parseUnifiedRefresh(rawText, { roster: syncRoster, psaAccounts: PSA_ACCOUNTS });
            const appKeys = Object.keys(apps);
            if (appKeys.length === 0) return false;
            for (const appKey of appKeys) {
                setPhoneAppContent(settings, context.chatId, appKey, {
                    content: apps[appKey],
                    generatedAt: Date.now(),
                    chatMessageCountAtGeneration: context.chat.length,
                });
            }
            // The request always writes all four feeds (the prompt is one piece), but a feed the
            // player removed in the WeyStore should not buzz them about posts they cannot open.
            const appDefs = getSyncApps().filter(app => isAppInstalled(settings, app.key))
                .map(app => ({ key: app.key, label: resolveAppLabel(settings, app.key) }));
            recordSyncNotifications(settings, context.chatId, apps, appDefs);
            if (failures.length > 0) {
                const failedLabels = failures.map(key => resolveAppLabel(settings, key)).join(', ');
                toastr.warning(`Sync partially succeeded — no usable content for: ${failedLabels}. Their previous content is untouched.`, 'WeyPhone');
            }
            return true;
        },
        errorLabel: 'Unified sync failed',
    });
}

function isSyncInFlight() {
    return phoneAppGeneratingIds.has(UNIFIED_SYNC_KEY);
}

// After a sync lands (or its in-flight state flips), whatever screen the user is looking at may
// display sync-app content — re-render the visible one, plus every always-on shell surface that
// shows notification state (shade list, home badges, lock-screen previews).
function rerenderAfterSync() {
    if (currentView === 'phone-app' && currentPhoneApp) {
        rerenderPhoneAppScreenIfVisible(currentPhoneApp);
    } else if (currentView === 'twitter-feed') {
        rerenderTwitterScreenIfVisible('feed');
    } else if (currentView === 'home') {
        showScreen('home');
    }
    renderShadeNow();
    renderLockScreenNow();
    if (currentView === 'home') return; // already re-rendered with fresh badges above
    // Home isn't visible; badges will be fresh next time it renders.
}

// Re-renders the currently-visible phone-app screen if the user is actually looking at the app
// this generation was for — mirrors rerenderIfStillViewing's guard for the same reason (the user
// may have navigated away during the generation wait).
function rerenderPhoneAppScreenIfVisible(appKey) {
    if (currentView !== 'phone-app' || currentPhoneApp !== appKey) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const screenBody = document.getElementById('wp-screen-body');
    if (!screenBody) return;
    const entry = getPhoneAppContent(settings, context.chatId, appKey);
    renderPhoneAppScreen(screenBody, {
        appKey,
        appLabel: resolveAppLabel(settings, appKey),
        emptyCopy: emptyStateCopy(appKey),
        entry,
        isGenerating: isSyncInFlight(),
        formatRelativeTime,
        savedIds: savedIdSet(settings, appKey),
        generationAllowance: currentGenerationAllowance(context, settings),
        formatCooldown: formatGenerationCooldown,
        discorgiExcludedChannels: settings.discorgiExcludedChannels,
    });
}

// Composite cache keys — lib/phoneApps.js's getPhoneAppContent/setPhoneAppContent already take an
// opaque appKey string, so 'feed' (the main feed, written by the unified sync) and
// 'feed:profile:<Name>' (one per character, still its own on-demand generation) work with zero
// changes to that module. Each caches/goes-stale independently.
function twitterCacheKey(mode, characterName) {
    return mode === 'feed' ? 'feed' : `feed:profile:${characterName}`;
}

const twitterGeneratingKeys = new Set();

function getTwitterRoster() {
    const community = contactLorebookState.registrarContacts
        .filter(contact => contact.profileText)
        .map(registrarRosterEntry);
    const officialNames = new Set(WEYLAND_ROSTER.map(character => character.name.toLowerCase()));
    return [...WEYLAND_ROSTER, ...community.filter(character => !officialNames.has(character.name.toLowerCase()))];
}

// A Twitter profile's subject is either a roster character (Following list) or a PSA/business
// account (also on the Following list, as of the PSA-profile feature) — both are just {name,
// handle, ...} objects, so one name-keyed lookup across both lists covers either case.
function findTwitterProfileSubject(name) {
    return getTwitterRoster().find(c => c.name === name) ?? PSA_ACCOUNTS.find(a => a.name === name);
}

// Every PSA/business account portrait is a fixed local asset (see lib/portraits.js's
// buildPsaPortraitMap) — cheap to build in full every time rather than filtering to just the
// names actually in view, and this guarantees a PSA account's local asset always wins over any
// (wrong) weybooru-CDN guess buildPortraitMap would otherwise attempt for that same name.
function buildTwitterPortraitMap(context, charNames) {
    return { ...buildPortraitMap(context.characters, charNames, context.getThumbnailUrl, registrarPortraitOverrides()), ...buildPsaPortraitMap(PSA_ACCOUNTS) };
}

/**
 * A single account's profile page — still its own on-demand generation (the unified sync only
 * fills the main feed; a profile drill-down is a deliberate user action on one subject, a roster
 * character or a PSA/business account). Shares runFlavorAppGeneration's read-only mechanism and
 * never-mutates-context.chat guarantee.
 * @param {string} subjectName
 */
function runTwitterProfileGeneration(subjectName) {
    const cacheKey = twitterCacheKey('profile', subjectName);
    return runFlavorAppGeneration({
        trackingSet: twitterGeneratingKeys,
        trackingKey: cacheKey,
        rerender: () => rerenderTwitterScreenIfVisible('profile', subjectName),
        buildPromptText: () => {
            const subject = findTwitterProfileSubject(subjectName);
            if (!subject) {
                toastr.error(`No account found for "${subjectName}".`, 'WeyPhone');
                return null;
            }
            const promptSubject = subject.registrar
                ? { ...subject, bio: [subject.bio, subject.profileText].filter(Boolean).join('\n\n') }
                : subject;
            return buildTwitterPrompt({ mode: 'profile', character: promptSubject });
        },
        maxTokens: DEFAULT_PHONE_APP_MAX_TOKENS,
        commit: (rawText, { context, settings }) => {
            const parsed = parseTwitterPosts(rawText, { roster: getTwitterRoster(), psaAccounts: PSA_ACCOUNTS });
            if (parsed.posts.length === 0) return false;
            setPhoneAppContent(settings, context.chatId, cacheKey, {
                content: parsed,
                generatedAt: Date.now(),
                chatMessageCountAtGeneration: context.chat.length,
            });
            return true;
        },
        errorLabel: 'Profile generation failed',
    });
}

function rerenderTwitterScreenIfVisible(mode, subjectName) {
    const expectedView = mode === 'feed' ? 'twitter-feed' : 'twitter-profile';
    if (currentView !== expectedView) return;
    if (mode === 'profile' && currentTwitterProfileCharacter !== subjectName) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const screenBody = document.getElementById('wp-screen-body');
    if (!screenBody) return;
    const cacheKey = twitterCacheKey(mode, subjectName);
    const entry = getPhoneAppContent(settings, context.chatId, cacheKey);
    // The main feed regenerates via the unified sync; profiles via their own on-demand call.
    const isGenerating = mode === 'feed' ? isSyncInFlight() : twitterGeneratingKeys.has(cacheKey);
    if (mode === 'feed') {
        const authorNames = (entry?.content?.posts ?? []).map(p => p.authorName);
        const portraitMap = buildTwitterPortraitMap(context, authorNames);
        renderTwitterFeedScreen(screenBody, {
            entry,
            isGenerating,
            formatRelativeTime,
            portraitMap,
            savedIds: savedIdSet(settings, 'feed'),
            generationAllowance: currentGenerationAllowance(context, settings),
            formatCooldown: formatGenerationCooldown,
        });
    } else {
        renderTwitterProfileScreen(screenBody, {
            character: findTwitterProfileSubject(subjectName),
            portraitMap: buildTwitterPortraitMap(context, [subjectName]),
            entry,
            isGenerating,
            formatRelativeTime,
            savedIds: savedIdSet(settings, 'feed'),
            generationAllowance: currentGenerationAllowance(context, settings),
            formatCooldown: formatGenerationCooldown,
        });
    }
}

// Re-renders whichever screen is currently visible, reflecting the latest generatingConversationIds
// state — called whenever that set changes (a generation starts, finishes, or errors). This is how
// a conversation's typing state updates live on the Home list even when a DIFFERENT conversation's
// generation is the one that just started/finished, and how the Conversation view picks up its own
// typing bubble without a full showScreen() reload.
function refreshVisibleScreen() {
    if (currentView === 'messages') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        renderMessagesScreenNow(context, settings);
        return;
    }
    if (currentView === 'threads') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        renderThreadsScreenNow(context, settings);
        return;
    }
    if (currentView === 'conversation' && currentConversationId) {
        rerenderConversationMessages();
    }
}

// Re-renders the Memory view (list + settings shell, repopulated) if it's currently visible —
// called after any memory CRUD action or settings change.
function rerenderMemoryScreen() {
    if (currentView !== 'memory' || !currentConversationId) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) return;
    const screenBody = document.getElementById('wp-screen-body');
    if (!screenBody) return;
    const isGenerating = memoryGeneratingConversationIds.has(currentConversationId);
    const hasPendingExchanges = getMemoryWindow(conversation).messages.length > 0;
    const hasGeneratedMemory = !!getLastGeneratedMemory(conversation);
    renderMemoryScreen(screenBody, conversation.memories || [], editingMemoryId, {
        isGenerating,
        canGenerateNow: hasPendingExchanges,
        canRegenerateLast: hasGeneratedMemory,
        tethered: conversation.tethered,
        tetheredHistoryCap: conversation.tetheredHistoryCap,
    });
    const profiles = context.ConnectionManagerRequestService.getSupportedProfiles();
    populateConnectionProfileOptions(document.getElementById('wp-memory-profile-select'), profiles, conversation.memoryConnectionProfileId || '');
    document.getElementById('wp-memory-threshold-input').value = conversation.memoryThreshold || 100;
    document.getElementById('wp-memory-primary-model-input').value = conversation.memoryPrimaryModel || '';
    document.getElementById('wp-memory-backup-model-input').value = conversation.memoryBackupModel || '';
}

// Background memory-summarization job. Silent (no toastr) when auto-triggered by generateReply's
// threshold check, per the design spec's original "no UI indicator" requirement — but a manual
// trigger (Generate Now / Regenerate Last, both user-initiated clicks) passes `silent: false` to
// get explicit success/failure feedback, since a user who just clicked a button expects to see
// something happen. Never participates in the typing indicator or Regenerate's disabled state
// either way — those stay tied exclusively to generatingConversationIds.
//
// `forcedWindow`/`replaceMemoryId` support "Regenerate last memory": re-run generation over an
// EXISTING memory's original sourceRange and overwrite its content in place, rather than
// summarizing new territory. This deliberately does not touch lastMemoryMessageIndex — the
// window being regenerated was already summarized once, so the next-memory trigger boundary
// shouldn't move just because a past memory got redone.
//
// generatingConversationIds.add()/refreshVisibleScreen()-style pattern applies here too: the
// memoryGeneratingConversationIds.add() call MUST stay inside this try block — this bug class
// (a tracking-set mutation placed before try, leaking a stuck entry if anything before try
// throws) has already recurred three times in this project via a plan's own example code
// (milestones 2, 3, 4's final/task reviews). Keep it as the first statement inside try.
async function generateMemory(conversationId, conversation, context, settings, options = {}) {
    const { silent = true, forcedWindow = null, replaceMemoryId = null } = options;
    if (memoryGeneratingConversationIds.has(conversationId)) return;
    const installedCharacter = resolveConversationCharacter(context, conversation.charName);
    const lorebookContact = conversation.lorebookContact === true;
    if (!installedCharacter && !lorebookContact) return;
    const character = installedCharacter ?? { name: conversation.charName, description: '' };

    try {
        memoryGeneratingConversationIds.add(conversationId);
        rerenderMemoryScreen();
        const window = forcedWindow ?? getMemoryWindow(conversation);
        if (window.messages.length === 0) {
            if (!silent) toastr.info('Nothing new to summarize since the last memory.', 'WeyPhone');
            return;
        }

        const resolved = await resolveCharacterPrompt(context, character, {
            lorebookContact,
            lorebookName: conversation.lorebookName || 'Weyland',
        });
        const personalityText = resolved.personalityText;
        const userName = context.name1 || 'User';
        const messages = buildMemoryGenerationMessages({
            charName: character.name,
            personalityText,
            windowMessages: window.messages,
            userName,
            formatClockTime,
            suppressTimestampFallback: Boolean(settings.ui?.rpClockEnabled),
        });
        // Same real-macro resolution as generateReply's system prompt — personalityText can
        // itself contain macros (it comes from the same charper.js source as the main prompt).
        messages[0].content = applyMacroSubstitution({
            substituteParams: context.substituteParams,
            content: messages[0].content,
            userName,
            charName: character.name,
        });

        const profileId = resolvePhoneProfileId(context, conversation.memoryConnectionProfileId);
        const result = await sendMemoryRequest({
            sendRequest: (id, msgs, model) => phoneSendRequest(context, 
                id, msgs, DEFAULT_MEMORY_MAX_TOKENS, undefined, model ? { model } : {},
            ),
            profileId,
            messages,
            primaryModel: conversation.memoryPrimaryModel,
            backupModel: conversation.memoryBackupModel,
        });

        const memoryText = extractResponseText(result);
        if (memoryText.trim()) {
            if (replaceMemoryId) {
                editMemory(settings, conversationId, replaceMemoryId, memoryText.trim());
            } else {
                createMemory(settings, conversationId, memoryText.trim(), {
                    sourceRange: { from: window.start, to: window.end },
                });
                conversation.lastMemoryMessageIndex = window.end;
            }
            queueWeyPhoneSave(context);
            if (!silent) toastr.success(replaceMemoryId ? 'Memory regenerated.' : 'Memory created.', 'WeyPhone');
        } else if (!silent) {
            toastr.warning('The model returned an empty memory.', 'WeyPhone');
        }
    } catch (error) {
        console.error(`[${MODULE_NAME}] Memory generation failed:`, error);
        if (!silent) toastr.error(error.message, 'WeyPhone');
    } finally {
        memoryGeneratingConversationIds.delete(conversationId);
        rerenderMemoryScreen();
    }
}

// Shared by handleRequestReply (after one or more user messages are queued) and handleRegenerate
// (after discardTrailingReply leaves the conversation ending on the message to resend) — resolves the
// prompt, builds the request (including the always-texting instructions, phone-format history,
// and any pinned memories), sends it, and stores each extracted message from the reply.
async function generateGroupReply(conversationId, conversation, context, settings) {
    const participants = conversation.participants ?? [];
    if (participants.length < 2 || participants.length > 4) return;
    if (isConversationLinkedToChat(conversation, context.chatId)) {
        wpToast('info', 'This chat waits for the main roleplay model. Send your next roleplay message to receive the reply.');
        return;
    }
    try {
        generatingConversationIds.add(conversationId);
        refreshVisibleScreen();
        const profiles = [];
        for (const name of participants) {
            const bookName = conversation.participantBooks?.[name] || 'Weyland';
            const profile = await resolveLorebookContactProfile({ loadWorldInfo: context.loadWorldInfo, charName: name, lorebookName: bookName });
            if (!profile) throw new Error(`No subbot profile was found for ${name}. Group chats never fall back to full character cards.`);
            profiles.push({ name, personalityText: profile.personalityText });
        }
        const groupProfileContext = profiles.map(profile => applyMacroSubstitution({
            substituteParams: context.substituteParams,
            content: profile.personalityText,
            userName: context.name1 || 'User',
            charName: profile.name,
        })).join('\n');
        // Observe works in group threads the same way it does one-on-one (2026-11-15, Elven Badger: Jenn and Lucy
        // could each observe Weybot alone but acted confused in a group thread, because this path never built the
        // [TETHERED VIEW] at all). Same rule as generateReply: the main roleplay's lore REPLACES the phone thread's
        // own scan, so the shared Weyland book isn't sent twice; with no roleplay open we keep the phone scan.
        // The participants' subbot profiles above don't come from that scan, so they're unaffected.
        const effectivelyTethered = getRoleplayMode(conversation) === ROLEPLAY_MODES.OBSERVE &&
            isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId });
        const worldInfo = effectivelyTethered
            ? { worldInfoBefore: '', worldInfoAfter: '' }
            : await resolveWorldInfo(
                context,
                buildPhoneWorldInfoScanHistory(conversation.messages),
                Object.values(conversation.participantBooks ?? {}).filter(name => name !== 'Weyland'),
                participants,
                groupProfileContext,
            );
        const tetheredBlock = await buildTetheredContext(context, conversation, { groupObserver: true });
        const userName = context.name1 || 'User';
        const personaContext = buildPersonaContextBlock(userName, context.powerUserSettings?.persona_description);
        const systemPrompt = buildGroupSystemPrompt({
            participants: profiles,
            worldInfoBefore: worldInfo.worldInfoBefore,
            worldInfo: worldInfo.worldInfoAfter,
            personaContext,
            tetheredBlock,
            memoryBlock: joinMemoriesForInjection(getPinnedMemories(settings, conversationId)),
            textingInstructions: TEXTING_MODE_INSTRUCTIONS,
            relationshipContext: buildGroupContactContextBlock(participants, settings.contactContexts),
            finalInstructions: TEXTING_THOUGHTS_DISABLED,
        });
        const substituted = applyMacroSubstitution({ substituteParams: context.substituteParams, content: systemPrompt, userName, charName: participants.join(', ') });
        const storedTimeOptions = { suppressTimestampFallback: Boolean(settings.ui?.rpClockEnabled) };
        const wire = message => {
            const time = resolveStoredMessageTime(message, formatClockTime, storedTimeOptions);
            return message.role === 'user'
                ? `Outgoing¦${time}¦${userName}¦${message.content}`
                : `Incoming¦${time}¦${message.speaker || participants[0]}¦${message.content}`;
        };
        const history = conversation.messages.slice(0, -1).map(message => ({ role: message.role, content: wire(message) }));
        const messages = buildMessages({ systemPromptText: substituted, history, userMessage: wire(conversation.messages.at(-1)), historyMaxTokens: PHONE_THREAD_MAX_TOKENS });
        const profileId = resolvePhoneProfileId(context, settings.connectionProfileId);
        const modelOverride = resolveModelOverride({ settingsModel: settings.textingModelOverride, liveModel: context.getChatCompletionModel?.(), task: 'phone' });
        const result = await sendMessageWithFallback({
            sendRequest: (id, requestMessages, model) => phoneSendRequest(context, id, requestMessages, DEFAULT_MAX_TOKENS, undefined, resolveTaskOverride('phone', model)),
            profileId,
            messages,
            model: modelOverride,
            fallbackModel: settings.textingFallbackModel,
        });
        const parsed = parseGroupReply(extractResponseText(result));
        if (!parsed.messages.length) throw new Error('The group did not return any usable messages.');
        const addedReplies = [];
        for (const reply of parsed.messages) {
            const speaker = participants.find(name => name.toLowerCase() === String(reply.speaker ?? '').toLowerCase())
                || reply.speaker || 'Group';
            const added = {
                role: 'assistant', speaker, content: reply.content, timestamp: genTimestamp(),
                displayTime: resolveRpTime()?.time,
                mainChatAnchor: isConversationLinkedToChat(conversation, context.chatId) ? context.chat.length : undefined,
            };
            appendMessage(settings, conversationId, added);
            addedReplies.push(added);
        }
        recordIncomingDmNotification(context, settings, conversationId, conversation, addedReplies);
        queueWeyPhoneSave(context);
        rerenderIfStillViewing(conversationId, conversation.messages);
    } catch (error) {
        console.error('[WeyPhone] Group generation failed:', error);
        wpToast('error', error.message || 'The group could not reply.');
    } finally {
        generatingConversationIds.delete(conversationId);
        refreshVisibleScreen();
    }
}

async function generateReply(conversationId, conversation, context, settings) {
    if (isConversationLinkedToChat(conversation, context.chatId)) {
        wpToast('info', 'This chat waits for the main roleplay model. Send your next roleplay message to receive the reply.');
        return;
    }
    if ((conversation.participants?.length ?? 1) > 1) {
        await generateGroupReply(conversationId, conversation, context, settings);
        return;
    }
    const installedCharacter = resolveConversationCharacter(context, conversation.charName);
    const lorebookContact = conversation.lorebookContact === true;
    if (!installedCharacter && !lorebookContact) {
        toastr.error(`Could not find character "${conversation.charName}" for this conversation.`, 'WeyPhone');
        return;
    }
    const character = installedCharacter ?? { name: conversation.charName, description: '' };

    // generatingConversationIds.add()/refreshVisibleScreen() MUST stay inside this try block —
    // placing them before `try` has leaked a permanently-stuck "generating" conversation twice
    // before (milestone 2's final review, milestone 3's Task 4) whenever the pre-try code threw,
    // since the finally below would never run to clean up the set. Keep the add/refresh as the
    // first statements inside try, not above it.
    try {
        generatingConversationIds.add(conversationId);
        refreshVisibleScreen();
        const resolved = await resolveCharacterPrompt(context, character, {
            lorebookContact,
            lorebookName: conversation.lorebookName || 'Weyland',
            includeMasterPrompt: false,
        });
        const isKressa = conversation.charName === 'Kressa' && conversation.isDedicatedApp === 'kressa';
        // Memories are purely additive, matching the real platform's own Weyland-LTM behavior
        // (confirmed by reading its demoteExcessLTMs: pin/unpin only toggles a World Info entry's
        // constant/vectorized flags, it never touches the chat array) — raw history is never
        // trimmed just because a memory now also covers that ground.
        const historyBeforeLast = conversation.messages.slice(0, -1);
        const worldInfoScanHistory = buildPhoneWorldInfoScanHistory(conversation.messages);
        // Tethered mode REPLACES WeyPhone's own untethered world info with the active main
        // roleplay's world info (resolved inside buildTetheredContext below, as part of its own
        // [TETHERED VIEW] block) — it does not add to it. Running both scans unconditionally (as
        // this used to do) fed the model two separate, overlapping passes over the same shared
        // "Weyland" lorebook in one prompt — once scanned against this texting conversation, once
        // against the main chat's real history — duplicating instructional content in a way that
        // reads as exactly the kind of repeated override attempt a stricter model is trained to
        // refuse. Falls back to the untethered scan when tethered but nothing is actually active
        // to tether to (mirrors buildTetheredContext's own isMainRoleplayActive guard), so a
        // conversation never silently ends up with zero world info.
        const effectivelyTethered = !isKressa && getRoleplayMode(conversation) === ROLEPLAY_MODES.OBSERVE &&
            isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId });
        const worldInfo = effectivelyTethered
            ? { worldInfoBefore: '', worldInfoAfter: '' }
            : await resolveWorldInfo(
                context,
                worldInfoScanHistory,
                conversation.lorebookName && conversation.lorebookName !== 'Weyland' ? [conversation.lorebookName] : [],
                [character.name],
                applyMacroSubstitution({
                    substituteParams: context.substituteParams,
                    content: joinNonEmptySections([resolved.descriptionText, resolved.personalityText]),
                    userName: context.name1 || 'User',
                    charName: character.name,
                }),
            );
        const pinnedMemories = getPinnedMemories(settings, conversationId);
        const memoryBlock = joinMemoriesForInjection(pinnedMemories);
        // Kressa keeps her normal fixed-Weyland retrieval, but Observe must still append the
        // active story as a read-only [TETHERED VIEW] — that is the entire "show Kressa my Nara
        // roleplay" use case. Other observing DMs swap their own scan for the active roleplay's
        // scan above; Kressa's assistant identity/lore remains additive and intact.
        const tetheredBlock = await buildTetheredContext(context, conversation, { kressaObserver: isKressa });
        const kressaObserverInstructions = isKressa && tetheredBlock
            ? KRESSA_ROLEPLAY_COMPANION_INSTRUCTIONS
            : '';
        // First-contact framing is only for ordinary contacts; Kressa already knows the user.
        const firstContactBlock = !isKressa && conversation.hasHistory === false ? FIRST_CONTACT_BLOCK : '';
        const relationshipContext = buildContactContextBlock(
            character.name,
            resolveContactContext(settings.contactContexts, conversation.charName),
        );
        const userName = context.name1 || 'User';
        const personaContext = buildPersonaContextBlock(userName, context.powerUserSettings?.persona_description);
        const fullSystemPromptText = buildTextingSystemPrompt({
            discussionInstructions: joinNonEmptySections([
                isKressa ? KRESSA_PHONE_USER_INSTRUCTIONS : '',
                kressaObserverInstructions,
                // The explicit course-correction opt-in, without bringing back the RP prompt. Kressa has
                // her own switch; both keep their old *HardModeEnabled keys so existing opt-ins carry over.
                phoneCourseCorrection(context, ravs.get('Beta Prompt'),
                    Boolean(isKressa ? settings.kressaHardModeEnabled : settings.phoneHardModeEnabled)),
            ]),
            relationshipContext,
            textingInstructions: TEXTING_MODE_INSTRUCTIONS,
            personaContext,
            firstContactBlock,
            worldInfoBefore: worldInfo.worldInfoBefore,
            descriptionText: resolved.descriptionText,
            personalityText: resolved.personalityText,
            worldInfoAfter: worldInfo.worldInfoAfter,
            memoryBlock,
            tetheredBlock,
            finalInstructions: TEXTING_THOUGHTS_DISABLED,
        });

        // Resolves every macro in the fully-assembled prompt — {{user}}, {{char}}, {{time}},
        // {{date}}, dice rolls, etc. — via SillyTavern's own real macro engine. This covers the
        // character profile, World Info, memories, and the [TETHERED VIEW] block all at
        // once, since they're already joined into one string by this point.
        const substitutedSystemPromptText = applyMacroSubstitution({
            substituteParams: context.substituteParams,
            content: fullSystemPromptText,
            userName,
            charName: character.name,
        });
        const lastMessage = conversation.messages[conversation.messages.length - 1];
        const storedTimeOptions = { suppressTimestampFallback: Boolean(settings.ui?.rpClockEnabled) };
        const reconstructedHistory = reconstructHistoryAsPhoneFormat(historyBeforeLast, { charName: character.name, userName }, formatClockTime, storedTimeOptions);
        const wrappedUserMessage = reconstructHistoryAsPhoneFormat([lastMessage], { charName: character.name, userName }, formatClockTime, storedTimeOptions)[0].content;

        const messages = buildMessages({
            systemPromptText: substitutedSystemPromptText,
            history: reconstructedHistory,
            userMessage: wrappedUserMessage,
            historyMaxTokens: PHONE_THREAD_MAX_TOKENS,
        });

        const profileId = resolvePhoneProfileId(context, settings.connectionProfileId);
        // Model precedence (see resolveModelOverride): the user's explicit Settings-app model
        // (GLM 5 Thinking on a fresh install)
        // beats the live main-chat model, which beats the profile's stale snapshot. Kressa is
        // the exception: her dedicated assistant app runs on its OWN setting
        // (settings.kressaModel); an explicit blank follows the live main-chat model.
        const liveModel = context.getChatCompletionModel?.();
        const modelOverride = isKressa
            ? resolveModelOverride({ settingsModel: settings.kressaModel, liveModel, task: 'phone' })
            : resolveModelOverride({ settingsModel: settings.textingModelOverride, liveModel, task: 'phone' });
        const result = await sendMessageWithFallback({
            sendRequest: (id, msgs, model) => phoneSendRequest(context, id, msgs, DEFAULT_MAX_TOKENS, undefined, resolveTaskOverride('phone', model)),
            profileId,
            messages,
            model: modelOverride,
            fallbackModel: isKressa ? settings.kressaFallbackModel : settings.textingFallbackModel,
        });

        const replyText = extractResponseText(result);
        const parsed = parseReply(replyText);
        if (parsed.messages.length === 0) {
            throw new Error('The model did not return any usable content.');
        }
        const addedReplies = [];
        for (const messageText of parsed.messages) {
            const added = { role: 'assistant', content: messageText, timestamp: genTimestamp(), displayTime: resolveRpTime()?.time };
            appendMessage(settings, conversationId, added);
            addedReplies.push(added);
        }
        recordIncomingDmNotification(context, settings, conversationId, conversation, addedReplies);
        rerenderIfStillViewing(conversationId, conversation.messages);
        queueWeyPhoneSave(context);

        const exchangeCount = countExchangesSince(conversation.messages, conversation.lastMemoryMessageIndex ?? 0);
        if (exchangeCount >= (conversation.memoryThreshold ?? 100)) {
            // Fire-and-forget — must not delay this function's own finally cleanup below.
            generateMemory(conversationId, conversation, context, settings);
        }
    } catch (error) {
        console.error(`[${MODULE_NAME}] Generation failed:`, error);
        toastr.error(error.message, 'WeyPhone');
    } finally {
        generatingConversationIds.delete(conversationId);
        refreshVisibleScreen();
    }
}

// The arrow queues a user bubble locally and persists it immediately. It intentionally performs
// no API work, allowing a realistic burst of consecutive texts before a reply is requested.
function handleQueueMessage() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const input = document.getElementById('wp-input');
    const userMessage = input.value.trim();
    if (!userMessage || !currentConversationId) return;
    const conversationId = currentConversationId;
    if (generatingConversationIds.has(conversationId)) return;

    const conversation = getConversation(settings, conversationId);
    if (!conversation) return;

    input.value = '';
    const linkedToCurrentRoleplay = isConversationLinkedToChat(conversation, context.chatId);
    appendMessage(settings, conversationId, {
        role: 'user', content: userMessage, timestamp: genTimestamp(),
        // Store the scene clock at authorship time. This keeps several queued texts at the time
        // the user actually sent them even if the roleplay header advances before injection.
        displayTime: resolveRpTime()?.time,
        mainChatAnchor: linkedToCurrentRoleplay ? context.chat.length : undefined,
    });
    queueWeyPhoneSave(context);
    editingMessageIndex = -1;
    rerenderIfStillViewing(conversationId, conversation.messages);
    input.focus();
}

// Refresh sends the complete trailing user-message burst in one request. The prompt builder
// coalesces consecutive same-role turns for strict providers, while the local log keeps each
// bubble exactly as the user composed it.
async function handleRequestReply() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!currentConversationId) return;
    const conversationId = currentConversationId;
    if (generatingConversationIds.has(conversationId)) return;
    const conversation = getConversation(settings, conversationId);
    if (!conversation || conversation.messages.at(-1)?.role !== 'user') return;
    if (isConversationLinkedToChat(conversation, context.chatId)) {
        wpToast('info', 'Queued for the main roleplay. Send your next roleplay message when you want the character to answer.');
        return;
    }
    await generateReply(conversationId, conversation, context, settings);
}

async function handleRegenerate() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!currentConversationId) return;
    const conversationId = currentConversationId;
    if (generatingConversationIds.has(conversationId)) return;

    const conversation = getConversation(settings, conversationId);
    if (!conversation) return;
    if (isConversationLinkedToChat(conversation, context.chatId)) {
        wpToast('info', 'Linked replies are written by the main roleplay model and cannot be regenerated inside WeyPhone.');
        return;
    }

    const discarded = discardTrailingReply(settings, conversationId);
    // discardTrailingReply only trims a TRAILING ASSISTANT run — it deliberately returns false
    // and does nothing when the conversation already ends on a user message (nothing to trim),
    // which is exactly the shape a failed generation leaves behind (the user's message got
    // appended, but no reply ever did). That's still a real, retriable attempt, not a no-op: fall
    // through to generateReply as-is rather than bailing, since generateReply already treats
    // conversation.messages' last entry as "the message to reply to" and never appends anything
    // itself.
    const endsOnPendingUserMessage = conversation.messages.length > 0 &&
        conversation.messages[conversation.messages.length - 1].role === 'user';
    if (!discarded && !endsOnPendingUserMessage) return;
    editingMessageIndex = -1;
    rerenderIfStillViewing(conversationId, conversation.messages);

    await generateReply(conversationId, conversation, context, settings);
}

function toggleRegenerateMenu() {
    const menu = document.getElementById('wp-regenerate-menu');
    if (!menu) return;
    if (menu.hidden) {
        // Reflect the live prior-history state in the menu item label each time the menu opens
        // (the menu markup itself is rendered once per conversation entry, stateless).
        const item = menu.querySelector('[data-action="prior-history"]');
        if (item) {
            const context = SillyTavern.getContext();
            const settings = getSettings(context.extensionSettings);
            const conversation = getConversation(settings, currentConversationId);
            item.textContent = conversation?.hasHistory === false
                ? 'Prior History: Off (stranger)'
                : 'Prior History: On';
        }
    }
    menu.hidden = !menu.hidden;
}

function closeRegenerateMenu() {
    const menu = document.getElementById('wp-regenerate-menu');
    if (menu) menu.hidden = true;
}

function handleEnterSelectMode() {
    selectMode = true;
    selectedMessageIndices.clear();
    editingMessageIndex = -1;
    updateSelectModeUI();
}

function handleExitSelectMode() {
    selectMode = false;
    selectedMessageIndices.clear();
    updateSelectModeUI();
}

// Matches stock SillyTavern's own bulk-delete selection model exactly (see script.js's delegated
// `.mes` click handler under is_delete_mode): clicking a message is not an independent toggle —
// it clears any prior selection and selects that message plus everything after it, through the
// end of the conversation. There is no way to select an out-of-order/discontiguous set of
// messages, and no way to select anything before the clicked message; only a fresh anchor click
// (or Cancel) changes the selection.
function handleSelectFromIndex(index) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) return;
    selectedMessageIndices.clear();
    for (let i = index; i < conversation.messages.length; i++) {
        selectedMessageIndices.add(i);
    }
    updateSelectModeUI();
}

function handleBulkDeleteMessages() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!currentConversationId || selectedMessageIndices.size === 0) return;
    deleteMessages(settings, currentConversationId, selectedMessageIndices);
    queueWeyPhoneSave(context);
    selectMode = false;
    selectedMessageIndices.clear();
    updateSelectModeUI();
}

function handleAddMemory() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const textarea = document.getElementById('wp-memory-add-input');
    if (!textarea || !currentConversationId) return;
    const content = textarea.value.trim();
    if (!content) return;
    createMemory(settings, currentConversationId, content, { pinned: true, sourceRange: null });
    queueWeyPhoneSave(context);
    rerenderMemoryScreen();
}

function handleToggleMemoryPin(memoryId, pinned) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    setMemoryPinned(settings, currentConversationId, memoryId, pinned);
    queueWeyPhoneSave(context);
    rerenderMemoryScreen();
}

function handleConfirmMemoryEdit(memoryId) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const textarea = document.querySelector('.wp-memory-edit-textarea');
    if (!textarea) return;
    editMemory(settings, currentConversationId, memoryId, textarea.value);
    queueWeyPhoneSave(context);
    editingMemoryId = null;
    rerenderMemoryScreen();
}

async function handleGenerateMemoryNow() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!currentConversationId) return;
    const conversationId = currentConversationId;
    const conversation = getConversation(settings, conversationId);
    if (!conversation) return;
    await generateMemory(conversationId, conversation, context, settings, { silent: false });
}

async function handleRegenerateLastMemory() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!currentConversationId) return;
    const conversationId = currentConversationId;
    const conversation = getConversation(settings, conversationId);
    if (!conversation) return;
    const lastMemory = getLastGeneratedMemory(conversation);
    if (!lastMemory) {
        toastr.info('No auto-generated memory to regenerate yet.', 'WeyPhone');
        return;
    }
    const { from, to } = lastMemory.sourceRange;
    const forcedWindow = { start: from, end: to, messages: conversation.messages.slice(from, to) };
    await generateMemory(conversationId, conversation, context, settings, {
        silent: false,
        forcedWindow,
        replaceMemoryId: lastMemory.id,
    });
}

function handleDeleteMemory(memoryId) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    deleteMemory(settings, currentConversationId, memoryId);
    queueWeyPhoneSave(context);
    editingMemoryId = null;
    rerenderMemoryScreen();
}

/**
 * Maps a cast-directory display name (often "First Last") to an installed SillyTavern character
 * name (often just "First"): exact match first, then a unique first-name match. Returns null when
 * nothing resolves — the contact renders as "Not reachable".
 * @param {{characters: Array<{name: string}>}} context
 * @param {string} castName
 * @returns {string|null}
 */
function resolveInstalledCharacterName(context, castName) {
    return findInstalledCharacterName(context.characters, castName);
}

function getCombinedContactEntries(settings, refreshOptions = {}) {
    const context = SillyTavern.getContext();
    // preferredContactDisplayName collapses known name-mismatches between sources (e.g. the live
    // cast directory's "Baphrodel Puddyfoot" vs. her subbot/roster's "Bap") onto one canonical
    // display form BEFORE the exact-string dedup below runs — otherwise the same person shows up
    // as two separate contacts whenever the official directory and a community/registrar source
    // disagree on which name to use. Installed-card/subbot resolution stays correct either way
    // since that lookup is alias-aware (see findInstalledCharacterName/findLorebookCharacterEntry).
    const official = getCastEntries(settings, refreshOptions).map(entry => ({ ...entry, name: preferredContactDisplayName(entry.name) }));
    const seen = new Set(official.map(entry => entry.name.toLowerCase()));
    // Deliberately does NOT splice in contactLorebookState.registrarContacts here. That list is
    // every character parsed out of any imported /registrar/i-named book (see
    // lib/registrarLorebook.js) with no user choice involved — it still feeds social-app roster
    // sampling and roleplay-capture name matching elsewhere, which is fine (occasional flavor
    // characters, not a Contacts entry). But splicing it into the visible directory here made
    // Registrar characters permanently reappear in Contacts even after being removed via the
    // Community Contacts picker (deleteCommunityContacts only removes from communityContacts,
    // which never touched this always-on list) — the picker's whole point is that a Registrar
    // character becomes a contact only when the user explicitly adds them via
    // getCommunityContacts/addCommunityContacts below.
    // A community contact that came from a Registrar book (the in-app import adds these
    // automatically) shows its Registrar details (species, handle, summary, portrait) instead of
    // a blank "Community" card. profileText stays out: it's the full subbot, resolved live on send.
    const registrarByKey = new Map(contactLorebookState.registrarContacts.map(contact =>
        [`${contact.name.toLowerCase()}|${String(contact.lorebookName).toLowerCase()}`, contact]));
    const communityEntries = getCommunityContacts(settings).map(contact => {
        const entry = communityContactDirectoryEntry(contact);
        const registrar = registrarByKey.get(`${String(contact.name).toLowerCase()}|${String(contact.lorebookName).toLowerCase()}`);
        if (!registrar) return entry;
        const { profileText, ...details } = registrar;
        return { ...entry, ...details, community: true };
    }).map(entry => ({ ...entry, name: preferredContactDisplayName(entry.name) }));
    const directoryEntries = [...official, ...communityEntries.filter(entry => {
        const key = entry.name.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    })];
    return mergeInstalledContacts(
        directoryEntries,
        context.characters,
        context.getThumbnailUrl,
        castName => resolveInstalledCharacterName(context, castName),
    );
}

function resolveContactCapability(context, entry) {
    const installedName = resolveInstalledCharacterName(context, entry.name);
    if (installedName) {
        return { messageable: true, resolvedName: installedName, lorebookContact: false, lorebookName: '', sourceLabel: 'installed character card' };
    }

    const preferredBookName = entry.lorebookName || 'Weyland';
    const preferredBook = preferredBookName === 'Weyland'
        ? contactLorebookState.officialBook
        : (contactLorebookState.registrarBooks.get(preferredBookName) ?? contactLorebookState.communityBooks.get(preferredBookName));
    if (findLorebookCharacterEntry(preferredBook, entry.name)) {
        return {
            messageable: true,
            resolvedName: entry.name,
            lorebookContact: true,
            lorebookName: preferredBookName,
            sourceLabel: preferredBookName === 'Weyland' ? 'the Weyland lorebook' : `the ${preferredBookName} lorebook`,
        };
    }

    // A community profile may share an official-directory name. If the official book has no
    // subbot, a uniquely matching imported Registrar or user-picked community profile still
    // makes that person reachable.
    for (const [bookName, book] of [...contactLorebookState.registrarBooks, ...contactLorebookState.communityBooks]) {
        if (!findLorebookCharacterEntry(book, entry.name)) continue;
        return {
            messageable: true,
            resolvedName: entry.name,
            lorebookContact: true,
            lorebookName: bookName,
            sourceLabel: `the ${bookName} lorebook`,
        };
    }

    return { messageable: false, resolvedName: entry.name, lorebookContact: false, lorebookName: '', sourceLabel: '' };
}

function handleStartConversation(charName, { lorebookContact = false, lorebookName = '' } = {}) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = createConversation(settings, charName, {
        hasHistory: isKnownByDefault(settings, charName),
        lorebookContact,
        lorebookName,
    });
    queueWeyPhoneSave(context);
    currentConversationId = conversation.id;
    showScreen('conversation');
}

// The Kressa app tile: her dedicated conversation, reusing the whole texting engine (threads,
// memories, tethering) with her own warm, techy assistant identity (see the [data-app="kressa"]
// CSS). Tier-gated at the home grid; this is just the entry point.
function openKressaConversation() {
    const context = SillyTavern.getContext();
    if (!context.characters.some(c => c.name === 'Kressa')) {
        wpToast('error', 'Kressa isn\'t installed in this SillyTavern instance.');
        return;
    }
    const settings = getSettings(context.extensionSettings);
    const conversation = findOrCreateDedicatedAppConversation(settings, 'Kressa', 'kressa');
    // The Kressa app is an established assistant relationship, including for threads that existed
    // before the dedicated app. Preserve their messages while permanently removing stranger mode.
    for (const thread of Object.values(settings.conversations)) {
        if (thread.charName === 'Kressa' && thread.isDedicatedApp === 'kressa') thread.hasHistory = true;
    }
    queueWeyPhoneSave(context);
    currentConversationId = conversation.id;
    showScreen('conversation');
}

// Home tiles added by OTHER extensions.
// WeyPhone ships no knowledge of those apps. An extension pushes
//   { key, label, icon | iconFa, accent, open() }
// for a standalone overlay, or
//   { key, label, icon | iconFa, accent, mount(container, controls), unmount?(), back?() }
// for a real in-phone screen. `controls.close()` returns to WeyPhone Home. The latter keeps
// WeyPhone's status/navigation chrome and lets the phone own sizing on both desktop and mobile.
// onto window.weyPhoneExternalApps (create the array if it is missing, since load order between
// extensions is not fixed) and dispatches 'weyphone:apps-changed' on document. Keys that collide
// with a real app are ignored.
// An optional `store` object describes the tile's WeyStore page: { tagline, about, points[],
// cost: { kind: 'free' | 'message', label }, note, hero (full image URL), shelf }. Without it the
// app still gets a page, built from its label, icon and accent (lib/weystoreCatalog.js).
function externalApps() {
    const list = Array.isArray(window.weyPhoneExternalApps) ? window.weyPhoneExternalApps : [];
    return list.filter(app => app && typeof app.key === 'string' && app.key
        && (typeof app.open === 'function' || typeof app.mount === 'function')
        && typeof app.label === 'string' && !getApp(app.key));
}

function externalApp(key) {
    return externalApps().find(app => app.key === key) ?? null;
}

// The phone's back button inside a mounted extension app. An app with screens of its own can pass
// `back()` in its registration: return true when it stepped back inside itself, false (or nothing)
// to let the phone go home as before. Without it, back always went home, which closed the whole app
// from a screen three steps deep (Ellie's Foxfire Fortunes, 2026-11-16). Same idea as registrarApp.back().
function externalAppBack() {
    const app = externalApp(currentExternalAppKey);
    if (typeof app?.back !== 'function') return false;
    try { return app.back() === true; } catch (error) {
        console.warn(`[WeyPhone] ${app.label} back() failed:`, error);
        return false;
    }
}

/** Holding Back goes straight to an app's first screen, for the apps that offer it (Library does). True when it moved. */
function externalAppHome() {
    const app = currentView === 'external-app' ? externalApp(currentExternalAppKey) : null;
    if (typeof app?.home !== 'function') return false;
    try { return app.home() === true; } catch (error) {
        console.warn(`[WeyPhone] ${app.label} home() failed:`, error);
        return false;
    }
}

const BACK_HOLD_MS = 1000; // a full second, so a slow tap never jumps (Lucky, 2026-12-30)

/** Tap = back, hold = the app's first screen. Where there is nothing to jump to, a hold stays an ordinary tap. */
function wireBackButton(button, goBack) {
    let timer = null;
    let held = false;
    const cancel = () => { clearTimeout(timer); timer = null; };
    button.addEventListener('pointerdown', event => {
        cancel();
        held = false;
        if (event.button !== 0) return;
        timer = setTimeout(() => {
            held = externalAppHome();
            if (held) navigator.vibrate?.(12);
        }, BACK_HOLD_MS);
    });
    for (const name of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(name, cancel);
    button.addEventListener('contextmenu', event => event.preventDefault()); // a long press on Android asks for one
    button.addEventListener('click', event => {
        // detail 0 is a keyboard press, which never follows a hold.
        if (held && event.detail !== 0) { held = false; return; }
        goBack();
    });
}

// ---------------------------------------------------------------- WeyStore
//
// The store decides which apps have a home-screen tile. Removing one deletes nothing (see the
// header of lib/weystore.js), which is why every action here is instant and undoable instead of
// asking "are you sure?".

function weystoreModel(context = SillyTavern.getContext(), settings = getSettings(context.extensionSettings)) {
    const tier = getTier(context);
    return buildStoreModel({
        registry: APP_REGISTRY,
        externalApps: externalApps(),
        settings,
        labelFor: key => resolveAppLabel(settings, key),
        isLocked: app => !appVisibleForTier(app, tier),
    });
}

/** Redraws the store in place. `scrollTo` null keeps the current scroll position. */
function renderWeyStoreNow({ scrollTo = null, entering = false } = {}) {
    if (currentView !== 'weystore') return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const body = document.getElementById('wp-screen-body');
    const keep = body.scrollTop;
    const model = weystoreModel(context, settings);
    // The page that was open can vanish under us (its extension was disabled mid-session).
    if (weystoreView.detailKey && !model.byKey.has(weystoreView.detailKey)) weystoreView.detailKey = null;
    // Moving an app out can dissolve a two-item folder. Do not leave its now-missing editor open.
    if (weystoreView.folderId && !model.layout.folders[weystoreView.folderId]) weystoreView.folderId = null;
    // A folder name being typed survives the redraw (an install finishing, an extension tile
    // arriving), as long as that folder's editor is still the one open.
    const nameBox = body.querySelector('.wp-ws-folder-name');
    const draft = nameBox && document.activeElement === nameBox
        ? { folderId: weystoreView.folderId, value: nameBox.value, start: nameBox.selectionStart, end: nameBox.selectionEnd }
        : null;
    renderWeyStoreScreen(body, model, { ...weystoreView, news: weystoreNews, entering });
    body.scrollTop = scrollTo ?? keep;
    if (draft && draft.folderId === weystoreView.folderId) {
        const box = body.querySelector('.wp-ws-folder-name');
        if (box) {
            box.value = draft.value;
            box.focus({ preventScroll: true });
            try { box.setSelectionRange(draft.start, draft.end); } catch { /* not a text box any more; fine */ }
        }
    }
}

/**
 * Redraws My phone after the layout changed and slides every tile from where it was to where it
 * landed, so a move reads as the other apps making room instead of the grid blinking. (FLIP:
 * measure, redraw, then animate from the old spot.) Tiles are matched by app key or folder id.
 */
function renderWeyStoreArranged() {
    const body = document.getElementById('wp-screen-body');
    const selector = '.wp-ws-mini [data-ws-drop-key], .wp-ws-mini [data-ws-drag-folder], .wp-ws-folder-grid [data-ws-drop-key]';
    const idOf = el => (el.dataset.wsDragFolder ? `folder:${el.dataset.wsDragFolder}` : `app:${el.dataset.wsDropKey}`);
    const before = new Map([...body.querySelectorAll(selector)].map(el => [idOf(el), el.getBoundingClientRect()]));
    renderWeyStoreNow();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const el of body.querySelectorAll(selector)) {
        const from = before.get(idOf(el));
        if (!from || typeof el.animate !== 'function') continue;
        const to = el.getBoundingClientRect();
        const scale = screenScaleOf(body);
        const dx = (from.left - to.left) / scale;
        const dy = (from.top - to.top) / scale;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
            { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
    }
}

function showWeyStoreSnack(text, undo = null) {
    clearTimeout(weystoreSnackTimer);
    weystoreView.snack = { text, undo };
    weystoreSnackTimer = setTimeout(() => {
        weystoreView.snack = null;
        // Take the bar away without a redraw. A redraw rebuilds the whole screen, which wiped the
        // folder-name box mid-typing and would cut off a drag in progress.
        document.querySelector('#wp-screen-body .wp-ws-snack')?.remove();
    }, WEYSTORE_SNACK_MS);
}

/** Opens an app's store page from anywhere on the phone (the home screen's hold gesture). */
function openWeyStorePage(key) {
    weystoreView = { tab: 'browse', detailKey: key, folderId: null, busyKey: null, snack: null, entering: false };
    weystoreScroll.browse = 0;
    showScreen('weystore');
}

function openWeyStoreDetail(key) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const body = document.getElementById('wp-screen-body');
    // Only remember the offset when leaving a tab; hopping between app pages ("Goes well with")
    // must not overwrite it with the app page's own scroll position.
    if (!weystoreView.detailKey) weystoreScroll[weystoreView.tab] = body.scrollTop;
    weystoreView.detailKey = key;
    if (markAppSeen(settings, key)) queueWeyPhoneSave(context);
    renderWeyStoreNow({ scrollTo: 0, entering: true });
}

/** Back from an app page to the tab it was opened from, at the same scroll offset. */
function closeWeyStoreDetail() {
    weystoreView.detailKey = null;
    renderWeyStoreNow({ scrollTo: weystoreScroll[weystoreView.tab] ?? 0, entering: true });
}

/**
 * The one place an app is installed or uninstalled. Besides the tile, a few apps do work in the
 * background, and "off the phone" has to mean off:
 *  - Clock: alarms and timers stay silent while it is uninstalled (see clockInstalled()). On
 *    reinstall the real-time alarm schedule is rebuilt from now, so an alarm whose time passed
 *    while Clock was away does not go off the moment it returns.
 *  - Copycat: automatic rewrites stop (maybeAutoUnderstudy checks the same flag).
 *  - The four feeds: Sync skips their notifications; with all four gone the Sync button goes too.
 * @returns {boolean} whether anything changed
 */
function setWeyStoreInstalled(key, installed) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!setAppInstalled(settings, key, installed)) return false;
    if (key === 'clock') {
        alarmNextFire.clear();
        syncAlarmTick(settings);
        syncClockTick(settings);
    }
    queueWeyPhoneSave(context);
    return true;
}

function clockInstalled(settings) {
    return isAppInstalled(settings, 'clock');
}

/** "Open" in the store obeys the same two gates as a home tile: membership, then an open roleplay. */
function launchAppFromStore(key) {
    const context = SillyTavern.getContext();
    const app = weystoreModel(context).byKey.get(key);
    if (!app || !app.installed) return;
    if (app.locked) {
        showTierLockedNotice(key);
        return;
    }
    if (app.needsRoleplay && !isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId })) {
        wpToast('info', 'This app is only available when there\'s an active roleplay chat open.');
        return;
    }
    openHomeApp(key);
}

function moveWeyStoreHomeApp(draggedKey, target, mode) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const externalKeys = externalApps().map(app => app.key);
    const appKeys = [...APP_REGISTRY.map(app => app.key), ...externalKeys];
    const layoutBefore = JSON.stringify(settings.weystore?.layout ?? null);
    const changed = moveHomeApp(settings, {
        appKeys,
        externalKeys,
        draggedKey,
        targetKey: target.dataset.wsDropKey ?? '',
        targetFolderId: target.dataset.wsFolderId ?? '',
        mode,
    });
    if (!changed) return false;
    queueWeyPhoneSave(context);
    // A drop that landed in the wrong place is one tap to take back.
    showWeyStoreSnack('Home screen updated.', { layout: layoutBefore });
    renderWeyStoreArranged();
    return true;
}

function moveWeyStoreHomeFolder(draggedFolderId, target, mode) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const externalKeys = externalApps().map(app => app.key);
    const appKeys = [...APP_REGISTRY.map(app => app.key), ...externalKeys];
    const layoutBefore = JSON.stringify(settings.weystore?.layout ?? null);
    const changed = moveHomeFolder(settings, {
        appKeys,
        externalKeys,
        draggedFolderId,
        targetKey: target?.dataset.wsDropKey ?? '',
        targetFolderId: target?.dataset.wsFolderId ?? '',
        mode,
    });
    if (!changed) return false;
    queueWeyPhoneSave(context);
    // A drop that landed in the wrong place is one tap to take back.
    showWeyStoreSnack('Home screen updated.', { layout: layoutBefore });
    renderWeyStoreArranged();
    return true;
}

/** True when the player's membership cannot have this app, so the store must not add it.
 *  Covers registry apps and extension tiles; unknown keys are never blocked. */
function weystoreAddBlocked(key, context = SillyTavern.getContext()) {
    if (!key) return false;
    const def = APP_REGISTRY.find(app => app.key === key) || externalApps().find(app => app.key === key);
    return def ? !appVisibleForTier(def, getTier(context)) : false;
}

/** A loadout (or a loadout undo) can turn a membership app on in one stroke; turn it back off.
 *  The store's own buttons never offer the add in the first place (wp-ws-cta-membership). */
function enforceMembershipApps(context = SillyTavern.getContext()) {
    // Extension tiles that declare tierGated (Foxfire Fortunes) follow the same rule as registry apps. This
    // only runs right after a loadout is applied, so it stops a loadout adding a locked app; an app the player
    // already had when their membership lapsed is not removed (it shows locked on the home screen).
    for (const app of [...APP_REGISTRY, ...externalApps()]) {
        if (app.tierGated && !appVisibleForTier(app, getTier(context))) setWeyStoreInstalled(app.key, false);
    }
}

function handleWeyStoreAction(control) {
    const action = control.dataset.wsAction;
    const key = control.dataset.key;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const labelOf = appKey => weystoreModel(context, settings).byKey.get(appKey)?.label ?? 'App';
    const blockedFromAdd = appKey => {
        if (!weystoreAddBlocked(appKey, context)) return false;
        const def = APP_REGISTRY.find(app => app.key === appKey) || externalApp(appKey);
        showWeyStoreSnack(`${labelOf(appKey)} opens with a ${membershipName(def?.tierGated || 'any')} membership.`);
        return true;
    };

    if (action === 'tab') {
        const tab = control.dataset.tab === 'phone' ? 'phone' : 'browse';
        if (tab === weystoreView.tab) return;
        weystoreView.tab = tab;
        weystoreView.folderId = null;
        renderWeyStoreNow({ scrollTo: 0, entering: true });
        return;
    }
    if (action === 'detail') {
        openWeyStoreDetail(key);
        return;
    }
    if (action === 'back') {
        closeWeyStoreDetail();
        return;
    }
    if (action === 'help') {
        // The masthead's "?" stands in for the header's, which is hidden on the two tabs.
        document.getElementById('wp-help-button')?.click();
        return;
    }
    if (action === 'folder') {
        weystoreView.folderId = weystoreView.folderId === control.dataset.folderId ? null : control.dataset.folderId;
        renderWeyStoreNow();
        return;
    }
    if (action === 'close-folder') {
        // Done also keeps a name that was typed but never saved; losing it silently read as a bug.
        const typed = control.closest('.wp-ws-folder-editor')?.querySelector('.wp-ws-folder-name')?.value;
        if (typed !== undefined && control.dataset.folderId) {
            const externalKeys = externalApps().map(app => app.key);
            const appKeys = [...APP_REGISTRY.map(app => app.key), ...externalKeys];
            if (renameHomeFolder(settings, { appKeys, externalKeys, folderId: control.dataset.folderId, name: typed })) queueWeyPhoneSave(context);
        }
        weystoreView.folderId = null;
        renderWeyStoreNow();
        return;
    }
    if (action === 'new-folder') {
        const externalKeys = externalApps().map(app => app.key);
        const appKeys = [...APP_REGISTRY.map(app => app.key), ...externalKeys];
        const folderId = createHomeFolder(settings, { appKeys, externalKeys });
        if (folderId) {
            weystoreView.folderId = folderId;
            queueWeyPhoneSave(context);
            showWeyStoreSnack('New folder added. Drag apps into it.');
        } else {
            showWeyStoreSnack('Your home screen can hold up to four folders.');
        }
        renderWeyStoreNow();
        return;
    }
    if (action === 'remove-folder') {
        const externalKeys = externalApps().map(app => app.key);
        const appKeys = [...APP_REGISTRY.map(app => app.key), ...externalKeys];
        const folderId = control.dataset.folderId;
        if (removeEmptyHomeFolder(settings, { appKeys, externalKeys, folderId })) {
            if (weystoreView.folderId === folderId) weystoreView.folderId = null;
            queueWeyPhoneSave(context);
            showWeyStoreSnack('Empty folder removed.');
        } else {
            showWeyStoreSnack('Move every app out before removing this folder.');
        }
        renderWeyStoreNow();
        return;
    }
    if (action === 'rename-folder') {
        const name = control.closest('.wp-ws-folder-editor')?.querySelector('.wp-ws-folder-name')?.value;
        const externalKeys = externalApps().map(app => app.key);
        const appKeys = [...APP_REGISTRY.map(app => app.key), ...externalKeys];
        if (renameHomeFolder(settings, { appKeys, externalKeys, folderId: control.dataset.folderId, name })) {
            queueWeyPhoneSave(context);
            showWeyStoreSnack('Folder renamed.');
        }
        renderWeyStoreNow();
        return;
    }
    if (action === 'launch') {
        launchAppFromStore(key);
        return;
    }
    if (action === 'get') {
        if (weystoreView.busyKey || blockedFromAdd(key)) return;
        // The button fills for a beat before the app lands. It is short, it is the only "loading"
        // in the store, and it makes the tap feel like it did something.
        weystoreView.busyKey = key;
        renderWeyStoreNow();
        clearTimeout(weystoreInstallTimer);
        weystoreInstallTimer = setTimeout(() => {
            weystoreView.busyKey = null;
            if (setWeyStoreInstalled(key, true)) showWeyStoreSnack(`${labelOf(key)} is on your home screen.`);
            renderWeyStoreNow();
        }, WEYSTORE_INSTALL_MS);
        return;
    }
    if (action === 'remove') {
        if (setWeyStoreInstalled(key, false)) {
            showWeyStoreSnack(`${labelOf(key)} removed. Your data is kept.`, { keys: [key], installed: true });
        }
        renderWeyStoreNow();
        return;
    }
    if (action === 'toggle') {
        // My phone: tap to flip. Adding needs no undo (tap again); removing offers one anyway.
        const installing = !isAppInstalled(settings, key);
        if (installing && blockedFromAdd(key)) return;
        if (setWeyStoreInstalled(key, installing)) {
            if (installing) showWeyStoreSnack(`${labelOf(key)} added.`);
            else showWeyStoreSnack(`${labelOf(key)} removed. Your data is kept.`, { keys: [key], installed: true });
        }
        renderWeyStoreNow();
        return;
    }
    if (action === 'loadout') {
        // Undo restores the exact mix the player had, not just "everything on".
        const before = { ...(settings.weystore?.off ?? {}) };
        const builtIn = APP_REGISTRY.map(app => app.key);
        const external = externalApps().map(app => app.key);
        if (applyLoadout(settings, control.dataset.loadout, builtIn, external)) {
            // "The works"/"Just texting" would add a membership app the player cannot open;
            // the store's buttons never offer that add, so a loadout must not either.
            enforceMembershipApps(context);
            alarmNextFire.clear();
            syncAlarmTick(settings);
            syncClockTick(settings);
            queueWeyPhoneSave(context);
            const name = control.querySelector('.wp-ws-loadout-name')?.textContent ?? 'Loadout';
            showWeyStoreSnack(`${name} applied.`, { off: before });
        }
        renderWeyStoreNow();
        return;
    }
    if (action === 'undo') {
        const undo = weystoreView.snack?.undo;
        clearTimeout(weystoreSnackTimer);
        weystoreView.snack = null;
        if (typeof undo?.layout === 'string') {
            // Put the arrangement back exactly as it was before the drop (null = never arranged).
            const saved = JSON.parse(undo.layout);
            if (saved) settings.weystore.layout = saved;
            else delete settings.weystore.layout;
            queueWeyPhoneSave(context);
            renderWeyStoreArranged();
            return;
        }
        if (undo?.off) {
            settings.weystore.off = { ...undo.off };
            // Undo restores a mix from BEFORE the loadout, but a membership app the player
            // cannot open still must not come back on with it.
            enforceMembershipApps(context);
            alarmNextFire.clear();
            syncAlarmTick(settings);
            syncClockTick(settings);
            queueWeyPhoneSave(context);
        } else if (undo?.keys) {
            for (const undoKey of undo.keys) setWeyStoreInstalled(undoKey, undo.installed);
        }
        renderWeyStoreNow();
    }
}

// The Weybooru app tile: not an in-phone screen at all — it just launches the same standalone
// Weybooru Viewer overlay as the chat-bar picture-frame button, via the viewer's own registered
// `/weybooru` slash command. Reusing that command (rather than reaching into the viewer's private
// module state) keeps this working even if the viewer's internal implementation changes, and fails
// gracefully with a toast if that extension is missing or disabled.
const WEYBOORU_OVERLAY_ID = 'wbv-modal-overlay';
const WEYBOORU_CLOSE_BUTTON_ID = 'wbv-close-btn';

/** The viewer builds its overlay lazily on first open, so this is null until then. */
function weybooruOverlayElement() {
    return document.getElementById(WEYBOORU_OVERLAY_ID);
}

function isWeybooruViewerOpen() {
    const overlay = weybooruOverlayElement();
    return Boolean(overlay) && getComputedStyle(overlay).display !== 'none';
}

async function openWeybooruViewer() {
    // Tapping the tile again while the viewer is up closes it. Click the viewer's OWN close
    // button rather than just hiding the element: closeOverlay() also cancels in-flight
    // searches, stops the slideshow timer, and resets its tag-review UI (see
    // weybooru-viewer/index.js). Hiding the node would leave all of that running.
    if (isWeybooruViewerOpen()) {
        document.getElementById(WEYBOORU_CLOSE_BUTTON_ID)?.click();
        return;
    }

    const context = SillyTavern.getContext();
    try {
        await context.executeSlashCommandsWithOptions('/weybooru');
    } catch (error) {
        console.warn('[WeyPhone] Could not open the Weybooru Viewer:', error);
        wpToast('error', 'Weybooru Viewer isn\'t available — make sure that extension is installed and enabled.');
    }
    // NOTE: the viewer stacks above the phone via a CSS rule in style.css, NOT from here. Setting
    // the z-index in JS after this await does not work: the viewer's slash command fires
    // openOverlay() without awaiting it, and openOverlay in turn awaits a fetch of its own
    // template before appending the overlay — so on a first open the element does not exist yet
    // and any lookup here returns null. (It appeared to work only on a second open, once the
    // element was already built.)
}

// "Start New Thread" — creates a fresh conversation with the SAME character (and, if the current
// thread happens to be isDedicatedApp-tagged, the same tag — so it stays hidden from the general
// Messages list, matching its sibling threads) as the one currently open,
// WITHOUT touching the existing thread's messages at all (createConversation always makes a
// brand-new record; nothing here deletes or modifies the current conversation).
function handleStartNewThread() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) return;
    const options = {
        ...(conversation.isDedicatedApp ? { isDedicatedApp: conversation.isDedicatedApp } : {}),
        ...(conversation.lorebookContact ? { lorebookContact: true } : {}),
        ...(conversation.lorebookName ? { lorebookName: conversation.lorebookName } : {}),
        participants: conversation.participants,
        displayName: conversation.displayName,
    };
    const newConversation = createConversation(settings, conversation.charName, options);
    if (conversation.participantBooks) newConversation.participantBooks = { ...conversation.participantBooks };
    queueWeyPhoneSave(context);
    currentConversationId = newConversation.id;
    showScreen('conversation');
}

// "Switch Threads" — navigates to a filtered thread list (via the SAME renderMessagesScreen used
// by the Messages screen, just fed a differently-filtered summaries array) for whichever character
// the currently open conversation belongs to. Purely charName-based — works identically for
// every character, no isDedicatedApp branching here at all.
function handleSwitchThreads() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) return;
    currentThreadsFilter = conversation.charName;
    currentThreadsAppKey = conversation.isDedicatedApp ?? null;
    showScreen('threads');
}

function handleDeleteConversation(id) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    // Capture whether the conversation being deleted was itself isDedicatedApp-tagged BEFORE
    // deleting it — needed below to pick a sensible fallback screen if this was this character's
    // very last thread, since deleteConversation removes the record this info lives on.
    const deletedConversation = getConversation(settings, id);
    const wasDedicatedApp = !!deletedConversation?.isDedicatedApp;
    deleteConversation(settings, id);
    queueWeyPhoneSave(context);
    if (currentConversationId === id) {
        currentConversationId = null;
    }
    if (currentView === 'threads') {
        const remaining = getThreadsFor(settings, currentThreadsFilter ?? '');
        if (remaining.length === 0) {
            showScreen(wasDedicatedApp ? 'home' : 'messages');
        } else {
            showScreen('threads');
        }
        return;
    }
    showScreen('messages');
}

function handleConfirmEdit(bubbleEl) {
    const index = Number(bubbleEl.dataset.index);
    const textarea = bubbleEl.querySelector('.wp-message-edit-textarea');
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    editMessage(settings, currentConversationId, index, textarea.value);
    queueWeyPhoneSave(context);
    editingMessageIndex = -1;
    rerenderConversationMessages();
}

function handleChangeMessageTime(index) {
    if (currentView !== 'conversation' || selectMode || editingMessageIndex >= 0) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    const message = conversation?.messages[index];
    if (!message) return;
    const saveAndRender = () => {
        // Saving a date/time never changes lastActive or the original send timestamp.
        queueWeyPhoneSave(context);
        const messagesEl = document.getElementById('wp-messages');
        const scrollTop = messagesEl?.scrollTop;
        rerenderConversationMessages();
        if (messagesEl) messagesEl.scrollTop = scrollTop;
    };
    showMessageTimeEditor(document.getElementById('wp-panel'), message, saveAndRender, {
        suppressTimestampFallback: Boolean(settings.ui?.rpClockEnabled),
        onDelete: () => {
            // The conversation may receive new replies while the editor is open. Delete only
            // the selected object, rather than a stale index or its surrounding timestamp group.
            const currentIndex = conversation.messages.indexOf(message);
            if (currentIndex < 0) return;
            deleteMessage(settings, conversation.id, currentIndex);
            saveAndRender();
        },
    });
}

function handleDeleteMessage(bubbleEl) {
    const index = Number(bubbleEl.dataset.index);
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    deleteMessage(settings, currentConversationId, index);
    queueWeyPhoneSave(context);
    editingMessageIndex = -1;
    rerenderConversationMessages();
}

function currentPawXaiSource(context) {
    return findPawXaiSceneContext(context.chat, context.name2 || 'Character');
}

function renderPawXaiScreenNow() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    settings.pawxai = normalizePawXaiSettings(settings.pawxai);
    renderPawXaiScreen(document.getElementById('wp-screen-body'), {
        settings: settings.pawxai,
        activeTab: currentPawXaiTab,
        selectedSavedCharacter: currentPawXaiSavedCharacter,
        source: currentPawXaiSource(context),
        generating: pawxaiGenerating,
        currentLiveModel: context.getChatCompletionModel?.() ?? '',
        formatRelativeTime,
        generationAllowance: currentGenerationAllowance(context, settings),
        formatCooldown: formatGenerationCooldown,
    });
}

async function copyPawXaiText(text) {
    const copied = await copyTextToClipboard(text);
    wpToast(copied ? 'success' : 'error', copied ? 'Prompt copied.' : 'Could not copy this prompt.', 'PawXai');
}

async function runPawXaiGeneration() {
    if (pawxaiGenerating) return;
    if (phoneState.airplane) {
        wpToast('warning', 'Turn off airplane mode before generating.', 'PawXai');
        return;
    }
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    // PawXai owns its in-app allowance display; the shared header counter belongs to Chronicle.
    // Keep this explicit so a copied app-local variable cannot crash before the generation try.
    updateHeaderGenerationCounter(context, settings, false);
    settings.pawxai = normalizePawXaiSettings(settings.pawxai);
    let allowance = currentGenerationAllowance(context, settings);
    if (!allowance.allowed) {
        showGenerationCooldown(allowance);
        return;
    }
    const source = currentPawXaiSource(context);
    if (!source) {
        wpToast('info', 'Open a roleplay chat with a character message first.', 'PawXai');
        return;
    }

    const character = context.characters.find(candidate => candidate.name === source.characterName)
        ?? context.characters.find(candidate => candidate.name === context.name2);
    // Narrator cards (Weybot, Mirror Weyland) aren't people in the scene: their card is system
    // instructions, not an appearance, so sending it as "character card visual context" only feeds
    // the prompt writer noise. The scene's real characters come through the message text itself.
    const isNarratorCard = /^(?:Weybot|Mirror Weyland)$/.test(character?.name ?? source.characterName ?? '');
    const buildMessagesFor = requestSource => buildPawXaiMessages({
        source: requestSource,
        characterDescription: isNarratorCard ? '' : (character?.description ?? ''),
        settings: settings.pawxai,
    });
    const profileId = resolvePhoneProfileId(context, settings.connectionProfileId);
    const model = resolveModelOverride({
        settingsModel: settings.pawxai.modelOverride,
        liveModel: context.getChatCompletionModel?.() ?? '',
        task: 'pawxai',
    });

    pawxaiGenerating = true;
    if (currentView === 'pawxai') renderPawXaiScreenNow();
    try {
        allowance = currentGenerationAllowance(context, settings);
        if (!allowance.allowed) {
            showGenerationCooldown(allowance);
            return;
        }
        const requestPrompts = async (requestModel, messages) => {
            const response = await sendMessage({
                sendRequest: (id, requestMessages) => phoneSendRequest(context, 
                    id,
                    requestMessages,
                    DEFAULT_PAWXAI_MAX_TOKENS,
                    undefined,
                    resolveTaskOverride('pawxai', requestModel),
                ),
                profileId,
                messages,
                model: requestModel,
            });
            const parsed = parsePawXaiResponse(extractResponseText(response), settings.pawxai.promptCount);
            if (!parsed.length) throw new Error('The model did not return any usable prompts.');
            return parsed;
        };
        // Retry ladder. Gemini answers a request it refuses with an EMPTY response, which the
        // backend reports as a 503 "provider returned an empty response" - and measured on real
        // chats, what it refuses is usually the RECENT SCENE CONTEXT, not the target message: a
        // Yue-Lin medical-emergency scene failed three times with context and succeeded (8 prompts)
        // with the target message alone. So: (1) full request, (2) same model, target message only
        // - the prompts are made from the target anyway, the context only disambiguates - then
        // (3) PawXai's own fallback model, a setting that existed but was never read before.
        // Unusable output (no <PROMPT> blocks) counts as a failure too, not just request errors.
        const targetOnlySource = { ...source, omitContext: true };
        const fallback = String(settings.pawxai.fallbackModel ?? '').trim();
        const attempts = [
            { label: 'full context', model, messages: buildMessagesFor(source) },
            { label: 'target message only', model, messages: buildMessagesFor(targetOnlySource) },
            ...(fallback && fallback !== model
                ? [{ label: `fallback ${fallback}`, model: fallback, messages: buildMessagesFor(targetOnlySource) }]
                : []),
        ];
        let prompts;
        let lastError;
        for (const attempt of attempts) {
            try {
                prompts = await requestPrompts(attempt.model, attempt.messages);
                if (attempt !== attempts[0]) pushLogLine(`PawXai succeeded on retry (${attempt.label})`);
                break;
            } catch (error) {
                lastError = error;
                pushLogLine(`PawXai attempt failed (${attempt.label}): ${error.message}`);
            }
        }
        if (!prompts) throw lastError;
        recordGenerationRequest(settings);
        settings.pawxai.lastRun = {
            characterName: source.characterName,
            sourceExcerpt: source.message.slice(0, 280),
            prompts,
            generatedAt: Date.now(),
        };
        queueWeyPhoneSave(context);
        pushLogLine(`PawXai generated ${prompts.length} prompt${prompts.length === 1 ? '' : 's'} for ${source.characterName}`);
        wpToast('success', `${prompts.length} prompt${prompts.length === 1 ? '' : 's'} ready.`, 'PawXai');
    } catch (error) {
        console.error('[WeyPhone] PawXai generation failed', error);
        wpToast('error', error.message || 'Could not generate prompts.', 'PawXai');
    } finally {
        pawxaiGenerating = false;
        if (currentView === 'pawxai') renderPawXaiScreenNow();
    }
}

// ---------------------------------------------------------------- Understudy
//
// Hands the last character reply to a second model and asks it to perform the character
// better than the first one did. See lib/understudy.js for the header/footer protection and
// span-splicing rules — everything safety-critical lives there and is unit tested.

const DEFAULT_UNDERSTUDY_MAX_TOKENS = 8000;

/** Index of the last non-system character message in the current chat, or -1. */
function findUnderstudyTargetIndex(context) {
    const chat = context.chat ?? [];
    for (let i = chat.length - 1; i >= 0; i--) {
        const message = chat[i];
        if (!message || message.is_user || message.is_system) continue;
        if (!String(message.mes ?? '').trim()) continue;
        return i;
    }
    return -1;
}

/**
 * The full character profile, same material the main model gets. `personality` on a Weyland
 * card is a {{getvar}} shortcode that resolves to the big CharLD block, so it must be
 * substituted rather than read raw — unresolved, it is literally the string "{{getvar::...}}".
 */
// Shared post-history boilerplate, by the variable that holds it. Almost every card's
// post_history_instructions is `{{getvar::postrav}}` followed by a few lines of genuinely
// character-specific instruction; postrav itself is ~2.1k chars of client protocol that tells
// the model to run the WEYLAND RESPONSE ANALYSIS PROCEDURE from the main system prompt.
//
// Copycat does not send that procedure, so forwarding the reference actively harms the rewrite:
// a model was observed reasoning "the standing rules say the six-section analysis runs first...
// but I don't see the six-section analysis procedure defined at the top of the system prompt",
// and spending its attention on a contradiction instead of the prose. Only the per-character
// remainder is useful here, so the shared block is removed and the remainder kept.
const SHARED_POST_HISTORY_VARS = ['postrav'];

/**
 * A character's OWN post-history instructions, with shared boilerplate removed.
 *
 * The macro is stripped from the raw text before substitution, so the shared block is never
 * resolved at all; the fallback pass also subtracts it by value, for a card that pasted the
 * boilerplate inline instead of referencing it.
 *
 * @param {object} character SillyTavern character record
 * @param {(value: string) => string} substitute macro resolver
 * @returns {string} the character-specific remainder, or ''
 */
function resolveCharacterPostHistory(character, substitute) {
    const raw = String(character.data?.post_history_instructions ?? character.post_history_instructions ?? '');
    if (!raw.trim()) return '';

    let trimmed = raw;
    for (const name of SHARED_POST_HISTORY_VARS) {
        trimmed = trimmed.replace(new RegExp(`\\{\\{\\s*getvar\\s*::\\s*${name}\\s*\\}\\}`, 'gi'), '');
    }

    let resolved = substitute(trimmed);
    for (const name of SHARED_POST_HISTORY_VARS) {
        const shared = substitute(`{{getvar::${name}}}`);
        // An unresolved macro comes back as its own source text, which is not boilerplate.
        if (!shared || shared.startsWith('{{') || shared.length < 200) continue;
        if (resolved.includes(shared)) resolved = resolved.split(shared).join('\n').trim();
    }
    return resolved.trim();
}

/**
 * The chat's thoughts on/off instruction (the ThoughtSet local var that quick-reply-ext's XXX()
 * sets per character). It normally reaches the model inside postrav, which Copycat strips, so it
 * is read out on its own and handed to the rewrite. '' when unset, so the rewrite falls back to
 * the generic rule rather than being told something false.
 */
function resolveUnderstudyThoughtsSetting(context) {
    try {
        const text = String(context.substituteParams?.('{{getvar::ThoughtSet}}') ?? '').trim();
        return text.startsWith('{{') ? '' : text;
    } catch {
        return '';
    }
}

function resolveUnderstudyProfile(context, characterName) {
    const character = context.characters?.find(candidate => candidate.name === characterName)
        ?? context.characters?.find(candidate => candidate.name === context.name2);
    if (!character) return '';
    const substitute = (value) => {
        const text = String(value ?? '').trim();
        if (!text) return '';
        try { return String(context.substituteParams?.(text) ?? text).trim(); } catch { return text; }
    };
    // Post-history instructions are where Weyland cards keep the behavioural rules that bind
    // hardest: Yue-Lin's govern when Cantonese appears, that screen text must be SHOWN on its
    // own line rather than described, and which words are banned about her body. The main model
    // receives them after the chat history; a rewrite that never sees them will break rules the
    // original was obeying. Only the character's OWN lines travel, never the shared boilerplate
    // (see SHARED_POST_HISTORY_VARS). depth_prompt is the same kind of material and is included
    // on the same grounds.
    const postHistory = resolveCharacterPostHistory(character, substitute);
    const depthPrompt = substitute(character.data?.extensions?.depth_prompt?.prompt ?? '');
    const standingRules = [postHistory, depthPrompt].filter(Boolean).join('\n\n');

    return [
        substitute(character.description),
        substitute(character.personality),
        substitute(character.scenario),
        standingRules
            ? `STANDING RULES FOR THIS CHARACTER — these bind the rewrite exactly as they bound the original:\n\n${standingRules}`
            : '',
    ]
        .filter(Boolean)
        .join('\n\n');
}

/**
 * Resolves the Weyland narrator persona text for a rewrite.
 *
 * The narrator personas live as GLOBAL variables (Default / Lucky / Lauren / Salem) written by
 * the NewEntries quick reply, and the chat's active choice lives in the LOCAL var LocalNarrator
 * (which holds the persona TEXT, not a name — that is why 'chat' reads the var rather than
 * looking a name up). Everything is read live through substituteParams, so WeyPhone never keeps
 * its own copy of prompt text that Lucky edits elsewhere.
 *
 * Returns '' whenever the var is missing or empty — a user without the Weyland quick replies
 * loaded simply gets no modifier rather than an error.
 *
 * @param {object} context SillyTavern context
 * @param {string} choice settings.understudy.narrator
 * @returns {string} the persona text, or ''
 */
function resolveUnderstudyNarrator(context, choice) {
    const pick = String(choice || 'off');
    if (pick === 'off') return '';
    const read = (macro) => {
        try {
            const value = String(context.substituteParams?.(macro) ?? '').trim();
            // An unresolved macro comes back as its own source text; that is not a narrator.
            return value.startsWith('{{') ? '' : value;
        } catch { return ''; }
    };
    if (pick === 'chat') return read('{{getvar::LocalNarrator}}') || read('{{getglobalvar::Narrator}}');
    if (!UNDERSTUDY_NARRATORS.some(narrator => narrator.key === pick)) return '';
    return read(`{{getglobalvar::${pick}}}`);
}

/**
 * Collects Weyland's live conditional prompt modifiers for a rewrite.
 *
 * All of them are global variables written by the Weyland quick replies and left EMPTY when the
 * matching toggle is off, so this reads whatever is actually in force right now rather than
 * WeyPhone keeping its own copy of any prompt text. An install without the Weyland quick
 * replies resolves everything to '' and simply sends no modifiers.
 *
 * @param {object} context SillyTavern context
 * @param {object} config settings.understudy
 * @param {{header: string, footer: string}} target the message being performed
 * @returns {string} the assembled block, or ''
 */
function resolveUnderstudyStageDirections(context, config, target) {
    const read = (name) => {
        try {
            const value = String(context.substituteParams?.(`{{getglobalvar::${name}}}`) ?? '').trim();
            // An unresolved macro comes back as its own source text, which is not a modifier.
            return value.startsWith('{{') ? '' : value;
        } catch { return ''; }
    };

    // Structural modifiers are never optional — a rewrite in the wrong language or the wrong
    // POV is unusable no matter how well it is written.
    const names = [...UNDERSTUDY_STRUCTURAL_VARS];
    if (config.sendModes) names.push(...understudyDetectModes(target?.header, target?.footer));

    return [understudyBuildStageDirections(names.map(read)), copycatOptionalDirections(context, config, ravs.get('Beta Prompt'))].filter(Boolean).join('\n\n');
}

/**
 * Identity of one specific reading of one specific message.
 *
 * Any state derived from a message (the pinned source body, the draft, the note) is only valid
 * while this string is unchanged. Chat id catches switching chats, index catches a different
 * message, swipe id catches the same message being swiped or regenerated underneath us.
 *
 * @param {object} context SillyTavern context
 * @param {number} index chat index
 * @returns {string} the token, or '' when there is no such message
 */
function understudyIdentity(context, index) {
    const message = context.chat?.[index];
    if (!message) return '';
    const swipeId = Number.isInteger(message.swipe_id) ? message.swipe_id : 0;
    // The slot, plus a fingerprint of what is IN it. Chat/index/swipe alone miss an in-place
    // edit: editing a message leaves all three unchanged while replacing the text the pinned
    // source body and the draft were derived from.
    const pick = understudyPickedReading(message);
    const source = understudyReadings(message)[pick] ?? message.mes;
    return `${understudySlot(context, index, swipeId)}@${pick}#${understudyHash(source)}`;
}

/** The slot half of an identity: which message, ignoring its content. */
function understudySlot(context, index, swipeId) {
    return `${context.chatId ?? ''}|${index}|${swipeId}`;
}

/**
 * Cheap non-cryptographic fingerprint (FNV-1a). Only ever compared against another fingerprint
 * of the same kind, so collision resistance beyond "different text differs" is not needed, and
 * a full hash over a long message on every render would not be free.
 * @param {string} text
 * @returns {string}
 */
function understudyHash(text) {
    const value = String(text ?? '');
    let hash = 0x811c9dc5;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(36);
}

// The chat index Copycat last rendered against. Everything per-message - the reading picker,
// the draft, the director's note - belongs to THAT message and is meaningless once the scene
// has moved on.
let understudyRenderedIndex = -1;

/**
 * Drops per-message working state when the live target is no longer the message that state was
 * built for.
 *
 * Without this the reading picker stayed pinned to, say, the 5th reroll of the previous reply,
 * so a freshly generated message was presented as one more reading of the message the user had
 * already answered - and the real new reply stayed invisible until they happened to step the
 * picker onto it. Settings (scope, narrator, models) are untouched; only the work is cleared.
 *
 * @param {object} context SillyTavern context
 * @returns {boolean} whether anything was cleared
 */
function syncUnderstudyToLiveTarget(context) {
    const index = findUnderstudyTargetIndex(context);
    if (index === understudyRenderedIndex) return false;
    understudyRenderedIndex = index;
    clearUnderstudyWorkingState();
    return true;
}

/**
 * Drops everything tied to one message: the pinned source, the draft, the reading
 * choice. Settings (scope, narrator, models, automation) are untouched, since those are the
 * user's standing preferences rather than work in progress. The reusable Catnip Note also stays.
 */
function clearUnderstudyWorkingState() {
    understudySourceSwipe = null;
    understudySourceBody = '';
    understudyTargetIndex = -1;
    understudyTargetKey = '';
    understudyDraft = '';
    understudyDraftModel = '';
    understudyTake = 0;
    understudyShowOriginal = false;
    understudyApplied = false;
    understudyError = '';
}

/**
 * The Refresh button: re-point Copycat at whatever the newest character reply is now, and throw
 * away anything left over from a previous one.
 *
 * Distinct from the automatic sync in one way that matters - it clears unconditionally. The
 * automatic path only acts when the target index actually moved, which is right for a passive
 * guard but wrong for a button: someone pressing Refresh is telling us the state on screen is
 * wrong, and "the index looks the same to me" is not a useful answer to that.
 */
function refreshUnderstudyTarget() {
    if (understudyGenerating) {
        wpToast('info', 'Copycat is mid-rewrite. Let it finish first.', 'Copycat');
        return;
    }
    const context = SillyTavern.getContext();
    understudyRenderedIndex = findUnderstudyTargetIndex(context);
    clearUnderstudyWorkingState();
    understudySection = 'stage';
    renderUnderstudyScreenNow();
    wpToast('success', understudyRenderedIndex === -1
        ? 'No character reply in this chat yet.'
        : 'Copycat is now on the latest reply.', 'Copycat');
}

/**
 * The N messages before the target, oldest first, for scene context.
 *
 * Hidden messages (ST's eye icon / /hide set `is_system`) are skipped, exactly as ST's own prompt
 * builder skips them, and they do not use up the count either: ST's "messages in context" counts
 * visible messages only. Without this a rewrite saw a reply the player had hidden on purpose and
 * apologised for it (Discord report, 2026-11-12: hidden ice-spell list leaked into a wind-spell rewrite).
 */
function collectUnderstudyContext(context, targetIndex, count) {
    const chat = context.chat ?? [];
    const wanted = Math.max(0, Number(count) || 0);
    const picked = [];
    for (let i = targetIndex - 1; i >= 0 && picked.length < wanted; i--) {
        const message = chat[i];
        if (!message || message.is_system || !String(message.mes ?? '').trim()) continue;
        picked.push({
            name: message.is_user ? (context.name1 || 'User') : (message.name || context.name2 || 'Character'),
            text: String(message.mes).trim(),
        });
    }
    return picked.reverse();
}

/** Everything the screen needs about the message being rewritten. */
function currentUnderstudyTarget(context, settings) {
    const index = findUnderstudyTargetIndex(context);
    if (index === -1) return null;
    const message = context.chat[index];
    const readings = understudyReadings(message);
    const pick = understudyPickedReading(message);
    const parts = understudySplitMessage(readings[pick] ?? message.mes);
    // The scope that will really run: a saved thought scope falls back on a thoughts-off character.
    const thoughtsMode = understudyThoughtsModeOf(resolveUnderstudyThoughtsSetting(context));
    const scope = UNDERSTUDY_SCOPES[effectiveUnderstudyScope(settings.understudy?.scope, thoughtsMode)];
    const spans = scope.spanKind ? understudyExtractSpans(parts.body, scope.spanKind) : [];
    return {
        index,
        characterName: message.name || context.name2 || 'Character',
        header: parts.header,
        body: parts.body.trim(),
        footer: parts.footer,
        spanCount: spans.length,
        thoughtsMode,
        readingIndex: pick,
        readingCount: readings.length,
        // Labelled in the picker so a take is distinguishable from the model's own reading.
        readingIsTake: Boolean(message.swipe_info?.[pick]?.extra?.weyland_understudy
            ?? (pick === message.swipe_id && message.extra?.weyland_understudy)),
    };
}

/** Every stored reading of a message, oldest first. A never-swiped message has exactly one. */
function understudyReadings(message) {
    return Array.isArray(message?.swipes) && message.swipes.length
        ? message.swipes
        : [String(message?.mes ?? '')];
}

/** The reading the next take performs from: the explicit pick, else whatever the chat shows. */
function understudyPickedReading(message) {
    const readings = understudyReadings(message);
    const shown = Number.isInteger(message?.swipe_id) ? message.swipe_id : 0;
    const pick = understudySourceSwipe === null ? shown : understudySourceSwipe;
    return Math.max(0, Math.min(readings.length - 1, pick));
}

/**
 * Advances the in-world status line while a take is being performed.
 *
 * Deliberately swaps only the status line's text node rather than re-rendering the screen.
 * A full render rebuilds the container's innerHTML, which made the whole app visibly flash
 * every tick and restarted the stage-light sweep animation from zero each time. The full
 * render is kept only as a fallback for the case where the stage element isn't on screen
 * (a view change raced the timer), and that path re-checks the view before drawing.
 */
function startUnderstudyStatusTicker() {
    stopUnderstudyStatusTicker();
    understudyStatusIndex = Math.floor(Math.random() * UNDERSTUDY_STATUS_LINES.length);
    understudyStatusTimer = setInterval(() => {
        understudyStatusIndex++;
        if (currentView !== 'understudy' || !understudyGenerating) return;
        const line = UNDERSTUDY_STATUS_LINES[understudyStatusIndex % UNDERSTUDY_STATUS_LINES.length];
        const node = document.querySelector('.wp-understudy-stage-text');
        if (node) node.textContent = line;
        else renderUnderstudyScreenNow();
    }, 2600);
}

function stopUnderstudyStatusTicker() {
    if (understudyStatusTimer !== null) {
        clearInterval(understudyStatusTimer);
        understudyStatusTimer = null;
    }
}

/** A new target message means a new source: drop the old rewrite and reset the counter. */
function resetUnderstudyForNewTarget(key, index, sourceBody) {
    // Claim the index for the live-target sync as well, so a message event arriving while this
    // rewrite is in flight cannot decide the scene moved and wipe the work underneath it.
    understudyRenderedIndex = index;
    if (key && key === understudyTargetKey) return;
    understudyTargetKey = key;
    understudyTargetIndex = index;
    understudySourceBody = sourceBody ?? '';
    understudyTake = 0;
    understudySection = 'stage';
    understudyDraft = '';
    understudyError = '';
    understudyApplied = false;
    understudyShowOriginal = false;
    understudyDraftModel = '';
}

function renderUnderstudyScreenNow() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    // Before anything is drawn: if the scene moved on, the old work goes with it.
    if (!understudyGenerating) syncUnderstudyToLiveTarget(context);
    const target = currentUnderstudyTarget(context, settings);
    renderUnderstudyScreen(document.getElementById('wp-screen-body'), {
        target,
        draft: understudyDraft,
        generating: understudyGenerating,
        error: understudyError,
        settings: settings.understudy,
        applied: understudyApplied,
        take: understudyTake,
        showOriginal: understudyShowOriginal,
        statusIndex: understudyStatusIndex,
        feedback: understudyFeedback,
        section: understudySection,
        tutorialStep: understudyTutorialStep,
        // The Instincts tab hides the thought scopes for thoughts-off characters, so it needs the
        // mode even when there's no reply to rewrite yet.
        thoughtsMode: target?.thoughtsMode ?? understudyThoughtsModeOf(resolveUnderstudyThoughtsSetting(context)),
    });
}

/**
 * @param {{ auto?: boolean }} [options] auto = started by automatic mode, which owns its own pop-ups
 *   and honours the "Pop-up notifications" switch; a manual run is watched in the app itself.
 * @returns {Promise<'ok'|'cancelled'|'failed'|'discarded'|undefined>} undefined = never started
 */
async function runUnderstudyRewrite({ auto = false } = {}) {
    if (understudyGenerating) return;
    if (phoneState.airplane) {
        wpToast('warning', 'Turn off airplane mode before rewriting.', 'Copycat');
        return;
    }
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const config = settings.understudy;
    const target = currentUnderstudyTarget(context, settings);
    if (!target) {
        wpToast('info', 'No character reply to rewrite yet.', 'Copycat');
        return;
    }

    // Everything below belongs to this exact reading; if it is gone by the time the request
    // comes back, the result is discarded rather than written into whatever replaced it.
    const targetKey = understudyIdentity(context, target.index);
    // Every take performs the same original reading, not the previous take.
    const sourceBody = (targetKey === understudyTargetKey && understudySourceBody)
        ? understudySourceBody
        : target.body;
    // Same thoughts-mode fallback as the screen, so what runs is what the screen showed.
    const thoughtsSetting = resolveUnderstudyThoughtsSetting(context);
    const scopeKey = effectiveUnderstudyScope(config.scope, understudyThoughtsModeOf(thoughtsSetting));
    const scope = UNDERSTUDY_SCOPES[scopeKey];
    const spans = scope.spanKind ? understudyExtractSpans(sourceBody, scope.spanKind) : [];
    if (scope.spanKind && !spans.length) {
        wpToast('info', 'Nothing matching that scope in this reply.', 'Copycat');
        return;
    }

    const messages = buildUnderstudyMessages({
        scope: scopeKey,
        characterName: target.characterName,
        characterProfile: resolveUnderstudyProfile(context, target.characterName),
        recentMessages: collectUnderstudyContext(context, target.index, config.contextMessages),
        body: sourceBody,
        spans,
        userName: context.name1 || 'the user',
        // Facts only. The header TEXT still never leaves the app; this is so the rewriter knows
        // where and when the scene is rather than guessing from prose.
        header: target.header,
        narratorText: resolveUnderstudyNarrator(context, config.narrator),
        stageDirections: resolveUnderstudyStageDirections(context, config, target),
        feedback: buildCatnipFeedback(config, understudyFeedback),
        allowDeviation: Boolean(config.allowDeviation),
        thoughtsSetting,
    });

    const profileId = resolvePhoneProfileId(context, settings.connectionProfileId);
    const primaryModel = resolveModelOverride({
        settingsModel: config.modelOverride,
        liveModel: context.getChatCompletionModel?.() ?? '',
        task: 'copycat',
    });

    resetUnderstudyForNewTarget(targetKey, target.index, target.body);
    understudyGenerating = true;
    understudyError = '';
    understudyApplied = false;
    understudyShowOriginal = false;
    startUnderstudyStatusTicker();
    if (currentView === 'understudy') renderUnderstudyScreenNow();

    const abort = new AbortController();
    understudyAbort = abort;
    const request = (model) => sendMessage({
        sendRequest: (id, requestMessages) => phoneSendRequest(context, 
            id,
            requestMessages,
            DEFAULT_UNDERSTUDY_MAX_TOKENS,
            // sendRequest merges this over its defaults and hands the signal to the fetch, so
            // Cancel really stops the request instead of just hiding it.
            { signal: abort.signal },
            resolveTaskOverride('copycat', model),
        ),
        profileId,
        messages,
        model,
    });

    try {
        let response;
        // Recorded on the swipe, so diagnostics name the model that actually wrote the take
        // rather than the one that was asked first.
        let answeringModel = primaryModel;
        try {
            response = await request(primaryModel);
        } catch (primaryError) {
            // A cancelled request must not fall through to the backup model.
            if (abort.signal.aborted) throw primaryError;
            // One retry on the fallback, same contract as the rest of the phone.
            const fallback = String(config.fallbackModel ?? '').trim();
            if (!fallback || fallback === primaryModel) throw primaryError;
            pushLogLine('Copycat primary model failed, retrying on ' + fallback);
            response = await request(fallback);
            answeringModel = fallback;
        }

        // The request may have outlived its target: the user can change chat, swipe, or send
        // another message while it is open. Writing the result into module state now would
        // attach this take to whatever happens to be there instead.
        const landedKey = understudyIdentity(SillyTavern.getContext(), target.index);
        if (landedKey !== targetKey || understudyTargetKey !== targetKey) {
            pushLogLine('Copycat discarded a rewrite whose message moved mid-generation');
            // Used to be silent, which read as "auto mode does nothing" to anyone who kept chatting.
            if (copycatToastsAllowed(auto, config)) wpToast('info', 'The chat moved on while Copycat was working, so that rewrite was dropped.', 'Copycat');
            return 'discarded';
        }

        const text = extractResponseText(response);
        if (!String(text ?? '').trim()) throw new Error('The model returned nothing.');

        // Diagnostics. The reasoning block is normally destroyed on the way in, which is right
        // for the chat and wrong for working out WHY a rewrite came back nearly identical to
        // its source. Captured before anything is stripped.
        understudyLastRun = {
            at: new Date().toISOString(),
            model: answeringModel,
            scope: scopeKey,
            system: messages[0].content,
            user: messages[1].content,
            raw: text,
            // Two places reasoning can hide: inline in the text as a <think> block, or in a
            // sibling field on the response. extractResponseText only reads .content, so a
            // provider that returns reasoning separately was being dropped silently.
            reasoning: understudyExtractReasoning(text)
                || String(response?.reasoning ?? response?.reasoning_content ?? '').trim(),
            responseShape: response && typeof response === 'object' ? Object.keys(response) : typeof response,
            response,
            spansAsked: spans.length,
        };
        try {
            window.copycatDebug = understudyLastRun;
            window.copycatDebugHistory = (window.copycatDebugHistory ?? []).concat([understudyLastRun]).slice(-5);
        } catch { /* no window in tests */ }

        if (scope.spanKind) {
            const replacements = understudyParseSpans(text);
            if (!Object.keys(replacements).length) {
                throw new Error('The model did not return any numbered fragments.');
            }
            understudyDraft = understudySpliceSpans(sourceBody, spans, replacements);
            // How many fragments actually came back different. A scoped rewrite that returns
            // its input verbatim is the failure mode worth naming out loud.
            const unchanged = spans.filter((span, index) => {
                const replacement = String(replacements[index + 1] ?? '').trim();
                return !replacement || replacement === span.text.trim();
            }).length;
            understudyLastRun.unchangedSpans = unchanged;
            if (unchanged) pushLogLine(`Copycat: ${unchanged} of ${spans.length} fragments came back unchanged`);
        } else {
            understudyDraft = understudyCleanFull(text);
        }
        if (!understudyDraft.trim()) throw new Error('The rewrite came back empty.');
        understudyLastRun.final = understudyDraft;
        // A whole-passage rewrite that matches its source is the same failure, one level up.
        if (!scope.spanKind && understudyDraft.trim() === sourceBody.trim()) {
            pushLogLine('Copycat: the rewrite came back identical to the original');
        }
        understudyDraftModel = answeringModel;
        understudyTake++;
        understudySection = 'stage';
        pushLogLine('Copycat rewrote ' + target.characterName + "'s reply (" + scope.label + ')');
        return 'ok';
    } catch (error) {
        if (abort.signal.aborted) {
            // The user asked for this; it is not an error.
            pushLogLine('Copycat rewrite cancelled');
            if (copycatToastsAllowed(auto, config)) wpToast('info', 'Rewrite cancelled.', 'Copycat');
            return 'cancelled';
        }
        console.error('[WeyPhone] Understudy rewrite failed', error);
        understudyError = error.message || 'Could not rewrite this reply.';
        // In the log too, not only a toast: a failure used to leave no trace a user could report.
        pushLogLine('Copycat rewrite failed: ' + understudyError);
        wpToast('error', understudyError, 'Copycat');
        return 'failed';
    } finally {
        if (understudyAbort === abort) understudyAbort = null;
        understudyGenerating = false;
        stopUnderstudyStatusTicker();
        if (currentView === 'understudy') renderUnderstudyScreenNow();
    }
}

/**
 * A message's extra with Copycat's own bookkeeping removed: what a swipe Copycat did NOT write
 * should carry. Used to give swipes without an extra of their own a clean one.
 * @param {object} [extra]
 * @returns {object}
 */
function copycatNeutralExtra(extra) {
    const neutral = structuredClone(extra ?? {});
    delete neutral.weyland_understudy;
    delete neutral.weyland_understudy_model;
    delete neutral.weyland_force_format;
    return neutral;
}

/**
 * Commits a take by appending it as a NEW SWIPE rather than overwriting the message.
 *
 * This is deliberately additive: the first model's reading stays at its original swipe and
 * every take lands beside it, so the chat's own swipe arrows cycle between them and nothing
 * the understudy does can destroy the original. The header/footer are taken from the stored
 * message, never from the draft, so they cannot drift.
 *
 * @param {string} body the take's body text
 * @param {number} index chat index of the message being performed
 * @param {string} [expectedKey] identity the take was written for; the write is refused if the
 *   message at `index` is no longer that reading (different chat, or swiped since)
 * @returns {Promise<boolean>} whether the swipe landed
 */
async function appendUnderstudyTakeAsSwipe(body, index, expectedKey = '') {
    const context = SillyTavern.getContext();
    const message = context.chat?.[index];
    if (!message || !String(body ?? '').trim()) return false;
    // Last line of defence against a take landing on the wrong message. Cheap, and the failure
    // it prevents — writing a swipe into someone else's chat — is not recoverable by the user.
    if (expectedKey && understudyIdentity(context, index) !== expectedKey) {
        pushLogLine('Copycat refused to apply a rewrite: the target message moved');
        return false;
    }

    // Header and footer come from the reading the BODY was performed from, never from whatever the chat
    // happens to be showing. The two differ whenever Copycat's source is pinned to another swipe than the
    // displayed one, and it is pinned after every apply so a retake performs the original again. Reading
    // them off the displayed message produced a take with no header or footer when an error swipe (a Gemini
    // filter block, 324 characters, nothing else in it) was on screen while Copycat rewrote the earlier
    // Sonnet reply (Loona #21, 2026-10-10).
    const sourcePick = understudyPickedReading(message);
    const original = understudySplitMessage(understudyReadings(message)[sourcePick] ?? message.mes);
    const rebuilt = understudyJoinMessage({ header: original.header, body: String(body).trim(), footer: original.footer });

    // A message that has never been swiped has no swipes[] yet. Seed it with what is
    // currently on screen so the existing reading keeps a slot of its own — otherwise the
    // first take would become swipe 0 and the original would be gone.
    if (!Array.isArray(message.swipes) || !message.swipes.length) {
        message.swipes = [message.mes];
        message.swipe_info = [{
            send_date: message.send_date,
            gen_started: message.gen_started,
            gen_finished: message.gen_finished,
            extra: structuredClone(message.extra ?? {}),
        }];
        message.swipe_id = 0;
    }
    if (!Array.isArray(message.swipe_info)) message.swipe_info = [];
    // swipe_info must stay parallel to swipes or SillyTavern's swipe handling breaks.
    while (message.swipe_info.length < message.swipes.length) message.swipe_info.push({});
    // Every existing swipe needs its OWN extra. On a swipe, SillyTavern loads
    // swipe_info[id].extra and, when a swipe has none, keeps the extra already on the message
    // (script.js: `swipe_info[id]?.extra || ...extra`), then saves it into that swipe. So swiping
    // from this take onto a greeting alternate with no extra copied the Copycat marking onto it:
    // one Yue-Lin greeting ended up with all 5 swipes, hand-written ones included, labelled as
    // Gemini rewrites. A neutral copy (Copycat keys removed) leaves nothing to inherit.
    const neutralExtra = copycatNeutralExtra(message.extra);
    message.swipe_info.forEach((info, k) => {
        if (!info || typeof info !== 'object') message.swipe_info[k] = info = {};
        if (!info.extra || typeof info.extra !== 'object') info.extra = structuredClone(neutralExtra);
    });

    const settings = getSettings(context.extensionSettings);
    // The take's bookkeeping (original model, reasoning, timings) is also the performed reading's, not the
    // displayed swipe's: #21 above carried the filter-error swipe's Gemini extra. When the displayed swipe IS
    // the source (the normal case) this is exactly the old behaviour.
    const extra = structuredClone((sourcePick !== message.swipe_id && message.swipe_info?.[sourcePick]?.extra) || message.extra || {});
    // Traceable the same way Weyland-Router tags the model that produced a message.
    extra.weyland_understudy = true;
    // The model that actually produced this text, which may be the fallback. Only falls back
    // to the configured primary when the draft predates this bookkeeping.
    extra.weyland_understudy_model = understudyDraftModel || resolveModelOverride({
        settingsModel: settings.understudy.modelOverride,
        liveModel: context.getChatCompletionModel?.() ?? '',
        task: 'copycat',
    });

    message.swipes.push(rebuilt);
    message.swipe_info.push({
        send_date: message.send_date,
        gen_started: message.gen_started,
        gen_finished: message.gen_finished,
        extra,
    });
    message.swipe_id = message.swipes.length - 1;
    message.mes = rebuilt;
    message.extra = extra;

    // Weyland-Formatter processes a message on MESSAGE_EDITED (formatMessage) — that pass is
    // what strips leaked reasoning and turns the ¦¦ header into the styled header block.
    // A take written straight into chat never went through it, so it rendered as raw text with
    // an unformatted header. Emit the event the formatter already listens for, then redraw.
    // Diagnostic, not decoration: a take that reaches the chat unformatted is hard to tell
    // apart from one the formatter processed and left alone, and the difference decides whether
    // the bug is here or in Weyland-Formatter. Recording whether mes actually changed makes the
    // activity log answer that without a repro session.
    const beforeFormat = message.mes;
    // Weyland-Formatter skips a chat's first message (greetings are hand-written and already
    // formatted), so a manual rewrite of a greeting came back as raw text. This flag, honoured by
    // formatMessage(), asks for this one pass anyway. It lives only for the duration of these
    // formatter passes and is removed before the chat is saved, so it never reaches disk or a
    // later edit of the original greeting.
    message.extra.weyland_force_format = true;
    try {
        await context.eventSource.emit(context.eventTypes.MESSAGE_EDITED, index);
    } catch (error) {
        console.warn('[WeyPhone] Understudy: formatter pass failed', error);
        pushLogLine('Copycat: the formatter pass threw - ' + (error?.message ?? error));
    }
    let afterFormat = context.chat?.[index]?.mes ?? '';
    // Verify and retry once. The formatter normally repairs nested asterisk runs on the first
    // pass ("*a *b* c*" becomes "*a ***b*** c*"), and it is idempotent, so a second pass over
    // already-correct text costs nothing. But takes have reached the chat with raw asterisks
    // intact, which means the pass occasionally does not run at all - and retrying is cheaper
    // than shipping a message the user has to click Edit to fix.
    if (afterFormat === beforeFormat && /\*/.test(afterFormat)) {
        try {
            await context.eventSource.emit(context.eventTypes.MESSAGE_EDITED, index);
        } catch (error) {
            console.warn('[WeyPhone] Copycat: formatter retry failed', error);
        }
        afterFormat = context.chat?.[index]?.mes ?? '';
        // If the retry DID change it, the first pass genuinely did not run. Worth knowing.
        let listeners = 'unknown';
        try {
            const bucket = context.eventSource?.events?.[context.eventTypes.MESSAGE_EDITED];
            if (Array.isArray(bucket)) listeners = String(bucket.length);
        } catch { /* emitter internals are not part of the public contract */ }
        pushLogLine(`${afterFormat === beforeFormat
            ? 'Copycat: formatter left the rewrite unchanged after two passes'
            : 'Copycat: formatter needed a second pass (first one did not run)'}`
            + ` [message ${index} of ${context.chat?.length ?? '?'}, MESSAGE_EDITED listeners: ${listeners}]`);
    }
    // The formatter may have replaced chat[index].extra; clear the flag wherever it now lives.
    delete message.extra?.weyland_force_format;
    if (context.chat?.[index]?.extra) delete context.chat[index].extra.weyland_force_format;
    if (understudyLastRun) {
        understudyLastRun.applied = {
            index,
            chatLength: context.chat?.length ?? 0,
            messageName: context.chat?.[index]?.name ?? '',
            beforeFormat,
            afterFormat,
            formatterChanged: afterFormat !== beforeFormat,
        };
    }
    context.updateMessageBlock(index, message);
    // updateMessageBlock redraws the text but not the swipe arrows or the "n/n" counter, so
    // without this the chat still advertises the old swipe count and the arrows are stale.
    try { showSwipeButtons(); } catch { /* not the last message, or swipes hidden - harmless */ }
    // Keep the stored swipe in step with whatever the formatter rewrote mes to, or swiping
    // away and back would restore the unformatted version.
    if (Array.isArray(message.swipes) && message.swipes[message.swipe_id] !== undefined) {
        message.swipes[message.swipe_id] = message.mes;
    }
    // Copycat creates a selected swipe without the host's swipe-click event. Notify consumers
    // only after formatting, just as the normal message editor does.
    if (context.eventTypes.MESSAGE_UPDATED) await context.eventSource.emit(context.eventTypes.MESSAGE_UPDATED, index);
    await context.saveChat();
    return true;
}

async function applyUnderstudyDraft() {
    const index = understudyTargetIndex;
    const understudySourceReadingAtApply = understudyPickedReading(SillyTavern.getContext().chat?.[index] ?? {});
    // understudyDraft is kept in step with the textarea on every keystroke, but read the live
    // element first anyway: a paste or autofill can land without firing input in some browsers.
    const edited = document.getElementById('wp-understudy-draft');
    const body = String(edited?.value ?? understudyDraft).trim();
    if (!body) return;

    const landed = await appendUnderstudyTakeAsSwipe(body, index, understudyTargetKey);
    if (!landed) {
        wpToast('warning', 'That message has changed since this rewrite was written.', 'Copycat');
        return;
    }

    understudyDraft = '';
    understudyTake = 0;
    understudyShowOriginal = false;
    understudySection = 'stage';
    understudyApplied = true;
    // The take is now the displayed swipe. Pin the picker to the reading we just performed FROM,
    // so hitting Run again produces another take of the original rather than a take of the take.
    understudySourceSwipe = understudySourceReadingAtApply;
    wpToast('success', 'Rewrite added as a swipe. Use the chat arrows to compare.', 'Copycat');
    if (currentView === 'understudy') renderUnderstudyScreenNow();
}

/**
 * Auto mode. Fires when a fresh character reply lands and the configured trigger says so.
 *
 * Mirrors Weyland-LTM's off / semi / full vocabulary: semi prepares a take and tells you,
 * full also swipes it in. Guarded hard against reprocessing — applying a take mutates the
 * message, so a second pass over the same index would perform a take of a take.
 */
async function maybeAutoUnderstudy() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const config = settings.understudy;
    if (!config || config.autoMode === 'off') return;
    // Uninstalled in the WeyStore = off. An app that is not on the phone must not spend messages.
    if (!isAppInstalled(settings, 'understudy')) return;
    if (understudyGenerating) return;
    if (phoneState.airplane) return;
    if (!isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId })) return;

    const index = findUnderstudyTargetIndex(context);
    if (index === -1 || index === understudyAutoLastIndex) return;
    // Never the chat's first message. That is the character's greeting (hand-written, already
    // formatted, and sometimes a [CS] instruction rather than a scene), and automatic mode used to
    // rewrite it every time a chat opened. A greeting can still be rewritten manually.
    if (index === 0) return;
    // A take the understudy itself produced must never be re-performed.
    if (context.chat[index]?.extra?.weyland_understudy) return;
    understudyAutoLastIndex = index;

    if (config.autoTrigger === 'always') {
        // Every eligible reply. The guards above (already-generating, own-rewrite, same index)
        // still apply, so this cannot compound on its own output.
        understudyAutoCounter = 0;
    } else if (config.autoTrigger === 'chance') {
        const chance = Math.max(0, Math.min(100, Number(config.autoChance) || 0));
        if (chance <= 0 || Math.random() * 100 >= chance) return;
    } else {
        understudyAutoCounter++;
        const every = Math.max(1, Number(config.autoEvery) || 5);
        if (understudyAutoCounter < every) return;
        understudyAutoCounter = 0;
    }

    pushLogLine('Copycat auto-triggered on message ' + index);
    const toasts = copycatToastsAllowed(true, config);
    // Not awaited yet: the run reaches its "generating" state synchronously, so the working
    // pop-up can go up now and its Cancel link already has a live request to abort.
    const pending = runUnderstudyRewrite({ auto: true });
    if (toasts && understudyGenerating) showCopycatWorkingToast(context.chat?.[index]?.name || context.name2);
    let outcome;
    try {
        outcome = await pending;
    } finally {
        clearCopycatWorkingToast();
    }
    // Only a run that actually succeeded may be swiped in: after a cancel or failure the draft
    // can still hold an earlier take, and "full" mode would otherwise post that one instead.
    if (outcome !== 'ok' || !understudyDraft.trim()) return;

    if (config.autoMode === 'full') {
        // Announce only what actually happened: between the request starting and finishing the
        // user may have changed chat or swiped, in which case the write is correctly refused.
        const landed = await appendUnderstudyTakeAsSwipe(understudyDraft, understudyTargetIndex, understudyTargetKey);
        if (!landed) {
            pushLogLine('Copycat auto rewrite was dropped: the message moved mid-generation');
            if (toasts) wpToast('info', 'The chat moved on while Copycat was working, so that rewrite was dropped.', 'Copycat');
            return;
        }
        understudyDraft = '';
        understudyTake = 0;
        if (toasts) wpToast('success', 'Copycat added a rewrite. Swipe to compare.', 'Copycat');
        if (currentView === 'understudy') renderUnderstudyScreenNow();
    } else if (toasts) {
        wpToast('info', 'Copycat has a rewrite ready.', 'Copycat');
    }
}

/**
 * Copycat's non-error pop-ups. Manual runs always show them (the user is watching the app);
 * automatic runs follow the "Pop-up notifications" switch. Errors bypass this entirely, and
 * wpToast still applies Do Not Disturb on top.
 */
function copycatToastsAllowed(auto, config) {
    return !auto || config?.autoToasts !== false;
}

// The "rewriting…" pop-up for an automatic run. It stays up (no timeout) until the run ends,
// because an automatic rewrite can take minutes and nothing else on screen says it is happening.
let copycatWorkingToast = null;

function showCopycatWorkingToast(characterName) {
    if (phoneState.dnd) return;
    clearCopycatWorkingToast();
    const name = String(characterName || 'the character').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // escapeHtml off for this toast only, so the Cancel link renders; the name is escaped above.
    copycatWorkingToast = toastr.info(
        `Copycat is rewriting ${name}'s reply… <a href="#" class="wp-copycat-toast-cancel">Cancel</a>`,
        'Copycat',
        { timeOut: 0, extendedTimeOut: 0, tapToDismiss: false, closeButton: false, escapeHtml: false },
    );
}

function clearCopycatWorkingToast() {
    if (!copycatWorkingToast) return;
    // force: toastr.clear() skips any toast that has focus inside it, and clicking the toast's own
    // Cancel link leaves that link focused, so after a cancel the "rewriting…" pop-up never went away.
    toastr.clear(copycatWorkingToast, { force: true });
    copycatWorkingToast = null;
}

function renderMienScreenNow() {
    const panel = document.getElementById('wp-panel');
    if (panel) panel.dataset.mienFullscreen = String(mienFullscreen);
    const settings = getSettings(SillyTavern.getContext().extensionSettings);
    renderMienScreen(document.getElementById('wp-screen-body'), {
        gallery: currentMienGallery,
        selectedIndex: currentMienIndex,
        loading: mienLoading,
        applying: mienApplying,
        error: mienError,
        appliedLabel: mienAppliedLabel,
        fullscreen: mienFullscreen,
        settingsOpen: mienSettingsOpen,
        columns: settings.mienColumns,
        lockedLabel: lockedMienExpression(settings, currentMienGallery?.character?.name)?.label ?? '',
        wardrobe: mienWardrobe(),
        nsfwHidden: !isNsfwEnabled(),
        art: {
            ...legacyArtView(mienArt, currentMienGallery),
            busy: Boolean(mienArtPending),
            pending: mienArtPending,
            credit: legacyCredit(mienArt, currentMienGallery?.folderName),
        },
    });
}

/**
 * Checks the key typed into Mien's popup with the same function the home screen uses, so it counts everywhere: every bonus
 * outfit, the Plus and Platinum apps, and the Alpha and Beta characters in the Downloader.
 * @param {string} key
 * @returns {Promise<string>} what to tell the player when it didn't work, '' when it did
 */
async function unlockWithPlusKey(key) {
    try {
        const { verifyPawPatrolKey } = await import('../../welcomeinfo.js');
        const { downloaderUnlocked } = await verifyPawPatrolKey(key);
        if (!isPlusOrAbove()) return "That key didn't work. Is it this month's?";
        wpToast('success', downloaderUnlocked
            ? 'Bonus outfits are unlocked, and so are your characters in the Character Downloader.'
            : 'Bonus outfits are unlocked.', getTier(SillyTavern.getContext()).platinum ? 'Paw Patrol Platinum' : 'Paw Patrol Plus');
        return '';
    } catch (error) {
        console.error('[WeyPhone] Mien: could not check the Paw Patrol key', error);
        return 'Could not check the key. Try again in a moment.';
    }
}

// A Paw Patrol key was accepted here, on the home screen or in the Downloader: make bonus outfits usable, show the Plus apps.
document.addEventListener('weyland:paw-patrol', () => {
    if (currentView === 'mien') void refreshMienGallery({ quiet: true });
    else if (currentView === 'home') showScreen('home');
});

/**
 * Mien's Legacy art switch: one switch for every character's portraits. The server swaps the sprite lists
 * (src/weyland-legacy-art.js); here we flip it, tell the portrait extensions to drop their kept lists and redraw, then
 * re-read Mien's own gallery quietly so the faces change in place instead of flashing the loading screen.
 */
async function setMienArt(value) {
    const legacy = value === 'legacy';
    if (mienArtPending || legacy === mienArt.enabled) return;
    mienArtPending = value;
    if (currentView === 'mien') renderMienScreenNow();
    let changed = false;
    try {
        mienArt = await saveLegacyArtState(legacy, getRequestHeaders());
        changed = true;
        announceSpriteArtChange();
        wpToast('success', legacy
            ? 'Legacy art is on for every character that has it.'
            : 'Back to the current art for everyone.', 'Mien');
    } catch (error) {
        console.error('[WeyPhone] Mien: could not change the art style', error);
        wpToast('error', 'Could not change the art style. Try again in a moment.', 'Mien');
    } finally {
        mienArtPending = '';
    }
    if (changed) await refreshMienGallery({ quiet: true });
    else if (currentView === 'mien') renderMienScreenNow();
}

/** Reads the switch from the server (Mien opening, another tab flipping it). A failure just hides the switch. */
async function loadMienArt() {
    try {
        mienArt = await fetchLegacyArtState();
    } catch (error) {
        console.warn('[WeyPhone] Mien: legacy art switch unavailable', error);
        mienArt = emptyLegacyArtState();
    }
}

// Another tab flipped the switch: its portraits are handled by the listeners in each extension (the channel re-raises
// the event here); Mien just needs the new state and fresh faces if it's open.
listenForOtherTabs(() => {
    void loadMienArt().then(() => {
        if (currentView === 'mien') void refreshMienGallery({ quiet: true });
    });
});

// The Character Downloader installed, updated or removed the Legacy Art Pack in THIS tab (or flipped the switch after a
// download): the switch may have to appear, vanish or change side. Mien's own flips carry no detail, so they don't loop.
document.addEventListener(SPRITE_ART_EVENT, (event) => {
    if (/** @type {CustomEvent} */ (event).detail?.source !== 'legacy-pack') return;
    void loadMienArt().then(() => {
        if (currentView === 'mien') void refreshMienGallery({ quiet: true });
    });
});

/**
 * Mien's 18+ switch. Runs exactly what the Costumes & Backgrounds menu's "Hide/Show NSFW Images/Costumes" runs:
 * set the global NSFW (true = hide), then the Pic quick reply, which re-points the greeting image globals at the
 * censored or uncensored files. Nothing writes a chat-level NSFW today, but one would override the global
 * (isNsfwEnabled), so it is dropped to keep the button truthful. Then Mien reloads so Lingerie/Naked/Lounge appear
 * or disappear.
 */
let mienNsfwBusy = false;
async function toggleMienNsfw() {
    if (mienNsfwBusy) return;
    mienNsfwBusy = true;
    const context = SillyTavern.getContext();
    const hide = isNsfwEnabled();
    try {
        if (context.chatMetadata?.variables && 'NSFW' in context.chatMetadata.variables) {
            await context.executeSlashCommandsWithOptions('/flushvar NSFW', { showOutput: false });
        }
        await context.executeSlashCommandsWithOptions(`/setglobalvar key=NSFW ${hide}`, { showOutput: false });
        // Separate call: a missing Weyland.Pic must not undo the switch itself.
        try { await context.executeSlashCommandsWithOptions('/:Weyland.Pic', { showOutput: false }); }
        catch (error) { console.warn('[WeyPhone] Mien: the Pic quick reply did not run after the NSFW switch', error); }
    } catch (error) {
        console.error('[WeyPhone] Mien: could not change the NSFW setting', error);
        toastr.error('Could not change the NSFW setting.');
    } finally {
        mienNsfwBusy = false;
    }
    await refreshMienGallery();
}

/**
 * What Mien can do with outfits on this card: quick-reply-ext's WeylandOutfits.describe(), or null when it isn't
 * loaded (Mien is then the plain gallery it used to be).
 */
/** Paw Patrol Plus or Platinum: lets bonus outfits be worn and their faces be set in the chat. */
function isPlusOrAbove() {
    const tier = getTier(SillyTavern.getContext());
    return tier.plus || tier.platinum;
}

function mienWardrobe() {
    const characterName = currentMienGallery?.character?.name;
    const outfits = globalThis.WeylandOutfits;
    if (!characterName || typeof outfits?.describe !== 'function') return null;
    try {
        return { ...outfits.describe(characterName), busy: mienWardrobeBusy };
    } catch (error) {
        console.warn('[WeyPhone] Mien could not read the outfit state', error);
        return null;
    }
}

/**
 * Wear / Keep on / Take off. `mode`: 'wear' puts the selected outfit on, 'stick' toggles Keep on (wearing the
 * selected outfit first if it isn't on yet), 'off' goes back to the costume the story set.
 */
async function runMienWardrobe(mode) {
    const outfits = globalThis.WeylandOutfits;
    const gallery = currentMienGallery;
    const characterName = gallery?.character?.name;
    const state = mienWardrobe();
    if (mienWardrobeBusy || !outfits || !state?.supported || !characterName) return;
    const folder = gallery.folderName;
    const outfitLabel = gallery.outfits?.find(outfit => outfit.id === gallery.selectedOutfitId)?.label ?? folder;
    mienWardrobeBusy = true;
    renderMienScreenNow();
    try {
        if (mode === 'off') {
            await outfits.takeOff(characterName);
            wpToast('info', 'Back to what the story has them wearing.', 'Mien');
        } else if (mode === 'stick' && state.pick === folder) {
            outfits.setStick(!state.stick);
            wpToast('info', state.stick
                ? `The story can change ${characterName}'s outfit again.`
                : `${characterName} stays in ${outfitLabel} in this chat.`, 'Mien');
        } else {
            const stick = mode === 'stick';
            await outfits.wear(folder, { stick, card: characterName });
            carryMienLockInto(characterName, gallery.outfits?.find(outfit => outfit.id === gallery.selectedOutfitId));
            wpToast('success', stick
                ? `${characterName} stays in ${outfitLabel} in this chat.`
                : `${characterName} is wearing ${outfitLabel}.`, 'Mien');
        }
        SillyTavern.getContext().saveMetadataDebounced?.();
    } catch (error) {
        console.error('[WeyPhone] Mien outfit change failed', error);
        wpToast('error', error?.message || 'Could not change the outfit.', 'Mien');
    } finally {
        mienWardrobeBusy = false;
        if (currentView === 'mien') renderMienScreenNow();
    }
}

/**
 * A locked face lives in one outfit's folder, so after a costume change it would drag her straight back into the
 * old outfit on the next reply. Move the lock to the same mood in the new outfit, or let it go if there is none.
 */
function carryMienLockInto(characterName, outfit) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const lock = lockedMienExpression(settings, characterName);
    if (!lock || !outfit || lock.folderName === outfit.folderName) return;
    const face = sameFaceIn(outfit, lock.label);
    setLockedMienExpression(settings, characterName, face);
    queueWeyPhoneSave(context);
    if (face) void applyMienExpression(face, characterName).catch(() => { /* display not present */ });
    else wpToast('info', `${outfit.label} has no ${lock.label} face, so the expression lock was released.`, 'Mien');
}

function resolveSubbotBook(entry) {
    const preferredName = entry.lorebookName || 'Weyland';
    const preferredBook = preferredName === 'Weyland'
        ? contactLorebookState.officialBook
        : contactLorebookState.registrarBooks.get(preferredName);
    if (findLorebookCharacterEntry(preferredBook, entry.name)) return preferredName;
    if (findLorebookCharacterEntry(contactLorebookState.officialBook, entry.name)) return 'Weyland';
    for (const [bookName, book] of contactLorebookState.registrarBooks) {
        if (findLorebookCharacterEntry(book, entry.name)) return bookName;
    }
    return null;
}

function getGroupContacts(settings) {
    return getCombinedContactEntries(settings)
        .filter(isGeneralMessagingContact)
        .map(entry => ({ name: entry.name, bookName: resolveSubbotBook(entry) }))
        .filter(entry => entry.bookName)
        .sort((a, b) => a.name.localeCompare(b.name));
}

function createSelectedGroup() {
    if (groupSelectionNames.length < 2 || groupSelectionNames.length > 4) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const contacts = getGroupContacts(settings);
    const participantBooks = {};
    for (const name of groupSelectionNames) {
        const contact = contacts.find(item => item.name === name);
        if (!contact) return;
        participantBooks[name] = contact.bookName;
    }
    const displayName = groupDraftTitle.trim() || groupSelectionNames.join(', ');
    const conversation = createConversation(settings, displayName, {
        participants: groupSelectionNames,
        displayName,
        lorebookContact: true,
        hasHistory: true,
    });
    conversation.participantBooks = participantBooks;
    queueWeyPhoneSave(context);
    currentConversationId = conversation.id;
    groupSelectionNames = [];
    groupDraftTitle = '';
    showScreen('conversation');
}

// quiet: keep the gallery on screen while it re-reads (the Legacy art switch), and stay on the same mood afterwards.
async function refreshMienGallery({ quiet = false } = {}) {
    const token = ++mienLoadToken;
    const context = SillyTavern.getContext();
    const keepLabel = quiet ? currentMienGallery?.expressions?.[currentMienIndex]?.label ?? '' : '';
    quiet = quiet && Boolean(currentMienGallery);
    mienLoading = !quiet;
    mienError = '';
    mienAppliedLabel = '';
    if (currentView === 'mien' && !quiet) renderMienScreenNow();
    // The art switch state rides along with every gallery load, so Mien never shows a stale switch.
    const artLoad = quiet ? Promise.resolve() : loadMienArt();
    try {
        // Open on the outfit she has on (quick-reply-ext knows it); the portrait's own folder attribute can still
        // name the previous outfit for a moment after a change, which made Mien open on the wrong one.
        const characterName = resolveMienCharacter(context)?.name;
        let outfits = null;
        try { outfits = characterName ? globalThis.WeylandOutfits?.describe?.(characterName) ?? null : null; } catch { outfits = null; }
        const wearing = outfits?.wearing ?? '';
        const outfitId = currentMienGallery?.selectedOutfitId ?? (wearing ? `local:${wearing}` : '');
        // Duo cards are drawn from several sprite sets (members + combined), which only quick-reply-ext knows.
        // Only offer faces the expressions extension can draw (a misnamed leftover file would toast "Sprite Not Found").
        let validLabels = null;
        try { validLabels = await (await import('../expressions/index.js')).getExpressionsList(); } catch { validLabels = null; }
        const gallery = await loadMienGallery(context, { outfitId, sets: outfits?.duo ? outfits.sets : null, validLabels });
        await artLoad;
        if (token !== mienLoadToken) return;
        // Without Paw Patrol Plus, bonus outfits can be viewed but not put in the chat (lockBonusFaces in lib/mien.js).
        currentMienGallery = lockBonusFaces(gallery, isPlusOrAbove());
        const sameMood = keepLabel ? currentMienGallery.expressions.findIndex(expression => expression.label === keepLabel) : -1;
        if (sameMood >= 0) currentMienIndex = sameMood;
        currentMienIndex = Math.min(currentMienIndex, Math.max(0, currentMienGallery.expressions.length - 1));
    } catch (error) {
        if (token !== mienLoadToken) return;
        console.error('[WeyPhone] Mien gallery failed', error);
        mienError = error?.message || 'Mien could not open this expression gallery.';
        currentMienGallery = null;
    } finally {
        if (token !== mienLoadToken) return;
        mienLoading = false;
        if (currentView === 'mien') renderMienScreenNow();
    }
}

function stepMienSelection(delta) {
    const count = currentMienGallery?.expressions?.length ?? 0;
    if (!count) return;
    currentMienIndex = (currentMienIndex + delta + count) % count;
    mienAppliedLabel = '';
    renderMienScreenNow();
}

async function applyCurrentMienExpression() {
    if (mienApplying) return;
    const selection = currentMienGallery?.expressions?.[currentMienIndex];
    const characterName = currentMienGallery?.character?.name;
    if (!selection || !characterName || selection.plusLocked) return;
    mienApplying = true;
    renderMienScreenNow();
    try {
        await applyMienExpression(selection, characterName);
        mienAppliedLabel = selection.label;
        // Applying a different face while locked moves the lock with it; that is the natural read
        // of "set in chat" when a lock is holding. With NO lock this must not create one: the
        // 2026-11-10 release did, and every "Set in chat" left that face stuck from then on.
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (moveLockedMienExpression(settings, characterName, selection)) queueWeyPhoneSave(context);
        wpToast('success', lockedMienExpression(settings, characterName)
            ? `${selection.label} is locked and will hold through character messages.`
            : `${selection.label} is now active until the next character message.`, 'Mien');
    } catch (error) {
        console.error('[WeyPhone] Mien expression apply failed', error);
        wpToast('error', error?.message || 'Could not set that expression.', 'Mien');
    } finally {
        mienApplying = false;
        if (currentView === 'mien') renderMienScreenNow();
    }
}

/** Mien's lock button: lock the selected expression (and apply it now), or unlock. */
function toggleMienLock() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const characterName = currentMienGallery?.character?.name;
    if (!characterName) return;
    if (lockedMienExpression(settings, characterName)) {
        setLockedMienExpression(settings, characterName, null);
        queueWeyPhoneSave(context);
        wpToast('info', 'Expression unlocked. Character messages pick their own faces again.', 'Mien');
    } else {
        const selection = currentMienGallery?.expressions?.[currentMienIndex];
        if (!selection || selection.plusLocked) return;
        setLockedMienExpression(settings, characterName, selection);
        queueWeyPhoneSave(context);
        // applyCurrentMienExpression shows the "locked" toast once the face is actually on screen.
        void applyCurrentMienExpression();
    }
    if (currentView === 'mien') renderMienScreenNow();
}

// After a character message (or a swipe) the expressions extension classifies and sets its own
// pick; a beat later the lock, if any, puts the chosen face back. Debounced so a burst of
// messages re-applies once. A lock with no matching character (or no expression display in this
// chat) simply does nothing.
let mienLockTimer = null;
function reapplyMienLockSoon() {
    clearTimeout(mienLockTimer);
    mienLockTimer = setTimeout(() => {
        const context = SillyTavern.getContext();
        // A reply may have changed her outfit: keep Mien's "wearing" marks honest if it is open.
        if (currentView === 'mien' && currentMienGallery && !mienLoading) renderMienScreenNow();
        const character = resolveMienCharacter(context);
        if (!character?.name) return;
        const lock = lockedMienExpression(getSettings(context.extensionSettings), character.name);
        if (!lock) return;
        applyMienExpression(lock, character.name).catch(() => { /* display not present; the lock waits */ });
    }, 350);
}

function isWeyPhoneGenerationBusy() {
    return generatingConversationIds.size > 0 || memoryGeneratingConversationIds.size > 0 ||
        phoneAppGeneratingIds.size > 0 || twitterGeneratingKeys.size > 0 || pawxaiGenerating;
}

function exportWeyPhone() {
    const context = SillyTavern.getContext();
    const backup = createWeyPhoneBackup(getSettings(context.extensionSettings));
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `weyphone-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    wpToast('success', 'WeyPhone backup exported.');
}

async function importWeyPhone(file) {
    if (!file) return;
    if (isWeyPhoneGenerationBusy()) {
        wpToast('warning', 'Wait for the current generation to finish before importing.');
        return;
    }
    try {
        const backup = parseWeyPhoneBackup(await file.text());
        if (!window.confirm('Replace everything currently stored in WeyPhone with this backup?')) return;

        const context = SillyTavern.getContext();
        restoreWeyPhoneBackup(context.extensionSettings, backup.settings, MODULE_NAME);
        const settings = getSettings(context.extensionSettings);
        queueWeyPhoneSave(context);

        currentConversationId = null;
        currentPhoneApp = null;
        currentSavedAppKey = null;
        currentTwitterProfileCharacter = null;
        currentThreadsFilter = null;
        currentThreadsAppKey = null;
        currentContactName = null;
        currentNoteId = null;
        currentPawXaiTab = 'generate';
        currentPawXaiSavedCharacter = null;
        applyWallpaper();
        applyKressaPalette(document.getElementById('wp-panel'), settings);
        applyPawXaiPalette(document.getElementById('wp-panel'), settings);
        refreshHomeScreenAvailability();
        showScreen('settings-app');
        wpToast('success', 'Backup restored — chats, notes, prompts, posts, and preferences are back.');
    } catch (error) {
        wpToast('error', error?.message || 'Could not import this backup.');
    }
}

function handleFormatWeyPhone() {
    // Resetting the live object while a request is still capable of committing into it would let
    // that late result partially repopulate a freshly formatted phone. Make the destructive action
    // wait until every WeyPhone-owned generation is idle instead.
    if (isWeyPhoneGenerationBusy()) {
        wpToast('warning', 'Wait for the current generation to finish before formatting.');
        return;
    }

    const context = SillyTavern.getContext();
    resetSettings(context.extensionSettings);
    clearLogLines();
    queueWeyPhoneSave(context);

    currentConversationId = null;
    currentPhoneApp = null;
    currentSavedAppKey = null;
    currentTwitterProfileCharacter = null;
    currentThreadsFilter = null;
    currentThreadsAppKey = null;
    currentContactName = null;
    currentNoteId = null;
    currentPawXaiTab = 'generate';
    contactsQuery = '';
    editingMessageIndex = -1;
    editingMemoryId = null;
    selectMode = false;
    selectedMessageIndices.clear();
    calcState = calcInitialState();
    Object.assign(phoneState, {
        locked: true,
        dimmed: false,
        shadeOpen: false,
        airplane: false,
        dnd: false,
        sessionStart: Date.now(),
        batteryStart: initialBatteryLevel(),
    });

    applyWallpaper();
    setShadeOpen(false);
    showScreen('home');
    setLocked(true);
    renderStatusBarNow();
    showOnboardingFromStart();
    wpToast('success', 'WeyPhone formatted. First-time setup is ready.');
}

function showTierLockedNotice(key = 'kressa') {
    // Extension tiles with their own membership (Foxfire Fortunes: Platinum only) get a plain notice in their
    // own name; Kressa keeps her written one below.
    const external = externalApp(key);
    if (external?.tierGated) {
        renderNoticeDialog(document.getElementById('wp-app-help'), {
            kicker: external.label,
            title: `${external.label} locked`,
            body: `This app is a ${membershipName(external.tierGated)} feature!`,
            bullets: ['Upgrade your membership to unlock it.'],
        });
        return;
    }
    renderNoticeDialog(document.getElementById('wp-app-help'), {
        kicker: 'Kressa',
        title: 'Wolfgirl Assistant locked',
        body: 'This app is a Paw Patrol Plus and Platinum feature!',
        bullets: ['Upgrade your membership to unlock your own wolfgirl assistant~'],
    });
}

/**
 * Opens an app the way its home tile does. Shared by the home screen and the WeyStore's "Open"
 * button; the callers have already checked membership and "needs a roleplay open".
 */
function openHomeApp(appKey) {
    const app = getApp(appKey);
    const external = app ? null : externalApp(appKey);
    if (external) {
        if (typeof external.mount === 'function') {
            currentExternalAppKey = appKey;
            showScreen('external-app');
            return;
        }
        // Legacy external apps own an overlay, so put the phone away first.
        document.dispatchEvent(new CustomEvent('weyphone:put-away'));
        try {
            Promise.resolve(external.open()).catch(error => {
                console.warn(`[WeyPhone] ${external.label} could not open:`, error);
                wpToast('error', `${external.label} could not open.`);
            });
        } catch (error) {
            console.warn(`[WeyPhone] ${external.label} could not open:`, error);
            wpToast('error', `${external.label} could not open.`);
        }
        return;
    }
    if (appKey === 'narrative') {
        narrativeCustom = null;
        narrativeGuide = false;
        narrativeErrorHelp = null;
    }
    if (appKey === 'weystore') {
        weystoreView = { tab: 'browse', detailKey: null, folderId: null, busyKey: null, snack: null, entering: false };
        weystoreScroll.browse = 0;
        weystoreScroll.phone = 0;
    }
    // Mirrors openNotificationTarget's shade-entry behavior — any app tile opened directly
    // from the home screen should clear its own badge too, not just Messages. Guarded on a
    // truthy appKey because markAppNotificationsRead treats a missing key as "mark ALL apps
    // read"; a tile without data-app must never silently wipe every badge.
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (appKey) {
        markAppNotificationsRead(settings, context.chatId, appKey);
        queueWeyPhoneSave(context);
        renderShadeNow();
        renderLockScreenNow();
    }
    if (appKey === 'kressa') {
        openKressaConversation();
    } else if (appKey === 'weybooru') {
        void openWeybooruViewer();
    } else if (app?.screenView === 'phone-app') {
        currentPhoneApp = appKey;
        showScreen('phone-app');
    } else if (app) {
        showScreen(app.screenView);
    }
}

function handleScreenBodyClick(event) {
    if (swallowNextScreenClick) {
        swallowNextScreenClick = false;
        return;
    }
    const storeControl = event.target.closest('[data-ws-action]');
    if (storeControl) {
        handleWeyStoreAction(storeControl);
        return;
    }
    const errorCard = event.target.closest('[data-error-help-card]');
    if (errorCard && getErrorHelpCard(errorCard.dataset.errorHelpCard)) {
        narrativeErrorHelp = { query: narrativeErrorHelp?.query ?? '', articleId: errorCard.dataset.errorHelpCard };
        renderNarrativeScreenNow();
        focusErrorHelpHeading();
        return;
    }
    const errorAction = event.target.closest('[data-error-help-action]');
    if (errorAction) {
        void handleErrorHelpAction(errorAction.dataset.errorHelpAction);
        return;
    }
    // Any tap primes audio playback for the going-off sound (browsers gate audio on a user gesture).
    unlockAudio();
    if (event.target.closest('#wp-alert-dismiss')) { dismissCurrentAlert(); return; }
    if (event.target.closest('#wp-alert-snooze')) { snoozeCurrentAlert(); return; }
    // While bulk-deleting, this delegated listener handles exactly three things — cancel, delete,
    // and toggling a bubble's selection — and nothing else (no edit, no regenerate, no nav) should
    // be reachable, so this returns unconditionally rather than falling through to the branches below.
    if (selectMode) {
        const selectCancelBtn = event.target.closest('#wp-select-cancel');
        if (selectCancelBtn) {
            handleExitSelectMode();
            return;
        }
        const selectDeleteBtn = event.target.closest('#wp-select-delete');
        if (selectDeleteBtn) {
            if (!selectDeleteBtn.disabled) handleBulkDeleteMessages();
            return;
        }
        const selectableBubble = event.target.closest('.wp-message');
        if (selectableBubble && selectableBubble.dataset.index !== undefined) {
            handleSelectFromIndex(Number(selectableBubble.dataset.index));
        }
        return;
    }
    const inlineHelp = event.target.closest('.wp-inline-help');
    if (inlineHelp) {
        const appKey = inlineHelp.dataset.appKey;
        const settings = getSettings(SillyTavern.getContext().extensionSettings);
        renderAppHelpDialog(document.getElementById('wp-app-help'), {
            appKey,
            appLabel: resolveAppLabel(settings, appKey),
        });
        return;
    }
    // PromptOS masthead's NaraNet shortcut. NaraNet is a WeyStore download (defaultOff), so a phone
    // without it gets its store page instead of a dead button.
    if (event.target.closest('[data-open-naranet]')) {
        const settings = getSettings(SillyTavern.getContext().extensionSettings);
        if (externalApp('nara-network') && isAppInstalled(settings, 'nara-network')) openHomeApp('nara-network');
        else openWeyStorePage('nara-network');
        return;
    }
    // In-app header controls that replaced the shared app bar's buttons for these apps.
    if (event.target.closest('[data-kressa-open-settings]')) {
        showScreen('kressa-settings');
        return;
    }
    if (event.target.closest('[data-discorgi-open-settings]')) {
        showScreen('discorgi-settings');
        return;
    }
    if (event.target.closest('[data-discorgi-action="all"]')) {
        const context = SillyTavern.getContext();
        getSettings(context.extensionSettings).discorgiExcludedChannels = [];
        queueWeyPhoneSave(context);
        showScreen('discorgi-settings');
        return;
    }
    const narrativeTab = event.target.closest('[data-narrative-tab]');
    if (narrativeTab) {
        currentNarrativeTab = narrativeTab.dataset.narrativeTab;
        renderNarrativeScreenNow();
        // Another tab may have changed the narrator or OOC mode while this section was away.
        if (currentNarrativeTab === 'style' || currentNarrativeTab === 'modes') void refreshNarratorScreen();
        return;
    }
    // Gemini word-filter README: a static page, so it opens/closes here instead of going through
    // handleNarrativeAction (no prompt rebuild, no spinner, no "settings updated" toast). Opening
    // starts at the top; closing lands back on the Gemini card the player came from rather than
    // dumping them at the top of Home.
    const narrativeGuideToggle = event.target.closest('[data-narrative-guide]');
    if (narrativeGuideToggle) {
        const opening = narrativeGuideToggle.dataset.narrativeGuide === 'open';
        narrativeGuide = opening;
        if (opening) narrativeDoseArmed = false;
        renderNarrativeScreenNow();
        const body = document.getElementById('wp-screen-body');
        if (opening) body?.scrollTo({ top: 0 });
        else if (narrativeErrorHelp) focusErrorHelpHeading();
        else body?.querySelector('.wp-narrative-gemini-card')?.scrollIntoView({ block: 'center' });
        return;
    }
    // PromptOS "?" explainers (Course correction), shown in the phone's shared notice dialog.
    const narrativeHelp = event.target.closest('[data-narrative-help]');
    if (narrativeHelp) {
        const help = NARRATIVE_HELP[narrativeHelp.dataset.narrativeHelp];
        if (help) renderNoticeDialog(document.getElementById('wp-app-help'), help);
        return;
    }
    const narrativeAction = event.target.closest('[data-narrative-action]');
    if (narrativeAction) {
        void handleNarrativeAction(narrativeAction);
        return;
    }
    // --- Settings app controls ---
    const editDraftButton = event.target.closest('#wp-copycat-edit-draft');
    if (editDraftButton) {
        const editor = document.getElementById('wp-understudy-draft');
        const preview = document.getElementById('wp-copycat-draft-preview');
        const editing = editor.hidden;
        editor.hidden = !editing;
        preview.hidden = editing;
        preview.innerHTML = formatCopycatReading(editor.value);
        editDraftButton.textContent = editing ? 'Done editing' : 'Edit text';
        editDraftButton.setAttribute('aria-expanded', String(editing));
        if (editing) editor.focus();
        return;
    }
    if (event.target.closest('#wp-texting-all-settings')) {
        showScreen('settings-app');
        return;
    }
    const wallpaperSwatch = event.target.closest('.wp-wallpaper-swatch');
    if (wallpaperSwatch) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.ui.wallpaper = wallpaperSwatch.dataset.wallpaper;
        queueWeyPhoneSave(context);
        applyWallpaper();
        if (currentView === 'settings-app') showScreen('settings-app');
        return;
    }
    const naraUndoBtn = event.target.closest('[data-wp-nara-undo]');
    if (naraUndoBtn) {
        const task = naraUndoBtn.dataset.wpNaraUndo;
        if (task) {
            markNaraUndone(task);
            if (globalThis.naraNet?.clearTaskOverride) {
                globalThis.naraNet.clearTaskOverride(task);
            } else {
                globalThis.naraNet?.setTask?.(task, 'app');
            }
            if (currentView === 'settings-app' || currentView === 'understudy-settings') showScreen(currentView);
            else if (currentView === 'pawxai') renderPawXaiScreenNow();
        }
        return;
    }
    const useCurrentModelBtn = event.target.closest('.wp-settings-use-current-model');
    if (useCurrentModelBtn) {
        const input = document.getElementById(useCurrentModelBtn.dataset.inputId);
        if (input) {
            input.value = SillyTavern.getContext().getChatCompletionModel?.() ?? '';
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
    }
    const quickfillBtn = event.target.closest('.wp-model-quickfill');
    if (quickfillBtn) {
        // Each quick-fill names its target explicitly because the main Settings screen now has
        // independent Sync and texting inputs alongside Kressa's separate model input.
        const input = document.getElementById(quickfillBtn.dataset.inputId);
        if (input) {
            input.value = quickfillBtn.dataset.model;
            document.querySelectorAll('.wp-model-select').forEach(select => {
                if (select.dataset.inputId === input.id) {
                    if (input.value && !Array.from(select.options).some(option => option.value === input.value)) select.add(new Option(input.value, input.value));
                    select.value = input.value;
                }
            });
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
    }
    const logCopyBtn = event.target.closest('#wp-settings-log-copy');
    if (logCopyBtn) {
        const text = getLogLines().map(l => `[${formatClockTime(l.timestamp)}] ${l.message}`).join('\n');
        navigator.clipboard?.writeText(text).then(
            () => wpToast('success', 'Logs copied.'),
            () => wpToast('error', 'Could not copy logs.'),
        );
        return;
    }
    const calcKey = event.target.closest('.wp-calc-key');
    if (calcKey) {
        calcState = reduceKeypress(calcState, calcKey.dataset.calcKey);
        updateCalculatorDisplay(calcState);
        return;
    }
    if (event.target.closest('#wp-calc-settings-button')) {
        showScreen('calculator-settings');
        return;
    }
    if (event.target.closest('#wp-calc-settings-back')) {
        showScreen('calculator');
        return;
    }
    const calcPalette = event.target.closest('.wp-calc-palette-button');
    if (calcPalette) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.calculatorPalette = calcPalette.dataset.calcPalette;
        queueWeyPhoneSave(context);
        showScreen('calculator-settings');
        return;
    }
    const mienSettings = event.target.closest('#wp-mien-settings');
    if (mienSettings) {
        mienSettingsOpen = !mienSettingsOpen;
        mienSettings.setAttribute('aria-expanded', String(mienSettingsOpen));
        document.getElementById('wp-mien-options').hidden = !mienSettingsOpen;
        return;
    }
    if (event.target.closest('#wp-mien-refresh, #wp-mien-retry')) {
        refreshMienGallery();
        return;
    }
    if (event.target.closest('#wp-mien-nsfw')) {
        void toggleMienNsfw();
        return;
    }
    if (event.target.closest('#wp-mien-unlock')) {
        showPlusKeyDialog(document.getElementById('wp-panel'), { onSubmit: unlockWithPlusKey });
        return;
    }
    const mienArtOption = event.target.closest('.wp-mien-art-opt');
    if (mienArtOption) {
        void setMienArt(mienArtOption.dataset.mienArt);
        return;
    }
    if (event.target.closest('#wp-create-group-button')) {
        createSelectedGroup();
        return;
    }
    if (event.target.closest('#wp-capture-last-roleplay')) {
        void captureExistingRoleplay({ all: false });
        return;
    }
    if (event.target.closest('#wp-import-roleplay-texts')) {
        if (window.confirm('Scan the active roleplay and copy every compatible phone block into chat-scoped WeyPhone threads? The original text remains in the roleplay.')) {
            void captureExistingRoleplay({ all: true });
        }
        return;
    }
    // The header's expand button, or a tap on the expression in the preview box itself, opens the full-screen view.
    if (event.target.closest('#wp-mien-fullscreen') || event.target.closest('.wp-mien-preview img')) {
        mienFullscreen = true;
        renderMienScreenNow();
        return;
    }
    if (event.target.closest('#wp-mien-fullscreen-exit')) {
        mienFullscreen = false;
        renderMienScreenNow();
        return;
    }
    if (event.target.closest('#wp-mien-prev')) {
        stepMienSelection(-1);
        return;
    }
    if (event.target.closest('#wp-mien-next')) {
        stepMienSelection(1);
        return;
    }
    const mienThumb = event.target.closest('.wp-mien-thumb');
    if (mienThumb) {
        currentMienIndex = Number(mienThumb.dataset.mienIndex) || 0;
        mienAppliedLabel = '';
        renderMienScreenNow();
        return;
    }
    if (event.target.closest('#wp-mien-apply')) {
        applyCurrentMienExpression();
        return;
    }
    if (event.target.closest('#wp-mien-lock')) {
        toggleMienLock();
        return;
    }
    const mienWear = event.target.closest('#wp-mien-wear');
    if (mienWear) {
        void runMienWardrobe(mienWear.dataset.mienWear === 'off' ? 'off' : 'wear');
        return;
    }
    if (event.target.closest('#wp-mien-stick')) {
        void runMienWardrobe('stick');
        return;
    }
    // Duo cards: browse another sprite set (who's showing). Lands on the same outfit there if it has one.
    const mienSet = event.target.closest('.wp-mien-cast-pill');
    if (mienSet && currentMienGallery) {
        const set = mienSet.dataset.mienSet;
        const current = currentMienGallery.outfits?.find(outfit => outfit.id === currentMienGallery.selectedOutfitId);
        const inSet = currentMienGallery.outfits?.filter(outfit => outfit.set === set) ?? [];
        const target = inSet.find(outfit => outfit.label === current?.label) ?? inSet[0];
        if (target) {
            currentMienGallery = selectMienOutfit(currentMienGallery, target.id);
            currentMienIndex = 0;
            mienAppliedLabel = '';
            renderMienScreenNow();
        }
        return;
    }
    const noteRow = event.target.closest('.wp-note-row');
    if (noteRow) {
        currentNoteId = noteRow.dataset.noteId;
        showScreen('note-editor');
        return;
    }
    const noteAddBtn = event.target.closest('#wp-note-add');
    if (noteAddBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const note = createNote(settings);
        queueWeyPhoneSave(context);
        currentNoteId = note.id;
        showScreen('note-editor');
        const textarea = document.getElementById('wp-note-text');
        if (textarea) textarea.focus();
        return;
    }
    const noteDeleteBtn = event.target.closest('#wp-note-delete');
    if (noteDeleteBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        deleteNote(settings, noteDeleteBtn.dataset.noteId);
        queueWeyPhoneSave(context);
        showScreen('notes');
        return;
    }
    // Clock: open the sound picker from an editor.
    const chooseBtn = event.target.closest('.wp-clock-choose');
    if (chooseBtn) {
        openPicker(chooseBtn.dataset.picker);
        return;
    }
    // Clock picker: preview a sound.
    const previewBtn = event.target.closest('.wp-picker-preview');
    if (previewBtn) {
        previewSound(previewBtn.dataset.previewUrl);
        return;
    }
    // Clock picker: pick a sound row (empty url = default beep).
    const soundRow = event.target.closest('.wp-picker-row');
    if (soundRow) {
        setPickerValue(soundRow.dataset.soundUrl || '');
        return;
    }
    // Clock picker: pick an image (empty url = no image).
    const imagePick = event.target.closest('.wp-picker-image, .wp-picker-none');
    if (imagePick) {
        setPickerValue(imagePick.dataset.imageUrl || '');
        return;
    }
    // Clock picker: open the greetings folder.
    if (event.target.closest('#wp-picker-greetings-btn')) {
        imgLevel = 'greetings';
        showScreen('clock-picker');
        return;
    }
    // Clock picker: back from greetings to the root list.
    if (event.target.closest('#wp-picker-greetings-back')) {
        imgLevel = 'root';
        showScreen('clock-picker');
        return;
    }
    // Clock picker: open a character's costumes (probe their folders).
    const charBtn = event.target.closest('.wp-picker-char-btn');
    if (charBtn) {
        const name = charBtn.dataset.imgChar;
        imgLevel = 'char';
        imgChar = name;
        imgCostumeData = null;
        showScreen('clock-picker');
        probeCostumes(name).then(data => {
            if (currentView === 'clock-picker' && imgLevel === 'char' && imgChar === name) {
                imgCostumeData = data;
                showScreen('clock-picker');
            }
        });
        return;
    }
    // Clock picker: back from a character's costumes to the root list.
    if (event.target.closest('#wp-picker-char-back')) {
        imgLevel = 'root';
        imgChar = null;
        imgCostumeData = null;
        showScreen('clock-picker');
        return;
    }
    // Clock picker: use a pasted URL.
    if (event.target.closest('#wp-picker-url-use')) {
        const input = document.getElementById('wp-picker-url-input');
        setPickerValue((input?.value || '').trim());
        return;
    }
    // Clock: switch between the Timers and Alarms tabs.
    const clockTab = event.target.closest('.wp-clock-tab');
    if (clockTab) {
        currentClockTab = clockTab.dataset.clockTab === 'alarms' ? 'alarms' : 'timers';
        showScreen('clock');
        return;
    }
    // Clock: the Time-source control. Pressing either segment TOGGLES (you only touch it to change
    // it), and it drives BOTH the phone's displayed clock and the default mode for new timers/alarms.
    const defaultModeBtn = event.target.closest('.wp-clock-default-btn');
    if (defaultModeBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const next = getDefaultTimeMode(settings) === TIME_MODE.RP ? TIME_MODE.REAL : TIME_MODE.RP;
        setDefaultTimeMode(settings, next);
        settings.ui.rpClockEnabled = (next === TIME_MODE.RP); // phone clock follows the same switch
        queueWeyPhoneSave(context);
        renderStatusBarNow();
        // The same control also sits in Settings -> Phone & Clock; redraw whichever screen it was on.
        showScreen(currentView === 'settings-app' ? 'settings-app' : 'clock');
        return;
    }
    // Settings -> Phone & Clock: jump to the Clock app (timers and alarms share the switch above).
    if (event.target.closest('#wp-settings-open-clock')) {
        showScreen('clock');
        return;
    }
    // Clock: open the editor on a fresh, unsaved draft (persisted only if Create is pressed).
    // A new timer starts on the app default (concrete Real/Roleplay); with no chat it can only be Real.
    if (event.target.closest('#wp-timer-add')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const startMode = context.chatId ? getDefaultTimeMode(settings) : TIME_MODE.REAL;
        timerDraft = { id: null, name: '', durationSeconds: 600, timeMode: startMode, soundUrl: '', imageUrl: '' };
        timerDraftIsNew = true;
        showScreen('timer-editor');
        return;
    }
    // Clock: commit a brand-new timer (draft -> stored). RP timers are scoped to the current chat.
    if (event.target.closest('#wp-timer-create-btn')) {
        if (!timerDraft) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const isRp = effectiveTimeMode(settings, timerDraft) === 'rp';
        if (isRp && !context.chatId) { wpToast('info', 'Open a roleplay chat to use roleplay time.'); return; }
        createTimer(settings, {
            name: timerDraft.name,
            durationSeconds: timerDraft.durationSeconds,
            timeMode: timerDraft.timeMode,
            soundUrl: timerDraft.soundUrl,
            imageUrl: timerDraft.imageUrl,
            chatId: isRp ? context.chatId : null,
        });
        queueWeyPhoneSave(context);
        timerDraft = null;
        timerDraftIsNew = false;
        showScreen('clock');
        return;
    }
    // Clock: save edits to an existing timer (draft -> stored).
    if (event.target.closest('#wp-timer-save-btn')) {
        if (!timerDraft?.id) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const isRp = effectiveTimeMode(settings, timerDraft) === 'rp';
        if (isRp && !context.chatId) { wpToast('info', 'Open a roleplay chat to use roleplay time.'); return; }
        updateTimer(settings, timerDraft.id, {
            name: timerDraft.name,
            durationSeconds: timerDraft.durationSeconds,
            timeMode: timerDraft.timeMode,
            soundUrl: timerDraft.soundUrl,
            imageUrl: timerDraft.imageUrl,
            chatId: isRp ? context.chatId : null,
        });
        // A timer switched to real time can't keep a persisted RP run; clear it and its live state.
        if (!isRp) {
            const timer = getTimer(settings, timerDraft.id);
            if (timer) timer.run = null;
            timerRuntime.delete(timerDraft.id);
        }
        // Keep an idle timer's shown remaining in step with a changed duration (don't disturb a run).
        const rt = timerRuntime.get(timerDraft.id);
        if (!rt || rt.state === 'idle') timerRuntime.set(timerDraft.id, { state: 'idle', mode: isRp ? 'rp' : 'real', endTime: 0, startMoment: null, baseSeconds: timerDraft.durationSeconds, remainingSeconds: timerDraft.durationSeconds });
        queueWeyPhoneSave(context);
        timerDraft = null;
        showScreen('clock');
        return;
    }
    // Clock: delete from within the timer editor.
    const timerDeleteBtn = event.target.closest('#wp-timer-delete-btn');
    if (timerDeleteBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const id = timerDeleteBtn.dataset.timerId;
        deleteTimer(settings, id);
        timerRuntime.delete(id);
        queueWeyPhoneSave(context);
        timerDraft = null;
        timerDraftIsNew = false;
        showScreen('clock');
        return;
    }
    // Clock: a timer card control (start/pause/continue/reset/+1/edit/delete).
    const timerBtnEl = event.target.closest('.wp-timer-btn');
    if (timerBtnEl) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const id = timerBtnEl.dataset.timerId;
        const timer = getTimer(settings, id);
        if (!timer) return;
        const rpMoment = currentRpMoment(context.chat);
        switch (timerBtnEl.dataset.action) {
            case 'start': startTimer(timer, settings, rpMoment); break;
            case 'pause': pauseTimer(timer, settings, rpMoment); break;
            case 'continue': continueTimer(timer, settings, rpMoment); break;
            case 'reset': resetTimer(timer); break;
            case 'addminute': addMinuteTimer(timer); break;
            case 'edit':
                // Edit a copy so back = discard changes; Save commits it. Resolve any legacy
                // 'default' mode to its concrete Real/Roleplay so the editor reflects reality.
                timerDraft = { ...timer, timeMode: effectiveTimeMode(settings, timer) };
                timerDraftIsNew = false;
                showScreen('timer-editor');
                return;
            case 'delete':
                deleteTimer(settings, id);
                timerRuntime.delete(id);
                queueWeyPhoneSave(context);
                showScreen('clock');
                return;
        }
        // Real timers keep run state in memory only; RP timers persist theirs so a reload resumes.
        if (effectiveTimeMode(settings, timer) === 'rp') persistRpTimerRun(timer, context);
        showScreen('clock');
        return;
    }
    // Clock: open the editor on a fresh, unsaved alarm draft. A new alarm starts on the app default
    // (concrete Real/Roleplay); with no chat it can only be Real.
    if (event.target.closest('#wp-alarm-add')) {
        const addContext = SillyTavern.getContext();
        const addSettings = getSettings(addContext.extensionSettings);
        const startMode = addContext.chatId ? getDefaultTimeMode(addSettings) : TIME_MODE.REAL;
        alarmDraft = {
            id: null, title: '', hour: 7, minute: 0, kind: RECURRENCE.NEXT, date: null,
            weekDays: [], nthWeek: 1, nthDay: 1, month: 1, day: 1,
            timeMode: startMode, soundUrl: '', imageUrl: '', enabled: true,
        };
        alarmDraftIsNew = true;
        showScreen('alarm-editor');
        return;
    }
    // Clock: commit a brand-new alarm (createAlarm reads only the known fields; id/enabled ignored).
    // RP alarms are scoped to the current chat.
    if (event.target.closest('#wp-alarm-create-btn')) {
        if (!alarmDraft) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const isRp = effectiveTimeMode(settings, alarmDraft) === 'rp';
        if (isRp && !context.chatId) { wpToast('info', 'Open a roleplay chat to use roleplay time.'); return; }
        createAlarm(settings, { ...alarmDraft, chatId: isRp ? context.chatId : null });
        queueWeyPhoneSave(context);
        syncAlarmTick(settings); // a new enabled real alarm needs the checker running
        alarmDraft = null;
        alarmDraftIsNew = false;
        showScreen('clock');
        return;
    }
    // Clock: save edits to an existing alarm.
    if (event.target.closest('#wp-alarm-save-btn')) {
        if (!alarmDraft?.id) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const isRp = effectiveTimeMode(settings, alarmDraft) === 'rp';
        if (isRp && !context.chatId) { wpToast('info', 'Open a roleplay chat to use roleplay time.'); return; }
        updateAlarm(settings, alarmDraft.id, {
            title: alarmDraft.title, hour: alarmDraft.hour, minute: alarmDraft.minute,
            kind: alarmDraft.kind, date: alarmDraft.date, weekDays: alarmDraft.weekDays,
            nthWeek: alarmDraft.nthWeek, nthDay: alarmDraft.nthDay, month: alarmDraft.month, day: alarmDraft.day,
            timeMode: alarmDraft.timeMode, soundUrl: alarmDraft.soundUrl, imageUrl: alarmDraft.imageUrl,
            chatId: isRp ? context.chatId : null,
        });
        alarmNextFire.delete(alarmDraft.id); // recompute next fire from the edited schedule
        const editedAlarm = getAlarm(settings, alarmDraft.id);
        if (editedAlarm) editedAlarm.rpArm = null; // re-arm RP alarms against the edited schedule
        queueWeyPhoneSave(context);
        syncAlarmTick(settings);
        alarmDraft = null;
        showScreen('clock');
        return;
    }
    // Clock: delete from within the alarm editor.
    const alarmDeleteBtn = event.target.closest('#wp-alarm-delete-btn');
    if (alarmDeleteBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        alarmNextFire.delete(alarmDeleteBtn.dataset.alarmId);
        deleteAlarm(settings, alarmDeleteBtn.dataset.alarmId);
        queueWeyPhoneSave(context);
        syncAlarmTick(settings);
        alarmDraft = null;
        alarmDraftIsNew = false;
        showScreen('clock');
        return;
    }
    // Clock: tap an alarm card body to edit it (works on a copy so back = discard changes).
    const alarmMain = event.target.closest('.wp-alarm-main');
    if (alarmMain) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const alarm = getAlarm(settings, alarmMain.dataset.alarmId);
        if (!alarm) return;
        // Resolve any legacy 'default' mode to concrete so the editor reflects reality.
        alarmDraft = { ...alarm, weekDays: [...(alarm.weekDays ?? [])], timeMode: effectiveTimeMode(settings, alarm) };
        alarmDraftIsNew = false;
        showScreen('alarm-editor');
        return;
    }
    // Clock: delete an alarm straight from its card.
    const alarmDel = event.target.closest('.wp-alarm-del');
    if (alarmDel) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        alarmNextFire.delete(alarmDel.dataset.alarmId);
        deleteAlarm(settings, alarmDel.dataset.alarmId);
        queueWeyPhoneSave(context);
        syncAlarmTick(settings);
        showScreen('clock');
        return;
    }
    // Clock: toggle a weekday chip in the alarm editor (draft + class only, no re-render).
    const alarmDay = event.target.closest('.wp-alarm-day');
    if (alarmDay) {
        if (!alarmDraft) return;
        if (!Array.isArray(alarmDraft.weekDays)) alarmDraft.weekDays = [];
        const day = Number(alarmDay.dataset.weekday);
        const at = alarmDraft.weekDays.indexOf(day);
        if (at === -1) alarmDraft.weekDays.push(day); else alarmDraft.weekDays.splice(at, 1);
        alarmDay.classList.toggle('wp-selected');
        return;
    }
    if (event.target.closest('#wp-app-names-button')) {
        showScreen('app-names');
        return;
    }
    if (event.target.closest('#wp-community-contacts-button')) {
        communityPickerState.selectedBooks.clear();
        communityPickerState.candidates = [];
        communityPickerState.selectedCandidates.clear();
        showScreen('community-contacts-books');
        return;
    }
    if (event.target.closest('#wp-community-scan-button')) {
        (async () => {
            const context = SillyTavern.getContext();
            const results = await Promise.all([...communityPickerState.selectedBooks].map(async name => {
                try {
                    const book = await context.loadWorldInfo(name);
                    return scanBookForCandidates(book, name);
                } catch (error) {
                    console.warn(`[WeyPhone] Could not scan lorebook "${name}":`, error);
                    return [];
                }
            }));
            communityPickerState.candidates = results.flat();
            // A mixed lorebook can surface locations and backstory entries alongside people.
            // Start with nothing checked so every imported contact is an explicit user choice.
            communityPickerState.selectedCandidates.clear();
            if (communityPickerState.candidates.length === 0) {
                wpToast('info', 'No named entries with body text found in the selected lorebook(s).');
            }
            showScreen('community-contacts-pick');
        })();
        return;
    }
    if (event.target.closest('#wp-community-add-button')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const existingKeys = new Set(getCommunityContacts(settings).map(c => `${c.name.toLowerCase()}|${c.lorebookName.toLowerCase()}`));
        const picked = communityPickerState.candidates.filter(c =>
            communityPickerState.selectedCandidates.has(`${c.name.toLowerCase()}|${c.lorebookName.toLowerCase()}`) &&
            !existingKeys.has(`${c.name.toLowerCase()}|${c.lorebookName.toLowerCase()}`));
        const added = addCommunityContacts(settings, picked);
        queueWeyPhoneSave(context);
        contactLorebookState.ready = false; // force a reload so the new book(s) resolve for messaging
        wpToast('success', `Added ${added} ${added === 1 ? 'contact' : 'contacts'}.`);
        showScreen('settings-app');
        return;
    }
    if (event.target.closest('#wp-community-delete-button')) {
        communityPickerState.selectedDeletes.clear();
        showScreen('community-contacts-delete');
        return;
    }
    if (event.target.closest('#wp-community-delete-confirm')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const deleted = deleteCommunityContacts(settings, communityPickerState.selectedDeletes);
        communityPickerState.selectedDeletes.clear();
        queueWeyPhoneSave(context);
        contactLorebookState.ready = false;
        wpToast('success', `Deleted ${deleted} community ${deleted === 1 ? 'contact' : 'contacts'}.`);
        showScreen('settings-app');
        return;
    }
    if (event.target.closest('#wp-character-wallpapers-button')) {
        showScreen('character-wallpapers');
        return;
    }
    if (event.target.closest('#wp-greetings-wallpapers-button')) {
        wallpaperFolder = 'Weyland';
        wallpaperFolderItems = null;
        showScreen('folder-wallpapers');
        void loadWallpaperFolder('Weyland');
        return;
    }
    if (event.target.closest('#wp-fffox-wallpapers-button')) {
        wallpaperFolder = 'FFFox';
        wallpaperFolderItems = null;
        showScreen('folder-wallpapers');
        void loadWallpaperFolder('FFFox');
        return;
    }
    const characterWallpaper = event.target.closest('.wp-character-wallpaper-card');
    if (characterWallpaper) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.ui.wallpaper = characterWallpaper.dataset.wallpaperUrl;
        queueWeyPhoneSave(context);
        applyWallpaper();
        showScreen('character-wallpapers');
        return;
    }
    const folderWallpaper = event.target.closest('.wp-folder-wallpaper-card');
    if (folderWallpaper) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.ui.wallpaper = folderWallpaper.dataset.wallpaperUrl;
        queueWeyPhoneSave(context);
        applyWallpaper();
        showScreen('folder-wallpapers');
        return;
    }
    const pawxaiTab = event.target.closest('.wp-pawxai-tab');
    if (pawxaiTab) {
        if (pawxaiTab.dataset.pawxaiTab === 'saved' && currentPawXaiTab !== 'saved') currentPawXaiSavedCharacter = null;
        currentPawXaiTab = pawxaiTab.dataset.pawxaiTab;
        renderPawXaiScreenNow();
        return;
    }
    if (event.target.closest('#wp-pawxai-refresh-source')) {
        renderPawXaiScreenNow();
        wpToast('success', 'Latest character message checked.', 'PawXai');
        return;
    }
    // Edits-panel choice buttons. They replace the old dropdowns, so they write the same
    // settings keys and redraw in place - the blurb under the row is derived from the value.
    if (event.target.closest('#wp-catnip-open')) {
        const context = SillyTavern.getContext();
        showCatnipJar(document.getElementById('wp-panel'), {
            getConfig: () => getSettings(context.extensionSettings).understudy,
            save: () => queueWeyPhoneSave(context),
            getNote: () => understudyFeedback,
            setNote: note => { understudyFeedback = note; },
            onClose: () => { if (currentView === 'understudy') renderUnderstudyScreenNow(); },
        });
        return;
    }
    const copycatChoice = event.target.closest('[data-copycat-choice]');
    if (copycatChoice) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const key = copycatChoice.dataset.copycatChoice === 'scope' ? 'scope' : 'narrator';
        settings.understudy[key] = String(copycatChoice.dataset.value ?? '');
        queueWeyPhoneSave(context);
        renderUnderstudyScreenNow();
        return;
    }
    const copycatNav = event.target.closest('[data-copycat-view]');
    if (copycatNav) {
        const next = copycatNav.dataset.copycatView;
        if (next === 'settings') {
            showScreen('understudy-settings');
        } else {
            understudySection = next === 'edits' ? 'edits' : 'stage';
            showScreen('understudy');
        }
        return;
    }
    if (event.target.closest('#wp-understudy-refresh')) {
        refreshUnderstudyTarget();
        return;
    }
    if (event.target.closest('#wp-understudy-run')) {
        runUnderstudyRewrite();
        return;
    }
    if (event.target.closest('#wp-understudy-cancel')) {
        understudyAbort?.abort();
        return;
    }
    if (event.target.closest('#wp-understudy-apply')) {
        applyUnderstudyDraft();
        return;
    }
    if (event.target.closest('#wp-understudy-tab-original')) {
        understudyShowOriginal = true;
        renderUnderstudyScreenNow();
        return;
    }
    if (event.target.closest('#wp-understudy-tab-take')) {
        understudyShowOriginal = false;
        renderUnderstudyScreenNow();
        return;
    }
    const readingStep = event.target.closest('#wp-understudy-reading-prev, #wp-understudy-reading-next');
    if (readingStep) {
        const context = SillyTavern.getContext();
        const message = context.chat?.[findUnderstudyTargetIndex(context)];
        if (message) {
            const readings = understudyReadings(message);
            const delta = readingStep.id === 'wp-understudy-reading-next' ? 1 : -1;
            understudySourceSwipe = Math.max(0, Math.min(readings.length - 1, understudyPickedReading(message) + delta));
            // Changing the source invalidates any draft written from the previous one.
            understudyDraft = '';
            understudyTake = 0;
            understudyShowOriginal = false;
            understudyApplied = false;
            renderUnderstudyScreenNow();
        }
        return;
    }
    if (event.target.closest('#wp-understudy-discard')) {
        understudyDraft = '';
        understudyError = '';
        understudyApplied = false;
        understudyShowOriginal = false;
        renderUnderstudyScreenNow();
        return;
    }
    if (event.target.closest('#wp-pawxai-generate')) {
        runPawXaiGeneration();
        return;
    }
    const pawxaiCharacterRow = event.target.closest('.wp-pawxai-character-row');
    if (pawxaiCharacterRow) {
        currentPawXaiSavedCharacter = pawxaiCharacterRow.dataset.pawxaiCharacter;
        renderPawXaiScreenNow();
        return;
    }
    if (event.target.closest('.wp-pawxai-library-back')) {
        currentPawXaiSavedCharacter = null;
        renderPawXaiScreenNow();
        return;
    }
    const pawxaiCopyResult = event.target.closest('.wp-pawxai-copy');
    if (pawxaiCopyResult) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const result = settings.pawxai?.lastRun?.prompts?.[Number(pawxaiCopyResult.dataset.pawxaiResultIndex)];
        if (result?.prompt) copyPawXaiText(result.prompt);
        return;
    }
    const pawxaiSaveResult = event.target.closest('.wp-pawxai-save');
    if (pawxaiSaveResult) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const lastRun = settings.pawxai?.lastRun;
        const result = lastRun?.prompts?.[Number(pawxaiSaveResult.dataset.pawxaiResultIndex)];
        if (!result?.prompt) return;
        savePawXaiPrompt(settings, {
            characterName: lastRun.characterName,
            title: result.title,
            prompt: result.prompt,
            sourceExcerpt: lastRun.sourceExcerpt,
        });
        queueWeyPhoneSave(context);
        wpToast('success', `Saved under ${lastRun.characterName}.`, 'PawXai');
        return;
    }
    const pawxaiDeleteResult = event.target.closest('.wp-pawxai-delete-result');
    if (pawxaiDeleteResult) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const prompts = settings.pawxai?.lastRun?.prompts;
        const index = Number(pawxaiDeleteResult.dataset.pawxaiResultIndex);
        if (Array.isArray(prompts) && Number.isInteger(index) && index >= 0 && index < prompts.length) {
            prompts.splice(index, 1);
            queueWeyPhoneSave(context);
            renderPawXaiScreenNow();
        }
        return;
    }
    const pawxaiCopySaved = event.target.closest('.wp-pawxai-copy-saved');
    if (pawxaiCopySaved) {
        const settings = getSettings(SillyTavern.getContext().extensionSettings);
        const entry = settings.pawxai?.savedPrompts?.find(item => item.id === pawxaiCopySaved.dataset.pawxaiSavedId);
        if (entry) copyPawXaiText(entry.prompt);
        return;
    }
    const pawxaiDeleteSaved = event.target.closest('.wp-pawxai-delete-saved');
    if (pawxaiDeleteSaved) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (deletePawXaiPrompt(settings, pawxaiDeleteSaved.dataset.pawxaiSavedId)) {
            if (!settings.pawxai.savedPrompts.some(entry => entry.characterName === currentPawXaiSavedCharacter)) currentPawXaiSavedCharacter = null;
            queueWeyPhoneSave(context);
            renderPawXaiScreenNow();
        }
        return;
    }
    const contactRow = event.target.closest('.wp-contact-row');
    if (contactRow) {
        currentContactName = contactRow.dataset.contactName;
        showScreen('contact-detail');
        return;
    }
    const contactMessageBtn = event.target.closest('#wp-contact-message-btn');
    if (contactMessageBtn) {
        if (contactMessageBtn.disabled) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const castName = contactMessageBtn.dataset.contactName;
        const entry = getCombinedContactEntries(settings, {}).find(item => item.name === castName);
        if (!entry) return;
        const capability = resolveContactCapability(context, entry);
        if (!capability.messageable) return;
        const resolved = capability.resolvedName;
        const existingThreads = getThreadsFor(settings, resolved);
        if (existingThreads.length > 0) {
            // Resume their most recent thread rather than silently stacking new ones.
            if (capability.lorebookContact) {
                existingThreads[0].lorebookContact = true;
                existingThreads[0].lorebookName = capability.lorebookName;
            }
            currentConversationId = existingThreads[0].id;
            queueWeyPhoneSave(context);
            showScreen('conversation');
        } else {
            handleStartConversation(resolved, {
                lorebookContact: capability.lorebookContact,
                lorebookName: capability.lorebookName,
            });
        }
        return;
    }
    if (event.target.closest('[data-folder-close]')) {
        setHomeFolderOpen(document.getElementById('wp-screen-body'), null, false);
        return;
    }
    const folderTile = event.target.closest('.wp-folder-tile');
    if (folderTile) {
        setHomeFolderOpen(document.getElementById('wp-screen-body'), folderTile.dataset.folder, true);
        return;
    }
    const appTile = event.target.closest('.wp-app-tile');
    if (appTile) {
        if (appTile.dataset.action === 'unified-sync') {
            if (!appTile.disabled) runUnifiedRefresh();
            return;
        }
        if (appTile.classList.contains('wp-app-tile-tier-locked')) {
            showTierLockedNotice(appTile.dataset.app);
            return;
        }
        if (appTile.classList.contains('wp-app-tile-disabled')) {
            wpToast('info', 'This app is only available when there\'s an active roleplay chat open.');
            return;
        }
        const appKey = appTile.dataset.app;
        const app = getApp(appKey);
        const external = app ? null : externalApp(appKey);
        if (external) {
            if (typeof external.mount === 'function') {
                currentExternalAppKey = appKey;
                showScreen('external-app');
                return;
            }
            // Legacy external apps own an overlay, so put the phone away first.
            document.dispatchEvent(new CustomEvent('weyphone:put-away'));
            try {
                Promise.resolve(external.open()).catch(error => {
                    console.warn(`[WeyPhone] ${external.label} could not open:`, error);
                    wpToast('error', `${external.label} could not open.`);
                });
            } catch (error) {
                console.warn(`[WeyPhone] ${external.label} could not open:`, error);
                wpToast('error', `${external.label} could not open.`);
            }
            return;
        }
        if (appKey === 'narrative') {
            narrativeCustom = null;
            narrativeGuide = false;
            narrativeErrorHelp = null;
        }
        // Mirrors openNotificationTarget's shade-entry behavior — any app tile opened directly
        // from the home screen should clear its own badge too, not just Messages. Guarded on a
        // truthy appKey because markAppNotificationsRead treats a missing key as "mark ALL apps
        // read"; a tile without data-app must never silently wipe every badge.
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (appKey) {
            markAppNotificationsRead(settings, context.chatId, appKey);
            queueWeyPhoneSave(context);
            renderShadeNow();
            renderLockScreenNow();
        }
        if (appKey === 'kressa') {
            openKressaConversation();
        } else if (appKey === 'weybooru') {
            void openWeybooruViewer();
        } else if (app?.screenView === 'phone-app') {
            currentPhoneApp = appKey;
            showScreen('phone-app');
        } else if (app) {
            showScreen(app.screenView);
        }
        return;
    }
    if (event.target.closest('[data-external-app-retry]')) {
        showScreen('external-app');
        return;
    }

    // Tappable like on a Chitter post — visual flair only (see lib/twitterLikes.js). Checked
    // before the author-link matcher so a like tap never navigates to a profile.
    const likeBtn = event.target.closest('.wp-twitter-like-btn');
    if (likeBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const cacheKey = currentView === 'twitter-profile'
            ? twitterCacheKey('profile', currentTwitterProfileCharacter)
            : twitterCacheKey('feed');
        const entry = getPhoneAppContent(settings, context.chatId, cacheKey);
        if (!entry?.content) return;
        setPhoneAppContent(settings, context.chatId, cacheKey, {
            ...entry,
            content: toggleLike(entry.content, Number(likeBtn.dataset.postIndex)),
        });
        queueWeyPhoneSave(context);
        rerenderTwitterScreenIfVisible(
            currentView === 'twitter-profile' ? 'profile' : 'feed',
            currentTwitterProfileCharacter,
        );
        return;
    }
    // Bookmark toggle — before the author-link matcher so a save tap never navigates. The
    // data attributes locate the content in the visible cache; savedPosts.js owns identity.
    const saveBtn = event.target.closest('.wp-save-btn');
    if (saveBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (saveBtn.dataset.postIndex !== undefined) {
            // A Chitter post (feed or profile view) — always saved under 'feed'.
            const cacheKey = currentView === 'twitter-profile'
                ? twitterCacheKey('profile', currentTwitterProfileCharacter)
                : twitterCacheKey('feed');
            const post = getPhoneAppContent(settings, context.chatId, cacheKey)?.content?.posts?.[Number(saveBtn.dataset.postIndex)];
            if (!post) return;
            toggleSaved(settings, 'feed', post);
            rerenderTwitterScreenIfVisible(currentView === 'twitter-profile' ? 'profile' : 'feed', currentTwitterProfileCharacter);
        } else {
            // A chronicle/chat/board item, addressed by section/item index in the visible cache.
            const item = getPhoneAppContent(settings, context.chatId, currentPhoneApp)
                ?.content?.sections?.[Number(saveBtn.dataset.sectionIndex)]?.items?.[Number(saveBtn.dataset.itemIndex)];
            if (!item) return;
            toggleSaved(settings, currentPhoneApp, item);
            rerenderPhoneAppScreenIfVisible(currentPhoneApp);
        }
        queueWeyPhoneSave(context);
        return;
    }
    const savedListBtn = event.target.closest('#wp-phone-app-saved-button');
    if (savedListBtn) {
        currentSavedAppKey = currentView === 'twitter-feed' ? 'feed' : currentPhoneApp;
        showScreen('saved-posts');
        return;
    }
    const savedRemoveBtn = event.target.closest('.wp-saved-remove');
    if (savedRemoveBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        unsave(settings, currentSavedAppKey, savedRemoveBtn.dataset.savedId);
        queueWeyPhoneSave(context);
        showScreen('saved-posts');
        return;
    }
    const followingLinkBtn = event.target.closest('#wp-twitter-following-link');
    if (followingLinkBtn) {
        showScreen('twitter-following');
        return;
    }
    if (event.target.closest('#wp-twitter-feed-link')) {
        showScreen('twitter-feed');
        return;
    }

    const followingItem = event.target.closest('.wp-twitter-following-item');
    if (followingItem) {
        currentTwitterProfileCharacter = followingItem.dataset.name;
        showScreen('twitter-profile');
        return;
    }
    // A feed post's avatar or name/handle header (lib/panel.js's twitterPostCardMarkup) — same
    // navigation as a Following-list item, just reached from a different screen.
    const postAuthorLink = event.target.closest('.wp-twitter-post-author-link');
    if (postAuthorLink) {
        currentTwitterProfileCharacter = postAuthorLink.dataset.name;
        showScreen('twitter-profile');
        return;
    }
    const phoneAppRefreshBtn = event.target.closest('#wp-phone-app-refresh-button');
    if (phoneAppRefreshBtn && !phoneAppRefreshBtn.disabled) {
        if (currentView === 'twitter-profile' && currentTwitterProfileCharacter) {
            runTwitterProfileGeneration(currentTwitterProfileCharacter);
        } else {
            // Every sync app's refresh button fires the same single-call sync — one API request
            // fills the whole phone, respecting users' limited daily message budget.
            runUnifiedRefresh();
        }
        return;
    }
    const regenerateButton = event.target.closest('#wp-regenerate-button');
    if (regenerateButton) {
        if (!regenerateButton.disabled) toggleRegenerateMenu();
        return;
    }
    const regenerateMenuItem = event.target.closest('.wp-popup-menu-item[data-action="regenerate"]');
    if (regenerateMenuItem) {
        closeRegenerateMenu();
        handleRegenerate();
        return;
    }
    const memoryMenuItem = event.target.closest('.wp-popup-menu-item[data-action="memory"]');
    if (memoryMenuItem) {
        closeRegenerateMenu();
        editingMemoryId = null;
        showScreen('memory');
        return;
    }
    const priorHistoryMenuItem = event.target.closest('.wp-popup-menu-item[data-action="prior-history"]');
    if (priorHistoryMenuItem) {
        closeRegenerateMenu();
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const conversation = getConversation(settings, currentConversationId);
        if (!conversation) return;
        const next = conversation.hasHistory === false;
        setContactHistorySettings(settings, currentConversationId, { hasHistory: next });
        queueWeyPhoneSave(context);
        wpToast('info', next
            ? `${conversation.charName} now remembers you in this thread.`
            : `${conversation.charName} no longer knows who this number belongs to.`);
        return;
    }
    const selectMenuItem = event.target.closest('.wp-popup-menu-item[data-action="select"]');
    if (selectMenuItem) {
        closeRegenerateMenu();
        handleEnterSelectMode();
        return;
    }
    const newThreadMenuItem = event.target.closest('.wp-popup-menu-item[data-action="new-thread"]');
    if (newThreadMenuItem) {
        closeRegenerateMenu();
        handleStartNewThread();
        return;
    }
    const switchThreadsMenuItem = event.target.closest('.wp-popup-menu-item[data-action="switch-threads"]');
    if (switchThreadsMenuItem) {
        closeRegenerateMenu();
        handleSwitchThreads();
        return;
    }
    const scrubRoleplayMenuItem = event.target.closest('.wp-popup-menu-item[data-action="scrub-roleplay"]');
    if (scrubRoleplayMenuItem) {
        closeRegenerateMenu();
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const conversation = getConversation(settings, currentConversationId);
        if (!conversation || !isConversationLinkedToChat(conversation, context.chatId)) return;
        let scrubbed = 0;
        for (const message of conversation.messages) {
            if (message.capturedFromRoleplay || message.suppressedFromRoleplay) continue;
            message.suppressedFromRoleplay = true;
            scrubbed++;
        }
        if (scrubbed > 0) {
            queueWeyPhoneSave(context);
            updateRegenerateEnabled(conversation);
            wpToast('success', `Scrubbed ${scrubbed} message${scrubbed === 1 ? '' : 's'} from roleplay injection. The WeyPhone chat is unchanged; future texts can still be sent.`);
        } else {
            wpToast('info', 'There are no unsent chatlog messages left to scrub.');
        }
        return;
    }
    const threadDetailsMenuItem = event.target.closest('.wp-popup-menu-item[data-action="thread-details"]');
    if (threadDetailsMenuItem) {
        closeRegenerateMenu();
        showScreen('thread-details');
        return;
    }
    const memoryAddBtn = event.target.closest('#wp-memory-add-button');
    if (memoryAddBtn) {
        handleAddMemory();
        return;
    }
    const memoryGenerateNowBtn = event.target.closest('#wp-memory-generate-now-button');
    if (memoryGenerateNowBtn) {
        if (!memoryGenerateNowBtn.disabled) handleGenerateMemoryNow();
        return;
    }
    const memoryRegenerateLastBtn = event.target.closest('#wp-memory-regenerate-last-button');
    if (memoryRegenerateLastBtn) {
        if (!memoryRegenerateLastBtn.disabled) handleRegenerateLastMemory();
        return;
    }
    const memoryPinBtn = event.target.closest('.wp-memory-pin-btn');
    if (memoryPinBtn) {
        handleToggleMemoryPin(memoryPinBtn.dataset.id, !memoryPinBtn.classList.contains('wp-memory-pinned'));
        return;
    }
    const memoryEditBtn = event.target.closest('.wp-memory-edit-btn');
    if (memoryEditBtn) {
        editingMemoryId = memoryEditBtn.dataset.id;
        rerenderMemoryScreen();
        return;
    }
    const memoryEditConfirm = event.target.closest('.wp-memory-edit-confirm');
    if (memoryEditConfirm) {
        handleConfirmMemoryEdit(memoryEditConfirm.dataset.id);
        return;
    }
    const memoryEditCancel = event.target.closest('.wp-memory-edit-cancel');
    if (memoryEditCancel) {
        editingMemoryId = null;
        rerenderMemoryScreen();
        return;
    }
    const memoryDeleteBtn = event.target.closest('.wp-memory-delete-btn');
    if (memoryDeleteBtn) {
        handleDeleteMemory(memoryDeleteBtn.dataset.id);
        return;
    }
    if (event.target.closest('#wp-request-reply-button')) {
        handleRequestReply();
        return;
    }
    const roleplayModeButton = event.target.closest('.wp-roleplay-mode-option');
    if (roleplayModeButton) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const conversation = getConversation(settings, currentConversationId);
        const mode = roleplayModeButton.dataset.roleplayMode;
        if (!conversation || !Object.values(ROLEPLAY_MODES).includes(mode)) return;
        const roleplayActive = isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId });
        if (mode !== ROLEPLAY_MODES.UNLINKED && !roleplayActive) {
            wpToast('info', 'Open a main roleplay before using Observe or Linked.');
            return;
        }
        if (mode === ROLEPLAY_MODES.LINKED && isKressaConversation(conversation) && !isLiteralKressaRoleplay(context)) {
            wpToast('info', 'Kressa can be Linked only while her character-card roleplay is open. Use Observe when she is commentating on somebody else’s story.');
            return;
        }
        const roleplayChatId = mode === ROLEPLAY_MODES.LINKED
            ? context.chatId
            : (conversation.roleplayTether ? conversation.roleplayChatId : null);
        setTetheredSettings(settings, conversation.id, { roleplayMode: mode, roleplayChatId });
        if (mode === ROLEPLAY_MODES.LINKED) unlinkOtherThreadsWithSamePeople(settings, conversation.id);
        queueWeyPhoneSave(context);
        updateRoleplayModeAvailability();
        updateRegenerateEnabled(conversation);
        return;
    }
    const kressaPaletteBtn = event.target.closest('.wp-kressa-palette-button');
    if (kressaPaletteBtn) {
        const palette = KRESSA_PALETTES.find(option => option.id === kressaPaletteBtn.dataset.palette);
        if (!palette) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.kressaPalette = palette.id;
        queueWeyPhoneSave(context);
        applyKressaPalette(document.getElementById('wp-panel'), settings);
        showScreen('kressa-settings');
        return;
    }
    const copycatPaletteBtn = event.target.closest('.wp-copycat-palette-button');
    if (copycatPaletteBtn) {
        const palette = COPYCAT_PALETTES.find(option => option.id === copycatPaletteBtn.dataset.palette);
        if (!palette) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.understudy.palette = palette.id;
        queueWeyPhoneSave(context);
        applyCopycatPalette(document.getElementById('wp-panel'), settings);
        showScreen('understudy-settings');
        return;
    }
    const pawxaiPaletteBtn = event.target.closest('.wp-pawxai-palette-button');
    if (pawxaiPaletteBtn) {
        const palette = PAWXAI_PALETTES.find(option => option.id === pawxaiPaletteBtn.dataset.palette);
        if (!palette) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.pawxai = normalizePawXaiSettings(settings.pawxai);
        settings.pawxai.palette = palette.id;
        queueWeyPhoneSave(context);
        applyPawXaiPalette(document.getElementById('wp-panel'), settings);
        renderPawXaiScreenNow();
        return;
    }
    const pawxaiSuffixBtn = event.target.closest('.wp-pawxai-suffix-button');
    if (pawxaiSuffixBtn) {
        const fragment = pawxaiSuffixBtn.dataset.pawxaiSuffix;
        if (!fragment) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.pawxai = normalizePawXaiSettings(settings.pawxai);
        settings.pawxai.qualityTags = togglePawXaiSuffix(settings.pawxai.qualityTags, fragment);
        const textarea = document.getElementById('wp-pawxai-quality');
        if (textarea) textarea.value = settings.pawxai.qualityTags;
        const selected = pawXaiSuffixEnabled(settings.pawxai.qualityTags, fragment);
        pawxaiSuffixBtn.classList.toggle('wp-selected', selected);
        pawxaiSuffixBtn.setAttribute('aria-pressed', String(selected));
        queueWeyPhoneSave(context);
        return;
    }
    const formatButton = event.target.closest('#wp-format-button');
    if (formatButton) {
        const dialog = document.getElementById('wp-format-dialog');
        if (dialog) dialog.hidden = false;
        return;
    }
    const formatCancel = event.target.closest('#wp-format-cancel');
    if (formatCancel) {
        const dialog = document.getElementById('wp-format-dialog');
        if (dialog) dialog.hidden = true;
        return;
    }
    if (event.target.closest('#wp-format-confirm')) {
        handleFormatWeyPhone();
        return;
    }
    if (event.target.closest('#wp-export-button')) {
        exportWeyPhone();
        return;
    }
    if (event.target.closest('#wp-import-button')) {
        document.getElementById('wp-import-file')?.click();
        return;
    }
    if (event.target.closest('#wp-send-button')) {
        handleQueueMessage();
        return;
    }
    const deleteConvoBtn = event.target.closest('.wp-list-item-delete');
    if (deleteConvoBtn) {
        handleDeleteConversation(deleteConvoBtn.dataset.id);
        return;
    }
    const conversationItem = event.target.closest('.wp-conversation-item');
    if (conversationItem) {
        currentConversationId = conversationItem.dataset.id;
        showScreen('conversation');
        return;
    }
    if (event.target.closest('#wp-newmsg-search-clear')) {
        const search = document.getElementById('wp-newmsg-search');
        if (search) { search.value = ''; filterNewMessageContacts(document.getElementById('wp-screen-body'), ''); search.focus(); }
        return;
    }
    const contactItem = event.target.closest('.wp-contact-item');
    if (contactItem) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const entry = getCombinedContactEntries(settings).find(item => item.name === contactItem.dataset.name);
        const capability = entry ? resolveContactCapability(context, entry) : null;
        if (capability?.messageable) {
            handleStartConversation(capability.resolvedName, {
                lorebookContact: capability.lorebookContact,
                lorebookName: capability.lorebookName,
            });
        }
        return;
    }
    const editBtn = event.target.closest('.wp-message-edit-btn');
    if (editBtn) {
        editingMessageIndex = Number(editBtn.closest('.wp-message').dataset.index);
        rerenderConversationMessages();
        return;
    }
    const confirmBtn = event.target.closest('.wp-message-edit-confirm');
    if (confirmBtn) {
        handleConfirmEdit(confirmBtn.closest('.wp-message'));
        return;
    }
    const deleteMsgBtn = event.target.closest('.wp-message-edit-delete');
    if (deleteMsgBtn) {
        handleDeleteMessage(deleteMsgBtn.closest('.wp-message'));
        return;
    }
    const cancelBtn = event.target.closest('.wp-message-edit-cancel');
    if (cancelBtn) {
        editingMessageIndex = -1;
        rerenderConversationMessages();
    }
}

const MEMORY_SETTINGS_FIELD_IDS = [
    'wp-memory-profile-select', 'wp-memory-threshold-input',
    'wp-memory-primary-model-input', 'wp-memory-backup-model-input',
    'wp-tethered-full-history-checkbox', 'wp-tethered-history-cap-input',
];

const WALLPAPER_RANGE_FIELDS = {
    'wp-settings-wallpaper-x': { key: 'wallpaperPositionX', outputId: 'wp-wallpaper-x-value' },
    'wp-settings-wallpaper-y': { key: 'wallpaperPositionY', outputId: 'wp-wallpaper-y-value' },
    'wp-settings-wallpaper-dim': { key: 'wallpaperDim', outputId: 'wp-wallpaper-dim-value' },
    'wp-settings-wallpaper-wash': { key: 'wallpaperLightWash', outputId: 'wp-wallpaper-wash-value' },
};

function handleWallpaperRangeInput(target) {
    const field = WALLPAPER_RANGE_FIELDS[target.id];
    if (!field) return false;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    settings.ui[field.key] = Number(target.value);
    const output = document.getElementById(field.outputId);
    if (output) output.textContent = `${target.value}%`;
    queueWeyPhoneSave(context);
    applyWallpaper();
    return true;
}

// Discrete slider (15/30/45/60/All) controlling how many recent Linked-thread texts are injected
// into the roleplay as context. The slider position is an index into TETHER_CONTEXT_MESSAGE_OPTIONS;
// 0 in that list means "no cap". Returns true when it handled the event.
function handleTetherContextRangeInput(target) {
    if (target.id !== 'wp-settings-tether-context') return false;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const value = TETHER_CONTEXT_MESSAGE_OPTIONS[Number(target.value)] ?? 30;
    settings.tetherContextMessages = value;
    const output = document.getElementById('wp-tether-context-value');
    if (output) output.textContent = value === 0 ? 'All messages' : `${value} messages`;
    queueWeyPhoneSave(context);
    return true;
}

// Puts the slider where the phone really is. It ends at the biggest size that fits, so the last bit of it is never dead.
function syncPhoneScaleSlider() {
    const slider = document.getElementById('wp-settings-phone-scale');
    if (!slider) return;
    const panel = document.getElementById('wp-panel');
    slider.max = String(maxPhoneScale(panel));
    slider.value = String(Math.round(screenScaleOf(panel) * 100));
    document.getElementById('wp-phone-scale-value').textContent = `${slider.value}%`;
}

function applySavedPhoneScale(panel) {
    applyPhoneScale(panel, getSettings(SillyTavern.getContext().extensionSettings).ui.phoneScale);
    syncPhoneScaleSlider();
}

// Phone size. While the thumb is moving only the number follows; the phone changes size on release. The slider sits inside the
// thing it resizes, so scaling live would slide it out from under the pointer and the value would run away.
function handlePhoneScaleInput(event) {
    if (event.target.id !== 'wp-settings-phone-scale') return false;
    const output = document.getElementById('wp-phone-scale-value');
    if (output) output.textContent = `${event.target.value}%`;
    if (event.type !== 'change') return true;
    const context = SillyTavern.getContext();
    const panel = document.getElementById('wp-panel');
    getSettings(context.extensionSettings).ui.phoneScale = applyPhoneScale(panel, event.target.value);
    queueWeyPhoneSave(context);
    return true;
}

/**
 * Stage-screen controls. Kept out of handleScreenBodyChange's settings tables because these two
 * live on the main screen: the note is per-message scratch state that is never persisted, and
 * the deviation switch writes straight to settings without redrawing (a redraw mid-typing would
 * drop focus and, for the note, the caret).
 */
function handleUnderstudyStageInput(event) {
    if (event.target?.id === 'wp-understudy-draft') {
        // The draft textarea is re-created by every render of this screen, so the edit has to
        // live in module state rather than in the DOM or the next render discards it.
        understudyDraft = String(event.target.value ?? '');
        return true;
    }
    if (event.target?.id === 'wp-understudy-feedback') {
        understudyFeedback = String(event.target.value ?? '');
        return true;
    }
    if (event.target?.id === 'wp-understudy-deviate') {
        const context = SillyTavern.getContext();
        getSettings(context.extensionSettings).understudy.allowDeviation = Boolean(event.target.checked);
        queueWeyPhoneSave(context);
        return true;
    }
    return false;
}

function handleScreenBodyChange(event) {
    if (handleUnderstudyStageInput(event)) return;
    // Model dropdowns write into the text input they name and let that input's own
    // change handler do the saving — same contract as the quick-fill buttons, so
    // the field stays the single source of truth and remains hand-editable for ids
    // the live connection doesn't advertise.
    const modelSelectEl = event.target.closest?.('.wp-model-select');
    if (modelSelectEl) {
        const input = document.getElementById(modelSelectEl.dataset.inputId);
        if (input) {
            input.value = modelSelectEl.value;
            input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
    }
    if (applyTimerFieldFromEvent(event.target)) return;
    // Alarm recurrence change re-renders the editor so the kind-specific fields swap in.
    if (event.target.classList?.contains('wp-alarm-field') && event.target.dataset.field === 'kind') {
        if (alarmDraft) {
            alarmDraft.kind = event.target.value;
            showScreen('alarm-editor');
        }
        return;
    }
    // Alarm time-source change re-renders so the recurrence options update (RP has a reduced set),
    // coercing an unsupported kind (e.g. Weekly) down to Once when switching to Roleplay.
    if (event.target.classList?.contains('wp-alarm-field') && event.target.dataset.field === 'timeMode') {
        if (alarmDraft) {
            alarmDraft.timeMode = event.target.value;
            const rpKinds = [RECURRENCE.NEXT, RECURRENCE.DAILY, RECURRENCE.DATE];
            if (alarmDraft.timeMode === TIME_MODE.RP && !rpKinds.includes(alarmDraft.kind)) {
                alarmDraft.kind = RECURRENCE.NEXT;
            }
            showScreen('alarm-editor');
        }
        return;
    }
    if (applyAlarmFieldFromEvent(event.target)) return;
    // Alarm on/off toggle lives on the card and persists immediately (it isn't part of any draft).
    if (event.target.classList?.contains('wp-alarm-enable')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const alarmId = event.target.dataset.alarmId;
        updateAlarm(settings, alarmId, { enabled: event.target.checked });
        alarmNextFire.delete(alarmId); // recompute next fire fresh on re-enable; clear on disable
        const toggledAlarm = getAlarm(settings, alarmId);
        if (toggledAlarm) toggledAlarm.rpArm = null; // re-arm an RP alarm fresh from current story time
        queueWeyPhoneSave(context);
        syncAlarmTick(settings);
        if (currentView === 'clock') showScreen('clock');
        return;
    }
    if (event.target.classList?.contains('wp-group-contact-checkbox')) {
        const name = event.target.dataset.name;
        if (event.target.checked) {
            if (!groupSelectionNames.includes(name) && groupSelectionNames.length < 4) groupSelectionNames.push(name);
        } else {
            groupSelectionNames = groupSelectionNames.filter(item => item !== name);
        }
        if (currentView === 'group-compose') showScreen('group-compose');
        return;
    }
    if (event.target.classList?.contains('wp-community-book-checkbox')) {
        const name = event.target.value;
        if (event.target.checked) communityPickerState.selectedBooks.add(name);
        else communityPickerState.selectedBooks.delete(name);
        if (currentView === 'community-contacts-books') showScreen('community-contacts-books');
        return;
    }
    if (event.target.classList?.contains('wp-community-candidate-checkbox')) {
        const key = event.target.value;
        if (event.target.checked) communityPickerState.selectedCandidates.add(key);
        else communityPickerState.selectedCandidates.delete(key);
        if (currentView === 'community-contacts-pick') showScreen('community-contacts-pick');
        return;
    }
    if (event.target.classList?.contains('wp-community-delete-checkbox')) {
        const key = event.target.value;
        if (event.target.checked) communityPickerState.selectedDeletes.add(key);
        else communityPickerState.selectedDeletes.delete(key);
        if (currentView === 'community-contacts-delete') showScreen('community-contacts-delete');
        return;
    }
    if (event.target.id === 'wp-thread-display-name' || event.target.id === 'wp-thread-user-nickname') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const conversation = getConversation(settings, currentConversationId);
        if (!conversation) return;
        if (event.target.id === 'wp-thread-display-name') conversation.displayName = event.target.value.trim() || null;
        else conversation.userNickname = event.target.value.trim() || null;
        queueWeyPhoneSave(context);
        return;
    }
    if (handleWallpaperRangeInput(event.target)) return;
    if (handleTetherContextRangeInput(event.target)) return;
    if (handlePhoneScaleInput(event)) return;
    if (event.target.id === 'wp-mien-columns') {
        const context = SillyTavern.getContext();
        getSettings(context.extensionSettings).mienColumns = event.target.value;
        document.querySelector('.wp-mien-strip').dataset.columns = event.target.value;
        queueWeyPhoneSave(context);
        return;
    }
    if (event.target.id === 'wp-mien-outfit') {
        currentMienGallery = selectMienOutfit(currentMienGallery, event.target.value);
        currentMienIndex = 0;
        mienAppliedLabel = '';
        renderMienScreenNow();
        return;
    }
    if (event.target.id === 'wp-import-file') {
        const file = event.target.files?.[0];
        importWeyPhone(file).finally(() => { event.target.value = ''; });
        return;
    }
    const pawxaiSettingFields = {
        'wp-pawxai-model': ['modelOverride', 'string'],
        'wp-pawxai-fallback': ['fallbackModel', 'string'],
        'wp-pawxai-count': ['promptCount', 'number'],
        'wp-pawxai-count-quick': ['promptCount', 'number'],
        'wp-pawxai-focus': ['focus', 'string'],
        'wp-pawxai-focus-quick': ['focus', 'string'],
        'wp-pawxai-framing': ['framing', 'string'],
        'wp-pawxai-variation': ['variation', 'string'],
        'wp-pawxai-custom': ['customFragments', 'string'],
        'wp-pawxai-feedback': ['modelFeedback', 'string'],
        'wp-pawxai-quality': ['qualityTags', 'string'],
        'wp-pawxai-description': ['includeCharacterDescription', 'boolean'],
    };
    const pawxaiField = pawxaiSettingFields[event.target.id];
    if (pawxaiField) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const [key, type] = pawxaiField;
        settings.pawxai = normalizePawXaiSettings(settings.pawxai);
        settings.pawxai[key] = type === 'boolean'
            ? event.target.checked
            : type === 'number'
                ? Number(event.target.value)
                : event.target.value.trim();
        settings.pawxai = normalizePawXaiSettings(settings.pawxai);
        queueWeyPhoneSave(context);
        if (event.target.id.endsWith('-quick') && currentView === 'pawxai') renderPawXaiScreenNow();
        return;
    }
    // --- Settings app fields ---
    if (event.target.id === 'wp-settings-wallpaper-url') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const url = event.target.value.trim();
        settings.ui.wallpaper = url || 'default';
        queueWeyPhoneSave(context);
        applyWallpaper();
        if (currentView === 'settings-app') showScreen('settings-app');
        return;
    }
    if (event.target.classList?.contains('wp-settings-applabel')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const key = event.target.dataset.appKey;
        const value = event.target.value.trim();
        if (value) settings.appLabels[key] = value;
        else delete settings.appLabels[key];
        queueWeyPhoneSave(context);
        refreshHomeScreenAvailability();
        return;
    }
    if (event.target.classList?.contains('wp-settings-contact-rename')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const name = event.target.dataset.charName;
        const value = event.target.value.trim();
        if (value) settings.contactRenames[name] = value;
        else delete settings.contactRenames[name];
        queueWeyPhoneSave(context);
        // Reflect the new name in the hero/title immediately ('change' fires on commit, so the
        // re-render doesn't steal focus mid-typing).
        if (currentView === 'contact-detail') showScreen('contact-detail');
        return;
    }
    if (event.target.id === 'wp-settings-skip-lock') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.ui.skipLockScreen = event.target.checked;
        queueWeyPhoneSave(context);
        return;
    }
    if (event.target.id === 'wp-settings-battery-tracker') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.ui.batteryTracker = event.target.checked;
        queueWeyPhoneSave(context);
        // Re-render immediately (theatrical value or cached quota); the quota refresh this
        // kicks off inside resolveBatteryPercent re-renders again when the real number lands.
        renderStatusBarNow();
        if (currentView === 'settings-app') showScreen('settings-app');
        return;
    }
    if (event.target.id === 'wp-settings-capture-roleplay-texts') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.captureRoleplayTextsEnabled = event.target.checked;
        queueWeyPhoneSave(context);
        showScreen('settings-app');
        return;
    }
    if (event.target.id === 'wp-settings-model') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.modelOverride = event.target.value.trim();
        queueWeyPhoneSave(context);
        return;
    }
    if (event.target.id === 'wp-settings-texting-model') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.textingModelOverride = event.target.value.trim();
        queueWeyPhoneSave(context);
        if (currentView === 'texting-settings') {
            const model = settings.textingModelOverride;
            const select = document.querySelector('.wp-model-select[data-input-id="wp-settings-texting-model"]');
            if (model && !Array.from(select.options).some(option => option.value === model)) {
                select.add(new Option(model, model));
            }
            select.value = model;
            document.getElementById('wp-texting-model-status').textContent = model
                ? `Selected model: ${model}`
                : `Following your current chat model: ${context.getChatCompletionModel?.() || 'Chosen by your connection profile'}`;
        }
        return;
    }
    // Fallback models and the connection-profile pin: same shape as the primary
    // model handlers directly above, one settings key each.
    // Understudy's own settings live under settings.understudy rather than at the top level.
    const understudySettingFields = {
        'wp-understudy-model': 'modelOverride',
        'wp-understudy-fallback': 'fallbackModel',
        'wp-understudy-narrator': 'narrator',
        'wp-understudy-modes': 'sendModes',
        'wp-understudy-authors-notes': 'sendAuthorsNotes',
        'wp-understudy-course-corrections': 'sendCourseCorrections',
        'wp-understudy-scope': 'scope',
        'wp-understudy-context': 'contextMessages',
        'wp-understudy-automode': 'autoMode',
        'wp-understudy-autotrigger': 'autoTrigger',
        'wp-understudy-autoevery': 'autoEvery',
        'wp-understudy-autochance': 'autoChance',
        'wp-understudy-autotoasts': 'autoToasts',
    };
    if (understudySettingFields[event.target.id]) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const key = understudySettingFields[event.target.id];
        const numericBounds = { contextMessages: [0, 10], autoEvery: [1, 50], autoChance: [1, 100] };
        const bounds = numericBounds[key];
        if (event.target.type === 'checkbox') settings.understudy[key] = Boolean(event.target.checked);
        else if (bounds) settings.understudy[key] = Math.max(bounds[0], Math.min(bounds[1], Number(event.target.value) || bounds[0]));
        else settings.understudy[key] = String(event.target.value ?? '').trim();
        queueWeyPhoneSave(context);
        // A new automatic cadence should start counting fresh, not inherit the old tally.
        if (key === 'autoMode' || key === 'autoTrigger' || key === 'autoEvery') understudyAutoCounter = 0;
        // These selectors change which other fields are shown, so redraw the screen.
        if (['scope', 'narrator', 'modelOverride', 'autoMode', 'autoTrigger'].includes(key)) showScreen('understudy-settings');
        return;
    }
    const simpleSettingSelects = {
        'wp-settings-fallback': 'fallbackModelOverride',
        'wp-settings-texting-fallback': 'textingFallbackModel',
        'wp-kressa-fallback': 'kressaFallbackModel',
        'wp-settings-profile': 'connectionProfileId',
    };
    if (simpleSettingSelects[event.target.id]) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings[simpleSettingSelects[event.target.id]] = event.target.value.trim();
        queueWeyPhoneSave(context);
        if (currentView === 'texting-settings' && event.target.id === 'wp-settings-texting-fallback') {
            const model = settings.textingFallbackModel;
            const select = document.querySelector('.wp-model-select[data-input-id="wp-settings-texting-fallback"]');
            if (model && !Array.from(select.options).some(option => option.value === model)) {
                select.add(new Option(model, model));
            }
            select.value = model;
        }
        return;
    }
    if (event.target.id === 'wp-settings-hard-mode') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.phoneHardModeEnabled = event.target.checked;
        queueWeyPhoneSave(context);
        return;
    }
    if (event.target.id === 'wp-kressa-model') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.kressaModel = event.target.value.trim();
        queueWeyPhoneSave(context);
        return;
    }
    if (event.target.id === 'wp-kressa-hard-mode') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        settings.kressaHardModeEnabled = event.target.checked;
        queueWeyPhoneSave(context);
        return;
    }
    // Discorgi channel rotation. Rebuilt from the whole directory each time (rather than pushing /
    // splicing) so stale or unknown names in an old saved list are dropped as a side effect. The
    // screen re-renders so the last checked channel locks and the count stays accurate.
    if (event.target.matches?.('[data-discorgi-channel]')) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const excluded = new Set(settings.discorgiExcludedChannels ?? []);
        if (event.target.checked) excluded.delete(event.target.dataset.discorgiChannel);
        else excluded.add(event.target.dataset.discorgiChannel);
        const next = DISCORGI_CHANNELS.map(channel => channel.name).filter(name => excluded.has(name));
        // Never let every channel be switched off - a Sync always needs somewhere to post.
        if (next.length < DISCORGI_CHANNELS.length) settings.discorgiExcludedChannels = next;
        queueWeyPhoneSave(context);
        showScreen('discorgi-settings');
        return;
    }
    // Contact page "Prior history?" toggle — sets the per-character default for NEW threads.
    if (event.target.id === 'wp-contact-history-toggle') {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const castName = event.target.dataset.contactName;
        const contactKey = resolveInstalledCharacterName(context, castName) ?? castName;
        settings.contactHistoryDefaults[contactKey] = event.target.checked;
        queueWeyPhoneSave(context);
        return;
    }
    if (!MEMORY_SETTINGS_FIELD_IDS.includes(event.target.id)) return;
    if (!currentConversationId) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const profileId = document.getElementById('wp-memory-profile-select').value;
    const threshold = Number(document.getElementById('wp-memory-threshold-input').value) || 100;
    const primaryModel = document.getElementById('wp-memory-primary-model-input').value.trim();
    const backupModel = document.getElementById('wp-memory-backup-model-input').value.trim();
    setMemorySettings(settings, currentConversationId, {
        memoryConnectionProfileId: profileId,
        memoryThreshold: threshold,
        memoryPrimaryModel: primaryModel,
        memoryBackupModel: backupModel,
    });

    const useFullHistory = document.getElementById('wp-tethered-full-history-checkbox').checked;
    const historyCapInput = document.getElementById('wp-tethered-history-cap-input');
    historyCapInput.disabled = useFullHistory;
    const tetheredHistoryCap = useFullHistory ? null : (Number(historyCapInput.value) || 1);
    setTetheredSettings(settings, currentConversationId, { tetheredHistoryCap });

    queueWeyPhoneSave(context);
}

// NOTE: the original fan build auto-regenerated a stale app screen the moment it was opened —
// a silent API call per app against users' limited daily message budget. Deliberately removed:
// flavor content now ONLY regenerates through the explicit one-call unified sync (or a profile's
// own refresh button). Screens simply show their cached content with its "generated N ago" age.

function helpAppKeyForView(view, settings) {
    if (view === 'texting-settings') return 'messages';
    if (view === 'phone-app') return currentPhoneApp;
    if (view === 'saved-posts') return currentSavedAppKey;
    if (view.startsWith('twitter-')) return 'feed';
    if (view === 'threads') return currentThreadsAppKey === 'kressa' ? 'kressa' : 'messages';
    if (view === 'conversation') {
        return getConversation(settings, currentConversationId)?.isDedicatedApp === 'kressa' ? 'kressa' : 'messages';
    }
    if (view === 'messages' || view === 'contacts' || view === 'group-compose' || view === 'thread-details' || view === 'memory') return 'messages';
    if (view === 'contacts-app' || view === 'contact-detail') return 'contacts';
    if (view === 'calculator' || view === 'calculator-settings') return 'calculator';
    if (view === 'notes' || view === 'note-editor') return 'notes';
    if (view === 'housing') return 'housing';
    if (view === 'clock' || view === 'timer-editor' || view === 'alarm-editor' || view === 'clock-picker') return 'clock';
    if (view === 'pawxai') return 'pawxai';
    if (view === 'understudy' || view === 'understudy-settings') return 'understudy';
    if (view === 'mien') return 'mien';
    if (view === 'narrative') return 'narrative';
    if (view === 'settings-app' || view === 'app-names' || view === 'character-wallpapers' ||
        view === 'community-contacts-books' || view === 'community-contacts-pick' || view === 'community-contacts-delete') return 'settings';
    if (view === 'kressa-settings') return 'kressa';
    if (view === 'discorgi-settings') return 'chat';
    if (view === 'registrar') return 'registrar';
    if (view === 'weystore') return 'weystore';
    return null;
}

// ---------------------------------------------------------------- Clock: timer engine
//
// The stored timer holds only its definition (name/duration/etc). Its live run state lives here in
// timerRuntime and is recomputed from an absolute endTime, so a running timer keeps counting while
// you browse other apps and is correct when you return. Not persisted — a page reload resets timers
// to idle, matching the desktop TinyClock.

// A timer runs on either 'real' (wall clock, ticks every 250ms) or 'rp' time. RP timers can't tick —
// roleplay time only moves when a new scene header arrives — so they hold a startMoment (the RP
// moment they began at) and baseSeconds (remaining when they began), and recompute their remaining
// as a snapshot each time a message lands: remaining = baseSeconds - (RP minutes elapsed × 60). A
// 30-second RP timer therefore fires the moment the story clock advances a full minute, exactly as
// intended. The engine mode is fixed at start (rt.mode).

/**
 * Materialize (or fetch) a timer's live run state. On first touch, an RP timer rehydrates from its
 * persisted `timer.run` (so story-time progress survives a reload); everything else starts idle. A
 * real timer has no persisted run, so it always comes back idle after a reload — cancelled, as
 * intended.
 */
function timerRuntimeFor(timer) {
    let rt = timerRuntime.get(timer.id);
    if (!rt) {
        rt = timer.run
            ? { state: timer.run.state, mode: timer.run.mode, endTime: 0, startMoment: timer.run.startMoment, baseSeconds: timer.run.baseSeconds, remainingSeconds: timer.run.remainingSeconds }
            : { state: 'idle', mode: 'real', endTime: 0, startMoment: null, baseSeconds: timer.durationSeconds, remainingSeconds: timer.durationSeconds };
        timerRuntime.set(timer.id, rt);
    }
    return rt;
}

/** Mirror an RP timer's live run state onto the persisted record so it survives a reload. */
function persistRpTimerRun(timer, context) {
    const rt = timerRuntime.get(timer.id);
    if (!rt) return;
    timer.run = { state: rt.state, mode: rt.mode, startMoment: rt.startMoment, baseSeconds: rt.baseSeconds, remainingSeconds: rt.remainingSeconds };
    queueWeyPhoneSave(context);
}

/** Remaining seconds for a RUNNING timer. `rpMoment` is the latest story time (may be null). */
function runningRemaining(rt, rpMoment) {
    if (rt.mode === 'rp') {
        // No baseline yet (started before any header) or no readable story time: hold steady.
        if (!rt.startMoment || !rpMoment) return rt.baseSeconds;
        const elapsedMin = rpMinutesBetween(rt.startMoment, rpMoment);
        const elapsed = (elapsedMin != null && elapsedMin > 0) ? elapsedMin * 60 : 0;
        return rt.baseSeconds - elapsed;
    }
    return (rt.endTime - Date.now()) / 1000;
}

/**
 * Snapshot a timer's display state for rendering.
 * @param {object} timer
 * @param {object} settings
 * @param {ReturnType<typeof currentRpMoment>} rpMoment latest story moment (null if none)
 */
function timerDisplayState(timer, settings, rpMoment) {
    const rt = timerRuntimeFor(timer);
    if (rt.state === 'running') {
        const remaining = runningRemaining(rt, rpMoment);
        if (remaining <= 0) return { state: 'done', remainingSeconds: 0 };
        // A RP timer with no baseline/story time yet is "waiting" — running but not advancing.
        const waiting = rt.mode === 'rp' && (!rt.startMoment || !rpMoment);
        return { state: 'running', remainingSeconds: remaining, waiting };
    }
    if (rt.state === 'paused') return { state: 'paused', remainingSeconds: rt.remainingSeconds };
    if (rt.state === 'done') return { state: 'done', remainingSeconds: 0 };
    return { state: 'idle', remainingSeconds: timer.durationSeconds };
}

function startTimer(timer, settings, rpMoment) {
    const rt = timerRuntimeFor(timer);
    rt.mode = effectiveTimeMode(settings, timer);
    rt.state = 'running';
    rt.remainingSeconds = timer.durationSeconds;
    if (rt.mode === 'rp') {
        rt.startMoment = rpMoment || null; // null baseline is filled in on the next message with a header
        rt.baseSeconds = timer.durationSeconds;
        rt.endTime = 0;
    } else {
        rt.endTime = Date.now() + timer.durationSeconds * 1000;
    }
}
function pauseTimer(timer, settings, rpMoment) {
    const rt = timerRuntimeFor(timer);
    if (rt.state !== 'running') return;
    rt.remainingSeconds = Math.max(0, runningRemaining(rt, rpMoment));
    rt.state = 'paused';
}
function continueTimer(timer, settings, rpMoment) {
    const rt = timerRuntimeFor(timer);
    if (rt.state !== 'paused') return;
    // Re-baseline from "now" (wall or story) with whatever time was left.
    if (rt.mode === 'rp') {
        rt.startMoment = rpMoment || null;
        rt.baseSeconds = rt.remainingSeconds;
    } else {
        rt.endTime = Date.now() + rt.remainingSeconds * 1000;
    }
    rt.state = 'running';
}
function resetTimer(timer) {
    const rt = timerRuntimeFor(timer);
    rt.state = 'idle';
    rt.endTime = 0;
    rt.startMoment = null;
    rt.baseSeconds = timer.durationSeconds;
    rt.remainingSeconds = timer.durationSeconds;
}
function addMinuteTimer(timer) {
    const rt = timerRuntimeFor(timer);
    if (rt.state === 'running') {
        if (rt.mode === 'rp') rt.baseSeconds += 60; // one more RP minute to elapse
        else rt.endTime += 60_000;
    } else if (rt.state === 'paused') {
        rt.remainingSeconds += 60;
    }
}

/**
 * Advance RP timers when a new message (and possibly a new scene header) arrives. RP timers don't
 * use the wall-clock interval, so this is their heartbeat: fill in a missing baseline, detect
 * completion, and refresh the display if the Clock app is open.
 */
function refreshRpTimersOnMessage() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!clockInstalled(settings)) return; // Clock is off the phone: nothing counts down
    const rpMoment = currentRpMoment(context.chat);
    let changed = false;
    const completed = [];
    // Only this chat's RP timers advance on its messages (an RP timer is scoped to one chat).
    for (const timer of getVisibleTimers(settings, context.chatId)) {
        const rt = timerRuntime.get(timer.id);
        if (!rt || rt.state !== 'running' || rt.mode !== 'rp') continue;
        if (!rt.startMoment && rpMoment) rt.startMoment = rpMoment; // begin counting now
        if (runningRemaining(rt, rpMoment) <= 0) {
            rt.state = 'done';
            rt.remainingSeconds = 0;
            completed.push(timer);
        }
        persistRpTimerRun(timer, context); // save advanced progress so a reload resumes here
        changed = true;
    }
    if (completed.length) {
        for (const timer of completed) fireTimerAlert(timer);
    } else if (changed && currentView === 'clock' && currentClockTab === 'timers') {
        showScreen('clock');
    }
}

// The wall-clock countdown loop for REAL timers only (RP timers advance via refreshRpTimersOnMessage).
// Runs in the BACKGROUND while any real timer is active — even when the Clock isn't the visible app
// or the phone is closed — so a timer can pop the phone open when it fires. Card text/ring are only
// touched while the Timers tab is actually showing; completion fires an alert regardless. Stops
// itself once no real timer is left running.
function clockTickFrame() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const onTimersTab = currentView === 'clock' && currentClockTab === 'timers';
    const completed = [];
    let stillRunning = false;
    for (const timer of getVisibleTimers(settings, context.chatId)) {
        const rt = timerRuntime.get(timer.id);
        if (!rt || rt.state !== 'running' || rt.mode === 'rp') continue;
        const remaining = (rt.endTime - Date.now()) / 1000;
        if (remaining <= 0) {
            rt.state = 'done';
            rt.remainingSeconds = 0;
            completed.push(timer);
            continue;
        }
        stillRunning = true;
        if (onTimersTab) {
            const display = document.querySelector(`[data-timer-display="${CSS.escape(timer.id)}"]`);
            if (display) display.textContent = formatDuration(remaining);
            const ring = document.querySelector(`[data-timer-ring="${CSS.escape(timer.id)}"] .wp-timer-ring-progress`);
            if (ring) ring.style.strokeDashoffset = ringDashoffset(timerFraction(remaining, timer.durationSeconds)).toFixed(2);
        }
    }
    for (const timer of completed) fireTimerAlert(timer); // takes over the screen
    if (!stillRunning) stopClockTick();
}
function startClockTick() {
    if (clockTickHandle === null) clockTickHandle = setInterval(clockTickFrame, 250);
}
function stopClockTick() {
    if (clockTickHandle !== null) { clearInterval(clockTickHandle); clockTickHandle = null; }
}
/** Keep the wall-clock ticker alive whenever a REAL-mode timer is running (any screen, even closed). */
function syncClockTick(settings) {
    const chatId = SillyTavern.getContext().chatId;
    const anyRealRunning = getVisibleTimers(settings, chatId).some(t => {
        const rt = timerRuntime.get(t.id);
        return rt?.state === 'running' && rt.mode !== 'rp';
    });
    if (anyRealRunning) startClockTick(); else stopClockTick();
}

/**
 * Persist a timer editor field edit. Returns true if it handled a `.wp-timer-field` target. Called
 * from both the change and input delegated listeners so selects, text, and number inputs all save.
 * Never re-renders (the editor screen would lose focus mid-typing).
 */
function applyTimerFieldFromEvent(target) {
    if (!target?.classList?.contains('wp-timer-field')) return false;
    if (!timerDraft) return true;
    // Edits land on the in-memory draft only. Persistence happens on Create/Save, and no re-render
    // fires here so the field keeps focus mid-typing.
    const field = target.dataset.field;
    if (field === 'name') timerDraft.name = target.value;
    else if (field === 'timeMode') timerDraft.timeMode = target.value;
    else if (field === 'soundUrl') timerDraft.soundUrl = target.value.trim();
    else if (field === 'imageUrl') timerDraft.imageUrl = target.value.trim();
    else if (field === 'h' || field === 'm' || field === 's') {
        // Recombine the three duration inputs from the DOM into total seconds.
        const editor = target.closest('.wp-timer-editor');
        const readNum = (f) => {
            const el = editor?.querySelector(`.wp-timer-field[data-field="${f}"]`);
            const n = Math.trunc(Number(el?.value));
            return Number.isFinite(n) && n > 0 ? n : 0;
        };
        timerDraft.durationSeconds = Math.max(1, readNum('h') * 3600 + readNum('m') * 60 + readNum('s'));
    }
    return true;
}

/**
 * Persist an alarm editor field into the in-memory draft. Returns true if it handled a
 * `.wp-alarm-field` target. 'kind' is intentionally a no-op here — the recurrence <select> is
 * handled in the change listener so it can re-render the editor with the right fields.
 */
function applyAlarmFieldFromEvent(target) {
    if (!target?.classList?.contains('wp-alarm-field')) return false;
    if (!alarmDraft) return true;
    const field = target.dataset.field;
    const clampInt = (value, min, max, fallback) => {
        const n = Math.trunc(Number(value));
        return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    };
    if (field === 'title') alarmDraft.title = target.value;
    else if (field === 'time') {
        const [h, m] = String(target.value || '').split(':');
        alarmDraft.hour = clampInt(h, 0, 23, alarmDraft.hour);
        alarmDraft.minute = clampInt(m, 0, 59, alarmDraft.minute);
    }
    else if (field === 'kind') { /* re-rendered by the change listener */ }
    else if (field === 'date') alarmDraft.date = target.value || null;
    else if (field === 'nthWeek') alarmDraft.nthWeek = clampInt(target.value, 1, 4, 1);
    else if (field === 'nthDay') alarmDraft.nthDay = clampInt(target.value, 0, 6, 0);
    else if (field === 'month') alarmDraft.month = clampInt(target.value, 1, 12, 1);
    else if (field === 'day') alarmDraft.day = clampInt(target.value, 1, 31, 1);
    else if (field === 'timeMode') alarmDraft.timeMode = target.value;
    else if (field === 'soundUrl') alarmDraft.soundUrl = target.value.trim();
    else if (field === 'imageUrl') alarmDraft.imageUrl = target.value.trim();
    return true;
}

// ---------------------------------------------------------------- Clock: going-off alerts
//
// A timer or alarm that fires enqueues an alert. The phone pops open (or swaps apps) to a full-screen
// going-off view with a looping sound and Snooze/Dismiss. Alerts queue so simultaneous fires stack.

function fireTimerAlert(timer) {
    enqueueAlert({
        kind: 'timer',
        id: timer.id,
        title: timer.name?.trim() || 'Timer',
        subtitle: "Time's up",
        imageUrl: timer.imageUrl || '',
        soundUrl: timer.soundUrl || '',
    });
}

function enqueueAlert(alert) {
    // Last line of defence for "Clock is uninstalled": whatever path produced this, nothing rings.
    if (!clockInstalled(getSettings(SillyTavern.getContext().extensionSettings))) return;
    // Skip a duplicate for something already going off or already queued.
    if (currentAlert?.id === alert.id || alertQueue.some(a => a.id === alert.id)) return;
    alertQueue.push(alert);
    if (!currentAlert) showNextAlert();
}

function showNextAlert() {
    if (alertSound) { alertSound.stop(); alertSound = null; }
    currentAlert = alertQueue.shift() || null;
    if (!currentAlert) return;
    alertSound = startAlarmSound(currentAlert.soundUrl);
    // Make the phone visible and take over with the going-off screen.
    const panel = document.getElementById('wp-panel');
    if (panel) panel.classList.add('wp-open');
    setLocked(false); // un-dims and shows the app screen
    showScreen('clock-alert');
    renderStatusBarNow();
}

/** Leave the going-off screen: silence it, run the per-kind after-action, then show next / the app. */
function closeCurrentAlert(afterAction) {
    if (alertSound) { alertSound.stop(); alertSound = null; }
    const alert = currentAlert;
    currentAlert = null;
    if (alert && typeof afterAction === 'function') afterAction(alert);
    if (alertQueue.length) showNextAlert();
    else showScreen('clock');
}

function dismissCurrentAlert() {
    closeCurrentAlert((alert) => {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (alert.kind === 'timer') {
            const timer = getTimer(settings, alert.id);
            if (timer) {
                resetTimer(timer); // dismiss = back to idle, ready to run again
                if (effectiveTimeMode(settings, timer) === 'rp') persistRpTimerRun(timer, context);
            }
        } else if (alert.kind === 'alarm') {
            const alarm = getAlarm(settings, alert.id);
            if (alarm) {
                if (effectiveTimeMode(settings, alarm) === 'rp') {
                    // RP: a one-shot is done; a repeat re-arms from the current story time.
                    if (isOneShot(alarm)) { alarm.enabled = false; alarm.rpArm = null; }
                    else { alarm.rpArm = armRpAlarm(alarm, currentRpMoment(context.chat)) ?? null; }
                    queueWeyPhoneSave(context);
                } else if (isOneShot(alarm)) {
                    updateAlarm(settings, alarm.id, { enabled: false }); // a one-shot is done
                    alarmNextFire.delete(alarm.id);
                    queueWeyPhoneSave(context);
                    syncAlarmTick(settings);
                } else {
                    alarmNextFire.set(alarm.id, computeNextFire(alarm, Date.now())); // schedule the next repeat
                    syncAlarmTick(settings);
                }
            }
        }
    });
}

function snoozeCurrentAlert() {
    closeCurrentAlert((alert) => {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (alert.kind === 'timer') {
            const timer = getTimer(settings, alert.id);
            if (timer) {
                startTimer(timer, settings, currentRpMoment(context.chat)); // snooze a timer = run it again
                if (effectiveTimeMode(settings, timer) === 'rp') persistRpTimerRun(timer, context);
            }
        } else if (alert.kind === 'alarm') {
            const alarm = getAlarm(settings, alert.id);
            if (alarm) {
                if (effectiveTimeMode(settings, alarm) === 'rp') {
                    const m = currentRpMoment(context.chat);
                    alarm.rpArm = m ? { armedFrom: m, targetMinutes: 5 } : null; // re-fire after 5 RP minutes
                    queueWeyPhoneSave(context);
                } else {
                    alarmNextFire.set(alarm.id, Date.now() + ALARM_SNOOZE_MS); // re-fire in 5 minutes
                    syncAlarmTick(settings);
                }
            }
        }
    });
}

// ---- Real (wall-clock) alarm scheduler ----

function fireAlarmAlert(alarm) {
    const h = alarm.hour % 12 || 12;
    const time = `${h}:${String(alarm.minute).padStart(2, '0')} ${alarm.hour < 12 ? 'AM' : 'PM'}`;
    enqueueAlert({
        kind: 'alarm',
        id: alarm.id,
        title: alarm.title?.trim() || 'Alarm',
        subtitle: time,
        imageUrl: alarm.imageUrl || '',
        soundUrl: alarm.soundUrl || '',
    });
}

// Checks each enabled REAL alarm against the wall clock. Runs in the background whenever any enabled
// real alarm exists, so an alarm can pop the phone open. On fire, the alarm is pulled from the map so
// it doesn't re-fire while the going-off screen is up; Dismiss/Snooze re-establish its next time.
function alarmTickFrame() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const now = Date.now();
    let anyReal = false;
    if (!clockInstalled(settings)) { stopAlarmTick(); return; }
    for (const alarm of getVisibleAlarms(settings, context.chatId)) {
        if (!alarm.enabled || effectiveTimeMode(settings, alarm) === 'rp') continue;
        anyReal = true;
        let next = alarmNextFire.get(alarm.id);
        if (next === undefined) {
            next = computeNextFire(alarm, now);
            if (next === null) continue; // nothing to schedule (e.g. a past one-shot date)
            alarmNextFire.set(alarm.id, next);
        }
        if (now >= next) {
            alarmNextFire.delete(alarm.id); // don't re-fire until Dismiss/Snooze re-arms it
            fireAlarmAlert(alarm);
        }
    }
    if (!anyReal) stopAlarmTick();
}
function startAlarmTick() {
    if (alarmTickHandle === null) alarmTickHandle = setInterval(alarmTickFrame, 5000);
}
function stopAlarmTick() {
    if (alarmTickHandle !== null) { clearInterval(alarmTickHandle); alarmTickHandle = null; }
}
/** Keep the alarm checker alive while any enabled REAL alarm exists (global, any screen). */
function syncAlarmTick(settings) {
    const chatId = SillyTavern.getContext().chatId;
    const anyReal = clockInstalled(settings)
        && getVisibleAlarms(settings, chatId).some(a => a.enabled && effectiveTimeMode(settings, a) !== 'rp');
    if (anyReal) startAlarmTick(); else stopAlarmTick();
}

// ---- RP (story-time) alarm firing ----

/** The next RP moment an alarm should fire at, relative to `from`. Null if unschedulable. */
function rpTargetMoment(alarm, from) {
    if (alarm.kind === RECURRENCE.DATE) {
        // RP stories are often yearless, so a specific-date RP alarm fires at the next occurrence of
        // that MONTH/DAY in the story (the picked year is ignored). rpMinutesBetween rolls a
        // month/day that's already behind `from` forward to its next occurrence.
        const [, mo, d] = String(alarm.date ?? '').split('-').map(Number);
        if (!mo || !d) return null;
        return { year: from.year, month: mo - 1, day: d, hour: alarm.hour, minute: alarm.minute };
    }
    // NEXT (once) / DAILY: next arrival of hour:minute strictly after `from`.
    const anchorY = from.year ?? 2000;
    const fromMs = Date.UTC(anchorY, from.month, from.day, from.hour, from.minute);
    let tMs = Date.UTC(anchorY, from.month, from.day, alarm.hour, alarm.minute);
    if (tMs <= fromMs) tMs += 24 * 60 * 60 * 1000;
    const d = new Date(tMs);
    return { year: from.year == null ? null : d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}

/** Arm an RP alarm from a moment: { armedFrom, targetMinutes }, or null if already past (missed). */
function armRpAlarm(alarm, from) {
    const target = rpTargetMoment(alarm, from);
    if (!target) return null;
    const mins = rpMinutesBetween(from, target);
    if (mins === null || mins < 0) return null;
    return { armedFrom: from, targetMinutes: mins };
}

function alarmTimeLabel(alarm) {
    const h = alarm.hour % 12 || 12;
    return `${h}:${String(alarm.minute).padStart(2, '0')} ${alarm.hour < 12 ? 'AM' : 'PM'}`;
}

/** LATE note: an RP alarm already fired this turn — react to it going off (used for non-closest ones). */
function alarmInjectionText(alarm, userName) {
    const name = alarm.title?.trim() || 'Alarm';
    return `[WEYPHONE ALARM] ${userName}'s phone alarm "${name}" is set to go off at ${alarmTimeLabel(alarm)}. If they're asleep or occupied, let it intrude on the scene and react naturally.`;
}

/** EARLY note: a standing instruction so the AI rings the alarm in the very turn the scene reaches it. */
function earlyAlarmInjectionText(alarm, userName) {
    const name = alarm.title?.trim() || 'Alarm';
    const time = alarmTimeLabel(alarm);
    return `[WEYPHONE ALARM] ${userName} has a phone alarm set for ${time} ("${name}"). Don't mention or trigger it until the scene's clock reaches ${time}; then have it go off and wake them.`;
}

/**
 * The single closest enabled RP alarm (in this chat) within the early-injection window, for the
 * forward "ring when reached" note. Returns { id, text } or null.
 */
function computeEarlyAlarmInjection(context, settings) {
    // No "an alarm is about to ring" note in the roleplay prompt while Clock is uninstalled.
    if (!clockInstalled(settings)) return null;
    const moment = currentRpMoment(context.chat);
    if (!moment) return null;
    let closest = null;
    let minRemaining = Infinity;
    for (const alarm of getVisibleAlarms(settings, context.chatId)) {
        if (!alarm.enabled || effectiveTimeMode(settings, alarm) !== 'rp' || !alarm.rpArm) continue;
        const elapsed = rpMinutesBetween(alarm.rpArm.armedFrom, moment);
        if (elapsed === null) continue;
        const remaining = alarm.rpArm.targetMinutes - elapsed;
        if (remaining > 0 && remaining < minRemaining) { minRemaining = remaining; closest = alarm; }
    }
    if (!closest || minRemaining > EARLY_INJECT_WINDOW_MIN) return null;
    return { id: closest.id, text: earlyAlarmInjectionText(closest, context.name1 || 'User') };
}

// Fire RP alarms whose story-time target has been reached, on each new message in their chat. Timing
// is measured forward from a persisted armedFrom moment, so it survives reload. The alarm is advanced
// on Dismiss/Snooze (not here); the going-off dedup keeps repeat alerts from stacking meanwhile.
function refreshRpAlarmsOnMessage() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!clockInstalled(settings)) return;
    const moment = currentRpMoment(context.chat);
    if (!moment) return;
    let changed = false;
    const fired = [];
    for (const alarm of getVisibleAlarms(settings, context.chatId)) {
        if (!alarm.enabled || effectiveTimeMode(settings, alarm) !== 'rp') continue;
        if (!alarm.rpArm) {
            const arm = armRpAlarm(alarm, moment);
            if (!arm) {
                if (isOneShot(alarm)) { alarm.enabled = false; changed = true; } // a past specific date = missed
                continue;
            }
            alarm.rpArm = arm;
            changed = true;
        }
        const elapsed = rpMinutesBetween(alarm.rpArm.armedFrom, moment);
        if (elapsed !== null && elapsed >= alarm.rpArm.targetMinutes) fired.push(alarm);
    }
    if (changed) queueWeyPhoneSave(context);
    for (const alarm of fired) fireAlarmAlert(alarm);
    if (fired.length) {
        // The closest alarm already had the EARLY (forward) note, so it should have rung in-scene;
        // only the others need the LATE one-shot note so simultaneous fires still react.
        const userName = context.name1 || 'User';
        const notes = fired.filter(alarm => alarm.id !== earlyInjectAlarmId).map(alarm => alarmInjectionText(alarm, userName));
        if (notes.length) pendingAlarmInjection = [pendingAlarmInjection, ...notes].filter(Boolean).join('\n');
    }
    if (fired.length === 0 && changed && currentView === 'clock' && currentClockTab === 'alarms') showScreen('clock');
}

// ---- Sound/image picker ----

function openPicker(field) {
    pickerField = field;
    pickerReturn = currentView;
    pickerItems = null;
    imgLevel = 'root';
    imgChar = null;
    imgCostumeData = null;
    if (field === 'image') imgCharacters = buildCharacterList();
    showScreen('clock-picker');
    void loadPickerItems(field);
}

/** Character/folder list for the image picker: the static WT roster + the user's installed cards. */
function buildCharacterList() {
    const context = SillyTavern.getContext();
    const installed = Array.isArray(context.characters) ? context.characters.map(c => c?.name).filter(Boolean) : [];
    return [...new Set([...staticRoster(), ...installed])].sort((a, b) => a.localeCompare(b));
}

/**
 * Whether NSFW content should be SHOWN. WT's `NSFW` variable is inverted from its name: it means
 * "force safe" when true (see Mien's `forceSafe` and the Pic QR, where NSFW==true shows the censor
 * sticker). So NSFW content is allowed only when the flag is falsy. Local chat var overrides global.
 */
function isNsfwEnabled() {
    const context = SillyTavern.getContext();
    const local = context.chatMetadata?.variables?.NSFW;
    const global = context.extensionSettings?.variables?.global?.NSFW;
    const value = local !== undefined ? local : global;
    const forceSafe = /^(true|1|yes|on)$/i.test(String(value ?? '').trim());
    return !forceSafe;
}

/** Probe a character's known costume folders (+ base folder), keeping those that return images. */
async function probeCostumes(char) {
    const names = costumeProbeList(char, { nsfw: isNsfwEnabled() });
    const targets = [{ folder: char, label: 'Default' }, ...names.map(c => ({ folder: `${char}/${c}`, label: c }))];
    const results = await Promise.all(targets.map(async target => {
        try {
            const res = await fetch('/api/sprites/get?name=' + encodeURIComponent(target.folder));
            if (!res.ok) return null;
            const data = await res.json();
            const images = Array.isArray(data) ? data.map(sprite => sprite?.path).filter(Boolean) : [];
            return images.length ? { label: target.label, images } : null;
        } catch { return null; }
    }));
    return results.filter(Boolean);
}

async function loadPickerItems(field) {
    try {
        if (field === 'sound') {
            const res = await fetch('/api/assets/get', { method: 'POST', headers: getRequestHeaders() });
            const data = await res.json();
            const bgm = Array.isArray(data?.bgm) ? data.bgm : [];
            pickerItems = bgm.map(p => ({ label: pickerBasename(p), url: '/' + String(p).replace(/^\/+/, '') }));
        } else {
            // The Weyland greeting-image folder (user/images/Weyland), served at /user/images/Weyland/.
            const res = await fetch('/api/images/list', { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify({ folder: 'Weyland', sortField: 'name' }) });
            const files = await res.json();
            pickerItems = (Array.isArray(files) ? files : []).map(f => `/user/images/Weyland/${encodeURIComponent(f)}`);
        }
    } catch {
        pickerItems = [];
    }
    if (currentView === 'clock-picker' && pickerField === field) showScreen('clock-picker'); // refresh once loaded
}

// The Weyland greeting folder holds real greeting backgrounds alongside other assets. Backgrounds are
// the 3-digit files 000–799; 099, 147, and 154 are literal phone screenshots, not usable wallpapers.
const EXCLUDED_GREETINGS = new Set(['099', '147', '154']);

/**
 * Greeting URLs to show as wallpaper / alarm images. Keeps only real greeting backgrounds — 3-digit
 * filenames 000–799, minus the phone-screenshot files — then drops NSFW greetings while SFW. The
 * 3-digit rule also removes the NSFW.avif censor sticker and any non-numeric or 800+ asset.
 */
function filterGreetings(urls) {
    if (urls === null) return null;
    const nsfw = isNsfwEnabled();
    return urls.filter(url => {
        const base = String(url).split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
        if (!/^\d{3}$/.test(base) || Number(base) > 799) return false; // real greetings are 000–799
        if (EXCLUDED_GREETINGS.has(base)) return false;                // literal phone screenshots
        if (!nsfw && isNsfwGreeting(url)) return false;                // hide NSFW greetings while SFW
        return true;
    });
}

/** Load a folder-backed wallpaper gallery (Weyland greetings get NSFW-filtered; FFFox raw). */
async function loadWallpaperFolder(folder) {
    try {
        const res = await fetch('/api/images/list', { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify({ folder, sortField: 'name' }) });
        const files = await res.json();
        let urls = (Array.isArray(files) ? files : []).map(f => `/user/images/${encodeURIComponent(folder)}/${encodeURIComponent(f)}`);
        urls = folder === 'Weyland' ? (filterGreetings(urls) ?? []) : urls.filter(u => !/\/NSFW\.avif$/i.test(u));
        wallpaperFolderItems = urls;
    } catch {
        wallpaperFolderItems = [];
    }
    if (currentView === 'folder-wallpapers' && wallpaperFolder === folder) showScreen('folder-wallpapers');
}

/** The editor draft the picker is choosing for (timer or alarm). */
function pickerDraft() {
    return pickerReturn === 'alarm-editor' ? alarmDraft : timerDraft;
}

function setPickerValue(value) {
    const draft = pickerDraft();
    if (draft) {
        if (pickerField === 'sound') draft.soundUrl = value;
        else draft.imageUrl = value;
    }
    stopPreview();
    showScreen(pickerReturn || 'clock');
}

function stopPreview() {
    if (previewAudio) { try { previewAudio.pause(); } catch { /* ignore */ } previewAudio = null; }
}

function previewSound(url) {
    stopPreview();
    if (!url) return;
    try { previewAudio = new Audio(url); previewAudio.play().catch(() => { /* blocked/bad url */ }); } catch { /* ignore */ }
}

let appTutorial;
function openAppTutorial(appKey, replay = false) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!replay && !shouldShowAppTutorial(settings, appKey)) return;
    appTutorial ??= createAppTutorial({
        panel: document.getElementById('wp-panel'),
        prepareStep(key, step) {
            if (key === 'registrar') registrarApp.showTutorialStep(step);
            else if (key === 'mien') {
                mienFullscreen = false;
                renderMienScreenNow();
            }
            else if (key === 'pawxai') {
                currentPawXaiTab = step === 'saved' ? 'saved' : ['settings', 'ingredients'].includes(step) ? 'settings' : 'generate';
                currentPawXaiSavedCharacter = null;
                renderPawXaiScreenNow();
            }
            else {
                understudyTutorialStep = step;
                understudySection = step === 'instincts' ? 'edits' : 'stage';
                if (currentView !== 'understudy') showScreen('understudy');
                else renderUnderstudyScreenNow();
            }
        },
        onClose(key) {
            if (key === 'registrar') registrarApp.closeTutorial();
            if (key === 'understudy') { understudyTutorialStep = ''; if (currentView === 'understudy') renderUnderstudyScreenNow(); }
        },
        onFinish(key) {
            const latestContext = SillyTavern.getContext();
            const latest = getSettings(latestContext.extensionSettings);
            latest.ui.appTutorials = { ...latest.ui.appTutorials, [key]: 1 };
            queueWeyPhoneSave(latestContext);
        },
    });
    appTutorial.open(appKey);
}

function narrativeQuickReplyScript() {
    return String(globalThis.quickReplyApi?.getQrByLabel?.('Weyland', 'NarrativeSettings')?.message ?? '');
}

function narratorPromptForOption(option, global) {
    const savedPrompt = global.get(option.globalKey);
    if (String(savedPrompt ?? '').trim()) return savedPrompt;

    // A fresh profile can open PromptOS before NewEntries has seeded the narrator variables.
    const script = globalThis.quickReplyApi?.getQrByLabel?.('Weyland', 'NewEntries')?.message;
    const prompt = extractNarratorPrompt(script, option.globalKey);
    if (!prompt) throw new Error('The narrator templates could not be loaded from Weyland’s NewEntries Quick Reply.');
    global.set(option.globalKey, prompt);
    return prompt;
}

async function runWeylandQuickReply(label) {
    if (typeof globalThis.executeQuickReplyByName !== 'function') {
        throw new Error('Weyland Quick Replies are not ready.');
    }
    return globalThis.executeQuickReplyByName(`Weyland.${label}`);
}

async function rebuildNarrativePrompts(...labels) {
    for (const label of labels) await runWeylandQuickReply(label);
}

function narrativeIntroContext(context) {
    // quick-reply-ext publishes this; if it's missing or throws, the card just says it's unavailable.
    if (!context.chatId) return null;
    try {
        return globalThis.WeylandIntroContext?.describe?.() ?? null;
    } catch (error) {
        console.warn('[WeyPhone] Could not read the roleplay intro context:', error);
        return null;
    }
}

function narrativeSnapshot(context = SillyTavern.getContext()) {
    const greeting = context.chat?.find(message => !message.is_user && !message.is_system);
    return readNarrativeSnapshot({
        getGlobal: key => context.variables?.global?.get(key),
        getLocal: key => context.variables?.local?.get(key),
        hasChat: Boolean(context.chatId),
        intro: narrativeIntroContext(context),
        dose: narrativeDose(context),
        // Solo chats only: a group has no characterId, and a group never runs a special card's own prompt.
        characterName: context.characters?.[context.characterId]?.name ?? '',
        greetingIndex: greeting && !greeting.mes?.includes('Tavern Tails') ? (greeting.swipe_id ?? 0) : null,
        schoolYearScript: String(globalThis.quickReplyApi?.getQrByLabel?.('Weyland', 'School Year')?.message ?? ''),
        promptOrder: context.chatCompletionSettings ? readPromptOrder(context.chatCompletionSettings) : null,
    });
}

function narrativeDose(context) {
    if (!context.chatId) return null;
    try {
        return globalThis.WeylandDose?.describe?.() ?? null;
    } catch (error) {
        console.warn('[WeyPhone] Could not read the dose state:', error);
        return null;
    }
}

function focusErrorHelpHeading() {
    const body = document.getElementById('wp-screen-body');
    body?.scrollTo({ top: 0 });
    body?.querySelector('.wp-eh h2')?.focus({ preventScroll: true });
}

async function handleErrorHelpAction(action) {
    if (action === 'dns') {
        // Open the existing control, so this guide cannot create a second settings source.
        try {
            const { openWeylandNetworkSettings } = await import('../weyland-network/index.js');
            await openWeylandNetworkSettings();
        } catch (error) {
            console.warn('[WeyPhone] Could not open DNS settings:', error);
            renderNoticeDialog(document.getElementById('wp-app-help'), { title: 'DNS Routing', body: 'Open the API connection panel and tap its shield button to find DNS Routing: 1.1.1.1.' });
        }
        return;
    }
    if (action === 'registrar') {
        // The Registrar's own Token cost button is the real answer for community-character lore,
        // so take the player there instead of describing it. Help state is left as-is.
        showScreen('registrar');
        return;
    }
    if (action === 'home') {
        narrativeErrorHelp = null;
        narrativeGuide = false;
        currentNarrativeTab = 'essentials';
    } else if (action === 'gemini') {
        narrativeGuide = true;
    } else if (action === 'open' || action === 'list' || action === 'clear') {
        narrativeErrorHelp = { articleId: null, query: action === 'list' ? narrativeErrorHelp?.query ?? '' : '' };
        narrativeCustom = null;
        narrativeGuide = false;
    } else return;
    renderNarrativeScreenNow();
    document.getElementById('wp-screen-body')?.scrollTo({ top: 0 });
    if (narrativeErrorHelp && !narrativeGuide) focusErrorHelpHeading();
}

function renderNarrativeScreenNow() {
    const context = SillyTavern.getContext();
    if (narrativeGuide) {
        renderGeminiFilterGuide(document.getElementById('wp-screen-body'), { fromErrorHelp: Boolean(narrativeErrorHelp) });
        return;
    }
    if (narrativeErrorHelp) {
        renderErrorHelpScreen(document.getElementById('wp-screen-body'), narrativeErrorHelp);
        return;
    }
    if (narrativeCustom) {
        const snapshot = narrativeSnapshot(context);
        renderCustomShiftScreen(document.getElementById('wp-screen-body'), {
            presets: getSettings(context.extensionSettings).customShiftPresets,
            activeId: snapshot.customPreset?.id ?? null,
            // For NaraNet's roll, "in use" = the preset the Custom slot holds, whatever the regular shift is.
            shiftIsCustom: snapshot.shift === 'Custom Preset' || Boolean(narrativeCustom.forRoll),
            forRoll: Boolean(narrativeCustom.forRoll),
            editing: narrativeCustom.editing,
            deletePendingId: narrativeCustom.deletePendingId,
            example: customShiftExample(SHIFT_BODIES),
        });
        return;
    }
    const preview = narrativeNarratorPreview;
    const snapshot = narrativeSnapshot(context);
    renderNarrativeSettingsScreen(document.getElementById('wp-screen-body'), {
        snapshot: preview ? { ...snapshot, globalNarrator: preview.to } : snapshot,
        tab: currentNarrativeTab,
        doseArmed: narrativeDoseArmed,
        narratorFrom: preview && !preview.animated ? preview.from : null,
        narratorBusy: Boolean(preview),
        anchorKey: narrativeAnchorKey,
    });
    if (preview) preview.animated = true;
}

async function refreshNarratorScreen() {
    try {
        await narratorSettingsSync.refresh();
        if (currentView === 'narrative' && !narrativeActionPending) renderNarrativeScreenNow();
    } catch (error) {
        console.warn('[WeyPhone] Could not refresh narrator settings:', error);
    }
}

/** Sets the regular (global) Roleplay Shift. Hard Mode still lives in HardToggle + Coach (the
 * shared assembler, phone opt-ins and classic menu read those), so moving into or out of it runs exactly the steps the
 * old Hard Mode switch did. Callers rebuild XXX afterwards. */
function applyRegularShift(global, before, script, id) {
    const hard = id === 'Hard Mode';
    if (hard !== before.hardMode) {
        const coach = hard ? extractHardModeDirective(script) : extractHardModeOffDirective(script);
        if (!coach) throw new Error('The canonical Hard Mode text could not be found in Storytelling Settings.');
        global.set('HardToggle', hard ? 'On' : 'Off');
        global.set('Coach', coach);
    }
    global.set('RoleplayShift', id);
}

/** Always opens on the saved-presets list; New preset and Edit open the editor from there. */
function openCustomPresetScreen() {
    narrativeDoseArmed = false;
    narrativeCustom = { editing: null, deletePendingId: null };
}

/** Custom Preset screen actions (lib/ui/apps/customShift.js). The preset in use is copied into
 * the RoleplayShiftCustom global, which is all quick-reply-ext reads, so saving an edit to that
 * preset re-copies it and rebuilds the prompt. */
async function handleCustomPresetAction(action, value, { context, global, before, script }) {
    const settings = getSettings(context.extensionSettings);
    const presets = settings.customShiftPresets;
    const state = narrativeCustom ?? { editing: null, deletePendingId: null };
    narrativeCustom = state;
    if (action !== 'custom-delete') state.deletePendingId = null;
    const usingCustom = before.shift === 'Custom Preset' || before.dose?.shift === 'Custom Preset';

    // Opened from NaraNet's Course Correction table (forRoll): back and Use return there, and Use only picks the
    // preset the Custom slot holds, without also making Custom the player's regular shift.
    const backToRoll = () => {
        narrativeCustom = null;
        document.dispatchEvent(new CustomEvent('weyphone:open-app', { detail: { key: state.returnApp || 'nara-network' } }));
    };
    if (action === 'custom-back') {
        if (state.forRoll) backToRoll(); else narrativeCustom = null;
    } else if (action === 'custom-new') {
        state.editing = { name: '', text: '' };
    } else if (action === 'custom-edit') {
        const preset = presets.find(item => item.id === value);
        if (preset) state.editing = { id: preset.id, name: preset.name, text: preset.text };
    } else if (action === 'custom-cancel') {
        state.editing = null;
    } else if (action === 'custom-save') {
        // Keep what was typed even if the save is refused, since the screen re-renders either way.
        state.editing = {
            ...state.editing,
            name: document.getElementById('wp-custom-name')?.value ?? state.editing?.name ?? '',
            text: document.getElementById('wp-custom-text')?.value ?? state.editing?.text ?? '',
        };
        const text = cleanCustomFeedback(state.editing.text);
        if (!text) throw new Error('Write some feedback first.');
        const name = cleanCustomName(state.editing.name) || 'My preset';
        let preset = presets.find(item => item.id === state.editing.id);
        if (preset) {
            Object.assign(preset, { name, text, updatedAt: Date.now() });
        } else {
            preset = { id: `cp-${Date.now().toString(36)}`, name, text, updatedAt: Date.now() };
            presets.push(preset);
        }
        queueWeyPhoneSave(context);
        if (before.customPreset?.id === preset.id) {
            global.set('RoleplayShiftCustom', JSON.stringify({ id: preset.id, name, text }));
            if (usingCustom) await rebuildNarrativePrompts('XXX');
        }
        state.editing = null;
        wpToast('success', `Saved "${name}".`);
    } else if (action === 'custom-use') {
        const preset = presets.find(item => item.id === value);
        if (!preset) return;
        global.set('RoleplayShiftCustom', JSON.stringify({ id: preset.id, name: preset.name, text: preset.text }));
        if (state.forRoll) {
            // One Custom slot: if the regular shift or a dose is already Custom, it now sends this preset too.
            if (usingCustom) await rebuildNarrativePrompts('XXX');
            wpToast('success', `Custom rolls will use "${preset.name}".`);
            backToRoll();
            return;
        }
        applyRegularShift(global, before, script, 'Custom Preset');
        await rebuildNarrativePrompts('XXX');
        narrativeCustom = null;
        wpToast('success', `Using "${preset.name}".`);
    } else if (action === 'custom-delete') {
        // Two taps, no browser dialog: the first arms it ("Tap again"), the second deletes.
        if (state.deletePendingId !== value) {
            state.deletePendingId = value;
            return;
        }
        state.deletePendingId = null;
        const index = presets.findIndex(item => item.id === value);
        if (index < 0) return;
        const [removed] = presets.splice(index, 1);
        queueWeyPhoneSave(context);
        if (before.customPreset?.id === removed.id) {
            // Don't leave a deleted preset quietly running (or waiting to be dosed).
            global.set('RoleplayShiftCustom', '');
            if (before.shift === 'Custom Preset') applyRegularShift(global, before, script, 'None');
            if (usingCustom) await rebuildNarrativePrompts('XXX');
        }
        wpToast('success', `Deleted "${removed.name}".`);
    }
}

async function handleNarrativeAction(button) {
    // Rebuilding the underlying prompt Quick Replies can take several seconds with the screen
    // otherwise static — ignore a stray second click rather than let it race the first with a
    // stale "before" snapshot, and give the clicked control an immediate spinner so a tap doesn't
    // read as having done nothing for that whole stretch.
    if (narrativeActionPending) return;
    narrativeActionPending = true;
    narrativeAnchorKey = [button.dataset.narrativeAction ?? '', button.dataset.value ?? '', button.dataset.variable ?? ''].join('|');
    button.classList.add('wp-narrative-busy');
    button.disabled = true;

    const action = button.dataset.narrativeAction;
    const value = button.dataset.value ?? '';
    const variable = button.dataset.variable ?? '';
    const context = SillyTavern.getContext();
    const global = context.variables?.global;
    const local = context.variables?.local;
    const before = narrativeSnapshot(context);
    const script = narrativeQuickReplyScript();

    try {
        if (action === 'school-year') {
            await runWeylandQuickReply('School Year');
        } else if (action === 'set-prompt') {
            // A held slot (the greyed-out Beta cartridge) has no action in the UI; refuse a stale or hand-made one too.
            const promptOption = PROMPT_OPTIONS.find(item => item.id === value);
            // A built-in-prompt card's chat draws every cart locked; refuse a stale button from before the chat changed too.
            if (!promptOption || promptOption.disabled || before.builtInPrompt) return;
            global.set('PromptChoice', value);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-hard') {
            const next = !before.hardMode;
            const coach = next ? extractHardModeDirective(script) : extractHardModeOffDirective(script);
            if (!coach) throw new Error('The canonical Hard Mode text could not be found in Storytelling Settings.');
            global.set('HardToggle', next ? 'On' : 'Off');
            global.set('Coach', coach);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'set-shift') {
            const option = SHIFT_OPTIONS.find(item => item.id === value);
            if (!option || option.disabled) return;
            if (option.id === 'Custom Preset') {
                // Picking which preset happens on its own screen ("Use" applies it).
                openCustomPresetScreen();
                return;
            }
            applyRegularShift(global, before, script, option.id);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'arm-dose') {
            narrativeDoseArmed = before.hasChat && !narrativeDoseArmed;
        } else if (action === 'start-dose') {
            narrativeDoseArmed = false;
            if (!before.hasChat || !globalThis.WeylandDose) return;
            if (!DOSE_OPTIONS.some(item => item.id === value)) return;
            if (value === 'Custom Preset' && !before.customPreset) {
                openCustomPresetScreen();
                wpToast('info', 'Pick a Custom Preset with "Use" first, then dose it.');
                return;
            }
            await globalThis.WeylandDose.start(value);
            wpToast('success', `A dose of ${value} is in your system.`);
        } else if (action === 'end-dose') {
            if (!globalThis.WeylandDose) return;
            await globalThis.WeylandDose.end();
            wpToast('success', 'Dose ended. Course correction set to None.');
        } else if (action.startsWith('custom-')) {
            await handleCustomPresetAction(action, value, { context, global, before, script });
        } else if (action === 'set-intro-context') {
            if (!before.hasChat || !globalThis.WeylandIntroContext) return;
            await globalThis.WeylandIntroContext.setMode(value);
        } else if (action === 'set-intro-variant') {
            if (!before.hasChat || !globalThis.WeylandIntroContext) return;
            const [group, option] = value.split('|');
            // Forward-only starts (Belle, Blake, Loona and the School Year cast) can't be undone, so ask first (Lucky, 2026-11-16).
            const variant = globalThis.WeylandIntroContext.describe?.()?.variants?.find(item => item.id === group);
            if (needsForwardConfirm(variant, option)) {
                const label = variant.options?.find(item => item.id === option)?.label ?? option;
                // Asked inside the phone, over PromptOS, not with SillyTavern's page-wide popup (Lucky, 2026-11-18).
                const confirmed = await renderConfirmDialog(document.getElementById('wp-app-help'), {
                    kicker: 'PromptOS', title: FORWARD_CONFIRM_TITLE, bodyHtml: forwardConfirmText(label), // already HTML, label escaped
                    okLabel: 'Move forward', cancelLabel: 'Stay here',
                });
                if (!confirmed) return;
            }
            await globalThis.WeylandIntroContext.setVariant(group, option);
            // XXX re-syncs Standard Kris's post-history to the current prompt (see its Krisrav note), and rebuilds Bap's thoughts block.
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-analysis') {
            if (before.builtInPrompt) return;   // locked in Kinsbane / Mirror / Muse chats (their sheet always runs)
            global.set('AnalysisToggle', before.analysisEnabled ? 'Disabled' : 'Enabled');
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-character-thoughts') {
            if (!before.hasChat || !before.characterThoughts) return;
            local.set(CHARACTER_THOUGHTS_VARIABLE, before.characterThoughts.enabled ? 'Disabled' : 'Enabled');
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-gemini-bypass') {
            global.set('GeminiBypassToggle', before.geminiBypass ? 'Disabled' : 'Enabled');
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-gemini-skip-analysis') {
            // Only means something while the bypass is on (the card greys it out otherwise).
            if (!before.geminiBypass) return;
            global.set('GeminiSkipAnalysis', before.geminiSkipAnalysis ? 'Disabled' : 'Enabled');
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-add-year') {
            // Read at send time by lib/yearNudge.js, so there is no prompt to rebuild.
            global.set('AddYearToggle', before.addYear ? 'Disabled' : 'Enabled');
        } else if (action === 'toggle-smart-intimacy') {
            // Read at send time by quick-reply-ext/src/smartIntimacy.js, so there is no prompt to rebuild.
            global.set(SMART_INTIMACY_VARIABLE, before.smartIntimacy ? 'Disabled' : 'Enabled');
        } else if (action === 'set-narrator-strength') {
            if (!['Low', 'High'].includes(value) || before.builtInPrompt || value === before.narratorStrength) return;
            narratorSettingsSync.markChanged('NarratorStrength');
            global.set('NarratorStrength', value);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'set-global-narrator') {
            const option = NARRATOR_OPTIONS.find(item => item.id === value);
            if (!option) return;
            const narratorPrompt = narratorPromptForOption(option, global);
            // Draw the pick right now. The prompt rebuild below takes seconds, and the picker's whole job is the
            // reveal, so waiting on it would make the art arrive long after the tap. If the rebuild fails, the
            // finally block redraws from the real variables, which rolls the picker back.
            if (option.id !== before.globalNarrator) {
                narrativeNarratorPreview = { from: before.globalNarrator, to: option.id, animated: false, startedAt: Date.now() };
                if (currentView === 'narrative') renderNarrativeScreenNow();
            }
            narratorSettingsSync.markChanged('Narrator');
            global.set('Narrator', narratorPrompt);
            if (!before.localNarratorOverride && before.hasChat) local.set('LocalNarrator', narratorPrompt);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'set-local-narrator') {
            const option = NARRATOR_OPTIONS.find(item => item.id === value);
            if (!option || !before.hasChat) return;
            const narratorPrompt = narratorPromptForOption(option, global);
            local.set('LocalNarrator', narratorPrompt);
            local.set('LocalN', `- Set to ${option.id}`);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'reset-local-narrator') {
            if (!before.hasChat) return;
            local.set('LocalN', '');
            local.set('LocalNarrator', global.get('Narrator'));
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'set-thinking') {
            global.set('ThinkingFramework', value);
            await rebuildNarrativePrompts('Framework');
        } else if (action === 'save-language') {
            const language = String(document.getElementById('wp-narrative-language')?.value ?? '').trim() || 'English';
            const directive = language.toLowerCase() === 'english' ? '' : extractLanguageDirective(script, language);
            if (language.toLowerCase() !== 'english' && !directive) throw new Error('The canonical language prompt could not be found in Storytelling Settings.');
            global.set('LanguageChoice', language);
            global.set('Language', directive);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'reset-language') {
            global.set('LanguageChoice', 'English');
            global.set('Language', '');
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'toggle-mode') {
            const next = before.modes[variable] ? 'Disabled' : 'Enabled';
            if (variable === 'ClothingTrack') {
                const directive = next === 'Enabled' ? extractClothingDirective(script) : '';
                if (next === 'Enabled' && !directive) throw new Error('The canonical clothing prompt could not be found in Storytelling Settings.');
                global.set(variable, next);
                global.set('ClothingTracker', directive);
                await rebuildNarrativePrompts('XXX');
            } else if (variable === 'HTML!') {
                global.set(variable, next);
                await rebuildNarrativePrompts('Framework', 'XXX');
            } else if (variable === OOC_MODE_VARIABLE) {
                // OOC Mode swaps the whole base prompt inside XXX (quick-reply-ext/src/oocMode.js).
                narratorSettingsSync.markChanged(variable);
                global.set(variable, next);
                await rebuildNarrativePrompts('XXX');
            } else {
                global.set(variable, next);
                await rebuildNarrativePrompts('NewEntries');
            }
        } else if (action === 'toggle-mental') {
            global.set(variable, before.mental[variable] ? 'Disabled' : 'Enabled');
            await rebuildNarrativePrompts('Framework', 'XXX');
        } else if (action === 'set-global-pov') {
            const option = POV_OPTIONS.find(item => item.type === value);
            if (!option) return;
            const directive = extractPovDirective(script, option.id);
            if (!directive) throw new Error('The canonical POV text could not be found in Storytelling Settings.');
            global.set('RPPOV', directive);
            global.set('POVType', option.type);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'set-local-pov') {
            if (!before.hasChat) return;
            const option = POV_OPTIONS.find(item => item.id === value);
            const directive = option && extractPovDirective(script, option.id);
            if (!option || !directive) throw new Error('The canonical POV text could not be found in Storytelling Settings.');
            local.set('RPPOVLocal', directive);
            local.set('RPPOVLocalSet', option.id);
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'reset-local-pov') {
            if (!before.hasChat) return;
            local.set('RPPOVLocalSet', '');
            local.set('RPPOVLocal', global.get('RPPOV'));
            await rebuildNarrativePrompts('XXX');
        } else if (action === 'set-focus') {
            if (!FOCUS_OPTIONS.some(item => item.id === value)) return;
            global.set('Focus', value);
            await rebuildNarrativePrompts('FocusTypes');
        } else if (action === 'toggle-command-visibility') {
            const hidden = !before.commandsHidden;
            global.set('oochide1', hidden ? '<p style="display: none !important;">' : '<div class="mes_instruction">');
            global.set('oochide2', hidden ? '</p>' : '</div>');
            global.set('commandhide1', hidden ? '<p style="display: none;">' : '<div class="mes_command">');
            global.set('commandhide2', hidden ? '</p>' : '</div>');
            await context.executeSlashCommands?.('/chat-reload');
        } else {
            return;
        }
        // No success toast: PromptOS applies a pick almost instantly, so a green "updated" on every tap was noise. A failure
        // still announces itself in the catch below. The Settings log gets a line, so a support screenshot of it shows
        // what was changed and when (it used to show little more than "WeyPhone initialized").
        const logLine = describeNarrativeChange(action, value, variable, before);
        if (logLine) pushLogLine(`PromptOS: ${logLine}`);
    } catch (error) {
        console.error('[WeyPhone] Narrative settings update failed:', error);
        wpToast('error', error?.message || 'Could not update Storytelling Settings.');
    } finally {
        // A quick rebuild would redraw the settled picker a few ms after the optimistic one and cut the
        // swing-open off mid-animation, so let the entrance finish first. Taps stay locked meanwhile.
        if (narrativeNarratorPreview) {
            const remaining = NARRATOR_MOTION_MS - (Date.now() - narrativeNarratorPreview.startedAt);
            if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
        }
        narrativeActionPending = false;
        narrativeNarratorPreview = null;
        // A full re-render replaces this button's markup outright, so there's nothing to manually
        // un-busy on the success path — this only matters if the screen was navigated away from
        // mid-rebuild, in which case the stale button (now off-screen) is left alone.
        if (currentView === 'narrative') renderNarrativeScreenNow();
        narrativeAnchorKey = '';
    }
}

/** One readable Settings-log line per applied PromptOS change. `before` is the snapshot taken
 * before the change, so toggles report the state they moved to. Screen-only actions (arming a
 * dose, opening an editor) return '' and log nothing. */
function describeNarrativeChange(action, value, variable, before) {
    const onOff = wasOn => (wasOn ? 'off' : 'on');
    switch (action) {
        case 'school-year': return 'opened School Year / Scenario';
        case 'set-prompt': return `prompt set to ${value}`;
        case 'toggle-hard': return `Hard Mode ${onOff(before.hardMode)}`;
        case 'set-shift': return `Roleplay Shift set to ${value}`;
        case 'start-dose': return `dose of ${value} started`;
        case 'end-dose': return 'dose ended';
        case 'set-intro-context': return `intro context set to ${value}`;
        case 'set-intro-variant': return `intro variant set to ${value.replace('|', ': ')}`;
        case 'toggle-analysis': return `Analysis ${onOff(before.analysisEnabled)}`;
        case 'toggle-character-thoughts': return `Character Thoughts ${onOff(before.characterThoughts?.enabled)}`;
        case 'toggle-gemini-bypass': return `Gemini Bypass ${onOff(before.geminiBypass)}`;
        case 'toggle-gemini-skip-analysis': return `Gemini Skip Analysis ${onOff(before.geminiSkipAnalysis)}`;
        case 'toggle-add-year': return `Add Year to RP ${onOff(before.addYear)}`;
        case 'toggle-smart-intimacy': return `Smart Intimacy ${onOff(before.smartIntimacy)}`;
        case 'set-narrator-strength': return `narrator strength set to ${value}`;
        case 'set-global-narrator': return `narrator set to ${value}`;
        case 'set-local-narrator': return `this chat's narrator set to ${value}`;
        case 'reset-local-narrator': return "this chat's narrator reset";
        case 'set-thinking': return `thinking framework set to ${value}`;
        case 'save-language': return 'language saved';
        case 'reset-language': return 'language reset to English';
        case 'toggle-mode': return `${variable} ${onOff(before.modes?.[variable])}`;
        case 'toggle-mental': return `${variable} ${onOff(before.mental?.[variable])}`;
        case 'set-global-pov': return `POV set to ${value}`;
        case 'set-local-pov': return `this chat's POV set to ${value}`;
        case 'reset-local-pov': return "this chat's POV reset";
        case 'set-focus': return `focus set to ${value}`;
        case 'toggle-command-visibility': return `command visibility ${before.commandsHidden ? 'shown' : 'hidden'}`;
        default: return action.startsWith('custom-') ? `Custom Preset: ${action.slice('custom-'.length)}` : '';
    }
}

function showScreen(view) {
    closeCatnipJar(document.getElementById('wp-panel'));
    closeMessageTimeEditor(document.getElementById('wp-panel'));
    appTutorial?.navigate(view);
    if (currentView === 'external-app' && view !== 'external-app') {
        try { externalApp(currentExternalAppKey)?.unmount?.(); }
        catch (error) { console.warn('[WeyPhone] External app could not unmount cleanly:', error); }
        currentExternalAppKey = null;
    }
    currentView = view;
    if (view === 'narrative') void refreshNarratorScreen();
    if (view !== 'mien') {
        mienFullscreen = false;
        mienSettingsOpen = false;
    }
    // Navigating anywhere (including re-entering the same conversation) exits select mode —
    // stale selections/half-finished bulk deletes shouldn't survive a screen change.
    selectMode = false;
    selectedMessageIndices.clear();
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const panel = document.getElementById('wp-panel');
    const title = document.getElementById('wp-panel-title');
    const screenBody = document.getElementById('wp-screen-body');
    // Mark real navigation for the CSS entrance; the mark is dropped right after the animation so
    // in-place re-renders (which replace the children) stay still.
    // Copycat's Pawpad / Instincts / Settings tabs are one app with its own tab bar, so switching tabs swaps the content
    // in place instead of sliding the whole screen in from the right (Lucky, 2026-12-17). Both views share one key.
    const screenView = view === 'understudy-settings' ? 'understudy' : view;
    const screenKey = `${screenView}|${view === 'phone-app' ? currentPhoneApp : ''}|${view === 'conversation' ? currentConversationId : ''}|${view === 'external-app' ? currentExternalAppKey : ''}`;
    // Only the thread you are in can stay Linked. Every Linked thread is injected into the roleplay prompt,
    // so a thread left behind kept feeding it (Kressa saw both of two threads). Real navigation only, not
    // in-place re-renders, and never when the panel is merely closed. See lib/singleLinkedThread.js.
    if (view === 'conversation' && currentConversationId && screenKey !== lastScreenKey) {
        const unlinked = unlinkOtherThreadsWithSamePeople(settings, currentConversationId);
        if (unlinked.length) {
            queueWeyPhoneSave(context);
            wpToast('info', 'Your other thread with this contact was switched to Unlinked. Only the thread you have open can be Linked; reopen the old one and pick Linked to use it again.');
        }
    }
    if (screenKey !== lastScreenKey) {
        screenBody.dataset.enter = 'true';
        clearTimeout(screenEnterTimer);
        screenEnterTimer = setTimeout(() => { delete screenBody.dataset.enter; }, 250);
    }
    lastScreenKey = screenKey;
    panel.dataset.view = view;
    panel.dataset.mienFullscreen = String(view === 'mien' && mienFullscreen);
    const helpAppKey = helpAppKeyForView(view, settings);
    const helpButton = document.getElementById('wp-help-button');
    helpButton.classList.toggle('wp-help-visible', Boolean(helpAppKey));
    helpButton.dataset.appKey = helpAppKey ?? '';
    helpButton.dataset.appLabel = helpAppKey ? resolveAppLabel(settings, helpAppKey) : '';
    // The obfuscated Weyland/Registrar lorebooks resolve through {{getvar}} shortcodes that only
    // populate while a chat is open (context.chatId is undefined otherwise) — texting from that
    // state silently gets hollow, contact-less replies with no error. Surface it instead of
    // letting it fail invisibly. (CHAT_CHANGED keeps this live without needing to leave the
    // screen; this call just covers the initial render / direct navigation into the view.)
    updateLoreWarningAvailability();
    updateHeaderGenerationCounter(context, settings, view === 'phone-app' && currentPhoneApp === 'chronicle');
    const helpDialog = document.getElementById('wp-app-help');
    helpDialog.hidden = true;
    helpDialog.innerHTML = '';
    setHeaderContactTarget(panel);

    // Per-app accent theming: the visible app's registry accent drives --wp-app-accent for the
    // whole screen (section titles, pills, links). Falls back to the Weyland red.
    const visibleExternalApp = view === 'external-app' ? externalApp(currentExternalAppKey) : null;
    const accentApp = view === 'phone-app' ? currentPhoneApp
        : view === 'saved-posts' ? currentSavedAppKey
        : view.startsWith('twitter-') ? 'feed'
        : view === 'threads' ? (currentThreadsAppKey ?? 'messages')
        : (view === 'messages' || view === 'texting-settings' || view === 'conversation' || view === 'group-compose' || view === 'thread-details' || view === 'memory') ? 'messages'
        : (view === 'contacts-app' || view === 'contact-detail') ? 'contacts'
        : (view === 'calculator' || view === 'calculator-settings') ? 'calculator'
        : (view === 'notes' || view === 'note-editor') ? 'notes'
        : (view === 'clock' || view === 'timer-editor' || view === 'alarm-editor' || view === 'clock-alert' || view === 'clock-picker') ? 'clock'
        : view === 'pawxai' ? 'pawxai'
        : (view === 'understudy' || view === 'understudy-settings') ? 'understudy'
        : view === 'mien' ? 'mien'
        : view === 'registrar' ? 'registrar'
        : view === 'narrative' ? 'narrative'
        : view === 'weystore' ? 'weystore'
        : view === 'housing' ? 'housing'
        : view === 'discorgi-settings' ? 'chat'
        : null;
    panel.style.setProperty('--wp-app-accent', visibleExternalApp?.accent ?? getApp(accentApp)?.accent ?? '#AA3F3F');
    // Per-app visual identity hook — CSS scopes fonts/palettes on [data-app] (see style.css's
    // APP IDENTITIES section). currentPhoneApp distinguishes chronicle/chat/board within the
    // shared 'phone-app' view.
    panel.dataset.app = visibleExternalApp?.key ?? accentApp ?? '';
    delete panel.dataset.kressaPalette;
    delete panel.dataset.pawxaiPalette;
    delete panel.dataset.calculatorPalette;
    delete panel.dataset.copycatPalette;
    if (accentApp === 'pawxai') applyPawXaiPalette(panel, settings);
    if (accentApp === 'calculator') panel.dataset.calculatorPalette = settings.calculatorPalette ?? 'graphite';
    if (accentApp === 'understudy') applyCopycatPalette(panel, settings);

    if (view === 'home') {
        title.textContent = 'Home';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        const flavorAppsEnabled = isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId });
        const tier = getTier(context);
        const homeExternalApps = externalApps();
        const externalKeys = homeExternalApps.map(app => app.key);
        renderHomeScreen(screenBody, {
            // Only what the player has installed (WeyStore). Folders, the dock and the Sync button
            // all follow from this list inside renderHomeScreen.
            apps: APP_REGISTRY
                .filter(app => isAppInstalled(settings, app.key))
                .map(app => ({
                    ...app,
                    label: resolveAppLabel(settings, app.key),
                    tierLocked: !appVisibleForTier(app, tier),
                })),
            // An extension tile the player's membership can't open (Foxfire Fortunes is Platinum-only) stays on
            // the home screen but locked, like Kressa: a membership that lapses keeps the tile and its data, and
            // tapping it shows the locked notice instead of opening the app (Lucky, 2026-11-17).
            extraApps: homeExternalApps.filter(app => isAppInstalled(settings, app.key))
                .map(app => ({ key: app.key, label: app.label, icon: app.icon, iconFa: app.iconFa, accent: app.accent || '#8A8A8A', tierLocked: !appVisibleForTier(app, tier) })),
            layout: homeLayout(settings, [...APP_REGISTRY.map(app => app.key), ...externalKeys], externalKeys),
            syncAvailable: getSyncApps().some(app => isAppInstalled(settings, app.key)),
            badges: getUnreadCounts(settings, context.chatId),
            flavorAppsEnabled,
            syncing: isSyncInFlight(),
            airplane: phoneState.airplane,
            generationAllowance: currentGenerationAllowance(context, settings),
            formatCooldown: formatGenerationCooldown,
        });
        return;
    }

    if (view === 'external-app') {
        const external = visibleExternalApp;
        if (!external || typeof external.mount !== 'function') {
            currentExternalAppKey = null;
            showScreen('home');
            return;
        }
        title.textContent = external.label;
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        screenBody.innerHTML = '<div class="wp-external-app-loading"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Opening app…</span></div>';
        const expectedKey = currentExternalAppKey;
        const controls = {
            close() {
                if (currentView === 'external-app' && currentExternalAppKey === expectedKey) showScreen('home');
            },
        };
        Promise.resolve(external.mount(screenBody, controls)).catch(error => {
            if (currentView !== 'external-app' || currentExternalAppKey !== expectedKey) return;
            console.warn(`[WeyPhone] ${external.label} could not mount:`, error);
            screenBody.innerHTML = `<div class="wp-empty-state"><i class="fa-solid fa-triangle-exclamation"></i><div>${external.label} could not open.</div><button type="button" class="menu_button" data-external-app-retry>Retry</button></div>`;
        });
        return;
    }

    if (view === 'texting-settings') {
        title.textContent = 'Texting settings';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderTextingSettingsScreen(screenBody, { settings, currentLiveModel: context.getChatCompletionModel?.() ?? '' });
        return;
    }

    if (view === 'messages') {
        title.textContent = 'Messages';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderMessagesScreenNow(context, settings);
        return;
    }

    if (view === 'threads') {
        const isKressaThreads = currentThreadsAppKey === 'kressa';
        title.textContent = isKressaThreads ? 'Threads' : `${resolveContactName(settings, currentThreadsFilter ?? '')} Threads`;
        if (isKressaThreads) applyKressaPalette(panel, settings);
        const portraitMap = renderThreadsScreenNow(context, settings);
        renderPanelAvatar(
            document.getElementById('wp-panel-avatar'),
            isKressaThreads ? null : portraitMap?.[currentThreadsFilter],
        );
        return;
    }

    if (view === 'phone-app') {
        if (!currentPhoneApp) {
            showScreen('home');
            return;
        }
        title.textContent = resolveAppLabel(settings, currentPhoneApp);
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        rerenderPhoneAppScreenIfVisible(currentPhoneApp);
        return;
    }

    if (view === 'saved-posts') {
        if (!currentSavedAppKey) {
            showScreen('home');
            return;
        }
        title.textContent = `${resolveAppLabel(settings, currentSavedAppKey)} — Saved`;
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        const saved = getSaved(settings, currentSavedAppKey);
        const authorNames = currentSavedAppKey === 'feed' ? saved.map(e => e.data.authorName) : [];
        renderSavedPostsScreen(screenBody, {
            appKey: currentSavedAppKey,
            saved,
            portraitMap: buildTwitterPortraitMap(context, authorNames),
            formatRelativeTime,
        });
        return;
    }

    if (view === 'twitter-feed') {
        title.textContent = resolveAppLabel(settings, 'feed');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        rerenderTwitterScreenIfVisible('feed');
        return;
    }

    if (view === 'twitter-following') {
        title.textContent = 'Following';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        if (!contactLorebooksAreReady()) {
            screenBody.innerHTML = '<div class="wp-empty-state"><i class="fa-solid fa-users"></i><div>Checking imported accounts…</div></div>';
            ensureContactLorebooks(context).then(() => {
                if (currentView === 'twitter-following') showScreen('twitter-following');
            });
            return;
        }
        const roster = getTwitterRoster();
        const portraitMap = buildTwitterPortraitMap(context, roster.map(c => c.name));
        renderTwitterFollowingScreen(screenBody, {
            roster: [...roster, ...PSA_ACCOUNTS],
            portraitMap,
            generationAllowance: currentGenerationAllowance(context, settings),
        });
        return;
    }

    if (view === 'twitter-profile') {
        if (!currentTwitterProfileCharacter) {
            showScreen('twitter-following');
            return;
        }
        title.textContent = currentTwitterProfileCharacter;
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        rerenderTwitterScreenIfVisible('profile', currentTwitterProfileCharacter);
        return;
    }

    if (view === 'settings-app') {
        title.textContent = resolveAppLabel(settings, 'settings');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        if (settings.ui?.batteryTracker) refreshRemainingMessages(context, handleBatteryQuotaUpdate);
        renderSettingsScreen(screenBody, {
            settings,
            currentLiveModel: context.getChatCompletionModel?.() ?? '',
            logLines: getLogLines(),
            formatClockTime,
            batteryStatus: describeBatteryMode({
                enabled: Boolean(settings.ui?.batteryTracker),
                ...getQuotaSnapshot(context),
            }),
            generationAllowance: currentGenerationAllowance(context, settings),
            formatCooldown: formatGenerationCooldown,
            communityContactCount: getCommunityContacts(settings).length,
        });
        syncPhoneScaleSlider();
        return;
    }

    if (view === 'narrative') {
        title.textContent = resolveAppLabel(settings, 'narrative');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderNarrativeScreenNow();
        return;
    }

    if (view === 'community-contacts-books') {
        title.textContent = 'Community Contacts';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderCommunityBooksScreen(screenBody, {
            worldNames: communityPickableBookNames(world_names.filter(name => name !== 'Weyland')),
            selected: communityPickerState.selectedBooks,
        });
        return;
    }

    if (view === 'community-contacts-pick') {
        title.textContent = 'Community Contacts';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderCommunityPickScreen(screenBody, {
            candidates: communityPickerState.candidates,
            selected: communityPickerState.selectedCandidates,
            existingKeys: new Set(getCommunityContacts(settings).map(c => `${c.name.toLowerCase()}|${c.lorebookName.toLowerCase()}`)),
        });
        return;
    }

    if (view === 'community-contacts-delete') {
        title.textContent = 'Delete Community Contacts';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderCommunityDeleteScreen(screenBody, {
            contacts: getCommunityContacts(settings),
            selected: communityPickerState.selectedDeletes,
        });
        return;
    }

    if (view === 'housing') {
        title.textContent = resolveAppLabel(settings, 'housing');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderHousingScreen(screenBody, { registrarEnabled: settings.housingRegistrarEnabled });
        return;
    }

    if (view === 'discorgi-settings') {
        title.textContent = `${resolveAppLabel(settings, 'chat')} Channels`;
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderDiscorgiSettingsScreen(screenBody, { excludedChannels: settings.discorgiExcludedChannels });
        return;
    }

    if (view === 'kressa-settings') {
        title.textContent = 'Kressa Settings';
        panel.dataset.app = 'kressa';
        applyKressaPalette(panel, settings);
        panel.style.setProperty('--wp-app-accent', getApp('kressa')?.accent ?? '#8B7BB8');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderKressaSettingsScreen(screenBody, {
            settings,
            currentLiveModel: context.getChatCompletionModel?.() ?? '',
        });
        return;
    }

    if (view === 'calculator') {
        title.textContent = resolveAppLabel(settings, 'calculator');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderCalculatorScreen(screenBody, calcState);
        return;
    }

    if (view === 'weystore') {
        title.textContent = resolveAppLabel(settings, 'weystore');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        // data-enter is only set on real navigation, so a settings refresh redraws without the
        // entrance animation and without losing the player's place.
        const arriving = screenBody.dataset.enter === 'true';
        if (weystoreView.detailKey && arriving && markAppSeen(settings, weystoreView.detailKey)) queueWeyPhoneSave(context);
        // One visit per arrival: a second redraw inside the same entrance (data-enter lasts 250 ms) keeps its timer id.
        if (arriving && weystoreVisit !== screenEnterTimer) {
            weystoreVisit = screenEnterTimer;
            // Landing straight on an app's page doesn't use up a visit: the ribbons are on the shelf behind it.
            const left = storeNewsLeft(settings);
            weystoreNews = weystoreView.detailKey ? left : countStoreVisit(settings);
            if (left && !weystoreView.detailKey) queueWeyPhoneSave(context);
        }
        renderWeyStoreNow({ scrollTo: arriving ? 0 : null, entering: arriving });
        return;
    }

    if (view === 'notes') {
        title.textContent = resolveAppLabel(settings, 'notes');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderNotesScreen(screenBody, { notes: getNotes(settings), formatRelativeTime });
        return;
    }

    if (view === 'registrar') {
        title.textContent = resolveAppLabel(settings, 'registrar');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        registrarApp.mount(screenBody);
        openAppTutorial('registrar');
        return;
    }

    if (view === 'clock-alert') {
        if (!currentAlert) {
            showScreen('clock');
            return;
        }
        title.textContent = currentAlert.kind === 'alarm' ? 'Alarm' : 'Timer';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderClockAlertScreen(screenBody, { alert: currentAlert });
        return;
    }

    if (view === 'clock') {
        title.textContent = resolveAppLabel(settings, 'clock');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        const clockRpMoment = currentRpMoment(context.chat);
        renderClockScreen(screenBody, {
            tab: currentClockTab,
            timers: getVisibleTimers(settings, context.chatId),
            alarms: getVisibleAlarms(settings, context.chatId),
            runtimeOf: (timer) => timerDisplayState(timer, settings, clockRpMoment),
            defaultMode: getDefaultTimeMode(settings),
        });
        syncClockTick(settings);
        return;
    }

    if (view === 'character-wallpapers') {
        title.textContent = 'Character Wallpapers';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderCharacterWallpapersScreen(screenBody, { settings });
        return;
    }

    if (view === 'folder-wallpapers') {
        const isGreetings = wallpaperFolder === 'Weyland';
        title.textContent = isGreetings ? 'Greetings Wallpapers' : 'FFFox Wallpapers';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderFolderWallpapersScreen(screenBody, {
            title: isGreetings ? 'Greetings Wallpapers' : 'FFFox Wallpapers',
            emptyHint: isGreetings ? 'No greeting images found.' : 'No FFFox wallpapers yet — add images to user/images/FFFox.',
            images: wallpaperFolderItems,
            currentValue: settings.ui?.wallpaper ?? '',
        });
        return;
    }

    if (view === 'calculator-settings') {
        title.textContent = 'Calculator Colors';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderCalculatorSettingsScreen(screenBody, { selectedPalette: settings.calculatorPalette });
        return;
    }

    if (view === 'app-names') {
        title.textContent = 'App Names';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderAppNamesScreen(screenBody, { settings });
        return;
    }

    if (view === 'pawxai') {
        title.textContent = resolveAppLabel(settings, 'pawxai');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderPawXaiScreenNow();
        openAppTutorial('pawxai');
        return;
    }

    if (view === 'understudy') {
        title.textContent = resolveAppLabel(settings, 'understudy');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderUnderstudyScreenNow();
        openAppTutorial('understudy');
        return;
    }

    if (view === 'understudy-settings') {
        title.textContent = 'Copycat Settings';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderUnderstudySettingsScreen(screenBody, {
            settings: settings.understudy,
            currentLiveModel: context.getChatCompletionModel?.() ?? '',
        });
        return;
    }

    if (view === 'mien') {
        title.textContent = resolveAppLabel(settings, 'mien');
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        const activeCharacter = resolveMienCharacter(context);
        if (!mienLoading && currentMienGallery?.character?.name !== activeCharacter?.name) {
            currentMienGallery = null;
            currentMienIndex = 0;
            mienFullscreen = false;
            mienError = '';
            mienAppliedLabel = '';
        }
        renderMienScreenNow();
        if (!mienLoading && !currentMienGallery && !mienError) void refreshMienGallery();
        openAppTutorial('mien');
        return;
    }

    if (view === 'note-editor') {
        const note = getNote(settings, currentNoteId);
        if (!note) {
            showScreen('notes');
            return;
        }
        title.textContent = 'Note';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderNoteEditorScreen(screenBody, { note });
        return;
    }

    if (view === 'timer-editor') {
        if (!timerDraft) {
            showScreen('clock');
            return;
        }
        title.textContent = timerDraftIsNew ? 'New Timer' : 'Timer';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderTimerEditorScreen(screenBody, { timer: timerDraft, isNew: timerDraftIsNew, chatOpen: Boolean(context.chatId) });
        return;
    }

    if (view === 'alarm-editor') {
        if (!alarmDraft) {
            showScreen('clock');
            return;
        }
        title.textContent = alarmDraftIsNew ? 'New Alarm' : 'Alarm';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderAlarmEditorScreen(screenBody, { alarm: alarmDraft, isNew: alarmDraftIsNew, chatOpen: Boolean(context.chatId) });
        return;
    }

    if (view === 'clock-picker') {
        if (!pickerReturn || !pickerDraft()) {
            showScreen('clock');
            return;
        }
        title.textContent = pickerField === 'image' ? 'Choose Image' : 'Choose Sound';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        const draft = pickerDraft();
        const currentValue = (pickerField === 'image' ? draft.imageUrl : draft.soundUrl) || '';
        const imgNav = pickerField === 'image'
            ? { level: imgLevel, char: imgChar, characters: imgCharacters, costumeData: imgCostumeData }
            : undefined;
        // Only the greetings level gets the greeting filter; costume/character levels pass through
        // (their images aren't 3-digit-named and are already NSFW-scoped at probe time).
        const items = pickerField === 'image' && imgLevel === 'greetings' ? filterGreetings(pickerItems) : pickerItems;
        renderClockPickerScreen(screenBody, { field: pickerField, items, currentValue, imgNav });
        return;
    }

    if (view === 'contacts-app') {
        title.textContent = 'Contacts';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        if (!contactLorebooksAreReady()) {
            screenBody.innerHTML = '<div class="wp-empty-state"><i class="fa-solid fa-address-book"></i><div>Checking available contacts…</div></div>';
            ensureContactLorebooks(context).then(() => {
                if (currentView === 'contacts-app') showScreen('contacts-app');
            });
            return;
        }
        const entries = getCombinedContactEntries(settings, {
            onRefreshed: () => {
                queueWeyPhoneSave(context);
                if (currentView === 'contacts-app') showScreen('contacts-app');
            },
        }).filter(isGeneralMessagingContact);
        const displayEntries = searchCast(entries, contactsQuery).map(entry => {
            const installedName = resolveInstalledCharacterName(context, entry.name);
            const custom = settings.contactRenames?.[installedName ?? entry.name];
            return custom ? { ...entry, displayName: custom } : entry;
        });
        renderContactsAppScreen(screenBody, { entries: displayEntries, query: contactsQuery });
        return;
    }

    if (view === 'contact-detail') {
        if (!contactLorebooksAreReady()) {
            screenBody.innerHTML = '<div class="wp-empty-state"><i class="fa-solid fa-address-book"></i><div>Checking contact availability…</div></div>';
            ensureContactLorebooks(context).then(() => {
                if (currentView === 'contact-detail') showScreen('contact-detail');
            });
            return;
        }
        const entries = getCombinedContactEntries(settings, {});
        const entry = entries.find(e => e.name === currentContactName);
        if (!entry) {
            showScreen('contacts-app');
            return;
        }
        const capability = resolveContactCapability(context, entry);
        const renameKey = capability.resolvedName;
        const currentRename = settings.contactRenames?.[renameKey] ?? '';
        const displayName = currentRename || entry.name;
        title.textContent = displayName;
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderContactDetailScreen(screenBody, {
            entry,
            messagable: capability.messageable,
            lorebookOnly: capability.lorebookContact,
            lorebookLabel: capability.sourceLabel,
            knowsUser: isKnownByDefault(settings, renameKey),
            displayName,
            renameKey,
            currentRename,
            contactContext: resolveContactContext(settings.contactContexts, renameKey),
        });
        return;
    }

    if (view === 'contacts') {
        title.textContent = 'New Message';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        if (!contactLorebooksAreReady()) {
            ensureContactLorebooks(context).then(() => {
                if (currentView === 'contacts') showScreen('contacts');
            });
        }
        const characters = getCombinedContactEntries(settings)
            .filter(isGeneralMessagingContact)
            .filter(entry => resolveContactCapability(context, entry).messageable)
            .map(entry => ({ name: entry.name }));
        const portraitMap = buildPortraitMap(context.characters, characters.map(c => c.name), context.getThumbnailUrl, registrarPortraitOverrides());
        renderContactsScreen(screenBody, characters, portraitMap);
        return;
    }
    if (view === 'group-compose') {
        title.textContent = 'New Group';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        if (!contactLorebooksAreReady()) {
            screenBody.innerHTML = '<div class="wp-empty-state"><i class="fa-solid fa-user-group"></i><div>Finding subbot profiles…</div></div>';
            ensureContactLorebooks(context).then(() => {
                if (currentView === 'group-compose') showScreen('group-compose');
            });
            return;
        }
        renderGroupComposeScreen(screenBody, {
            contacts: getGroupContacts(settings),
            selectedNames: groupSelectionNames,
            title: groupDraftTitle,
        });
        return;
    }

    if (view === 'memory') {
        const conversation = getConversation(settings, currentConversationId);
        if (!conversation) {
            showScreen('messages');
            return;
        }
        title.textContent = 'Memory';
        const isGroup = (conversation.participants?.length ?? 1) > 1;
        const portraitMap = isGroup ? {} : buildPortraitMap(context.characters, [conversation.charName], context.getThumbnailUrl, registrarPortraitOverrides());
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), isGroup ? { group: true } : portraitMap[conversation.charName]);
        rerenderMemoryScreen();
        return;
    }

    if (view === 'thread-details') {
        const conversation = getConversation(settings, currentConversationId);
        if (!conversation) {
            showScreen('messages');
            return;
        }
        title.textContent = 'Thread Details';
        renderPanelAvatar(document.getElementById('wp-panel-avatar'), null);
        renderThreadDetailsScreen(screenBody, conversation);
        return;
    }

    // view === 'conversation'
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) {
        showScreen('messages');
        return;
    }
    title.textContent = conversation.displayName || (conversation.participants?.length > 1
        ? conversation.participants.join(', ')
        : resolveContactName(settings, conversation.charName));
    // Kressa's dedicated conversation wears her own warm purple/pink assistant skin (see
    // [data-app="kressa"] CSS) and her settings-cog header button — instead of Messages red.
    if (conversation.isDedicatedApp === 'kressa') {
        panel.dataset.app = 'kressa';
        applyKressaPalette(panel, settings);
        panel.style.setProperty('--wp-app-accent', getApp('kressa')?.accent ?? '#8B7BB8');
        // The in-app masthead already carries Kressa's identity; repeating her name in the phone
        // shell makes the two stacked bars read like duplicate headings.
        title.textContent = '';
    }
    const isGroup = (conversation.participants?.length ?? 1) > 1;
    const portraitMap = isGroup ? {} : buildPortraitMap(context.characters, [conversation.charName], context.getThumbnailUrl, registrarPortraitOverrides());
    renderPanelAvatar(
        document.getElementById('wp-panel-avatar'),
        conversation.isDedicatedApp === 'kressa' ? null : (isGroup ? { group: true } : portraitMap[conversation.charName]),
    );
    if (!isGroup && conversation.isDedicatedApp !== 'kressa') {
        const contactEntry = getCombinedContactEntries(settings).find(entry =>
            entry.name === conversation.charName || resolveInstalledCharacterName(context, entry.name) === conversation.charName);
        if (contactEntry) setHeaderContactTarget(panel, contactEntry.name);
    }
    renderConversationScreen(screenBody, { appKey: conversation.isDedicatedApp ?? null });
    editingMessageIndex = -1;
    const isTyping = generatingConversationIds.has(currentConversationId);
    keepPlaceFromBottom(document.getElementById('wp-messages'));
    renderMessages(document.getElementById('wp-messages'), conversation.messages, editingMessageIndex, isTyping, getSelectState(), (conversation.participants?.length ?? 1) > 1, { suppressTimestampFallback: Boolean(settings.ui?.rpClockEnabled) });
    updateRegenerateEnabled(conversation);
    // Route the tethered checkbox's checked AND disabled state (plus the mode-toggle visibility)
    // through the shared helper, so entering the conversation view freshly re-verifies the disabled
    // state against the currently-active main roleplay rather than assuming the last CHAT_CHANGED
    // left it correct. The helper reads this same conversation's tethered/isDedicatedApp fields, so
    // it reproduces exactly what the inline code did, plus the .disabled sync.
    updateRoleplayModeAvailability();
}

// SillyTavern's mobile CSS sets `body { position: fixed; overflow: hidden; }`, which breaks
// position:fixed children appended directly to <body> (confirmed against a known, already-fixed
// issue in the sibling EchoText extension, which hit this exact bug). This is why the portal used
// to be mounted as a sibling of <body> (a child of <html>) instead of a descendant of it. That
// escaped the broken-containing-block issue, but created a DIFFERENT bug: any sibling of <body>
// with a non-negative z-index automatically outranks EVERYTHING inside <body> regardless of
// magnitude, since position:fixed <body> is its own opaque stacking-context unit — so SillyTavern
// core's own toasts (#toast-container, z-index 999999) could never paint above WeyPhone's panel on
// mobile no matter how high toastr's own z-index was, proven empirically (a z-index sweep from 1
// to 2000000 on the portal made zero difference — the comparison was never happening at that
// level). Mounting inside <body> instead puts the portal back into the SAME stacking context as
// toastr's own container, where z-index comparisons actually apply — the portal's own z-index
// (below) is now deliberately kept under toastr's 999999 so toasts always win.
//
// This trades one platform-specific risk for another: the ORIGINAL position:fixed-inside-
// position:fixed body bug this portal exists to route around was iOS-Safari-specific (see the
// matching comment in Weyland-EchoText/index.js, "iOS PORTAL — escape SillyTavern's body {
// position: fixed }") and has not been re-verified on a real iOS device since this change. If
// WeyPhone's mobile positioning ever breaks specifically on iOS after this change, this is the
// first place to look — revert to document.documentElement.appendChild(portal) and accept the
// toast-behind-panel visual issue as the lesser regression until a real fix for both is found.
const WP_PORTAL_ID = 'wp-portal';

function ensurePortal() {
    let portal = document.getElementById(WP_PORTAL_ID);
    if (!portal) {
        portal = document.createElement('div');
        portal.id = WP_PORTAL_ID;
        // Static viewport units keep older WebViews functional; dynamic units override them where
        // supported so collapsing browser chrome and the on-screen keyboard resize the portal.
        portal.style.cssText = 'position:fixed; top:0; left:0; width:100vw; width:100dvw; height:100vh; height:100dvh; z-index:999998; pointer-events:none;';
        document.body.appendChild(portal);
    }
    return portal;
}

// The mobile toggle-button position needs to clear SillyTavern's own top bar (#top-bar), whose
// rendered height varies by theme/font-size/content and isn't something CSS alone can know. Read
// it at runtime and expose it as a CSS custom property the mobile media query positions against
// (see style.css). Re-measured on resize since mobile browser chrome (address bar collapsing,
// etc.) can change the layout without a full reload.
function updateTopBarOffset() {
    const topBar = document.getElementById('top-bar');
    const bottom = topBar ? topBar.getBoundingClientRect().bottom : 0;
    document.documentElement.style.setProperty('--wp-topbar-bottom', `${Math.max(bottom, 0)}px`);
}

// Desktop-only drag-to-move for the panel, via its own header. Mobile's full-screen sheet has no
// use for this (its own media query pins top/left/right/bottom unconditionally, which this drag
// handler must never fight with) — gated behind the same width/height query the mobile CSS uses
// on the other side. Short landscape windows are treated as mobile too: there is not enough room
// to keep a floating phone on-screen and still offer a useful app viewport.
// Movement below this is a tap/click; at or above it, the gesture becomes a drag. Shared
// convention with initLockScreenGesture's own tap-vs-swipe check.
const DRAG_THRESHOLD_PX = 6;
const DESKTOP_PHONE_MEDIA = '(min-width: 769px) and (min-height: 521px)';
const FULLSCREEN_PHONE_MEDIA = '(max-width: 768px), (max-height: 520px)';

// Where the phone can be grabbed depends on lock state, like a real handset in a pocket:
//  - LOCKED: the whole top half of the phone drags it (the lock screen's unlock swipe owns the
//    bottom half — see initLockScreenGesture's matching gate).
//  - UNLOCKED: only the status bar drags it. The status bar also opens the shade on *click*, so
//    the drag only engages after DRAG_THRESHOLD_PX of movement, and a capture-phase click
//    suppressor swallows the click that browsers fire after a real drag's pointerup.
function initPanelDrag(panel) {
    let armed = false;
    let dragging = false;
    let dragConsumedClick = false;
    let startX = 0;
    let startY = 0;
    let startRight = 0;
    let startTop = 0;

    function pointerInDragZone(event) {
        // An app's own title can opt in as a handle even though it is a button (MuseBox's crest, Lucky 2026-12-16:
        // "i keep trying to reposition the weyphone and drag the icon"). A tap on it still clicks, since the drag
        // only starts past DRAG_THRESHOLD_PX and the click after a real drag is swallowed below.
        if (event.target.closest('[data-wp-drag-handle]')) return true;
        if (event.target.closest('button, input, label, a, textarea, select, .wp-resize-handle')) return false;
        if (phoneState.locked) {
            const rect = panel.getBoundingClientRect();
            return (event.clientY - rect.top) < rect.height / 2;
        }
        return Boolean(event.target.closest('#wp-status-bar'));
    }

    panel.addEventListener('pointerdown', (event) => {
        if (!window.matchMedia(DESKTOP_PHONE_MEDIA).matches) return;
        if (!pointerInDragZone(event)) return;
        armed = true;
        dragging = false;
        dragConsumedClick = false;
        startX = event.clientX;
        startY = event.clientY;
        const rect = panel.getBoundingClientRect();
        const portalRect = panel.offsetParent.getBoundingClientRect();
        startRight = portalRect.right - rect.right;
        startTop = rect.top - portalRect.top;
        // No preventDefault and no capture yet — a sub-threshold tap must still become a normal
        // click (shade toggle, tap-to-unlock).
    });

    panel.addEventListener('pointermove', (event) => {
        if (!armed) return;
        const deltaX = event.clientX - startX;
        const deltaY = event.clientY - startY;
        if (!dragging) {
            if (Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD_PX) return;
            dragging = true;
            dragConsumedClick = true;
            forgetPhoneSpot(panel);
            panel.setPointerCapture(event.pointerId);
        }
        panel.style.right = `${Math.max(0, startRight - deltaX)}px`;
        panel.style.top = `${Math.max(0, startTop + deltaY)}px`;
    });

    const endDrag = () => { armed = false; dragging = false; };
    panel.addEventListener('pointerup', endDrag);
    panel.addEventListener('pointercancel', endDrag);

    // Browsers fire a click after pointerup even when the pointer travelled; swallow exactly the
    // one click that concluded a real drag so dragging by the status bar never toggles the shade
    // (capture phase, so this runs before the status bar's own click listener).
    panel.addEventListener('click', (event) => {
        if (!dragConsumedClick) return;
        dragConsumedClick = false;
        event.stopPropagation();
        event.preventDefault();
    }, true);

    // A desktop drag can leave inline style.top/style.right on the panel, and native CSS
    // `resize: both` can leave inline style.width/style.height. If the browser window is then
    // resized down across the mobile breakpoint while the panel is still open, those inline
    // styles would win the cascade over the mobile media query's own top/left/right/bottom/
    // width/height rules (inline styles always beat stylesheet rules, media query or not),
    // visually conflicting with the full-screen sheet layout. Clear them the moment we cross
    // into mobile width so the mobile rules take over cleanly.
    const mobileQuery = window.matchMedia(FULLSCREEN_PHONE_MEDIA);
    const clearInlinePositionOnMobile = (event) => {
        if (event.matches) {
            panel.style.removeProperty('top');
            panel.style.removeProperty('right');
            panel.style.removeProperty('width');
            panel.style.removeProperty('height');
        }
    };
    if (mobileQuery.addEventListener) {
        mobileQuery.addEventListener('change', clearInlinePositionOnMobile);
    } else {
        // Safari <14 fallback.
        mobileQuery.addListener(clearInlinePositionOnMobile);
    }
}

// Desktop-only 8-direction custom resize, replacing native CSS `resize: both` (which only offered
// a single browser-fixed bottom-right handle that grows in document-flow terms — but this panel is
// positioned via `right`, not `left`, so growing width via native resize pushed the LEFT edge
// outward while the right edge stayed pinned, reading as "grows toward the left" and fighting the
// cursor instead of tracking it). Each of the 8 handle elements below lets its own edge/corner
// track the cursor directly, with the OPPOSITE edge staying fixed — standard desktop window-
// manager resize behavior. No matchMedia guard is needed here the way initPanelDrag needs one on
// its own always-visible header: the 8 handle elements are display:none whenever the fullscreen
// phone query is active (see style.css), and a hidden element never receives pointer events, so
// this is inert on mobile and in short landscape windows by construction.
function initPanelResize(panel) {
    const MIN_WIDTH = 280;
    const MIN_HEIGHT = 320;
    let resizingDir = null;
    let startX = 0;
    let startY = 0;
    let startTop = 0;
    let startRight = 0;
    let startWidth = 0;
    let startHeight = 0;
    // Everything here is measured in screen pixels; only the final width and height are the phone's own (Settings -> Phone size).
    let scale = 1;
    // Separate max ceiling per edge — EVERY direction has an implicit opposite edge that must
    // stay within the viewport, not just 'e'/'n':
    //   - 'e' keeps the left edge fixed (by construction, see pointermove below); growth is
    //     bounded by startRight+startWidth so the panel's own right edge can't be pushed past the
    //     right side of the viewport.
    //   - 'w' keeps the right edge fixed; growth is bounded by (viewport width - startRight) so
    //     the panel's LEFT edge can't be pushed past the left side of the viewport. (An earlier
    //     version of this fix wrongly gave 'w' only the flat viewport-relative ceiling with no
    //     left-edge protection at all — reproducible off-screen bug: drag the panel toward the
    //     right first via the header, then an extreme 'w' resize pushes the panel's left edge to a
    //     negative x-coordinate, off the left side of the screen entirely.)
    //   - 'n' keeps the bottom edge fixed; growth is bounded by startTop+startHeight so the top
    //     edge can't go past the top of the viewport.
    //   - 's' keeps the top edge fixed; growth is bounded by (viewport height - startTop) so the
    //     BOTTOM edge can't be pushed past the bottom of the viewport (same class of bug as 'w'
    //     above, mirrored on the vertical axis — reproducible from the panel's own default
    //     position with no prior drag needed, since its default top offset already leaves less
    //     than 90vh of room below it).
    let maxWidthForE = 0;
    let maxWidthForW = 0;
    let maxHeightForN = 0;
    let maxHeightForS = 0;

    panel.querySelectorAll('.wp-resize-handle').forEach((handle) => {
        const dir = handle.dataset.dir;

        handle.addEventListener('pointerdown', (event) => {
            resizingDir = dir;
            startX = event.clientX;
            startY = event.clientY;
            const rect = panel.getBoundingClientRect();
            const portalRect = panel.offsetParent.getBoundingClientRect();
            startTop = rect.top - portalRect.top;
            startRight = portalRect.right - rect.right;
            startWidth = rect.width;
            startHeight = rect.height;
            scale = screenScaleOf(panel);
            forgetPhoneSpot(panel);
            // See the declaration comment above for why each direction needs its own cap, not a
            // shared one — every direction has an implicit opposite edge that must stay on-screen.
            maxWidthForE = Math.min(window.innerWidth * 0.9, startRight + startWidth);
            maxWidthForW = Math.min(window.innerWidth * 0.9, window.innerWidth - startRight);
            // A magnified phone can already be taller than 90% of the window; grabbing its edge must not make it jump smaller.
            const tallest = Math.max(window.innerHeight * 0.9, startHeight);
            maxHeightForN = Math.min(tallest, startTop + startHeight);
            maxHeightForS = Math.min(tallest, window.innerHeight - startTop);
            handle.setPointerCapture(event.pointerId);
            event.preventDefault();
            // Stop this from also being seen as a header drag-to-move if a handle ever visually
            // overlaps the header (the north handle sits right at the header's top edge). This is
            // likely unreachable in practice since the handles are DOM siblings of the header, not
            // descendants, so bubbling could never reach the header's own listener anyway — the
            // real protection there is z-index stacking (the handle paints on top and receives the
            // pointerdown first). Kept as harmless defensive code in case that DOM relationship
            // ever changes.
            event.stopPropagation();
        });

        handle.addEventListener('pointermove', (event) => {
            if (resizingDir !== dir) return;
            const deltaX = event.clientX - startX;
            const deltaY = event.clientY - startY;
            let newTop = startTop;
            let newRight = startRight;
            let newWidth = startWidth;
            let newHeight = startHeight;

            // Each edge tracks the cursor directly; the opposite edge/corner stays fixed. See the
            // task brief this function was built from for the full derivation — summary: for 'e'/'n'
            // (the edges where the far side is expressed via a separate top/right offset rather
            // than being implicit), the offset must move by however much the size ACTUALLY changed
            // (post-clamp), not by the raw cursor delta, so the fixed opposite edge stays truly
            // fixed even when a resize hits the min/max clamp.
            if (dir.includes('e')) {
                newWidth = Math.min(Math.max(startWidth + deltaX, MIN_WIDTH * scale), maxWidthForE);
                newRight = startRight - (newWidth - startWidth);
            }
            if (dir.includes('w')) {
                newWidth = Math.min(Math.max(startWidth - deltaX, MIN_WIDTH * scale), maxWidthForW);
            }
            if (dir.includes('n')) {
                newHeight = Math.min(Math.max(startHeight - deltaY, MIN_HEIGHT * scale), maxHeightForN);
                newTop = startTop - (newHeight - startHeight);
            }
            if (dir.includes('s')) {
                newHeight = Math.min(Math.max(startHeight + deltaY, MIN_HEIGHT * scale), maxHeightForS);
            }

            panel.style.top = `${Math.max(0, newTop)}px`;
            panel.style.right = `${Math.max(0, newRight)}px`;
            panel.style.width = `${newWidth / scale}px`;
            panel.style.height = `${newHeight / scale}px`;
        });

        const endResize = () => {
            if (resizingDir !== dir) return;
            resizingDir = null;
            syncPhoneScaleSlider(); // a shorter phone has room to grow further
        };
        handle.addEventListener('pointerup', endResize);
        handle.addEventListener('pointercancel', endResize);
    });
}

// Re-evaluates whether a main roleplay is currently active and syncs the tethered toggle's
// disabled state accordingly — called once on load and again every time SillyTavern's own
// CHAT_CHANGED event fires, so switching characters/chats in the main window updates the toggle
// live without requiring the WeyPhone panel to be closed and reopened.
function isKressaConversation(conversation) {
    return conversation?.isDedicatedApp === 'kressa' || String(conversation?.charName ?? '').trim().toLowerCase() === 'kressa';
}

function isLiteralKressaRoleplay(context) {
    if (context.groupId || context.characterId === undefined) return false;
    const activeCharacter = context.characters?.[context.characterId];
    return String(activeCharacter?.name ?? context.name2 ?? '').trim().toLowerCase() === 'kressa';
}

function updateRoleplayModeAvailability() {
    const picker = document.getElementById('wp-roleplay-mode-picker');
    if (!picker || !currentConversationId) return;
    const context = SillyTavern.getContext();
    const active = isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId });
    const settings = getSettings(context.extensionSettings);
    const conversation = getConversation(settings, currentConversationId);
    if (!conversation) return;
    const storedMode = getRoleplayMode(conversation);
    // A writable link belongs to the chat where the user selected it. Opening another roleplay
    // presents the DM as Unlinked rather than silently carrying that write access across stories.
    const mode = storedMode === ROLEPLAY_MODES.LINKED && !isConversationLinkedToChat(conversation, context.chatId)
        ? ROLEPLAY_MODES.UNLINKED
        : storedMode;
    const kressaRestricted = isKressaConversation(conversation) && !isLiteralKressaRoleplay(context);
    const linkedAvailable = active && !kressaRestricted;
    setRoleplayModePickerState(picker, {
        mode,
        roleplayActive: active,
        linkedAvailable,
        linkedUnavailableReason: kressaRestricted
            ? 'Linked is available only while the main roleplay is Kressa’s character-card chat.'
            : '',
    });
}

// CHAT_CHANGED fires the instant a chat opens OR closes (context.chatId flips to a value or back
// to undefined) — reacting here means the header icon drops the moment lore actually becomes
// available, instead of waiting for the user to leave and re-enter the conversation screen for
// showScreen's own check to rerun.
function updateLoreWarningAvailability() {
    const loreWarningButton = document.getElementById('wp-lore-warning-button');
    if (!loreWarningButton) return;
    const context = SillyTavern.getContext();
    loreWarningButton.classList.toggle('wp-lore-warning-visible', currentView === 'conversation' && !context.chatId);
}

// Re-renders the Home app grid (recomputing which flavor tiles should be enabled/disabled) if
// it's currently the visible screen — called on the same CHAT_CHANGED event as
// updateTetheredToggleAvailability, so activating/deactivating a main roleplay chat updates the
// grid live. Previously only showScreen('home') itself recomputed flavorAppsEnabled, so the grid
// stayed stuck at whatever it was when the panel was last opened until it was closed and reopened.
function refreshHomeScreenAvailability() {
    if (currentView !== 'home') return;
    showScreen('home');
}

// ---------------------------------------------------------------------------
// Phone-shell surfaces: status bar, lock screen, notification shade
// ---------------------------------------------------------------------------

// RP-clock (Settings app, default off): show the roleplay's own time — parsed from the most
// recent "¦¦ … ~ 9:28 AM ~ … ¦¦" scene header — instead of the real clock. Fails closed: no
// parseable header (or toggle off) → real time.
function resolveRpTime() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (!settings.ui?.rpClockEnabled) return null;
    return findMostRecentRpTime(context.chat);
}

function formatTetherClockTime(timestamp) {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    // A message without a stored displayTime predates scene-time capture (or was sent before
    // this conversation was attached to a roleplay). The current scene clock is not its
    // historical send time, so leave the wire-time blank instead of inventing a timestamp that
    // changes whenever the scene advances. The original epoch remains stored for IRL mode.
    if (settings.ui?.rpClockEnabled) return '';
    return formatClockTime(timestamp);
}

// Meta battery mode: percent = remaining daily messages (Settings toggle). The quota lookup
// is throttled inside helixQuota.js, so calling this from every 30s render tick is fine; when
// a fresh value lands, the onUpdate re-render paints it. Falls back to the theatrical drain
// whenever the real number is unknowable (toggle off, no key, fetch failed, unlimited plan).
function handleBatteryQuotaUpdate() {
    renderStatusBarNow();
    if (currentView === 'settings-app') showScreen('settings-app');
}

function resolveBatteryPercent(settings) {
    if (settings.ui?.batteryTracker) {
        refreshRemainingMessages(SillyTavern.getContext(), handleBatteryQuotaUpdate);
        const quota = getQuotaSnapshot(SillyTavern.getContext());
        const tracked = trackerBatteryLevel(quota.remaining, quota.limit);
        if (tracked !== null) return tracked;
    }
    return batteryLevel(phoneState.batteryStart, Date.now() - phoneState.sessionStart);
}

function renderStatusBarNow() {
    const rpTime = resolveRpTime();
    const settings = getSettings(SillyTavern.getContext().extensionSettings);
    renderStatusBar({
        clockText: rpTime?.time ?? formatClockTime(Date.now()),
        battery: resolveBatteryPercent(settings),
        dnd: phoneState.dnd,
        airplane: phoneState.airplane,
    });
}

// ---------------------------------------------------------------------------------------------
// Character updates. The Downloader checks the roster when the page loads and publishes the
// installed characters with an update waiting (see its publishPendingUpdates). The phone shows
// them as ONE notification that belongs to the install, not to a chat, so it is added when the
// shade and lock screen are drawn and is never stored with a chat's own notifications.
// Dismissing it (its x, "Clear all", or tapping it to open the Downloader) is remembered per
// update, so the same update never comes back; a new one for the same character does.
// ---------------------------------------------------------------------------------------------
let pendingCharacterUpdates = Array.isArray(window.weylandCharacterUpdates) ? window.weylandCharacterUpdates : [];
let characterUpdatesSeenAt = Date.now();

function characterUpdateItem(settings) {
    return characterUpdateNotification(settings, pendingCharacterUpdates, characterUpdatesSeenAt);
}

/** Notifications for the shade and lock screen: the character-update one first, then the chat's own. */
function notificationsWithUpdates(settings, context) {
    const own = getNotifications(settings, context.chatId).map(n => ({ ...n, appIcon: getApp(n.appKey)?.icon }));
    const updates = characterUpdateItem(settings);
    return updates ? [updates, ...own] : own;
}

function redrawNotificationSurfaces() {
    if (!document.getElementById('wp-shade-list')) return; // phone not built yet
    renderShadeNow();
    renderLockScreenNow();
}

function dismissCharacterUpdates() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    if (dismissUpdates(settings, pendingCharacterUpdates)) queueWeyPhoneSave(context);
    redrawNotificationSurfaces();
}

/** Opens the Character Downloader (its own button does the roster refresh it needs). */
function openCharacterDownloader() {
    const button = document.getElementById('weylandOpenDownloader');
    if (!button) {
        wpToast('warning', 'The Character Downloader is not running. Reload the page and try again.');
        return;
    }
    document.dispatchEvent(new CustomEvent('weyphone:put-away')); // the Downloader is a full overlay
    button.click();
}

/** The Downloader delivered a fresh list of pending updates. */
function onCharacterUpdates(list) {
    pendingCharacterUpdates = Array.isArray(list) ? list : [];
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    let changed = pruneUpdateMemory(settings, pendingCharacterUpdates);
    // The pop-up is shown once per update. The notification itself waits in the phone until it is
    // dismissed, so a player who ignores the pop-up is not nagged with it on every launch.
    const fresh = unannouncedUpdates(settings, pendingCharacterUpdates);
    if (fresh.length) {
        characterUpdatesSeenAt = Date.now();
        changed = markUpdatesAnnounced(settings, fresh) || changed;
        // No pop-up on FFFox's own install (WTCreator = FFFox); the notification still waits in the phone.
        const isCreatorInstall = context.extensionSettings?.variables?.global?.WTCreator === 'FFFox';
        if (!phoneState.dnd && !isCreatorInstall) {
            toastr.info(`${updateSentence(fresh)} Click here to open it.`, 'WeyPhone', {
                timeOut: 12000,
                extendedTimeOut: 4000,
                onclick: () => { dismissCharacterUpdates(); openCharacterDownloader(); },
            });
        }
    }
    if (changed) queueWeyPhoneSave(context);
    redrawNotificationSurfaces();
}

function renderLockScreenNow() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const now = new Date();
    const rpTime = resolveRpTime();
    const unread = notificationsWithUpdates(settings, context).filter(n => !n.read).slice(0, 4);
    renderLockScreen({
        clockText: rpTime?.time ?? formatClockTime(now.getTime()),
        dateText: rpTime
            ? `${rpTime.weekday}, ${rpTime.date}`
            : now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
        notifications: unread,
    });
}

// Applies the Settings-app wallpaper choice to the #wp-wallpaper layer — a preset key resolves to
// its gradient, anything else is treated as a custom image URL.
function applyWallpaper() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    const wallpaper = document.getElementById('wp-wallpaper');
    if (!wallpaper) return;
    const value = settings.ui?.wallpaper ?? 'default';
    const preset = WALLPAPER_PRESETS[value];
    if (preset) {
        wallpaper.style.background = preset.css;
        return;
    }

    const positionX = Math.min(100, Math.max(0, Number(settings.ui?.wallpaperPositionX) || 0));
    const positionY = Math.min(100, Math.max(0, Number(settings.ui?.wallpaperPositionY) || 0));
    const dim = Math.min(80, Math.max(0, Number(settings.ui?.wallpaperDim) || 0)) / 100;
    const lightWash = Math.min(80, Math.max(0, Number(settings.ui?.wallpaperLightWash) || 0)) / 100;
    const safeUrl = value.replace(/"/g, '%22');
    // A black gradient is preferable to changing the layer's opacity: opacity would reveal the
    // host UI behind the phone, while dimming consistently makes icons/text easier to read.
    wallpaper.style.background = '#131313';
    wallpaper.style.backgroundImage = `linear-gradient(rgba(255,255,255,${lightWash}), rgba(255,255,255,${lightWash})), linear-gradient(rgba(0,0,0,${dim}), rgba(0,0,0,${dim})), url("${safeUrl}")`;
    wallpaper.style.backgroundPosition = `center, center, ${positionX}% ${positionY}%`;
    wallpaper.style.backgroundSize = 'auto, auto, cover';
    wallpaper.style.backgroundRepeat = 'no-repeat';
}

function renderShadeNow() {
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    renderShade({
        notifications: notificationsWithUpdates(settings, context),
        formatRelativeTime,
        syncing: isSyncInFlight(),
        airplane: phoneState.airplane,
        dnd: phoneState.dnd,
        syncEnabled: isMainRoleplayActive({ characterId: context.characterId, groupId: context.groupId }),
    });
}

function setLocked(locked) {
    phoneState.locked = locked;
    const panel = document.getElementById('wp-panel');
    if (panel) panel.dataset.locked = String(locked);
    if (locked) {
        setShadeOpen(false);
        renderLockScreenNow();
    } else {
        setDimmed(false); // waking always lands on a lit screen
    }
}

// "Screen off": a pure-black layer over the whole phone, like a real handset dimming on its lock
// screen. Tap anywhere on the dark glass to wake back to the lock screen.
function setDimmed(dimmed) {
    phoneState.dimmed = dimmed;
    const panel = document.getElementById('wp-panel');
    if (panel) panel.dataset.dimmed = String(dimmed);
}

function setShadeOpen(open) {
    phoneState.shadeOpen = open;
    const shade = document.getElementById('wp-shade');
    if (shade) shade.classList.toggle('wp-shade-open', open);
    if (open) renderShadeNow();
}

// Navigates from a notification tap to the app it came from, marking that app's items read.
function openNotificationTarget(appKey) {
    const app = getApp(appKey);
    if (!app) return;
    const context = SillyTavern.getContext();
    const settings = getSettings(context.extensionSettings);
    markAppNotificationsRead(settings, context.chatId, appKey);
    queueWeyPhoneSave(context);
    setShadeOpen(false);
    if (app.screenView === 'phone-app') {
        currentPhoneApp = appKey;
        showScreen('phone-app');
    } else {
        showScreen(app.screenView === 'contacts-app' ? 'contacts' : app.screenView);
    }
}

function handleShadeClick(event) {
    const tile = event.target.closest('.wp-quick-tile');
    if (tile) {
        const kind = tile.dataset.tile;
        if (kind === 'sync') {
            runUnifiedRefresh();
            renderShadeNow();
        } else if (kind === 'airplane') {
            phoneState.airplane = !phoneState.airplane;
            renderStatusBarNow();
            renderShadeNow();
            refreshHomeScreenAvailability();
        } else if (kind === 'dnd') {
            phoneState.dnd = !phoneState.dnd;
            renderStatusBarNow();
            renderShadeNow();
        } else if (kind === 'lock') {
            setLocked(true);
        }
        return;
    }
    const clearBtn = event.target.closest('#wp-shade-clear');
    if (clearBtn) {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        clearNotifications(settings, context.chatId);
        dismissUpdates(settings, pendingCharacterUpdates); // "Clear all" clears the update notice too
        queueWeyPhoneSave(context);
        renderShadeNow();
        refreshHomeScreenAvailability();
        return;
    }
    const notification = event.target.closest('.wp-shade-notification');
    if (notification?.dataset.app === CHARACTER_UPDATES_KEY) {
        // Its x only dismisses; anywhere else on it also opens the Downloader. Either way the player
        // has seen this update, so it does not come back until a new one arrives.
        const onlyDismiss = Boolean(event.target.closest('.wp-shade-notification-dismiss'));
        dismissCharacterUpdates();
        if (!onlyDismiss) {
            setShadeOpen(false);
            openCharacterDownloader();
        }
        return;
    }
    if (notification) {
        openNotificationTarget(notification.dataset.app);
        return;
    }
    // Tapping the dimmed area outside the shade panel closes it.
    if (event.target.id === 'wp-shade') setShadeOpen(false);
}

// Swipe-up-to-unlock (with plain click as the desktop-friendly fallback). Pointer events cover
// mouse + touch in one path. Only the BOTTOM half of the lock screen owns the unlock gesture —
// the top half is the locked phone's drag handle (see initPanelDrag's matching gate), which is
// also why the "swipe up to unlock" hint sits at the bottom.
function initLockScreenGesture(lockScreen) {
    let startY = null;
    lockScreen.addEventListener('pointerdown', (event) => {
        if (event.target.closest('button')) return; // reserve any future lock-screen controls
        const rect = lockScreen.getBoundingClientRect();
        if ((event.clientY - rect.top) < rect.height / 2) return; // top half → panel drag zone
        startY = event.clientY;
        lockScreen.setPointerCapture(event.pointerId);
    });
    lockScreen.addEventListener('pointermove', (event) => {
        if (startY === null) return;
        const delta = Math.max(0, startY - event.clientY);
        lockScreen.style.transform = `translateY(-${delta / screenScaleOf(lockScreen)}px)`;
        lockScreen.style.opacity = String(Math.max(0.35, 1 - delta / 260));
    });
    const finish = (event) => {
        if (startY === null) return;
        const delta = startY - event.clientY;
        lockScreen.style.transform = '';
        lockScreen.style.opacity = '';
        startY = null;
        if (delta > 70 || Math.abs(delta) < 6) {
            // A real upward swipe — or a simple tap — unlocks.
            setLocked(false);
        }
    };
    lockScreen.addEventListener('pointerup', finish);
    lockScreen.addEventListener('pointercancel', () => {
        lockScreen.style.transform = '';
        lockScreen.style.opacity = '';
        startY = null;
    });
}

function captureKnownNames(context, settings) {
    // Directory labels are WeyPhone's canonical display identities. Installed cards and roster
    // entries are appended only when they do not describe somebody already present, preventing
    // "Sayori Akiyama" and "Professor Akiyama" from becoming two competing capture targets.
    const candidates = [
        ...getCastEntries(settings).map(entry => entry.name),
        ...contactLorebookState.registrarContacts.map(entry => entry.name),
        ...getCommunityContacts(settings).map(entry => entry.name),
    ].filter(Boolean);
    const names = [];
    for (const candidate of candidates) {
        if (!names.some(name => characterNamesEquivalent(name, candidate))) names.push(candidate);
    }
    // Saved current-chat threads remain identifiable if a source book is temporarily absent.
    // Full labels precede short card/legacy-thread labels, so George + George Smith is one
    // identity only when George Smith is the unique known expansion. Canonical directory
    // contacts named George and George Smith remain separate and ambiguous when abbreviated.
    const localNames = [
        ...Object.values(settings.conversations).filter(thread => thread.roleplayChatId === context.chatId)
            .flatMap(thread => thread.participants?.length ? thread.participants : [thread.charName]),
        ...(context.characters ?? []).map(character => character.name),
        ...WEYLAND_ROSTER.map(character => character.name),
    ].filter(Boolean).sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length);
    for (const candidate of localNames) {
        if (!resolvePhoneParticipantName(candidate, names)) names.push(candidate);
    }
    return names;
}

function findCapturedThread(settings, participants, chatId, knownNames = []) {
    const conversations = Object.values(settings.conversations);
    const linkedThread = conversations.find(conversation => isConversationLinkedToChat(conversation, chatId)
        && sameParticipants(conversation.participants?.length ? conversation.participants : [conversation.charName], participants, knownNames));
    // A user can explicitly Link an existing ordinary DM before the first in-roleplay phone block
    // arrives. Route the reply into that thread instead of creating a visually identical duplicate.
    if (linkedThread) return linkedThread;
    // Return a disconnected captured origin only as a sentinel: the capture loop will skip it,
    // honoring Unlinked/Observe instead of creating a duplicate that silently reconnects itself.
    return conversations.find(conversation => conversation.roleplayTether
        && conversation.roleplayChatId === chatId
        && sameParticipants(conversation.participants?.length ? conversation.participants : [conversation.charName], participants, knownNames));
}

/** Match each selected roleplay reply to its contribution in the phone's saved history. */
function handleRoleplayPhoneCapture(messageId, options = {}) {
    try {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        const manual = options && typeof options === 'object' && options.manual === true;
        if ((!manual && !settings.captureRoleplayTextsEnabled) || !context.chatId) return 0;
        const message = context.chat?.[Number(messageId)];
        if (!message || message.is_user || message.is_system || typeof message.mes !== 'string') return 0;
        // At the rightmost swipe the previous text can still be in `mes` while the new slot
        // is empty. Remove its unanswered captures before the new generation builds its prompt.
        const emptySwipe = options?.swiping && Array.isArray(message.swipes)
            && message.swipe_id >= message.swipes.length;
        const scopes = emptySwipe || options?.clear ? [] : locatePhoneScopes(message.mes);
        if (!scopes.length && !message.weyphoneCaptureId) return 0;
        const hadSource = Boolean(message.weyphoneCaptureId);
        const sourceId = ensureCaptureSource(message);
        // Freeze the whole accepted reply, including rerolls that switch the phone's recipient.
        if (Object.values(settings.conversations).some(conversation => conversation.roleplayChatId === context.chatId
            && conversation.roleplayCaptures?.[sourceId]?.locked)) return 0;
        const knownNames = captureKnownNames(context, settings);
        const contributions = new Map();
        let capturedCount = 0;
        for (const scope of scopes) {
            const routed = routePhoneScope(scope, {
                userName: context.name1 || 'User',
                knownNames,
                userNicknames: Object.values(settings.conversations)
                    .filter(conversation => conversation.roleplayChatId === context.chatId)
                    .map(conversation => conversation.userNickname).filter(Boolean),
            });
            if (!routed) continue;
            let conversation = findCapturedThread(settings, routed.participants, context.chatId, knownNames);
            // Unlinked and Observe are intentionally one-way/non-participating. If a previously
            // captured thread was disconnected, do not silently reconnect it merely because the
            // model printed another phone block; the user can select Linked and manually rescan.
            if (conversation && !canCapturePhoneScopeIntoConversation(conversation, routed.mode, context.chatId)) continue;
            if (!conversation) {
                const soloName = routed.participants[0];
                const label = routed.title || routed.participants.join(', ');
                const installed = resolveInstalledCharacterName(context, soloName);
                const rosterEntry = getCombinedContactEntries(settings).find(entry => routed.participants.some(name => name === entry.name));
                const initialRoleplayMode = initialRoleplayModeForPhoneScope(routed.mode);
                conversation = createConversation(settings, routed.participants.length === 1 ? soloName : label, {
                    participants: routed.participants,
                    displayName: routed.title,
                    roleplayWireMode: routed.mode || null,
                    roleplayChatId: context.chatId,
                    roleplayTether: true,
                    roleplayMode: initialRoleplayMode,
                    lorebookContact: routed.participants.length > 1 || !installed,
                    lorebookName: rosterEntry?.lorebookName || 'Weyland',
                    hasHistory: true,
                });
                if (routed.participants.length > 1) {
                    conversation.participantBooks = Object.fromEntries(routed.participants.map(name => {
                        const entry = getCombinedContactEntries(settings).find(candidate => candidate.name === name) ?? { name };
                        return [name, resolveSubbotBook(entry) || 'Weyland'];
                    }));
                }
                setTetheredSettings(settings, conversation.id, {
                    roleplayMode: initialRoleplayMode,
                    roleplayChatId: context.chatId,
                    roleplayTether: true,
                });
            } else if (!conversation.displayName && routed.title) {
                conversation.displayName = routed.title;
            }
            // Repair a legacy solo capture that used the character's saved name for the user as
            // the local thread title (for example, Rivera's thread appearing as "Nova"). Do not
            // touch unrelated custom thread names.
            if (routed.mode === 'solo' && routed.userNickname
                && conversation.displayName === routed.userNickname) {
                conversation.displayName = routed.title;
            }
            if (routed.mode) conversation.roleplayWireMode = routed.mode;
            if (!conversation.userNickname && routed.userNickname) conversation.userNickname = routed.userNickname;
            // A reply can contain several phone screens for the same thread. Reconcile the
            // complete contribution once, including threads omitted entirely by a new swipe.
            const pending = contributions.get(conversation) ?? [];
            pending.push(...routed.messages);
            contributions.set(conversation, pending);
        }
        for (const conversation of Object.values(settings.conversations)) {
            if (conversation.roleplayChatId === context.chatId && conversation.roleplayCaptures?.[sourceId]
                && canCapturePhoneScopeIntoConversation(conversation, conversation.roleplayWireMode, context.chatId)
                && !contributions.has(conversation)) contributions.set(conversation, []);
        }
        let changed = false;
        for (const [conversation, incoming] of contributions) {
            const result = reconcileRoleplayCapture(conversation, sourceId, incoming, {
                timestamp: genTimestamp, anchor: Number(messageId) + 1, knownNames,
            });
            changed ||= result.changed;
            capturedCount += result.added.length;
            if (result.changed && conversation.id === currentConversationId) {
                // Captures can disappear or move; stale array indices must not edit/delete a
                // different bubble after the thread redraws.
                editingMessageIndex = -1;
                selectedMessageIndices.clear();
            }
            if (!manual && !options?.silent) recordIncomingDmNotification(context, settings, conversation.id, conversation, result.added);
        }
        if (!hadSource) void context.saveChat().catch(error => console.error('[WeyPhone] Could not save capture identity:', error));
        if (changed) {
            queueWeyPhoneSave(context);
            refreshVisibleScreen();
        }
        if (capturedCount && !options?.silent) {
            pushLogLine(`Captured ${capturedCount} roleplay text${capturedCount === 1 ? '' : 's'} into WeyPhone`);
            wpToast('success', `Captured ${capturedCount} roleplay text${capturedCount === 1 ? '' : 's'} into WeyPhone.`);
        }
        return capturedCount;
    } catch (error) {
        console.error('[WeyPhone] Roleplay text capture failed:', error);
        return 0;
    }

}

async function captureExistingRoleplay({ all = false } = {}) {
    const context = SillyTavern.getContext();
    if (!context.chatId || !Array.isArray(context.chat)) {
        wpToast('info', 'Open a roleplay first.');
        return;
    }
    const candidateIds = context.chat
        .map((message, index) => ({ message, index }))
        .filter(item => !item.message?.is_user && typeof item.message?.mes === 'string')
        .map(item => item.index);
    const ids = all ? candidateIds : candidateIds.slice(-1);
    let total = 0;
    for (const id of ids) {
        const captured = handleRoleplayPhoneCapture(id, { manual: true, silent: true });
        if (!captured) continue;
        total += captured;
    }
    if (total) {
        pushLogLine(`Manually imported ${total} roleplay text${total === 1 ? '' : 's'}`);
        wpToast('success', `Imported ${total} roleplay text${total === 1 ? '' : 's'} into WeyPhone.`);
    } else {
        wpToast('info', 'No compatible uncaptured phone blocks were found.');
    }
}

function reconcileRoleplayPhoneHistory() {
    const context = SillyTavern.getContext();
    if (!context.chatId || !Array.isArray(context.chat)) return;
    const settings = getSettings(context.extensionSettings);
    let changed = false;
    const legacyThreads = Object.values(settings.conversations).filter(conversation => conversation.roleplayChatId === context.chatId
        && conversation.messages.some(message => message.capturedFromRoleplay && !message.roleplaySourceId));
    if (legacyThreads.length) {
        const knownNames = captureKnownNames(context, settings);
        for (const [index, message] of context.chat.entries()) {
            if (!message || message.is_user || message.is_system) continue;
            const contributions = new Map();
            for (const scope of locatePhoneScopes(message.mes)) {
                const routed = routePhoneScope(scope, {
                    userName: context.name1 || 'User', knownNames,
                    userNicknames: legacyThreads.map(thread => thread.userNickname).filter(Boolean),
                });
                if (!routed) continue;
                const thread = legacyThreads.find(thread => sameParticipants(thread.participants ?? [thread.charName], routed.participants, knownNames));
                if (thread) contributions.set(thread, [...(contributions.get(thread) ?? []), ...routed.messages]);
            }
            const sourceId = message.weyphoneCaptureId || createCaptureId();
            for (const [thread, incoming] of contributions) {
                if (!adoptLegacyRoleplayCapture(thread, sourceId, incoming, index + 1)) continue;
                message.weyphoneCaptureId = sourceId;
                changed = true;
            }
        }
        if (changed) void context.saveChat().catch(error => console.error('[WeyPhone] Could not save capture identities:', error));
    }
    changed = inheritRoleplayThreads(settings, context.chatId, context.chatMetadata?.main_chat,
        context.chat, createConversation) || changed;
    if (settings.captureRoleplayTextsEnabled) {
        changed = pruneMissingRoleplayCaptures(Object.values(settings.conversations), context.chatId,
            context.chat, genTimestamp) || changed;
        // Reopening a chat or entering a branch can restore a different selected swipe. Update
        // known sources only; opening a chat is not a request to backfill its entire history.
        const knownSources = new Set(Object.values(settings.conversations)
            .filter(thread => thread.roleplayChatId === context.chatId)
            .flatMap(thread => Object.keys(thread.roleplayCaptures ?? {})));
        for (const [index, message] of context.chat.entries()) {
            if (knownSources.has(message?.weyphoneCaptureId)) handleRoleplayPhoneCapture(index, { silent: true });
        }
    }
    if (changed) {
        editingMessageIndex = -1;
        selectedMessageIndices.clear();
        queueWeyPhoneSave(context);
        refreshVisibleScreen();
    }
}

async function weyPhoneMainChatInterceptor() {
    try {
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        // Linked is a per-conversation decision. Automatic capture is independently controlled
        // by captureRoleplayTextsEnabled and does not change a thread's selected mode.
        const active = Boolean(context.chatId);
        const plan = active
            ? buildTetherInjectionPlan({
                conversations: Object.values(settings.conversations),
                chatId: context.chatId,
                chatLength: context.chat?.length ?? 0,
                chat: context.chat,
                userName: context.name1 || 'User',
                formatClockTime: formatTetherClockTime,
                maxMessages: settings.tetherContextMessages,
            })
            : { caution: null, groups: [] };
        const reconciled = reconcileTetherPrompts(plan, tetherPromptKeys);
        for (const op of reconciled.ops) {
            context.setExtensionPrompt(op.key, op.content, op.position, op.depth, op.scan ?? false, op.role);
        }
        tetherPromptKeys = reconciled.nextKeys;
        // RP-alarm note (IN_CHAT depth 0, system role). EARLY: a standing "ring when reached" note for
        // the closest upcoming alarm (recomputed each turn, so it rings on time in the crossing turn).
        // LATE: any one-shot note for alarms that already fired (consumed once). Empty = cleared.
        const early = computeEarlyAlarmInjection(context, settings);
        earlyInjectAlarmId = early?.id ?? null;
        const alarmNote = [early?.text, pendingAlarmInjection].filter(Boolean).join('\n');
        context.setExtensionPrompt(RP_ALARM_INJECT_KEY, alarmNote || '', 1, 0, false, 0);
        pendingAlarmInjection = null;
    } catch (error) {
        console.error('[WeyPhone] Roleplay text injection failed:', error);
    }
}
// The manifest loader resolves generate_interceptor from the page Window. Assign both spellings
// explicitly because some extension sandboxes expose a module-scoped globalThis proxy.
globalThis.weyPhoneMainChatInterceptor = weyPhoneMainChatInterceptor;
if (typeof window !== 'undefined') window.weyPhoneMainChatInterceptor = weyPhoneMainChatInterceptor;

function initPanel() {
    // The original fan build (WeylandTavern-WeyPhone-main) shares this extension's settings key
    // and DOM ids — running both at once would double-render and fight over state. First one to
    // load wins; the duplicate refuses to initialize.
    if (document.getElementById('wp-panel')) {
        console.warn('[WeyPhone] Another WeyPhone panel already exists — is the old fan extension still enabled? Skipping init.');
        toastr.warning('Two copies of WeyPhone are enabled. Disable/delete the old "WeylandTavern-WeyPhone-main" extension.', 'WeyPhone');
        return;
    }
    ensurePortal().insertAdjacentHTML('beforeend', createPanelMarkup());

    updateTopBarOffset();
    window.addEventListener('resize', updateTopBarOffset);
    window.visualViewport?.addEventListener('resize', updateTopBarOffset);

    const panel = document.getElementById('wp-panel');
    panel.dataset.mobilePlatform = /Android/i.test(navigator.userAgent)
        ? 'android'
        : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'other';
    const openHeaderContact = () => {
        const contactName = panel.dataset.headerContact;
        if (!contactName) return;
        currentContactName = contactName;
        showScreen('contact-detail');
    };
    for (const element of [document.getElementById('wp-panel-avatar'), document.getElementById('wp-panel-title')]) {
        element.addEventListener('click', openHeaderContact);
        element.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            openHeaderContact();
        });
    }
    const closeButton = document.getElementById('wp-panel-close');
    const sleepButton = document.getElementById('wp-status-sleep');
    const backButton = document.getElementById('wp-back-button');
    const composeButton = document.getElementById('wp-compose-button');
    const groupComposeButton = document.getElementById('wp-group-compose-button');
    const helpButton = document.getElementById('wp-help-button');
    const helpDialog = document.getElementById('wp-app-help');

    initPanelDrag(panel);
    initPanelResize(panel);
    watchKeyboard(panel);
    window.addEventListener('resize', () => {
        if (panel.classList.contains('wp-open')) applySavedPhoneScale(panel);
    });

    // On narrow/mobile viewports the panel becomes a full-screen sheet (see style.css) and can
    // visually cover the toggle button, so open/close state is tracked explicitly here rather
    // than relying on the toggle button always being reachable to close it again.
    function setPanelOpen(open) {
        panel.classList.toggle('wp-open', open);
        if (open) {
            // Read on every opening, so a size that arrived from an import or another device is used too.
            applySavedPhoneScale(panel);
            // Picking the phone up lands on the lock screen (the diegetic entry point), unless the
            // player turned on Settings -> Phone & Clock -> "Skip the lock screen".
            showScreen('home');
            setLocked(!getSettings(SillyTavern.getContext().extensionSettings).ui?.skipLockScreen);
            renderStatusBarNow();
            maybeShowOnboarding();
            void refreshWeyPhoneSettings(SillyTavern.getContext()).then(changed => {
                if (!changed) return;
                applyWallpaper();
                renderStatusBarNow();
                renderLockScreenNow();
                renderShadeNow();
                showScreen(currentView);
            });
        } else if (currentView === 'external-app') {
            try { externalApp(currentExternalAppKey)?.unmount?.(); }
            catch (error) { console.warn('[WeyPhone] External app could not pause cleanly:', error); }
        }
    }

    // Opening Weybooru (from the phone's tile, the chat bar, /weybooru or the menu) puts the phone away: the viewer is a
    // full overlay and the player is done with the phone. Event comes from weybooru-viewer's openOverlay().
    document.addEventListener('wbv:opened', () => {
        if (panel.classList.contains('wp-open')) setPanelOpen(false);
    });
    // The Downloader's roster check finished (it may also have finished before this ran: the list
    // it left on window is read once here).
    document.addEventListener('weyland:character-updates', event => onCharacterUpdates(event.detail));
    if (pendingCharacterUpdates.length) onCharacterUpdates(pendingCharacterUpdates);
    // Same for a tile another extension added (externalApps): its app opens over the page.
    document.addEventListener('weyphone:put-away', () => {
        if (panel.classList.contains('wp-open')) setPanelOpen(false);
    });
    // An extension added or removed a home tile: redraw the home screen if it is showing.
    document.addEventListener('weyphone:apps-changed', () => {
        if (currentView === 'home') showScreen('home');
        if (currentView === 'weystore') renderWeyStoreNow();
    });

    // The chat bar's Costumes & Backgrounds menu ("Change Character's Costume", the Costume quick reply in Weyland.json)
    // opens Mien here; its old hand-kept button list was retired on 2026-11-18 (it silently missed outfits when a
    // card's tag was gone, couldn't keep an outfit on, and its duo-card "show only" options had stopped working).
    // The quick reply clicks this hidden button with the core /dom command. Never a WeyPhone slash command there:
    // STScript refuses to parse a script naming a command that doesn't exist, so the whole menu would break if
    // WeyPhone failed to load. Muse, Kinsbane, Weybot and Mirror Weyland keep their own menus (earlier in the QR).
    const mienMenuButton = document.createElement('button');
    mienMenuButton.type = 'button';
    mienMenuButton.id = 'wp-open-mien-outfits';
    mienMenuButton.hidden = true;
    mienMenuButton.addEventListener('click', () => {
        if (!panel.classList.contains('wp-open')) setPanelOpen(true);
        setLocked(false);
        document.getElementById('wp-onboarding').style.display = 'none';
        currentMienGallery = null;
        currentMienIndex = 0;
        showScreen('mien');
    });
    document.body.appendChild(mienMenuButton);

    // Another extension can open one of its own installed apps: NaraNet does, when the Router button in API
    // Connections is set to open NaraNet, and when a Gemini Neon message is refused at the daily cap. An app that
    // isn't installed (WeyStore) is never opened this way, so a missing tile can't appear out of nowhere.
    document.addEventListener('weyphone:open-app', event => {
        const key = String(event.detail?.key || '');
        if (!key || !externalApp(key) || !isAppInstalled(getSettings(SillyTavern.getContext().extensionSettings), key)) return;
        if (!panel.classList.contains('wp-open')) setPanelOpen(true);
        setLocked(false);
        document.getElementById('wp-onboarding').style.display = 'none';
        openHomeApp(key);
    });

    window.addEventListener('naranet:change', () => {
        if (currentView === 'settings-app' || currentView === 'understudy-settings') showScreen(currentView);
        else if (currentView === 'pawxai' && currentPawXaiTab === 'settings') renderPawXaiScreenNow();
    });

    // Another extension (e.g. NaraNet's Mix tab) can jump straight to a PromptOS section,
    // such as Course Correction on the Home (essentials) tab.
    document.addEventListener('weyphone:open-promptos', event => {
        const tab = String(event.detail?.tab || 'essentials');
        const section = String(event.detail?.section || '');
        if (!panel.classList.contains('wp-open')) setPanelOpen(true);
        setLocked(false);
        document.getElementById('wp-onboarding').style.display = 'none';
        currentNarrativeTab = ['essentials', 'style', 'modes', 'perspective'].includes(tab) ? tab : 'essentials';
        narrativeCustom = null;
        narrativeGuide = false;
        narrativeErrorHelp = null;
        showScreen('narrative');
        if (section === 'course-correction') {
            requestAnimationFrame(() => {
                const card = panel.querySelector('.wp-narrative-shift-card');
                card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        }
    });

    // NaraNet's Course Correction table: its Custom key opens the Custom Preset screen in "for random rolls" mode
    // (handleCustomPresetAction: Use picks the preset without making Custom the regular shift; back returns).
    document.addEventListener('weyphone:open-custom-preset', event => {
        if (!panel.classList.contains('wp-open')) setPanelOpen(true);
        setLocked(false);
        document.getElementById('wp-onboarding').style.display = 'none';
        narrativeGuide = false;
        narrativeErrorHelp = null;
        narrativeDoseArmed = false;
        narrativeCustom = { editing: null, deletePendingId: null, forRoll: event.detail?.for === 'naranet', returnApp: String(event.detail?.returnApp || 'nara-network') };
        showScreen('narrative');
    });

    // Error notices can take the player straight to help, even with the phone closed or locked.
    document.addEventListener(ERROR_HELP_EVENT, event => {
        const articleId = getErrorHelpCard(event.detail?.articleId)?.id ?? 'interrupted';
        if (!panel.classList.contains('wp-open')) setPanelOpen(true);
        setLocked(false);
        document.getElementById('wp-onboarding').style.display = 'none';
        narrativeCustom = null;
        narrativeGuide = false;
        narrativeErrorHelp = { articleId, query: '' };
        showScreen('narrative');
        focusErrorHelpHeading();
    });

    // First pickup ever: paginated intro cards over the whole screen. Deliberately button-only
    // (no swipe-to-dismiss) so the message-budget warning on the last card can't be skipped past
    // by accident. settings.ui.onboarded is set only when "Let's go" is pressed.
    const onboardingEl = document.getElementById('wp-onboarding');
    onboardingEl.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.id === 'wp-onboard-prev') {
            onboardingPage = clampOnboardingPage(onboardingPage - 1);
            renderOnboarding(onboardingEl, { pageIndex: onboardingPage });
        } else if (button.id === 'wp-onboard-next') {
            if (onboardingPage >= ONBOARDING_PAGES.length - 1) {
                const context = SillyTavern.getContext();
                const settings = getSettings(context.extensionSettings);
                settings.ui.onboarded = true;
                queueWeyPhoneSave(context);
                onboardingEl.style.display = 'none';
            } else {
                onboardingPage = clampOnboardingPage(onboardingPage + 1);
                renderOnboarding(onboardingEl, { pageIndex: onboardingPage });
            }
        }
    });

    // WeyTav already exposes a phone button in the main chatbar. Its old Quick Reply command is
    // superseded by WeyPhone, so intercept that dynamically-rendered button in capture phase and
    // use it as the single launcher. Capture phase prevents the obsolete !Phone QR from firing.
    // If WeyPhone fails to load, this never runs and the click reaches the "Check Phone" Quick Reply, which now only
    // shows a "WeyPhone is not running, refresh / repair" popup (the old "whose phone" flow is retired). The
    // button title is what ties the two together, so don't rename it (test/phoneButtonFallback.test.js checks).
    document.addEventListener('click', (event) => {
        const launcher = event.target.closest('[title="View Character\'s Phone"]');
        if (!launcher) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        setPanelOpen(!panel.classList.contains('wp-open'));
    }, true);

    // Homescreen WeyPhone launcher: sits next to the welcome panel's close (x) button so
    // Streamlined UI and Full UI users can open WeyPhone without opening a chat first.
    const mountWelcomeLauncher = () => {
        const header = document.querySelector('.welcomePanel .welcomeHeaderTitle');
        if (!header || header.querySelector('.wp-welcome-launcher')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'menu_button menu_button_icon wp-welcome-launcher';
        btn.title = 'Open WeyPhone';
        btn.setAttribute('aria-label', 'Open WeyPhone');
        btn.innerHTML = '<i class="fa-solid fa-mobile-screen-button"></i><span>WeyPhone</span>';
        btn.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            setPanelOpen(!panel.classList.contains('wp-open'));
        });
        const anchor = header.querySelector('.showRecentChats') || header.querySelector('.hideRecentChats');
        if (anchor) header.insertBefore(btn, anchor);
        else header.appendChild(btn);
    };
    mountWelcomeLauncher();
    const chatHost = document.getElementById('chat');
    if (chatHost) {
        new MutationObserver(mountWelcomeLauncher).observe(chatHost, { childList: true, subtree: true });
    }
    // The old Storytelling Settings toolbar button (the NarrativeSettings Quick Reply) is superseded by
    // PromptOS, so send it there instead of the /buttons popup chain. Same capture-phase trick as the
    // launcher above. The Quick Reply itself must stay: PromptOS reads its script for the canonical
    // Hard Mode / language / clothing / POV text. When WeyPhone fails to load, that Quick Reply starts with a guard that
    // shows a "PromptOS is not running, refresh / repair" popup and aborts (the rest of its script stays as-is).
    // Going through here also keeps the popup menu from setting Narrator without narratorSettingsSync.markChanged().
    document.addEventListener('click', (event) => {
        const launcher = event.target.closest('[title="Storytelling Settings"]');
        if (!launcher) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        // Same state the PromptOS app tile resets, so a stale Custom Preset / guide page never reopens.
        narrativeCustom = null;
        narrativeGuide = false;
        narrativeErrorHelp = null;
        // setPanelOpen(true) lands on the lock screen; skip it when the phone is already up so
        // the player keeps their place, then unlock and jump straight to PromptOS.
        if (!panel.classList.contains('wp-open')) setPanelOpen(true);
        setLocked(false);
        showScreen('narrative');
    }, true);
    closeButton.addEventListener('click', (event) => {
        event.stopPropagation();
        setPanelOpen(false);
    });
    sleepButton.addEventListener('click', (event) => {
        event.stopPropagation();
        if (phoneState.locked) setDimmed(true);
    });
    const goBack = () => {
        if (currentView === 'narrative' && narrativeErrorHelp) {
            if (narrativeGuide) { narrativeGuide = false; renderNarrativeScreenNow(); focusErrorHelpHeading(); }
            else void handleErrorHelpAction(narrativeErrorHelp.articleId ? 'list' : 'home');
            return;
        }
        // An app page in the WeyStore goes back to the shelf (or My phone), not all the way home.
        if (currentView === 'weystore' && weystoreView.detailKey) {
            closeWeyStoreDetail();
            return;
        }
        if (currentView === 'registrar' && registrarApp.back()) {
            return;
        } else if (currentView === 'external-app' && externalAppBack()) {
            return;
        } else if (currentView === 'twitter-following') {
            showScreen('twitter-feed');
        } else if (currentView === 'twitter-profile') {
            showScreen('twitter-following');
        } else if (currentView === 'saved-posts') {
            showScreen(currentSavedAppKey === 'feed' ? 'twitter-feed' : 'phone-app');
        } else if (currentView === 'contact-detail') {
            showScreen('contacts-app');
        } else if (currentView === 'note-editor') {
            showScreen('notes');
        } else if (currentView === 'timer-editor') {
            // Back = discard the draft (a new timer is dropped; edits to an existing one are reverted).
            timerDraft = null;
            timerDraftIsNew = false;
            showScreen('clock');
        } else if (currentView === 'alarm-editor') {
            alarmDraft = null;
            alarmDraftIsNew = false;
            showScreen('clock');
        } else if (currentView === 'clock-alert') {
            dismissCurrentAlert(); // back = dismiss the going-off screen
        } else if (currentView === 'clock-picker') {
            stopPreview();
            if (pickerField === 'image' && imgLevel !== 'root') {
                imgLevel = 'root'; // step up from a character's costumes / greetings to the list
                imgChar = null;
                imgCostumeData = null;
                showScreen('clock-picker');
            } else {
                showScreen(pickerReturn || 'clock'); // back = cancel, keep the current value
            }
        } else if (currentView === 'texting-settings') {
            showScreen('messages');
        } else if (currentView === 'understudy-settings') {
            showScreen('understudy');
        } else if (currentView === 'kressa-settings') {
            showScreen('conversation');
        } else if (currentView === 'discorgi-settings') {
            showScreen('phone-app');
        } else if (currentView === 'app-names') {
            showScreen('settings-app');
        } else if (currentView === 'character-wallpapers') {
            showScreen('settings-app');
        } else if (currentView === 'folder-wallpapers') {
            showScreen('settings-app');
        } else if (currentView === 'community-contacts-pick') {
            showScreen('community-contacts-books');
        } else if (currentView === 'community-contacts-books' || currentView === 'community-contacts-delete') {
            showScreen('settings-app');
        } else if (currentView === 'calculator-settings') {
            showScreen('calculator');
        } else if (currentView === 'group-compose') {
            groupSelectionNames = [];
            groupDraftTitle = '';
            showScreen('contacts');
        } else if (currentView === 'thread-details') {
            showScreen('conversation');
        } else if (currentView === 'threads' && currentThreadsAppKey === 'kressa') {
            showScreen('conversation');
        } else if (currentView === 'memory' || currentView === 'conversation') {
            if (currentView === 'memory') {
                showScreen('conversation');
            } else {
                const settings = getSettings(SillyTavern.getContext().extensionSettings);
                const conversation = getConversation(settings, currentConversationId);
                showScreen(conversation?.isDedicatedApp === 'kressa' ? 'home' : 'messages');
            }
        } else if (currentView !== 'home') {
            showScreen('home');
        }
    };
    wireBackButton(backButton, goBack);
    composeButton.addEventListener('click', () => showScreen('contacts'));
    document.getElementById('wp-texting-settings-button').addEventListener('click', () => showScreen('texting-settings'));
    groupComposeButton.addEventListener('click', () => {
        groupSelectionNames = [];
        groupDraftTitle = '';
        showScreen('group-compose');
    });
    helpButton.addEventListener('click', () => {
        if (!helpButton.dataset.appKey) return;
        renderAppHelpDialog(helpDialog, {
            appKey: helpButton.dataset.appKey,
            appLabel: helpButton.dataset.appLabel,
        });
    });
    // The shared-header saved-posts button (Chronicle/Discorgi/Yip Yap — see the
    // #wp-panel[data-view="phone-app"] visibility rule in style.css). Lives in #wp-panel-header,
    // which is static markup created once and never re-rendered, so — unlike the screenBody click
    // delegation below that handles Chitter's own in-content copy of this same button id — it
    // needs its own direct listener attached here at setup time.
    document.getElementById('wp-phone-app-saved-button').addEventListener('click', () => {
        currentSavedAppKey = currentPhoneApp;
        showScreen('saved-posts');
    });
    document.getElementById('wp-lore-warning-button').addEventListener('click', () => {
        renderNoticeDialog(helpDialog, {
            kicker: 'Heads up',
            title: 'Lore isn’t fully loaded yet',
            body: 'Weyland’s character and location lore only stays loaded while a chat is open — it doesn’t matter which one. Until then, replies here may be missing details they\'d normally know.',
            bullets: ['Open any character or chat in WeylandTavern.', 'Continue on your phone. Since a chat is loaded, WeyPhone now has access to all of Weyland’s lorebook.', 'This warning comes back if you close out of every chat.'],
        });
    });
    helpDialog.addEventListener('click', event => {
        const replay = event.target.closest('[data-app-tutorial]');
        if (replay) {
            helpDialog.hidden = true;
            helpDialog.innerHTML = '';
            openAppTutorial(replay.dataset.appTutorial, true);
            return;
        }
        if (!event.target.closest('[data-help-close]')) return;
        helpDialog.hidden = true;
        helpDialog.innerHTML = '';
    });
    document.getElementById('wp-kressa-settings-button').addEventListener('click', () => showScreen('kressa-settings'));
    // Housing's map header doubles as its app bar (see renderHousingScreen), so its help button and
    // Registrar toggle report here. Only the live Housing iframe is trusted: same origin AND the
    // message must come from that exact frame's window. The Registrar choice is saved without
    // reloading the frame - the map has already applied it.
    window.addEventListener('message', (event) => {
        if (event.origin !== window.location.origin || event.data?.source !== 'weyphone-housing') return;
        const frame = document.querySelector('#wp-screen-body .wp-housing-iframe');
        if (currentView !== 'housing' || !frame || event.source !== frame.contentWindow) return;
        const context = SillyTavern.getContext();
        const settings = getSettings(context.extensionSettings);
        if (event.data.type === 'help') {
            renderAppHelpDialog(document.getElementById('wp-app-help'), {
                appKey: 'housing',
                appLabel: resolveAppLabel(settings, 'housing'),
            });
        } else if (event.data.type === 'community' && typeof event.data.on === 'boolean') {
            settings.housingRegistrarEnabled = event.data.on;
            queueWeyPhoneSave(context);
        }
    });

    // Android nav bar: back / home pill / lock.
    wireBackButton(document.getElementById('wp-nav-back'), goBack);
    document.getElementById('wp-nav-home').addEventListener('click', () => showScreen('home'));
    document.getElementById('wp-nav-lock').addEventListener('click', () => setLocked(true));

    // Status bar: tap toggles the notification shade (drag-down also works, below).
    const statusBar = document.getElementById('wp-status-bar');
    // Reserve the actual clock row, including safe areas and text scaling, in the shade.
    const statusSizeObserver = new ResizeObserver(() => {
        if (statusBar.offsetHeight > 0) {
            document.getElementById('wp-panel').style.setProperty('--wp-status-height', `${statusBar.offsetHeight}px`);
        }
    });
    statusSizeObserver.observe(statusBar);
    statusBar.addEventListener('click', () => {
        if (!phoneState.locked) setShadeOpen(!phoneState.shadeOpen);
    });
    document.getElementById('wp-shade').addEventListener('click', handleShadeClick);
    initLockScreenGesture(document.getElementById('wp-lock-screen'));
    // Screen off / wake — like resting a real phone face-up.
    document.getElementById('wp-dim-overlay').addEventListener('click', () => setDimmed(false));

    // Live clock/battery tick — cheap full status-bar re-render every 30s.
    renderStatusBarNow();
    setInterval(renderStatusBarNow, 30_000);
    applyWallpaper();

    // Delegated fallback-swap for portrait images — 'error'
    // events don't bubble, so this must be attached with `capture: true` to still catch it via
    // delegation on the whole panel (avatars render both inside #wp-screen-body, which is
    // replaced wholesale on navigation, and in the persistent #wp-panel-avatar header slot).
    panel.addEventListener('error', (event) => {
        const img = event.target;
        if (!(img instanceof HTMLImageElement)) return;
        const fallbackUrl = img.dataset.fallbackUrl;
        if (fallbackUrl) {
            delete img.dataset.fallbackUrl;
            img.src = fallbackUrl;
            return;
        }
        const placeholderUrl = img.dataset.placeholderUrl;
        if (!placeholderUrl) return;
        delete img.dataset.placeholderUrl;
        img.src = placeholderUrl;
    }, true);

    updateRoleplayModeAvailability();
    const context = SillyTavern.getContext();
    installRoleplayCaptureEvents({
        getContext: () => SillyTavern.getContext(),
        capture: handleRoleplayPhoneCapture,
        reconcileChat: reconcileRoleplayPhoneHistory,
    });
    reconcileRoleplayPhoneHistory();
    // RP-time timers advance with the story, so a new message (carrying a fresh scene header) is
    // their tick. Real-time timers are unaffected (they run off the wall-clock interval).
    context.eventSource.on(context.eventTypes.MESSAGE_RECEIVED, refreshRpTimersOnMessage);
    context.eventSource.on(context.eventTypes.MESSAGE_RECEIVED, refreshRpAlarmsOnMessage);
    // Mien's lock re-asserts itself after the expressions extension has classified the new
    // message (or a swipe, or a chat switch re-render) — hence the short delay inside.
    for (const eventName of ['MESSAGE_RECEIVED', 'MESSAGE_SWIPED', 'CHAT_CHANGED']) {
        const eventType = context.eventTypes[eventName];
        if (eventType) context.eventSource.on(eventType, reapplyMienLockSoon);
    }
    installYearNudge({
        getContext: () => SillyTavern.getContext(),
        isEnabled: () => narrativeSnapshot().addYear,
        getSchoolYear: () => narrativeSnapshot().schoolYear,
    });
    // Copycat auto mode waits for the reply to SETTLE, not just arrive: SillyTavern emits
    // MESSAGE_RECEIVED before it finishes storing the swipe, and starting then made every automatic
    // rewrite look stale and get discarded. See lib/settledTrigger.js.
    const copycatAutoTrigger = createSettledTrigger({ run: () => { void maybeAutoUnderstudy(); } });
    context.eventSource.on(context.eventTypes.MESSAGE_RECEIVED, copycatAutoTrigger.onMessageReceived);
    context.eventSource.on(context.eventTypes.GENERATION_ENDED, copycatAutoTrigger.onGenerationEnded);
    // The working pop-up's Cancel link. Toasts live outside the phone panel, so this listens on
    // the document; the link only exists while an automatic rewrite is running.
    document.addEventListener('click', (event) => {
        const cancelLink = event.target?.closest?.('.wp-copycat-toast-cancel');
        if (!cancelLink) return;
        event.preventDefault();
        cancelLink.blur?.(); // belt and braces with the forced clear: don't leave focus in the toast
        understudyAbort?.abort();
    });
    // Copycat's screen is static markup: without these it keeps showing whichever message was
    // current when it was last drawn, which is how a new reply came to look like one more
    // reroll of the previous one. MESSAGE_SENT clears too - sending a reply is the clearest
    // possible signal that the message being worked on is finished with.
    for (const eventName of ['MESSAGE_SENT', 'MESSAGE_RECEIVED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED']) {
        const eventType = context.eventTypes[eventName];
        if (!eventType) continue;
        context.eventSource.on(eventType, () => {
            if (understudyGenerating) return;
            // Nothing on screen and nothing half-finished means there is nothing to invalidate,
            // so a user who never opens Copycat pays one boolean per message instead of a chat
            // scan. Opening the app re-syncs through renderUnderstudyScreenNow anyway.
            const hasWorkToInvalidate = currentView === 'understudy'
                || understudyDraft || understudyTargetKey || understudyFeedback || understudySourceSwipe !== null;
            if (!hasWorkToInvalidate) return;
            const moved = syncUnderstudyToLiveTarget(SillyTavern.getContext());
            if (moved) {
                closeCatnipJar(document.getElementById('wp-panel'));
            }
            if (currentView === 'understudy' && (moved || eventName === 'MESSAGE_SWIPED')) renderUnderstudyScreenNow();
        });
    }
    context.eventSource.on(context.eventTypes.CHAT_CHANGED, () => {
        // A new chat resets message-specific work; the reusable Catnip Note stays.
        closeCatnipJar(document.getElementById('wp-panel'));
        understudyAutoLastIndex = -1;
        understudyAutoCounter = 0;
        understudyTargetIndex = -1;
        understudyTargetKey = '';
        understudyDraftModel = '';
        understudySourceBody = '';
        understudySourceSwipe = null;
        understudyDraft = '';
        understudyTake = 0;
        understudySection = 'stage';
        understudyRenderedIndex = -1;
    });
    context.eventSource.on(context.eventTypes.CHAT_CHANGED, updateRoleplayModeAvailability);
    context.eventSource.on(context.eventTypes.CHAT_CHANGED, refreshHomeScreenAvailability);
    context.eventSource.on(context.eventTypes.CHAT_CHANGED, updateLoreWarningAvailability);
    // PromptOS contains per-chat settings too. A new chat or greeting swipe must not keep
    // the previous chat's year/scenario (or the no-chat state) until the app is reopened.
    for (const eventName of ['CHAT_CHANGED', 'CHAT_CREATED', 'MESSAGE_SWIPED', 'USER_MESSAGE_RENDERED']) {
        context.eventSource.on(context.eventTypes[eventName], () => {
            if (currentView === 'narrative') renderNarrativeScreenNow();
        });
    }
    // Gemini word-filter rejections arrive as chat messages; this tacks a "don't reroll, see the
    // PromptOS guide" note onto them (display only, see lib/ui/geminiBlockNotice.js).
    try {
        installGeminiBlockNotice();
    } catch (error) {
        console.warn('[WeyPhone] Gemini block notice unavailable:', error);
    }
    const refreshAfterResume = () => {
        if (document.visibilityState === 'hidden') return;
        void refreshNarratorScreen();
        void refreshWeyPhoneSettings(SillyTavern.getContext()).then(changed => {
            if (!changed) return;
            applyWallpaper();
            renderStatusBarNow();
            renderLockScreenNow();
            renderShadeNow();
            if (panel.classList.contains('wp-open')) showScreen(currentView);
        });
    };
    window.addEventListener('focus', refreshAfterResume);
    document.addEventListener('visibilitychange', refreshAfterResume);

    // Closes the Regenerate popup menu on any click outside it — the menu's own toggle/item
    // clicks are handled inside handleScreenBodyClick above and are excluded here since they
    // land inside #wp-regenerate-wrapper.
    document.addEventListener('click', (event) => {
        const menu = document.getElementById('wp-regenerate-menu');
        if (!menu || menu.hidden) return;
        if (event.target.closest('#wp-regenerate-wrapper')) return;
        menu.hidden = true;
    });

    // Screen content is fully replaced on every navigation (see showScreen), so listeners are
    // delegated on the stable #wp-screen-body container rather than attached to elements that
    // get destroyed and recreated.
    const screenBody = document.getElementById('wp-screen-body');
    initMessageTimeGestures(screenBody, handleChangeMessageTime);
    screenBody.addEventListener('click', handleScreenBodyClick);

    // Hold a home tile (or right-click it) to open that app's WeyStore page: the quick way to
    // remove an app or read what it costs. A plain tap is untouched. The hold is cancelled by
    // lifting, by leaving the tile, or by moving far enough to be a scroll.
    const HOME_HOLD_MS = 550;
    let homeHold = null;
    const cancelHomeHold = () => {
        if (homeHold) clearTimeout(homeHold.timer);
        homeHold = null;
    };
    const holdTileKey = target => {
        const key = currentView === 'home' ? target.closest?.('.wp-home .wp-app-tile[data-app]')?.dataset.app : null;
        // Messages and Contacts have no store page to jump to.
        return key && !storeListing(key).unlisted ? key : null;
    };
    screenBody.addEventListener('pointerdown', event => {
        swallowNextScreenClick = false; // a stale flag must never eat an unrelated tap
        cancelHomeHold();
        if (event.button !== 0) return;
        const key = holdTileKey(event.target);
        if (!key) return;
        homeHold = {
            x: event.clientX,
            y: event.clientY,
            timer: setTimeout(() => {
                homeHold = null;
                swallowNextScreenClick = true;
                navigator.vibrate?.(12);
                openWeyStorePage(key);
            }, HOME_HOLD_MS),
        };
    });
    screenBody.addEventListener('pointermove', event => {
        if (homeHold && Math.hypot(event.clientX - homeHold.x, event.clientY - homeHold.y) > 10) cancelHomeHold();
    });
    for (const eventName of ['pointerup', 'pointercancel', 'pointerleave']) screenBody.addEventListener(eventName, cancelHomeHold);
    screenBody.addEventListener('contextmenu', event => {
        const key = holdTileKey(event.target);
        if (!key) return;
        event.preventDefault();
        cancelHomeHold();
        swallowNextScreenClick = false;
        openWeyStorePage(key);
    });
    // WeyStore's "My phone": drag to arrange. Pointer-based on purpose: the mini tiles hold
    // <img> icons, and a native HTML5 ghost-drag of one lands in SillyTavern's file-drop
    // handler ("Unsupported file type: weyphone_discord.avif"), so native dragging is refused
    // on the store screen and the arrange gesture belongs to this code alone.
    //
    // Mouse: press and move. Touch: HOLD a tile for a moment, then move. A finger that moves
    // straight away is scrolling the page, and the browser owns that gesture; once it starts
    // scrolling it cancels our pointer, so before the hold the tile could only ever be dragged
    // sideways along its own row. After the hold the touchmove listener below refuses the scroll.
    const WS_TOUCH_HOLD_MS = 240;
    const WS_DROP_CLASSES = ['is-drop-before', 'is-drop-after', 'is-drop-swap', 'is-drop-folder'];
    let wsArrangeDrag = null;
    const clearWsDropHint = () => {
        for (const el of document.querySelectorAll(WS_DROP_CLASSES.map(name => `.${name}`).join(','))) el.classList.remove(...WS_DROP_CLASSES);
        screenBody.querySelector('.wp-ws-mini.is-drop-home')?.classList.remove('is-drop-home');
    };
    const endWsDrag = () => {
        if (wsArrangeDrag) clearTimeout(wsArrangeDrag.holdTimer);
        wsArrangeDrag?.ghost?.remove();
        wsArrangeDrag = null;
        clearWsDropHint();
        document.querySelectorAll('.ws-drag-src').forEach(el => el.classList.remove('ws-drag-src'));
    };
    /** Where a release at (x, y) would land: the drop target and how (before / after / swap / into a folder). */
    const wsDropAt = (x, y, drag) => {
        const dropped = document.elementFromPoint(x, y)?.closest('[data-ws-drop-kind]');
        if (!dropped || (drag.kind === 'app' && dropped.dataset.wsDropKey === drag.key)
            || (drag.kind === 'folder' && dropped.dataset.wsFolderId === drag.key)) return null;
        const rect = dropped.getBoundingClientRect();
        const across = rect.width ? (x - rect.left) / rect.width : .5;
        let mode = 'after';
        if (dropped.dataset.wsDropKind === 'app') {
            // Folders live after every loose app, so a loose app is not somewhere a folder can go.
            // An app inside an open folder's editor stands for that folder.
            if (drag.kind === 'folder') {
                if (!dropped.closest('.wp-ws-folder-grid')) return null;
                mode = across < .5 ? 'before' : 'after';
            }
            // Left/right thirds place around the target. App-on-app in the middle swaps them.
            else mode = across < 1 / 3 ? 'before' : across < 2 / 3 ? 'swap' : 'after';
        } else if (dropped.dataset.wsDropKind === 'folder') {
            mode = drag.kind === 'app' && across >= 1 / 3 && across < 2 / 3
                ? 'folder'
                : across < .5 ? 'before' : 'after';
        }
        return { dropped, mode };
    };
    /** Lifts the tile: dims the original and puts a copy of it under the pointer. */
    const liftWsDrag = (drag, x, y) => {
        drag.moved = true;
        const sourceSelector = drag.kind === 'folder'
            ? `[data-ws-drag-folder="${drag.key}"]`
            : `[data-ws-drop-key="${drag.key}"]`;
        const source = screenBody.querySelector(sourceSelector);
        if (!source) return;
        const rect = source.getBoundingClientRect();
        const ghost = source.cloneNode(true);
        ghost.classList.add('ws-drag-ghost');
        ghost.removeAttribute('data-ws-drop-kind'); // the copy must never be its own drop target
        ghost.querySelectorAll('[data-ws-action]').forEach(el => el.removeAttribute('data-ws-action'));
        drag.scale = screenScaleOf(screenBody);
        ghost.style.width = `${rect.width / drag.scale}px`;
        // Inside .wp-ws so the store's colours apply to the copy. It is position: fixed and
        // placed with left/top, which stay viewport-relative here.
        (screenBody.querySelector('.wp-ws') ?? screenBody).appendChild(ghost);
        drag.ghost = ghost;
        drag.offsetX = x - rect.left;
        drag.offsetY = y - rect.top;
        // position: fixed is measured from a transformed ancestor when there is one (the phone
        // panel animates with transforms), so find out where the copy's origin really is.
        ghost.style.left = '0px';
        ghost.style.top = '0px';
        const origin = ghost.getBoundingClientRect();
        drag.originX = origin.left;
        drag.originY = origin.top;
        source.classList.add('ws-drag-src');
        // Keep getting the pointer if it strays off the phone, so a release out there still ends the drag.
        try { screenBody.setPointerCapture(drag.pointerId); } catch { /* pointer already gone; fine */ }
    };
    const moveWsGhost = (drag, x, y) => {
        if (!drag.ghost) return;
        drag.ghost.style.left = `${(x - drag.offsetX - drag.originX) / drag.scale}px`;
        drag.ghost.style.top = `${(y - drag.offsetY - drag.originY) / drag.scale}px`;
    };
    screenBody.addEventListener('dragstart', event => {
        if (currentView === 'weystore') event.preventDefault();
    });
    screenBody.addEventListener('pointerdown', event => {
        endWsDrag();
        if (currentView !== 'weystore' || weystoreView.tab !== 'phone' || weystoreView.detailKey || event.button !== 0) return;
        if (event.target.closest('[data-ws-no-drag]')) return;
        const folderTile = event.target.closest('[data-ws-drag-folder]');
        if (event.target.closest('button') && !folderTile) return;
        const tile = folderTile ?? event.target.closest('[data-ws-drag-key]');
        if (!tile) return;
        // Touch pointers keep implicit capture on the tile they started from; releasing it lets
        // the drop be resolved from what is actually under the finger.
        try { event.target.releasePointerCapture?.(event.pointerId); } catch { /* not captured; fine */ }
        const touch = event.pointerType === 'touch';
        const drag = {
            kind: folderTile ? 'folder' : 'app',
            key: folderTile?.dataset.wsDragFolder ?? tile.dataset.wsDragKey,
            x: event.clientX,
            y: event.clientY,
            pointerId: event.pointerId,
            touch,
            armed: !touch, // a mouse drag starts as soon as it moves; a finger has to hold first
            moved: false,
            ghost: null,
            holdTimer: null,
        };
        if (touch) {
            drag.holdTimer = setTimeout(() => {
                if (wsArrangeDrag !== drag) return;
                drag.armed = true;
                navigator.vibrate?.(10);
                liftWsDrag(drag, drag.x, drag.y);
            }, WS_TOUCH_HOLD_MS);
        }
        wsArrangeDrag = drag;
    });
    screenBody.addEventListener('pointermove', event => {
        const drag = wsArrangeDrag;
        if (!drag || event.pointerId !== drag.pointerId) return;
        const far = Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8;
        if (!drag.armed) {
            // Moved before the hold finished: this finger is scrolling, leave it alone.
            if (far) endWsDrag();
            return;
        }
        if (!drag.moved) {
            if (!far) return;
            liftWsDrag(drag, event.clientX, event.clientY);
        }
        moveWsGhost(drag, event.clientX, event.clientY);
        // Show where a release would land before it happens. The thirds rule is invisible otherwise.
        clearWsDropHint();
        const hit = wsDropAt(event.clientX, event.clientY, drag);
        if (!hit) return;
        if (hit.dropped.dataset.wsDropKind === 'home') hit.dropped.classList.add('is-drop-home');
        else hit.dropped.classList.add(`is-drop-${hit.mode}`);
    });
    // Once a held tile is lifted, the page must not scroll under the finger. Only a non-passive
    // touchmove can refuse that, and only if it does so before the browser starts scrolling,
    // which is why the hold has to finish with the finger still in place.
    screenBody.addEventListener('touchmove', event => {
        if (wsArrangeDrag?.touch && wsArrangeDrag.armed && event.cancelable) event.preventDefault();
    }, { passive: false });
    // A long press on an icon opens the browser's image menu on Android; not while arranging.
    screenBody.addEventListener('contextmenu', event => {
        if (currentView === 'weystore' && weystoreView.tab === 'phone' && event.target.closest('[data-ws-drag-key], [data-ws-drag-folder]')) event.preventDefault();
    });
    screenBody.addEventListener('pointerup', event => {
        const drag = wsArrangeDrag;
        if (!drag || event.pointerId !== drag.pointerId) return;
        endWsDrag();
        if (!drag.moved) return;
        // Any real drag swallows the click that follows it, changed or not. A folder tile is one
        // big button, so a drag that ended back on itself used to open the folder.
        // The flag clears itself shortly after: when no click follows the release (the pointer
        // came up somewhere else), it must not eat a later keyboard press on Undo.
        swallowNextScreenClick = true;
        setTimeout(() => { swallowNextScreenClick = false; }, 350);
        const hit = wsDropAt(event.clientX, event.clientY, drag);
        if (!hit) return;
        if (drag.kind === 'folder') moveWeyStoreHomeFolder(drag.key, hit.dropped, hit.mode);
        else moveWeyStoreHomeApp(drag.key, hit.dropped, hit.mode);
    });
    screenBody.addEventListener('pointercancel', endWsDrag);
    // Enter in the folder-name box saves it, the same as pressing "Save name".
    screenBody.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || !event.target.classList?.contains('wp-ws-folder-name')) return;
        event.preventDefault();
        event.target.closest('.wp-ws-folder-editor')?.querySelector('[data-ws-action="rename-folder"]')?.click();
    });
    screenBody.addEventListener('input', event => {
        if (event.target.id !== 'wp-error-search' || !narrativeErrorHelp) return;
        narrativeErrorHelp.query = event.target.value;
        updateErrorHelpSearch(screenBody, narrativeErrorHelp.query);
    });
    // New Message search: hides non-matching rows in place (see filterNewMessageContacts), so focus is never lost.
    screenBody.addEventListener('input', event => {
        if (event.target.id !== 'wp-newmsg-search') return;
        filterNewMessageContacts(screenBody, event.target.value);
    });
    screenBody.addEventListener('change', handleScreenBodyChange);
    screenBody.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.target.id === 'wp-input') {
            handleQueueMessage();
        }
    });
    // Notes editor — persist on every keystroke (saveSettingsDebounced coalesces the writes).
    screenBody.addEventListener('input', (event) => {
        if (handleUnderstudyStageInput(event)) return;
        if (handleWallpaperRangeInput(event.target)) return;
        if (handleTetherContextRangeInput(event.target)) return;
        if (handlePhoneScaleInput(event)) return;
        if (applyTimerFieldFromEvent(event.target)) return;
        if (applyAlarmFieldFromEvent(event.target)) return;
        if (event.target.id === 'wp-group-title') {
            groupDraftTitle = event.target.value;
            return;
        }
        if (event.target.id === 'wp-custom-text') {
            const counter = document.getElementById('wp-custom-count');
            if (counter) counter.textContent = String(event.target.value.length);
            return;
        }
        if (event.target.id === 'wp-contact-context') {
            const contactContext = SillyTavern.getContext();
            const contactSettings = getSettings(contactContext.extensionSettings);
            const name = event.target.dataset.charName;
            if (event.target.value.trim()) contactSettings.contactContexts[name] = event.target.value;
            else delete contactSettings.contactContexts[name];
            queueWeyPhoneSave(contactContext);
            return;
        }
        if (event.target.id !== 'wp-note-text') return;
        const noteContext = SillyTavern.getContext();
        const noteSettings = getSettings(noteContext.extensionSettings);
        updateNote(noteSettings, event.target.dataset.noteId, { text: event.target.value });
        queueWeyPhoneSave(noteContext);
    });
    // Live Contacts search — re-render the list on every keystroke, restoring input focus (the
    // whole screen body is replaced by the re-render, input element included).
    screenBody.addEventListener('input', (event) => {
        if (event.target.id !== 'wp-contact-search') return;
        contactsQuery = event.target.value;
        if (currentView !== 'contacts-app') return;
        showScreen('contacts-app');
        const search = document.getElementById('wp-contact-search');
        if (search) {
            search.focus();
            search.setSelectionRange(search.value.length, search.value.length);
        }
    });
}

jQuery(async () => {
    const context = SillyTavern.getContext();
    // Load WeyPhone's data from its own file BEFORE anything reads settings, migrating an existing
    // install out of settings.json on first run. On any failure this returns null (or the legacy
    // copy) and WeyPhone falls back to whatever ST already loaded into extensionSettings, so a
    // storage problem degrades to the old behavior instead of showing an empty phone.
    /** The data exactly as stored, copied BEFORE getSettings migrates it. */
    let storedBaseline = null;
    try {
        const stored = await migrateWeyPhoneStore();
        if (stored) {
            storedBaseline = structuredClone(stored);
            context.extensionSettings[MODULE_NAME] = stored;
        }
    } catch (error) {
        console.error('[WeyPhone] Could not load stored data; falling back to settings.json copy:', error);
    }
    const settings = getSettings(context.extensionSettings);
    // Sweep stale per-chat caches once per load. These are keyed by chatId and were never cleaned
    // up, so they grew with the number of chats a user had ever opened. Both are regenerable caches.
    const prunedBuckets = pruneOrphanedChatBuckets(settings);
    initializeSettingsSync(settings);
    // Persist backfills and model migrations against the original stored baseline.
    if (storedBaseline && JSON.stringify(storedBaseline) !== JSON.stringify(settings)) {
        settingsSyncBaseline = storedBaseline;
        queueWeyPhoneSave(context);
    }
    if (prunedBuckets) {
        log(`Pruned ${prunedBuckets} stale per-chat cache bucket${prunedBuckets === 1 ? '' : 's'}`);
        queueWeyPhoneSave(context);
    }
    // The cache-friendly prompt order is the only order (Lucky, 2026-12-17: no longer a player choice). The saved order is
    // put back on it at startup and whenever a chat-completion preset is loaded (a preset brings its own prompt_order).
    // Prompt choice, narrator and mode switches only rebuild Weyland's variables and never touch the order.
    const keepOrder = () => {
        try {
            const ctx = SillyTavern.getContext();
            if (keepBetaOrder(ctx)) log('Prompt order put back on the cache-friendly layout');
        } catch (error) {
            console.error('[WeyPhone] Could not update the prompt order:', error);
        }
    };
    keepOrder();
    context.eventSource?.on?.(context.eventTypes?.OAI_PRESET_CHANGED_AFTER, keepOrder);
    // Read by ST's PromptManager.getPromptCollection on every prompt build, so even an order that slipped past the above
    // goes out cache-friendly. Kinsbane Manor and Muse go out in Classic (their lorebooks must sit right under the system
    // prompt). Solo chats only (a group has no characterId, and neither card runs in a group).
    globalThis.weylandPromptOrderForRequest = order => {
        const live = SillyTavern.getContext();
        return promptOrderForCard(order, live.characters?.[live.characterId]?.name);
    };
    initPanel();
    // Eagerly reconcile imported contacts on every startup. This also removes locations
    // auto-added by older builds without requiring Contacts to be opened or refreshed.
    void ensureContactLorebooks(context).catch(error =>
        console.error('[WeyPhone] Could not sync startup contacts:', error));
    syncAlarmTick(settings); // resume watching any enabled real alarms from a previous session
    log('WeyPhone initialized');
});
