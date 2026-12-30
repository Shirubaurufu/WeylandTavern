# WeyPhone 2.0

The official Weyland Tavern phone: a complete in-world device that lives in a draggable desktop
panel or becomes the full visible screen on mobile.

For the full release notes and practical instructions, read the
**[WeyPhone 2.0 major changelog and user guide](CHANGELOG.md)**.

Built on the original fan extension by **aerosplat-dev**. Its conversation, memory, tethering, and
experimental phone-block work provided the foundation for this rebuild. Thank you. ♥

## Apps

| App | Purpose |
|---|---|
| **The Weyland Chronicle** | Campus alerts and city news |
| **Chitter** | Public posts, profiles, likes, retweets, bookmarks, and Following |
| **Discorgi** | Weyland Tavern server chatter |
| **Yip Yap** | Anonymous nearby campus posts |
| **Messages** | Multi-bubble lore-aware DMs and group chats |
| **Contacts** | Searchable official cast plus imported Registrar characters |
| **Kressa** | The Wolfgirl Assistant, with ten palettes and her own model |
| **PawXai** | Titled SDXL-style prompts from the latest roleplay scene |
| **Copycat** | Cat-themed second-model rewrites stored safely as alternate swipes |
| **PromptOS** | A touch-friendly control surface for Storytelling Settings, using the same prompts and rebuild flow |
| **Mien** | Character expression and outfit gallery with temporary chat apply |
| **Housing** | Contained zoom/pan campus housing map |
| **Notes** | Persistent personal notes |
| **Calculator** | A working themed calculator |
| **WeyStore** | Choose which apps live on the home screen. Removing an app never deletes its data |
| **Settings** | Models, roleplay texting, appearance, backup/restore, and reset |

## Opening WeyPhone

### Model defaults

| Feature | Primary | Backup |
|---|---|---|
| Messages / Kressa | `glm-5-thinking` | `deepseek-v4.1-flash` |
| Social Sync | `glm-5-thinking` | `deepseek-v4.1-flash` |
| Phone memories / LTM | `glm-5-thinking` | `deepseek-v4.1-flash` |
| PawXai | `glm-5-thinking` | `deepseek-v4.1-flash` |
| Copycat | `deepseek-v4.1-flash` | `glm-5-thinking` |
| MuseBox: Ask Muse | `glm-5-thinking` | `deepseek-v4.1-flash` |
| MuseBox: Puppet | `deepseek-v4.1-flash` | `glm-5-thinking` |

These apply to new installs and to settings that were never changed. On the 2026-12-17 update, a saved
Gemini, Gemma or GLM 4.7 model (bare HelixMind ids only) moves once to that app's default; every other saved
choice, including blank overrides and disabled backups, is kept. Main chat and profiles stay untouched.
Model settings include quick-fill buttons. Messages also has a settings cog in its inbox header.
PawXai starts with four prompts per set; existing counts are preserved.

Sync, generated profiles, and PawXai share three generation slots per rolling window: 15 minutes
for Standard, 10 for Plus, and 5 for Platinum. Copycat previews use lavender actions and gold speech
across all themes; **Edit text** opens the rewrite editor and **Done editing** restores the colored preview.

### Phone controls

Click Weyland Tavern's existing **chat-bar phone button**. The old floating orange launcher has
been retired.

- Desktop: drag and resize the phone.
- Mobile: WeyPhone fills the browser area above the physical device controls.
- Close: use the X beside the WeyPhone clock.
- Help: every app has a **?** button with a short explanation.

## Messages in thirty seconds

The **arrow** queues a bubble without generating. Queue as many bubbles as desired, then use
**refresh** once in Unlinked or Observe mode.

- Downloaded characters use their full card.
- Characters without an installed card use an official or imported Registrar subbot when one
  exists.
- Contacts with neither source are marked **Not Reachable**.
- One-to-one DMs receive relevant lore, contact context, and relevance-gated user persona details.
- Group chats support two to four characters and always use compact subbots.

### Roleplay modes

Message bubbles display Markdown images (`![description](https://...)`) and the greeting
image shortcuts `[I001]` / `[P001]`, using the same numeric global variables as the main
Weyland formatter. Tap a preview to open the full image in a separate tab. Unresolved shortcuts
remain visible; failed previews show a link. Existing saved messages gain previews when reopened,
and editing continues to show the original source text.

- **Unlinked:** cannot read or affect the current roleplay.
- **Observe:** can read the current roleplay, but cannot write back.
- **Linked:** phone blocks round-trip through the main roleplay model. Queue the reply in WeyPhone,
  then send the next normal roleplay message; the main roleplay model answers it.

See the changelog for capture setup, Scrub messages, Kressa's special boundary, and LTM sharing.

Automatic capture is on by default for new phones. Settings → Roleplay Text Tethering →
**Capture generated phone blocks** can disable it; an existing saved off choice is preserved.
Official short card names and full directory names share one capture identity, so replies from
“Serra” enter an existing “Serra Fuyuki” thread instead of creating a duplicate. The same mapping
covers the rest of the official cast, including group participants and older short-name threads.

Registrar and user-selected community contacts also support unambiguous shortened names:
`George` can resolve to `George Smith` using the known contact names for the active chat.
These associations are derived automatically from loaded contacts and active-chat threads;
new Registrar imports do not need source-code aliases. Ordinary official first names are
likewise derived from the existing cast directory, with only nickname/title exceptions explicit.
If multiple Georges are known, the phone block needs a full name in its member list; capture
does not guess or match arbitrary substrings. Markdown label wrappers and trailing emoji are
ignored when matching. Ordinary dialogue such as `__George:__` is not itself a phone message.

### Swiping roleplay replies with texts

Outgoing texts shown again in a roleplay reply won't be added to your phone a second time.
Until you reply in WeyPhone, captured texts follow the selected roleplay swipe. A swipe with
no texts removes that reply's contribution; swiping back restores it.

Sending a reply in WeyPhone keeps the exchange you answered. Later roleplay rerolls, edits or
deletions won't replace it, and the main model still receives it in the current texting log
under the existing context and memory limits. Deleting your phone reply doesn't undo this
protection. Texts already included in a saved phone memory are also kept.

A roleplay branch inherits its own copy of the parent's associated phone threads. Answered
exchanges stay intact, and changing an unanswered reply in the branch leaves the parent's
phone log alone. Old captures are connected to their source when the saved turn and text both
match; unmatched older history is left in place.

## One-call Sync

One explicit **Sync** request refreshes The Chronicle, Chitter, Discorgi, and Yip Yap together.
Nothing auto-generates simply because content is stale. Ordinary texting, social Sync, Kressa, and
PawXai have independent model settings.

## Data and transfer

WeyPhone data is stored in SillyTavern user settings, not extension source files. Settings includes:

- Full-device JSON export and validated import.
- Merge-safe saves for desktop/mobile use against the same server.
- Wallpaper focus, dim, and white-wash controls.
- **Format WeyPhone**, which deliberately clears the phone after confirmation.

Export a backup before moving servers or making a major installation change.

## For maintainers

- Install directly at `public/scripts/extensions/Weyland-WeyPhone/`, not under `third-party/`.
- App definitions live in `lib/appRegistry.js`.
- The WeyStore: install state and the store model in `lib/weystore.js`, listing copy in
  `lib/weystoreCatalog.js`, screens in `lib/ui/apps/weystore.js` + `weystore.css`, banner art in
  `assets/weystore/`. A new app needs a registry entry AND a catalog listing (a test enforces it).
- The unified social prompt/parser live in `lib/unifiedPrompt.js` and `lib/unifiedParsing.js`.
- Roleplay parsing/injection lives in `lib/roleplayTether.js` and `lib/roleplayMode.js`;
  source tracking, reply protection and swipe events live in `lib/roleplayCapture.js`.
- All Connection Profile requests pass through `lib/requestBudget.js`, which keeps estimated input
  below 35K tokens by retaining required instructions and newest context first.
- Cross-tab/device merge helpers live in `lib/settingsSync.js`.
- The cast directory caches for 24 hours and falls back to `lib/castSnapshot.js`.
- Test command: `node --test "test/*.test.js"` from the extension directory.
- Current result: **1474 tests passing** (2026-11-10) with no package install required.

The installation overlay also includes `public/scripts/world-info.js`. Its one compatibility hook
lets synthetic WeyPhone scans suppress only the World Info overflow toast; normal roleplay scans,
budget calculation, entry activation, and truncation remain unchanged.

The release overlay ships visually checked 256 px WebP app icons and feed-profile art. Original
source images, unused icon concepts, screenshots, tests, and build tooling stay outside the runtime
package so mobile users do not download development artifacts.
