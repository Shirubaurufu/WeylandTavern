// OC1 is an append-only ID table. Keep every index stable as the catalogue grows.
// Each record is choices, RGB values, UTF-8 name, then a four-byte transcription check.
import { defaultRecipe, normalizeRecipe, itemById } from './renderer.js';
const options = {
  "body": [
    "standard",
    "canon-blake",
    "canon-serra",
    "canon-jenn",
    "canon-lucy",
    "canon-kai",
    "canon-kris",
    "canon-ellie",
    "canon-sam",
    "canon-bap",
    "canon-gemini",
    "canon-neshe",
    "canon-fawne",
    "canon-astrid"
  ],
  "ears": [
    "none",
    "wolf-alert",
    "wolf-fluffy",
    "wolf-notched",
    "wolf-tuft",
    "canon-serra",
    "canon-jenn",
    "canon-gemini",
    "canon-neshe",
    "canon-fawne",
    "canon-astrid",
    "canon-blake",
    "cat-classic",
    "cat-lynx",
    "cat-petite",
    "canon-bap",
    "cat-tuft",
    "canon-lucy",
    "canon-kris",
    "fox-classic",
    "fox-wide",
    "fox-slim",
    "fox-tall",
    "canon-ellie",
    "canon-sam",
    "squirrel-round",
    "dog-floppy",
    "dog-half",
    "raccoon-round",
    "mouse-round",
    "hyena-broad",
    "bear-round",
    "owl-tufts",
    "bunny-tall",
    "bunny-flop",
    "draconid-swept",
    "draconid-ridged",
    "zhen-antlers"
  ],
  "tail": [
    "none",
    "wolf-bushy",
    "wolf-plume",
    "wolf-low",
    "wolf-sweep",
    "canon-serra",
    "canon-jenn",
    "canon-gemini",
    "canon-neshe",
    "canon-fawne",
    "canon-astrid",
    "cat-classic",
    "cat-fluffy",
    "cat-hooked",
    "canon-bap",
    "cat-ribbon",
    "canon-lucy",
    "canon-kris",
    "fox-brush",
    "canon-ellie",
    "shark-fin",
    "canon-kai",
    "squirrel-curl",
    "canon-sam",
    "bunny-puff",
    "dog-plume",
    "orca-fluke",
    "raccoon-ringed",
    "mouse-long",
    "hyena-tuft",
    "bear-stub",
    "owl-fan",
    "draconid-scaled",
    "zhen-long"
  ],
  "hair": [
    "none",
    "wolf-cut",
    "petal-bob",
    "tide-sweep",
    "rope-braid",
    "silk-fall",
    "twin-tufts",
    "messy-straight",
    "messy-cover",
    "messy-blunt",
    "messy-curtain",
    "shaggy",
    "long-wavy",
    "curly",
    "long-layers",
    "messy-split",
    "feathered",
    "big-curls",
    "side-bun",
    "side-bun-messy",
    "long-cover",
    "short-bob",
    "high-ponytail",
    "pixie",
    "buzz-cut",
    "spiky-crop",
    "side-part",
    "fluffy-curls",
    "undercut",
    "slick-back",
    "middle-part",
    "messy-quiff",
    "short-mullet",
    "low-ponytail",
    "canon-serra",
    "canon-jenn",
    "canon-gemini",
    "canon-neshe",
    "canon-fawne",
    "canon-astrid",
    "canon-blake",
    "canon-bap",
    "canon-lucy",
    "canon-kris",
    "canon-ellie",
    "canon-kai",
    "canon-sam",
    "afro-round",
    "afro-short"
  ],
  "top": [
    "none",
    "moto",
    "sailor",
    "halter",
    "wrap",
    "bolero",
    "open-coat",
    "tee",
    "oversized-tee",
    "tank",
    "skull-tee",
    "hoodie",
    "striped",
    "button-up",
    "sweater",
    "crop",
    "flannel",
    "varsity",
    "cardigan",
    "canon-blake",
    "canon-serra",
    "canon-jenn",
    "canon-lucy",
    "canon-kai",
    "canon-kris",
    "canon-ellie",
    "canon-sam",
    "canon-bap",
    "canon-gemini",
    "canon-neshe",
    "canon-fawne",
    "canon-astrid"
  ],
  "bottom": [
    "none",
    "cuffed",
    "skort",
    "shorts",
    "jeans",
    "cargo",
    "joggers",
    "bike",
    "denim-skirt",
    "long-skirt",
    "canon-blake",
    "canon-serra",
    "canon-jenn",
    "canon-lucy",
    "canon-kai",
    "canon-kris",
    "canon-ellie",
    "canon-sam",
    "canon-gemini"
  ],
  "shoes": [
    "none",
    "lace-boots",
    "trainers",
    "sneakers",
    "ankle-boots",
    "high-tops",
    "combat",
    "sandals",
    "loafers",
    "mary-janes",
    "rain-boots",
    "slippers",
    "slip-ons",
    "knee-socks",
    "canon-blake",
    "canon-sam"
  ],
  "headwear": [
    "none",
    "sprout",
    "beret",
    "bow",
    "tiara",
    "beanie",
    "bloom",
    "witch",
    "cap",
    "pins",
    "cuffs",
    "cans"
  ],
  "eyewear": [
    "none",
    "round",
    "box",
    "wing",
    "shades",
    "hearts",
    "visor",
    "patch",
    "silk",
    "wrap",
    "eclipse"
  ],
  "necklace": [
    "none",
    "cross",
    "heart",
    "moon",
    "bell",
    "ring",
    "pearls",
    "gem",
    "ribbon",
    "lock",
    "tag",
    "bloom"
  ],
  "facialHair": [
    "none",
    "stubble",
    "moustache",
    "handlebar",
    "goatee",
    "van-dyke",
    "chinstrap",
    "short-beard",
    "full-beard"
  ],
  "height": [
    "short",
    "standard",
    "tall"
  ],
  "faceShape": [
    "standard",
    "round",
    "full",
    "deep",
    "tapered"
  ],
  "blush": [
    false,
    "soft",
    "rosy"
  ],
  "hairPattern": [
    "solid",
    "inner",
    "tips",
    "roots",
    "split",
    "streak",
    "brindle",
    "calico"
  ],
  "tailPattern": [
    "solid",
    "underside",
    "tip",
    "stripes",
    "calico",
    "spots",
    "socks"
  ],
  "furLink": [
    false,
    true
  ],
  "earFluff": [
    null,
    false,
    true
  ],
  "specsBehindHair": [
    false,
    true
  ],
  "frame": [
    null,
    "female",
    "male"
  ]
};
const channels = ["skin","fur","fur2","hair","hair2","eye","top","top2","top3","bottom","shoes","headwear","eyewear","necklace","facialHair"];
function checksum(bytes) {
    let n = 2166136261;
    for (const v of bytes) n = Math.imul(n ^ v, 16777619);
    return n >>> 0;
}
function check(ok) {
    if (!ok) throw Error('That code looks incomplete or invalid. Copy the full OC1 code and try again.');
}
export function saveCharacter(look, name = '') {
    const r = normalizeRecipe(look), bytes = [];
    if (r.blush === true) r.blush = 'rosy';
    for (const [field, list] of Object.entries(options)) {
        const i = list.indexOf(r[field] ?? null);
        check(i >= 0 && i < 256);
        bytes.push(i);
    }
    const writeColor = k => {
        check(/^#[a-f0-9]{6}$/i.test(r.colors[k]));
        const v = parseInt(r.colors[k].slice(1),16);
        bytes.push(v >> 16, (v >> 8) & 255, v & 255);
    };
    channels.forEach(writeColor);
    // 0xff cannot begin a UTF-8 name. Only independently dyed horns need the
    // optional RGB prefix, keeping all earlier OC1 codes byte-for-byte stable.
    if (r.hornLink === false && itemById('ears', r.ears)?.isHorns) {
        bytes.push(0xff);
        writeColor('horns');
    }
    // Same trick for a second eye colour: 0xfe cannot begin a UTF-8 name either, and matching eyes write nothing.
    if (r.oddEyes === true && r.colors.eye2) {
        bytes.push(0xfe);
        writeColor('eye2');
    }
    const label = String(name || '').trim();
    check(label.length <= 64 && !/[\x00-\x1f\x7f]/.test(label));
    bytes.push(...new TextEncoder().encode(label));
    const n = checksum(bytes);
    bytes.push(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
    return 'OC1-' + btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
}
export function loadCharacter(value) {
    check(typeof value === 'string' && value.length < 4096);
    const code = value.replace(/\s/g, '');
    check(code.length < 1024 && /^OC1-[A-Za-z0-9_-]+$/.test(code) && code.length % 4 !== 1);
    const bytes = Uint8Array.from(atob(code.slice(4).replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0));
    const end = bytes.length - 4;
    check(end >= Object.keys(options).length + channels.length * 3);
    check(new DataView(bytes.buffer).getUint32(end) === checksum(bytes.subarray(0,end)));
    const r = defaultRecipe();
    let i = 0;
    for (const [field,list] of Object.entries(options)) {
        const choice = bytes[i++];
        check(choice < list.length);
        const v = list[choice];
        if (field === 'frame' && v === null) continue;
        r[field] = v;
        if (['hair','body','top','bottom','shoes','ears','tail','headwear','eyewear','necklace','facialHair'].includes(field)) {
            const item = itemById(field, v);
            check(item && !item.locked);
        }
    }
    for (const key of channels) {
        const v = (bytes[i++] << 16) | (bytes[i++] << 8) | bytes[i++];
        r.colors[key] = '#' + v.toString(16).padStart(6,'0');
    }
    if (bytes[i] === 0xff && i < end) {
        check(i + 4 <= end && itemById('ears', r.ears)?.isHorns);
        r.hornLink = false;
        r.colors.horns = '#' + Array.from(bytes.subarray(i + 1, i + 4), v => v.toString(16).padStart(2, '0')).join('');
        i += 4;
    }
    if (bytes[i] === 0xfe && i < end) {
        check(i + 4 <= end);
        r.oddEyes = true;
        r.colors.eye2 = '#' + Array.from(bytes.subarray(i + 1, i + 4), v => v.toString(16).padStart(2, '0')).join('');
        i += 4;
    }
    let name = '';
    try {
        name = new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(i,end));
    } catch {
        check(false);
    }
    const look = normalizeRecipe(r);
    check(saveCharacter(look,name) === code);
    return { name, look };
}
