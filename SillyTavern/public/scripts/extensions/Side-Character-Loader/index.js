import { SlashCommandParser } from "../../slash-commands/SlashCommandParser.js";
import { SlashCommand } from "../../slash-commands/SlashCommand.js";
import { ARGUMENT_TYPE, SlashCommandArgument, SlashCommandNamedArgument } from "../../slash-commands/SlashCommandArgument.js";
import { extension_settings } from "../../extensions.js";

const STYLE_ID = 'side-character-loader-style';
const CONSOLE_PREFIX = '[SCL]';

//#region Expression
/**
 * Takes a given sprite as returned from the server, and enriches it with additional data for display/sorting
 * @param {{ path: string, label: string }} sprite
 * @returns {import("../expressions/index.js").ExpressionImage & {filePath: string}}
 */
function getExpressionImageData(sprite) {
    // Weyland: keep the Legacy art marker (Mien's switch). Without it the old set's file name points at today's file.
    const legacy = /[?&]art=legacy\b/.test(sprite.path);
    const filePath = sprite.path.split('?')[0].slice(1) + (legacy ? '?art=legacy' : '');
    const fileName = filePath.split('?')[0].split('/').pop();
    const fileNameWithoutExtension = fileName.replace(/\.[^/.]+$/, '');
    return {
        expression: sprite.label,
        filePath: filePath,
        fileName: fileName,
        title: fileNameWithoutExtension,
        imageSrc: sprite.path,
        type: 'success',
        isCustom: extension_settings.expressions?.custom?.includes(sprite.label) ?? false,
    };
}

/**
 * Fetches and processes the list of sprites for a given character name.
 * Retrieves sprite data from the server and organizes it into labeled groups.
 *
 * @param {string} name - The character name to fetch sprites for
 * @returns {Promise<import("../expressions/index.js").Expression[]>} A promise that resolves to an array of grouped expression objects, each containing a label and associated image data
 */
async function getSpritesList(name) {
    console.debug('getting sprites list');

    try {
        const result = await fetch(`/api/sprites/get?name=${encodeURIComponent(name)}`);
        /** @type {{ label: string, path: string }[]} */
        let sprites = result.ok ? (await result.json()) : [];

        /** @type {import("../expressions/index.js").Expression[]} */
        const grouped = sprites.reduce((acc, sprite) => {
            const imageData = getExpressionImageData(sprite);
            let existingExpression = acc.find(exp => exp.label === sprite.label);
            if (existingExpression) {
                existingExpression.files.push(imageData);
            } else {
                acc.push({ label: sprite.label, files: [imageData] });
            }

            return acc;
        }, []);

        // Sort the sprites for each expression alphabetically, but keep the main expression file at the front
        for (const expression of grouped) {
            expression.files.sort((a, b) => {
                if (a.title === expression.label) return -1;
                if (b.title === expression.label) return 1;
                return a.title.localeCompare(b.title);
            });

            // Mark all besides the first sprite as 'additional'
            for (let i = 1; i < expression.files.length; i++) {
                expression.files[i].type = 'additional';
            }
        }

        return grouped;
    }
    catch (err) {
        console.log(err);
        return [];
    }
}
//#endregion

const findImage = async (character, expression, currentPath = null) => {
    // Match against the folder's sprite list like ST's expressions extension does.
    // The server lowercases labels, so file names match case-insensitively on every OS.
    const spriteList = await getSpritesList(character);
    const labels = expression === 'neutral' ? ['neutral'] : [expression, 'neutral'];
    for (const label of labels) {
        const images = spriteList.find(sprite => sprite.label === label)?.files;
        if (images?.length) {
            if (label !== expression) {
                console.log(`${CONSOLE_PREFIX} Expression '${expression}' not found, using neutral`);
            }
            // Same as ST's "Re-roll if same sprite": don't pick the variant that's already showing
            let pool = images;
            if (extension_settings.expressions?.rerollIfSame && currentPath) {
                const others = images.filter(img => img.filePath !== currentPath);
                if (others.length) pool = others;
            }
            return pool[Math.floor(Math.random() * pool.length)].filePath;
        }
    }

    // Nothing found
    console.log(`${CONSOLE_PREFIX} Image not found.`);
    return null;
};

const getSideCharacterWidth = () => {
    const sheld = document.getElementById('sheld');
    if (sheld) {
        const sheldRect = sheld.getBoundingClientRect();
        const availableWidth = window.innerWidth - sheldRect.right;
        if (availableWidth > 50) { // Only use if there's meaningful space
            return `${availableWidth}px`;
        }
    }
    return null; // Fall back to default
};

/** Whether a side character is drawn right now. The page is the truth here: a chat's saved
 *  variables can say "none" while one is still showing (another chat's, or a late draw). */
export const isSideCharacterShown = () => Boolean(document.getElementById(STYLE_ID));

// Weyland: Mien's Legacy art switch. Redraw the side character that's showing with the other art; the resize handler
// already holds the arguments of the last draw (character, mood, size), so re-running it is exactly "the same, again".
document.addEventListener('weyland:sprite-art-changed', () => {
    if (isSideCharacterShown() && typeof window._sclResizeHandler === 'function') window._sclResizeHandler();
});

// Only the LATEST call may draw. A draw waits for the main portrait to load (up to 5 seconds) and
// for the sprite list, and it used to add its picture whenever that finished. A "clear" that
// arrived in the meantime (the player swiped on to a greeting without that character) removed
// nothing, because nothing was drawn yet, and then the old draw landed on top: the side character
// from the previous greeting stayed for the rest of the chat. Found 2026-11-11.
let latestCall = 0;

export const updateSideCharacter = async (/** @type {{ clear?: string; character?: string; expression?: string; bottom?: string; right?: string; width?: string; height?: string; }} */ args) => {
    const thisCall = ++latestCall;
    const superseded = () => thisCall !== latestCall;

    // Parse clear parameter
    const shouldClear = args.clear === 'true';
    
    // Remove old style
    const oldStyle = document.getElementById(STYLE_ID);
    const currentPath = oldStyle?.textContent?.match(/background-image:\s*url\(\s*["']?([^"')]+)["']?\s*\)/i)?.[1] ?? null;
    // Every one of them: two overlapping draws used to add two, and removing only the first left
    // the other on screen (and first in line for registrar-expressions) for the rest of the session.
    document.querySelectorAll(`style#${STYLE_ID}`).forEach(style => style.remove());
    
    // If clearing, just remove and return
    if (shouldClear) {
        window.removeEventListener('resize', window._sclResizeHandler);
        return 'Side character cleared';
    }
    
    // Get dimensions from main expression image if not provided
    const expressionImg = $('#expression-image');
    
    // Wait for image to be fully loaded before reading dimensions
    let imgWidth = 0;
    let imgHeight = 0;
    
    if (expressionImg.length) {
        const img = expressionImg[0];
        
        // If image is already loaded, get dimensions immediately
        if (img.complete && img.naturalHeight !== 0) {
            imgWidth = expressionImg.width();
            imgHeight = expressionImg.height();
        } else {
            // Wait for image to load
            await new Promise((resolve) => {
                if (img.complete) {
                    resolve();
                } else {
                    img.addEventListener('load', resolve, { once: true });
                    // Timeout after 5 seconds if image doesn't load
                    setTimeout(resolve, 5000);
                }
            });
            
            imgWidth = expressionImg.width();
            imgHeight = expressionImg.height();
        }
    }
    if (superseded()) return 'Side character: superseded by a newer call';
    
    // Only use expression image dimensions if height is at least 150px
    const autoWidth = getSideCharacterWidth();
    const defaultWidth = autoWidth || ((imgHeight >= 125) ? `${imgWidth}px` : '500px');
    const defaultHeight = (imgHeight >= 125) ? `${imgHeight}px` : '1200px';
    
    // Parse parameters with defaults
    const character = args.character || 'Blake';
    const expression = args.expression?.toLowerCase() || 'neutral';
    const bottom = args.bottom || '0px';
    const right = args.right || '0px';
    const width = args.width || defaultWidth;
    const height = args.height || defaultHeight;

    // Find the image
    const imagePath = await findImage(character, expression, currentPath);
    if (superseded()) return 'Side character: superseded by a newer call';
    
    // If no image found, don't inject CSS
    if (!imagePath) {
        return `Side character: ${character} - ${expression} (not found)`;
    }
    
    // Inject new CSS
    document.getElementById(STYLE_ID)?.remove(); // never two at once
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
        body::after {
            content: '';
            position: fixed;
            bottom: ${bottom};
            right: ${right};
            width: ${width};
            height: ${height};
            background-image: url("${imagePath}");
            background-size: contain;
            background-repeat: no-repeat;
            background-position: bottom center;
            pointer-events: none;
            z-index: 0;
            transition: opacity 0.3s ease;
            opacity: 1;
        }
    `;
    document.head.appendChild(style);

    // Re-run on window resize to keep width in sync with #sheld
    window.removeEventListener('resize', window._sclResizeHandler);
    window._sclResizeHandler = () => updateSideCharacter(args);
    window.addEventListener('resize', window._sclResizeHandler);
    
    return `Side character set to: ${character} - ${expression}`;
};

// Register the slash command
jQuery(async () => {
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name: 'sidecharacter',
        callback: updateSideCharacter,
        namedArgumentList: [
            SlashCommandNamedArgument.fromProps({
                name: 'character',
                description: 'Character name/folder (defaults to Blake)',
                typeList: [ARGUMENT_TYPE.STRING],
                defaultValue: 'Blake',
            }),
            SlashCommandNamedArgument.fromProps({
                name: 'expression',
                description: 'Expression name to display (defaults to neutral)',
                typeList: [ARGUMENT_TYPE.STRING],
                defaultValue: 'neutral',
            }),
            SlashCommandNamedArgument.fromProps({
                name: 'clear',
                description: 'Clear the side character image',
                typeList: [ARGUMENT_TYPE.BOOLEAN],
                defaultValue: 'false',
                enumList: ['true', 'false'],
            }),
            SlashCommandNamedArgument.fromProps({
                name: 'bottom',
                description: 'Bottom position (CSS value)',
                typeList: [ARGUMENT_TYPE.STRING],
                defaultValue: '0px',
            }),
            SlashCommandNamedArgument.fromProps({
                name: 'right',
                description: 'Right position (CSS value)',
                typeList: [ARGUMENT_TYPE.STRING],
                defaultValue: '0px',
            }),
            SlashCommandNamedArgument.fromProps({
                name: 'width',
                description: 'Image width (CSS value)',
                typeList: [ARGUMENT_TYPE.STRING],
                defaultValue: '500px',
            }),
            SlashCommandNamedArgument.fromProps({
                name: 'height',
                description: 'Image height (CSS value)',
                typeList: [ARGUMENT_TYPE.STRING],
                defaultValue: '1200px',
            }),
        ],
        helpString: `
            <div>
                Displays a side character image with customizable position and size.
            </div>
            <div>
                <strong>Examples:</strong>
                <ul>
                    <li><code>/sidecharacter character=Summer expression=happy</code> - Show Summer with happy expression</li>
                    <li><code>/sidecharacter expression=sad</code> - Change expression (uses default character Blake)</li>
                    <li><code>/sidecharacter character=Kiera expression=neutral bottom=-200px right=50px</code> - Custom positioning</li>
                    <li><code>/sidecharacter clear=true</code> - Clear the side character</li>
                </ul>
            </div>
        `,
    }));
});
