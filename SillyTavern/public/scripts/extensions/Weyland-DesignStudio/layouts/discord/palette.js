// The Discorgi layout in the colors of whatever theme is on.
// The layout only draws with its own --wtd-* colors. This works them out from WT's theme colors, keeps the text readable,
// and writes them as "body.wtd { ... }". A theme that wants more say sets its own in "html body.wtd { ... }", which wins.

/** extension_settings key: true keeps Discorgi's own grays whatever theme is on. */
export const CLASSIC_KEY = 'weylandDiscordClassic';

const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
const pen = canvas.getContext('2d', { willReadFrequently: true });
/** Any CSS color as [r, g, b, a], a from 0 to 1. */
function parse(css) {
    if (!css || !CSS.supports('color', css)) return null;
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = css;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
}
const mix = (a, b, share) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * share);
const light = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** Moves a color toward another until it stands out enough from a background. */
function until(color, toward, on, least) { let c = color; for (let i = 0; i < 20 && contrast(c, on) < least; i++) c = mix(c, toward, .12); return c; }

/** @param {(name: string) => string} read gives the value of one of WT's --SmartTheme colors */
export function paletteFrom(read) {
    const black = [0, 0, 0], white = [255, 255, 255];
    const text = (parse(read('BodyColor')) || [220, 220, 210]).slice(0, 3);
    const tint = parse(read('BlurTintColor')) || [23, 23, 23, 1];
    // Dark or light: the tint decides when it is solid enough to see, otherwise the text does.
    const dark = tint[3] > .3 ? light(tint) < light(text) : light(text) > .35, far = dark ? black : white, near = dark ? white : black;
    // Themes are often see-through. The layout is solid, so put the tint on black or white, then make sure the text reads on it.
    let chat = mix(dark ? [18, 18, 20] : [250, 250, 250], tint, tint[3]);
    chat = until(chat, far, near, 11);
    const ink = until(text, near, chat, 7), down = (n) => mix(chat, black, n), up = (n) => mix(chat, ink, n);
    const side = down(dark ? .22 : .04), pick = (name, fall) => { const c = parse(read(name)); return c && c[3] > .3 ? c.slice(0, 3) : fall; };
    const quote = until(pick('QuoteColor', ink), ink, chat, 4.5), em = until(pick('EmColor', ink), ink, chat, 4.5);
    return {
        '--wtd-rail': down(dark ? .42 : .09), '--wtd-side': side, '--wtd-chat': chat, '--wtd-user': down(dark ? .34 : .07),
        '--wtd-hover': up(.07), '--wtd-active': up(.14), '--wtd-line': up(.15), '--wtd-input': up(.08),
        '--wtd-text': ink, '--wtd-soft': until(mix(ink, chat, .18), ink, chat, 5.5), '--wtd-muted': until(mix(ink, chat, .36), ink, side, 4.8), '--wtd-head': mix(ink, near, .4),
        '--wtd-accent': until(pick('QuoteColor', [88, 101, 242]), black, white, 4.5),
        '--wtd-pop': dark ? down(.5) : chat, '--wtd-edge': up(.1), '--wtd-btn': up(.2), '--wtd-btn-hover': up(.28), '--wtd-btn-text': near, '--wtd-link': until([0, 168, 252], ink, chat, 4.5),
        '--wtd-quote': quote, '--wtd-em': em, '--wtd-under': until(pick('UnderlineColor', ink), ink, chat, 4.5), '--SmartThemeQuoteColor': quote, '--SmartThemeEmColor': em, '--SmartThemeUnderlineColor': until(pick('UnderlineColor', ink), ink, chat, 4.5),
    };
}

/** Discorgi's own dark colors and typeface, the same as at the top of discord.css. */
const CLASSIC = `--wtd-rail: #1e1f22; --wtd-side: #2b2d31; --wtd-chat: #313338; --wtd-user: #232428; --wtd-hover: #35373c; --wtd-active: #404249; --wtd-line: #3f4147; --wtd-input: #383a40; --wtd-text: #dbdee1; --wtd-soft: #b5bac1; --wtd-muted: #949ba4; --wtd-head: #f2f3f5; --wtd-accent: #5865f2; --wtd-green: #23a559; --wtd-pop: #111214; --wtd-edge: #26272b; --wtd-btn: #4e5058; --wtd-btn-hover: #6d6f78; --wtd-btn-text: #ffffff; --wtd-link: #00a8fc; --wtd-quote: #ffd866; --wtd-em: #aeadad; --wtd-under: #ab9df2; --SmartThemeQuoteColor: #ffd866; --SmartThemeEmColor: #aeadad; --SmartThemeUnderlineColor: #ab9df2; --wt-header-font: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif; font-family: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;`;

const style = document.createElement('style');
style.id = 'wtd-palette';
let classic = () => false;
export function applyPalette() {
    // Looks can bring their own colors in "html body.wtd", so Discorgi's grays need a stronger rule to win.
    if (classic()) { style.textContent = `html body.wtd.wtd.wtd { ${CLASSIC} }`; return; }
    const at = getComputedStyle(document.documentElement);
    const colors = paletteFrom((name) => at.getPropertyValue(`--SmartTheme${name}`).trim());
    const text = `body.wtd { ${Object.entries(colors).map(([k, c]) => `${k}: rgb(${c.map(Math.round).join(' ')});`).join(' ')} --wt-header-font: var(--mainFontFamily); font-family: var(--mainFontFamily); }`;
    if (style.textContent !== text) style.textContent = text;
}
/** Keeps the layout in step with the theme. WT writes theme colors on <html>, so that is what to watch. */
export function watchPalette(isClassic) {
    classic = isClassic;
    document.head.append(style);
    new MutationObserver(applyPalette).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    applyPalette();
}
