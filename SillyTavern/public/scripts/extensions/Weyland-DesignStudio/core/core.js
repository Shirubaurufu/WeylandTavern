// weytheme-core 1.0.0: how themes behave in WeylandTavern. Built from several files, so edit those and not this one.
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// modern-screenshot.mjs
var modern_screenshot_exports = {};
__export(modern_screenshot_exports, {
  createContext: () => createContext,
  destroyContext: () => destroyContext,
  domToBlob: () => domToBlob,
  domToCanvas: () => domToCanvas,
  domToDataUrl: () => domToDataUrl,
  domToForeignObjectSvg: () => domToForeignObjectSvg,
  domToImage: () => domToImage,
  domToJpeg: () => domToJpeg,
  domToPixel: () => domToPixel,
  domToPng: () => domToPng,
  domToSvg: () => domToSvg,
  domToWebp: () => domToWebp,
  loadMedia: () => loadMedia,
  waitUntilLoad: () => waitUntilLoad
});
function changeJpegDpi(uint8Array, dpi) {
  uint8Array[13] = 1;
  uint8Array[14] = dpi >> 8;
  uint8Array[15] = dpi & 255;
  uint8Array[16] = dpi >> 8;
  uint8Array[17] = dpi & 255;
  return uint8Array;
}
function createPngDataTable() {
  const crcTable = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    crcTable[n] = c;
  }
  return crcTable;
}
function calcCrc(uint8Array) {
  let c = -1;
  if (!pngDataTable)
    pngDataTable = createPngDataTable();
  for (let n = 0; n < uint8Array.length; n++) {
    c = pngDataTable[(c ^ uint8Array[n]) & 255] ^ c >>> 8;
  }
  return c ^ -1;
}
function searchStartOfPhys(uint8Array) {
  const length = uint8Array.length - 1;
  for (let i = length; i >= 4; i--) {
    if (uint8Array[i - 4] === 9 && uint8Array[i - 3] === _P && uint8Array[i - 2] === _H && uint8Array[i - 1] === _Y && uint8Array[i] === _S) {
      return i - 3;
    }
  }
  return 0;
}
function changePngDpi(uint8Array, dpi, overwritepHYs = false) {
  const physChunk = new Uint8Array(13);
  dpi *= 39.3701;
  physChunk[0] = _P;
  physChunk[1] = _H;
  physChunk[2] = _Y;
  physChunk[3] = _S;
  physChunk[4] = dpi >>> 24;
  physChunk[5] = dpi >>> 16;
  physChunk[6] = dpi >>> 8;
  physChunk[7] = dpi & 255;
  physChunk[8] = physChunk[4];
  physChunk[9] = physChunk[5];
  physChunk[10] = physChunk[6];
  physChunk[11] = physChunk[7];
  physChunk[12] = 1;
  const crc = calcCrc(physChunk);
  const crcChunk = new Uint8Array(4);
  crcChunk[0] = crc >>> 24;
  crcChunk[1] = crc >>> 16;
  crcChunk[2] = crc >>> 8;
  crcChunk[3] = crc & 255;
  if (overwritepHYs) {
    const startingIndex = searchStartOfPhys(uint8Array);
    uint8Array.set(physChunk, startingIndex);
    uint8Array.set(crcChunk, startingIndex + 13);
    return uint8Array;
  } else {
    const chunkLength = new Uint8Array(4);
    chunkLength[0] = 0;
    chunkLength[1] = 0;
    chunkLength[2] = 0;
    chunkLength[3] = 9;
    const finalHeader = new Uint8Array(54);
    finalHeader.set(uint8Array, 0);
    finalHeader.set(chunkLength, 33);
    finalHeader.set(physChunk, 37);
    finalHeader.set(crcChunk, 50);
    return finalHeader;
  }
}
function detectPhysChunkFromDataUrl(dataUrl) {
  let b64index = dataUrl.indexOf(b64PhysSignature1);
  if (b64index === -1) {
    b64index = dataUrl.indexOf(b64PhysSignature2);
  }
  if (b64index === -1) {
    b64index = dataUrl.indexOf(b64PhysSignature3);
  }
  return b64index;
}
function supportWebp(ownerDocument) {
  const canvas2 = ownerDocument?.createElement?.("canvas");
  if (canvas2) {
    canvas2.height = canvas2.width = 1;
  }
  return Boolean(canvas2) && "toDataURL" in canvas2 && Boolean(canvas2.toDataURL("image/webp").includes("image/webp"));
}
function resolveUrl(url, baseUrl) {
  if (url.match(/^[a-z]+:\/\//i))
    return url;
  if (IN_BROWSER && url.match(/^\/\//))
    return window.location.protocol + url;
  if (url.match(/^[a-z]+:/i))
    return url;
  if (!IN_BROWSER)
    return url;
  const doc = getDocument().implementation.createHTMLDocument();
  const base = doc.createElement("base");
  const a = doc.createElement("a");
  doc.head.appendChild(base);
  doc.body.appendChild(a);
  if (baseUrl)
    base.href = baseUrl;
  a.href = url;
  return a.href;
}
function getDocument(target) {
  return (target && isElementNode(target) ? target?.ownerDocument : target) ?? window.document;
}
function createSvg(width, height, ownerDocument) {
  const svg = getDocument(ownerDocument).createElementNS(XMLNS, "svg");
  svg.setAttributeNS(null, "width", width.toString());
  svg.setAttributeNS(null, "height", height.toString());
  svg.setAttributeNS(null, "viewBox", `0 0 ${width} ${height}`);
  return svg;
}
function svgToDataUrl(svg, removeControlCharacter) {
  let xhtml = new XMLSerializer().serializeToString(svg);
  if (removeControlCharacter) {
    xhtml = xhtml.replace(/[\u0000-\u0008\v\f\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, "");
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xhtml)}`;
}
async function canvasToBlob(canvas2, type = "image/png", quality = 1) {
  try {
    return await new Promise((resolve, reject) => {
      canvas2.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Blob is null"));
        }
      }, type, quality);
    });
  } catch (error) {
    if (SUPPORT_ATOB) {
      return dataUrlToBlob(canvas2.toDataURL(type, quality));
    }
    throw error;
  }
}
function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(",");
  const type = header.match(/data:(.+);/)?.[1] ?? void 0;
  const decoded = window.atob(base64);
  const length = decoded.length;
  const buffer = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    buffer[i] = decoded.charCodeAt(i);
  }
  return new Blob([buffer], { type });
}
function readBlob(blob, type) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(new Error(`Failed read blob to ${type}`));
    if (type === "dataUrl") {
      reader.readAsDataURL(blob);
    } else if (type === "arrayBuffer") {
      reader.readAsArrayBuffer(blob);
    }
  });
}
function createImage(url, ownerDocument) {
  const img = getDocument(ownerDocument).createElement("img");
  img.decoding = "sync";
  img.loading = "eager";
  img.src = url;
  return img;
}
function loadMedia(media, options) {
  return new Promise((resolve) => {
    const { timeout, ownerDocument, onError: userOnError, onWarn } = options ?? {};
    const node = typeof media === "string" ? createImage(media, getDocument(ownerDocument)) : media;
    let timer = null;
    let removeEventListeners = null;
    function onResolve() {
      resolve(node);
      timer && clearTimeout(timer);
      removeEventListeners?.();
    }
    if (timeout) {
      timer = setTimeout(onResolve, timeout);
    }
    if (isVideoElement(node)) {
      const currentSrc = node.currentSrc || node.src;
      if (!currentSrc) {
        if (node.poster) {
          return loadMedia(node.poster, options).then(resolve);
        }
        return onResolve();
      }
      if (node.readyState >= 2) {
        return onResolve();
      }
      const onLoadeddata = onResolve;
      const onError = (error) => {
        onWarn?.(
          "Failed video load",
          currentSrc,
          error
        );
        userOnError?.(error);
        onResolve();
      };
      removeEventListeners = () => {
        node.removeEventListener("loadeddata", onLoadeddata);
        node.removeEventListener("error", onError);
      };
      node.addEventListener("loadeddata", onLoadeddata, { once: true });
      node.addEventListener("error", onError, { once: true });
    } else {
      const currentSrc = isSVGImageElementNode(node) ? node.href.baseVal : node.currentSrc || node.src;
      if (!currentSrc) {
        return onResolve();
      }
      const onLoad = async () => {
        if (isImageElement(node) && "decode" in node) {
          try {
            await node.decode();
          } catch (error) {
            onWarn?.(
              "Failed to decode image, trying to render anyway",
              node.dataset.originalSrc || currentSrc,
              error
            );
          }
        }
        onResolve();
      };
      const onError = (error) => {
        onWarn?.(
          "Failed image load",
          node.dataset.originalSrc || currentSrc,
          error
        );
        onResolve();
      };
      if (isImageElement(node) && node.complete) {
        return onLoad();
      }
      removeEventListeners = () => {
        node.removeEventListener("load", onLoad);
        node.removeEventListener("error", onError);
      };
      node.addEventListener("load", onLoad, { once: true });
      node.addEventListener("error", onError, { once: true });
    }
  });
}
async function waitUntilLoad(node, options) {
  if (isHTMLElementNode(node)) {
    if (isImageElement(node) || isVideoElement(node)) {
      await loadMedia(node, options);
    } else {
      await Promise.all(
        ["img", "video"].flatMap((selectors) => {
          return Array.from(node.querySelectorAll(selectors)).map((el2) => loadMedia(el2, options));
        })
      );
    }
  }
}
function splitFontFamily(fontFamily) {
  return fontFamily?.split(",").map((val) => val.trim().replace(/"|'/g, "").toLowerCase()).filter(Boolean);
}
function createLogger(debug) {
  const prefix = `${PREFIX}[#${uid}]`;
  uid++;
  return {
    // eslint-disable-next-line no-console
    time: (label) => debug && console.time(`${prefix} ${label}`),
    // eslint-disable-next-line no-console
    timeEnd: (label) => debug && console.timeEnd(`${prefix} ${label}`),
    warn: (...args) => debug && consoleWarn(...args)
  };
}
function getDefaultRequestInit(bypassingCache) {
  return {
    cache: bypassingCache ? "no-cache" : "force-cache"
  };
}
async function orCreateContext(node, options) {
  return isContext(node) ? node : createContext(node, { ...options, autoDestruct: true });
}
async function createContext(node, options) {
  const { scale = 1, workerUrl, workerNumber = 1 } = options || {};
  const debug = Boolean(options?.debug);
  const features = options?.features ?? true;
  const ownerDocument = node.ownerDocument ?? (IN_BROWSER ? window.document : void 0);
  const ownerWindow = node.ownerDocument?.defaultView ?? (IN_BROWSER ? window : void 0);
  const requests = /* @__PURE__ */ new Map();
  const context = {
    // Options
    width: 0,
    height: 0,
    quality: 1,
    type: "image/png",
    scale,
    backgroundColor: null,
    style: null,
    filter: null,
    maximumCanvasSize: 0,
    timeout: 3e4,
    progress: null,
    debug,
    fetch: {
      requestInit: getDefaultRequestInit(options?.fetch?.bypassingCache),
      placeholderImage: "data:image/png;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
      bypassingCache: false,
      ...options?.fetch
    },
    fetchFn: null,
    font: {},
    drawImageInterval: 100,
    workerUrl: null,
    workerNumber,
    onCloneEachNode: null,
    onCloneNode: null,
    onEmbedNode: null,
    onCreateForeignObjectSvg: null,
    includeStyleProperties: null,
    autoDestruct: false,
    ...options,
    // InternalContext
    __CONTEXT__: true,
    log: createLogger(debug),
    node,
    ownerDocument,
    ownerWindow,
    dpi: scale === 1 ? null : 96 * scale,
    svgStyleElement: createStyleElement(ownerDocument),
    svgDefsElement: ownerDocument?.createElementNS(XMLNS, "defs"),
    svgStyles: /* @__PURE__ */ new Map(),
    defaultComputedStyles: /* @__PURE__ */ new Map(),
    workers: [
      ...Array.from({
        length: SUPPORT_WEB_WORKER && workerUrl && workerNumber ? workerNumber : 0
      })
    ].map(() => {
      try {
        const worker = new Worker(workerUrl);
        worker.onmessage = async (event) => {
          const { url, result } = event.data;
          if (result) {
            requests.get(url)?.resolve?.(result);
          } else {
            requests.get(url)?.reject?.(new Error(`Error receiving message from worker: ${url}`));
          }
        };
        worker.onmessageerror = (event) => {
          const { url } = event.data;
          requests.get(url)?.reject?.(new Error(`Error receiving message from worker: ${url}`));
        };
        return worker;
      } catch (error) {
        context.log.warn("Failed to new Worker", error);
        return null;
      }
    }).filter(Boolean),
    fontFamilies: /* @__PURE__ */ new Map(),
    fontCssTexts: /* @__PURE__ */ new Map(),
    acceptOfImage: `${[
      supportWebp(ownerDocument) && "image/webp",
      "image/svg+xml",
      "image/*",
      "*/*"
    ].filter(Boolean).join(",")};q=0.8`,
    requests,
    drawImageCount: 0,
    tasks: [],
    features,
    isEnable: (key) => {
      if (key === "restoreScrollPosition") {
        return typeof features === "boolean" ? false : features[key] ?? false;
      }
      if (typeof features === "boolean") {
        return features;
      }
      return features[key] ?? true;
    },
    shadowRoots: []
  };
  context.log.time("wait until load");
  await waitUntilLoad(node, { timeout: context.timeout, onWarn: context.log.warn });
  context.log.timeEnd("wait until load");
  const { width, height } = resolveBoundingBox(node, context);
  context.width = width;
  context.height = height;
  return context;
}
function createStyleElement(ownerDocument) {
  if (!ownerDocument)
    return void 0;
  const style2 = ownerDocument.createElement("style");
  const cssText = style2.ownerDocument.createTextNode(`
.______background-clip--text {
  background-clip: text;
  -webkit-background-clip: text;
}
`);
  style2.appendChild(cssText);
  return style2;
}
function resolveBoundingBox(node, context) {
  let { width, height } = context;
  if (isElementNode(node) && (!width || !height)) {
    const box2 = node.getBoundingClientRect();
    width = width || box2.width || Number(node.getAttribute("width")) || 0;
    height = height || box2.height || Number(node.getAttribute("height")) || 0;
  }
  return { width, height };
}
async function imageToCanvas(image, context) {
  const {
    log,
    timeout,
    drawImageCount,
    drawImageInterval
  } = context;
  log.time("image to canvas");
  const loaded2 = await loadMedia(image, { timeout, onWarn: context.log.warn });
  const { canvas: canvas2, context2d } = createCanvas(image.ownerDocument, context);
  const drawImage = () => {
    try {
      context2d?.drawImage(loaded2, 0, 0, canvas2.width, canvas2.height);
    } catch (error) {
      context.log.warn("Failed to drawImage", error);
    }
  };
  drawImage();
  if (context.isEnable("fixSvgXmlDecode")) {
    for (let i = 0; i < drawImageCount; i++) {
      await new Promise((resolve) => {
        setTimeout(() => {
          context2d?.clearRect(0, 0, canvas2.width, canvas2.height);
          drawImage();
          resolve();
        }, i + drawImageInterval);
      });
    }
  }
  context.drawImageCount = 0;
  log.timeEnd("image to canvas");
  return canvas2;
}
function createCanvas(ownerDocument, context) {
  const { width, height, scale, backgroundColor, maximumCanvasSize: max } = context;
  const canvas2 = ownerDocument.createElement("canvas");
  canvas2.width = Math.floor(width * scale);
  canvas2.height = Math.floor(height * scale);
  canvas2.style.width = `${width}px`;
  canvas2.style.height = `${height}px`;
  if (max) {
    if (canvas2.width > max || canvas2.height > max) {
      if (canvas2.width > max && canvas2.height > max) {
        if (canvas2.width > canvas2.height) {
          canvas2.height *= max / canvas2.width;
          canvas2.width = max;
        } else {
          canvas2.width *= max / canvas2.height;
          canvas2.height = max;
        }
      } else if (canvas2.width > max) {
        canvas2.height *= max / canvas2.width;
        canvas2.width = max;
      } else {
        canvas2.width *= max / canvas2.height;
        canvas2.height = max;
      }
    }
  }
  const context2d = canvas2.getContext("2d");
  if (context2d && backgroundColor) {
    context2d.fillStyle = backgroundColor;
    context2d.fillRect(0, 0, canvas2.width, canvas2.height);
  }
  return { canvas: canvas2, context2d };
}
function cloneCanvas(canvas2, context) {
  if (canvas2.ownerDocument) {
    try {
      const dataURL = canvas2.toDataURL();
      if (dataURL !== "data:,") {
        return createImage(dataURL, canvas2.ownerDocument);
      }
    } catch (error) {
      context.log.warn("Failed to clone canvas", error);
    }
  }
  const cloned = canvas2.cloneNode(false);
  const ctx = canvas2.getContext("2d");
  const clonedCtx = cloned.getContext("2d");
  try {
    if (ctx && clonedCtx) {
      clonedCtx.putImageData(
        ctx.getImageData(0, 0, canvas2.width, canvas2.height),
        0,
        0
      );
    }
    return cloned;
  } catch (error) {
    context.log.warn("Failed to clone canvas", error);
  }
  return cloned;
}
function cloneIframe(iframe, context) {
  try {
    if (iframe?.contentDocument?.documentElement) {
      return cloneNode(iframe.contentDocument.documentElement, context);
    }
  } catch (error) {
    context.log.warn("Failed to clone iframe", error);
  }
  return iframe.cloneNode(false);
}
function cloneImage(image) {
  const cloned = image.cloneNode(false);
  if (image.currentSrc && image.currentSrc !== image.src) {
    cloned.src = image.currentSrc;
    cloned.srcset = "";
  }
  if (cloned.loading === "lazy") {
    cloned.loading = "eager";
  }
  return cloned;
}
async function cloneVideo(video, context) {
  if (video.ownerDocument && !video.currentSrc && video.poster) {
    return createImage(video.poster, video.ownerDocument);
  }
  const cloned = video.cloneNode(false);
  cloned.crossOrigin = "anonymous";
  if (video.currentSrc && video.currentSrc !== video.src) {
    cloned.src = video.currentSrc;
  }
  const ownerDocument = cloned.ownerDocument;
  if (ownerDocument) {
    let canPlay = true;
    await loadMedia(cloned, { onError: () => canPlay = false, onWarn: context.log.warn });
    if (!canPlay) {
      if (video.poster) {
        return createImage(video.poster, video.ownerDocument);
      }
      return cloned;
    }
    cloned.currentTime = video.currentTime;
    await new Promise((resolve) => {
      cloned.addEventListener("seeked", resolve, { once: true });
    });
    const canvas2 = ownerDocument.createElement("canvas");
    canvas2.width = video.offsetWidth;
    canvas2.height = video.offsetHeight;
    try {
      const ctx = canvas2.getContext("2d");
      if (ctx)
        ctx.drawImage(cloned, 0, 0, canvas2.width, canvas2.height);
    } catch (error) {
      context.log.warn("Failed to clone video", error);
      if (video.poster) {
        return createImage(video.poster, video.ownerDocument);
      }
      return cloned;
    }
    return cloneCanvas(canvas2, context);
  }
  return cloned;
}
function cloneElement(node, context) {
  if (isCanvasElement(node)) {
    return cloneCanvas(node, context);
  }
  if (isIFrameElement(node)) {
    return cloneIframe(node, context);
  }
  if (isImageElement(node)) {
    return cloneImage(node);
  }
  if (isVideoElement(node)) {
    return cloneVideo(node, context);
  }
  return node.cloneNode(false);
}
function getSandBox(context) {
  let sandbox = context.sandbox;
  if (!sandbox) {
    const { ownerDocument } = context;
    try {
      if (ownerDocument) {
        sandbox = ownerDocument.createElement("iframe");
        sandbox.id = `__SANDBOX__${uuid()}`;
        sandbox.width = "0";
        sandbox.height = "0";
        sandbox.style.visibility = "hidden";
        sandbox.style.position = "fixed";
        ownerDocument.body.appendChild(sandbox);
        sandbox.srcdoc = '<!DOCTYPE html><meta charset="UTF-8"><title></title><body>';
        context.sandbox = sandbox;
      }
    } catch (error) {
      context.log.warn("Failed to getSandBox", error);
    }
  }
  return sandbox;
}
function getDefaultStyle(node, pseudoElement, context) {
  const { defaultComputedStyles } = context;
  const nodeName = node.nodeName.toLowerCase();
  const isSvgNode = isSVGElementNode(node) && nodeName !== "svg";
  const attributes = isSvgNode ? includedAttributes.map((name) => [name, node.getAttribute(name)]).filter(([, value]) => value !== null) : [];
  const key = [
    isSvgNode && "svg",
    nodeName,
    attributes.map((name, value) => `${name}=${value}`).join(","),
    pseudoElement
  ].filter(Boolean).join(":");
  if (defaultComputedStyles.has(key))
    return defaultComputedStyles.get(key);
  const sandbox = getSandBox(context);
  const sandboxWindow = sandbox?.contentWindow;
  if (!sandboxWindow)
    return /* @__PURE__ */ new Map();
  const sandboxDocument = sandboxWindow?.document;
  let root;
  let el2;
  if (isSvgNode) {
    root = sandboxDocument.createElementNS(XMLNS, "svg");
    el2 = root.ownerDocument.createElementNS(root.namespaceURI, nodeName);
    attributes.forEach(([name, value]) => {
      el2.setAttributeNS(null, name, value);
    });
    root.appendChild(el2);
  } else {
    root = el2 = sandboxDocument.createElement(nodeName);
  }
  el2.textContent = " ";
  sandboxDocument.body.appendChild(root);
  const computedStyle = sandboxWindow.getComputedStyle(el2, pseudoElement);
  const styles2 = /* @__PURE__ */ new Map();
  for (let len = computedStyle.length, i = 0; i < len; i++) {
    const name = computedStyle.item(i);
    if (ignoredStyles.includes(name))
      continue;
    styles2.set(name, computedStyle.getPropertyValue(name));
  }
  sandboxDocument.body.removeChild(root);
  defaultComputedStyles.set(key, styles2);
  return styles2;
}
function getDiffStyle(style2, defaultStyle, includeStyleProperties) {
  const diffStyle = /* @__PURE__ */ new Map();
  const prefixs = [];
  const prefixTree = /* @__PURE__ */ new Map();
  if (includeStyleProperties) {
    for (const name of includeStyleProperties) {
      applyTo(name);
    }
  } else {
    for (let len = style2.length, i = 0; i < len; i++) {
      const name = style2.item(i);
      applyTo(name);
    }
  }
  for (let len = prefixs.length, i = 0; i < len; i++) {
    prefixTree.get(prefixs[i])?.forEach((value, name) => diffStyle.set(name, value));
  }
  function applyTo(name) {
    const value = style2.getPropertyValue(name);
    const priority = style2.getPropertyPriority(name);
    const subIndex = name.lastIndexOf("-");
    const prefix = subIndex > -1 ? name.substring(0, subIndex) : void 0;
    if (prefix) {
      let map = prefixTree.get(prefix);
      if (!map) {
        map = /* @__PURE__ */ new Map();
        prefixTree.set(prefix, map);
      }
      map.set(name, [value, priority]);
    }
    if (defaultStyle.get(name) === value && !priority)
      return;
    if (prefix) {
      prefixs.push(prefix);
    } else {
      diffStyle.set(name, [value, priority]);
    }
  }
  return diffStyle;
}
function copyCssStyles(node, cloned, isRoot, context) {
  const { ownerWindow, includeStyleProperties, currentParentNodeStyle } = context;
  const clonedStyle = cloned.style;
  const computedStyle = ownerWindow.getComputedStyle(node);
  const defaultStyle = getDefaultStyle(node, null, context);
  currentParentNodeStyle?.forEach((_, key) => {
    defaultStyle.delete(key);
  });
  const style2 = getDiffStyle(computedStyle, defaultStyle, includeStyleProperties);
  style2.delete("transition-property");
  style2.delete("all");
  style2.delete("d");
  style2.delete("content");
  if (isRoot) {
    style2.delete("position");
    style2.delete("margin-top");
    style2.delete("margin-right");
    style2.delete("margin-bottom");
    style2.delete("margin-left");
    style2.delete("margin-block-start");
    style2.delete("margin-block-end");
    style2.delete("margin-inline-start");
    style2.delete("margin-inline-end");
    style2.set("box-sizing", ["border-box", ""]);
  }
  if (style2.get("background-clip")?.[0] === "text") {
    cloned.classList.add("______background-clip--text");
  }
  if (IN_CHROME) {
    if (!style2.has("font-kerning"))
      style2.set("font-kerning", ["normal", ""]);
    if ((style2.get("overflow-x")?.[0] === "hidden" || style2.get("overflow-y")?.[0] === "hidden") && style2.get("text-overflow")?.[0] === "ellipsis" && node.scrollWidth === node.clientWidth) {
      style2.set("text-overflow", ["clip", ""]);
    }
  }
  for (let len = clonedStyle.length, i = 0; i < len; i++) {
    clonedStyle.removeProperty(clonedStyle.item(i));
  }
  style2.forEach(([value, priority], name) => {
    clonedStyle.setProperty(name, value, priority);
  });
  return style2;
}
function copyInputValue(node, cloned) {
  if (isTextareaElement(node) || isInputElement(node) || isSelectElement(node)) {
    cloned.setAttribute("value", node.value);
  }
}
function copyPseudoClass(node, cloned, copyScrollbar, context, addWordToFontFamilies) {
  const { ownerWindow, svgStyleElement, svgStyles, currentNodeStyle } = context;
  if (!svgStyleElement || !ownerWindow)
    return;
  function copyBy(pseudoClass) {
    const computedStyle = ownerWindow.getComputedStyle(node, pseudoClass);
    let content = computedStyle.getPropertyValue("content");
    if (!content || content === "none")
      return;
    addWordToFontFamilies?.(content);
    content = content.replace(/(')|(")|(counter\(.+\))/g, "");
    const klasses = [uuid()];
    const defaultStyle = getDefaultStyle(node, pseudoClass, context);
    currentNodeStyle?.forEach((_, key) => {
      defaultStyle.delete(key);
    });
    const style2 = getDiffStyle(computedStyle, defaultStyle, context.includeStyleProperties);
    style2.delete("content");
    style2.delete("-webkit-locale");
    if (style2.get("background-clip")?.[0] === "text") {
      cloned.classList.add("______background-clip--text");
    }
    const cloneStyle = [
      `content: '${content}';`
    ];
    style2.forEach(([value, priority], name) => {
      cloneStyle.push(`${name}: ${value}${priority ? " !important" : ""};`);
    });
    if (cloneStyle.length === 1)
      return;
    try {
      cloned.className = [cloned.className, ...klasses].join(" ");
    } catch (err) {
      context.log.warn("Failed to copyPseudoClass", err);
      return;
    }
    const cssText = cloneStyle.join("\n  ");
    let allClasses = svgStyles.get(cssText);
    if (!allClasses) {
      allClasses = [];
      svgStyles.set(cssText, allClasses);
    }
    allClasses.push(`.${klasses[0]}${pseudoClass}`);
  }
  pseudoClasses.forEach(copyBy);
  if (copyScrollbar)
    scrollbarPseudoClasses.forEach(copyBy);
}
async function appendChildNode(node, cloned, child, context, addWordToFontFamilies) {
  if (isElementNode(child) && (isStyleElement(child) || isScriptElement(child)))
    return;
  if (context.filter && !context.filter(child))
    return;
  if (excludeParentNodes.has(cloned.nodeName) || excludeParentNodes.has(child.nodeName)) {
    context.currentParentNodeStyle = void 0;
  } else {
    context.currentParentNodeStyle = context.currentNodeStyle;
  }
  const childCloned = await cloneNode(child, context, false, addWordToFontFamilies);
  if (context.isEnable("restoreScrollPosition")) {
    restoreScrollPosition(node, childCloned);
  }
  cloned.appendChild(childCloned);
}
async function cloneChildNodes(node, cloned, context, addWordToFontFamilies) {
  let firstChild = node.firstChild;
  if (isElementNode(node)) {
    if (node.shadowRoot) {
      firstChild = node.shadowRoot?.firstChild;
      context.shadowRoots.push(node.shadowRoot);
    }
  }
  for (let child = firstChild; child; child = child.nextSibling) {
    if (isCommentNode(child))
      continue;
    if (isElementNode(child) && isSlotElement(child) && typeof child.assignedNodes === "function") {
      const nodes = child.assignedNodes();
      for (let i = 0; i < nodes.length; i++) {
        await appendChildNode(node, cloned, nodes[i], context, addWordToFontFamilies);
      }
    } else {
      await appendChildNode(node, cloned, child, context, addWordToFontFamilies);
    }
  }
}
function restoreScrollPosition(node, chlidCloned) {
  if (!isHTMLElementNode(node) || !isHTMLElementNode(chlidCloned))
    return;
  const { scrollTop, scrollLeft } = node;
  if (!scrollTop && !scrollLeft) {
    return;
  }
  const { transform } = chlidCloned.style;
  const matrix = new DOMMatrix(transform);
  const { a, b, c, d } = matrix;
  matrix.a = 1;
  matrix.b = 0;
  matrix.c = 0;
  matrix.d = 1;
  matrix.translateSelf(-scrollLeft, -scrollTop);
  matrix.a = a;
  matrix.b = b;
  matrix.c = c;
  matrix.d = d;
  chlidCloned.style.transform = matrix.toString();
}
function applyCssStyleWithOptions(cloned, context) {
  const { backgroundColor, width, height, style: styles2 } = context;
  const clonedStyle = cloned.style;
  if (backgroundColor)
    clonedStyle.setProperty("background-color", backgroundColor, "important");
  if (width)
    clonedStyle.setProperty("width", `${width}px`, "important");
  if (height)
    clonedStyle.setProperty("height", `${height}px`, "important");
  if (styles2) {
    for (const name in styles2) clonedStyle[name] = styles2[name];
  }
}
async function cloneNode(node, context, isRoot = false, addWordToFontFamilies) {
  const { ownerDocument, ownerWindow, fontFamilies, onCloneEachNode } = context;
  if (ownerDocument && isTextNode(node)) {
    if (addWordToFontFamilies && /\S/.test(node.data)) {
      addWordToFontFamilies(node.data);
    }
    return ownerDocument.createTextNode(node.data);
  }
  if (ownerDocument && ownerWindow && isElementNode(node) && (isHTMLElementNode(node) || isSVGElementNode(node))) {
    const cloned2 = await cloneElement(node, context);
    if (context.isEnable("removeAbnormalAttributes")) {
      const names = cloned2.getAttributeNames();
      for (let len = names.length, i = 0; i < len; i++) {
        const name = names[i];
        if (!NORMAL_ATTRIBUTE_RE.test(name)) {
          cloned2.removeAttribute(name);
        }
      }
    }
    const style2 = context.currentNodeStyle = copyCssStyles(node, cloned2, isRoot, context);
    if (isRoot)
      applyCssStyleWithOptions(cloned2, context);
    let copyScrollbar = false;
    if (context.isEnable("copyScrollbar")) {
      const overflow = [
        style2.get("overflow-x")?.[0],
        style2.get("overflow-y")?.[0]
      ];
      copyScrollbar = overflow.includes("scroll") || (overflow.includes("auto") || overflow.includes("overlay")) && (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth);
    }
    const textTransform = style2.get("text-transform")?.[0];
    const families = splitFontFamily(style2.get("font-family")?.[0]);
    const addWordToFontFamilies2 = families ? (word) => {
      if (textTransform === "uppercase") {
        word = word.toUpperCase();
      } else if (textTransform === "lowercase") {
        word = word.toLowerCase();
      } else if (textTransform === "capitalize") {
        word = word[0].toUpperCase() + word.substring(1);
      }
      families.forEach((family) => {
        let fontFamily = fontFamilies.get(family);
        if (!fontFamily) {
          fontFamilies.set(family, fontFamily = /* @__PURE__ */ new Set());
        }
        word.split("").forEach((text) => fontFamily.add(text));
      });
    } : void 0;
    copyPseudoClass(
      node,
      cloned2,
      copyScrollbar,
      context,
      addWordToFontFamilies2
    );
    copyInputValue(node, cloned2);
    if (!isVideoElement(node)) {
      await cloneChildNodes(
        node,
        cloned2,
        context,
        addWordToFontFamilies2
      );
    }
    await onCloneEachNode?.(cloned2);
    return cloned2;
  }
  const cloned = node.cloneNode(false);
  await cloneChildNodes(node, cloned, context);
  await onCloneEachNode?.(cloned);
  return cloned;
}
function destroyContext(context) {
  context.ownerDocument = void 0;
  context.ownerWindow = void 0;
  context.svgStyleElement = void 0;
  context.svgDefsElement = void 0;
  context.svgStyles.clear();
  context.defaultComputedStyles.clear();
  if (context.sandbox) {
    try {
      context.sandbox.remove();
    } catch (err) {
      context.log.warn("Failed to destroyContext", err);
    }
    context.sandbox = void 0;
  }
  context.workers = [];
  context.fontFamilies.clear();
  context.fontCssTexts.clear();
  context.requests.clear();
  context.tasks = [];
  context.shadowRoots = [];
}
function baseFetch(options) {
  const { url, timeout, responseType, ...requestInit } = options;
  const controller = new AbortController();
  const timer = timeout ? setTimeout(() => controller.abort(), timeout) : void 0;
  return fetch(url, { signal: controller.signal, ...requestInit }).then((response) => {
    if (!response.ok) {
      throw new Error("Failed fetch, not 2xx response", { cause: response });
    }
    switch (responseType) {
      case "arrayBuffer":
        return response.arrayBuffer();
      case "dataUrl":
        return response.blob().then(blobToDataUrl);
      case "text":
      default:
        return response.text();
    }
  }).finally(() => clearTimeout(timer));
}
function contextFetch(context, options) {
  const { url: rawUrl, requestType = "text", responseType = "text", imageDom } = options;
  let url = rawUrl;
  const {
    timeout,
    acceptOfImage,
    requests,
    fetchFn,
    fetch: {
      requestInit,
      bypassingCache,
      placeholderImage
    },
    font,
    workers,
    fontFamilies
  } = context;
  if (requestType === "image" && (IN_SAFARI || IN_FIREFOX)) {
    context.drawImageCount++;
  }
  let request = requests.get(rawUrl);
  if (!request) {
    if (bypassingCache) {
      if (bypassingCache instanceof RegExp && bypassingCache.test(url)) {
        url += (/\?/.test(url) ? "&" : "?") + (/* @__PURE__ */ new Date()).getTime();
      }
    }
    const canFontMinify = requestType.startsWith("font") && font && font.minify;
    const fontTexts = /* @__PURE__ */ new Set();
    if (canFontMinify) {
      const families = requestType.split(";")[1].split(",");
      families.forEach((family) => {
        if (!fontFamilies.has(family))
          return;
        fontFamilies.get(family).forEach((text) => fontTexts.add(text));
      });
    }
    const needFontMinify = canFontMinify && fontTexts.size;
    const baseFetchOptions = {
      url,
      timeout,
      responseType: needFontMinify ? "arrayBuffer" : responseType,
      headers: requestType === "image" ? { accept: acceptOfImage } : void 0,
      ...requestInit
    };
    request = {
      type: requestType,
      resolve: void 0,
      reject: void 0,
      response: null
    };
    request.response = (async () => {
      if (fetchFn && requestType === "image") {
        const result = await fetchFn(rawUrl);
        if (result)
          return result;
      }
      if (!IN_SAFARI && rawUrl.startsWith("http") && workers.length) {
        return new Promise((resolve, reject) => {
          const worker = workers[requests.size & workers.length - 1];
          worker.postMessage({ rawUrl, ...baseFetchOptions });
          request.resolve = resolve;
          request.reject = reject;
        });
      }
      return baseFetch(baseFetchOptions);
    })().catch((error) => {
      requests.delete(rawUrl);
      if (requestType === "image" && placeholderImage) {
        context.log.warn("Failed to fetch image base64, trying to use placeholder image", url);
        return typeof placeholderImage === "string" ? placeholderImage : placeholderImage(imageDom);
      }
      throw error;
    });
    requests.set(rawUrl, request);
  }
  return request.response;
}
async function replaceCssUrlToDataUrl(cssText, baseUrl, context, isImage) {
  if (!hasCssUrl(cssText))
    return cssText;
  for (const [rawUrl, url] of parseCssUrls(cssText, baseUrl)) {
    try {
      const dataUrl = await contextFetch(
        context,
        {
          url,
          requestType: isImage ? "image" : "text",
          responseType: "dataUrl"
        }
      );
      cssText = cssText.replace(toRE(rawUrl), `$1${dataUrl}$3`);
    } catch (error) {
      context.log.warn("Failed to fetch css data url", rawUrl, error);
    }
  }
  return cssText;
}
function hasCssUrl(cssText) {
  return /url\((['"]?)([^'"]+?)\1\)/.test(cssText);
}
function parseCssUrls(cssText, baseUrl) {
  const result = [];
  cssText.replace(URL_RE, (raw, quotation, url) => {
    result.push([url, resolveUrl(url, baseUrl)]);
    return raw;
  });
  return result.filter(([url]) => !isDataUrl(url));
}
function toRE(url) {
  const escaped = url.replace(/([.*+?^${}()|\[\]\/\\])/g, "\\$1");
  return new RegExp(`(url\\(['"]?)(${escaped})(['"]?\\))`, "g");
}
function embedCssStyleImage(style2, context) {
  return properties.map((property) => {
    const value = style2.getPropertyValue(property);
    if (!value || value === "none") {
      return null;
    }
    if (IN_SAFARI || IN_FIREFOX) {
      context.drawImageCount++;
    }
    return replaceCssUrlToDataUrl(value, null, context, true).then((newValue) => {
      if (!newValue || value === newValue)
        return;
      style2.setProperty(
        property,
        newValue,
        style2.getPropertyPriority(property)
      );
    });
  }).filter(Boolean);
}
function embedImageElement(cloned, context) {
  if (isImageElement(cloned)) {
    const originalSrc = cloned.currentSrc || cloned.src;
    if (!isDataUrl(originalSrc)) {
      return [
        contextFetch(context, {
          url: originalSrc,
          imageDom: cloned,
          requestType: "image",
          responseType: "dataUrl"
        }).then((url) => {
          if (!url)
            return;
          cloned.srcset = "";
          cloned.dataset.originalSrc = originalSrc;
          cloned.src = url || "";
        })
      ];
    }
    if (IN_SAFARI || IN_FIREFOX) {
      context.drawImageCount++;
    }
  } else if (isSVGElementNode(cloned) && !isDataUrl(cloned.href.baseVal)) {
    const originalSrc = cloned.href.baseVal;
    return [
      contextFetch(context, {
        url: originalSrc,
        imageDom: cloned,
        requestType: "image",
        responseType: "dataUrl"
      }).then((url) => {
        if (!url)
          return;
        cloned.dataset.originalSrc = originalSrc;
        cloned.href.baseVal = url || "";
      })
    ];
  }
  return [];
}
function embedSvgUse(cloned, context) {
  const { ownerDocument, svgDefsElement } = context;
  const href = cloned.getAttribute("href") ?? cloned.getAttribute("xlink:href");
  if (!href)
    return [];
  const [svgUrl, id] = href.split("#");
  if (id) {
    const query = `#${id}`;
    const definition = context.shadowRoots.reduce(
      (res, root) => {
        return res ?? root.querySelector(`svg ${query}`);
      },
      ownerDocument?.querySelector(`svg ${query}`)
    );
    if (svgUrl) {
      cloned.setAttribute("href", query);
    }
    if (svgDefsElement?.querySelector(query))
      return [];
    if (definition) {
      svgDefsElement?.appendChild(definition.cloneNode(true));
      return [];
    } else if (svgUrl) {
      return [
        contextFetch(context, {
          url: svgUrl,
          responseType: "text"
        }).then((svgData) => {
          svgDefsElement?.insertAdjacentHTML("beforeend", svgData);
        })
      ];
    }
  }
  return [];
}
function embedNode(cloned, context) {
  const { tasks } = context;
  if (isElementNode(cloned)) {
    if (isImageElement(cloned) || isSVGImageElementNode(cloned)) {
      tasks.push(...embedImageElement(cloned, context));
    }
    if (isSVGUseElementNode(cloned)) {
      tasks.push(...embedSvgUse(cloned, context));
    }
  }
  if (isHTMLElementNode(cloned)) {
    tasks.push(...embedCssStyleImage(cloned.style, context));
  }
  cloned.childNodes.forEach((child) => {
    embedNode(child, context);
  });
}
async function embedWebFont(clone, context) {
  const {
    ownerDocument,
    svgStyleElement,
    fontFamilies,
    fontCssTexts,
    tasks,
    font
  } = context;
  if (!ownerDocument || !svgStyleElement || !fontFamilies.size) {
    return;
  }
  if (font && font.cssText) {
    const cssText = filterPreferredFormat(font.cssText, context);
    svgStyleElement.appendChild(ownerDocument.createTextNode(`${cssText}
`));
  } else {
    const styleSheets = Array.from(ownerDocument.styleSheets).filter((styleSheet) => {
      try {
        return "cssRules" in styleSheet && Boolean(styleSheet.cssRules.length);
      } catch (error) {
        context.log.warn(`Error while reading CSS rules from ${styleSheet.href}`, error);
        return false;
      }
    });
    const tempDoc = ownerDocument.implementation.createHTMLDocument("");
    const tempStyleEl = tempDoc.createElement("style");
    tempDoc.head.appendChild(tempStyleEl);
    const tempStyleSheet = tempStyleEl.sheet;
    await Promise.all(
      styleSheets.flatMap((styleSheet) => {
        return Array.from(styleSheet.cssRules).map(async (cssRule) => {
          if (isCSSImportRule(cssRule)) {
            const baseUrl = cssRule.href;
            let cssText = "";
            try {
              cssText = await contextFetch(context, {
                url: baseUrl,
                requestType: "text",
                responseType: "text"
              });
            } catch (error) {
              context.log.warn(`Error fetch remote css import from ${baseUrl}`, error);
            }
            const replacedCssText = cssText.replace(
              URL_RE,
              (raw, quotation, url) => raw.replace(url, resolveUrl(url, baseUrl))
            );
            for (const rule of parseCss(replacedCssText)) {
              try {
                tempStyleSheet.insertRule(rule, tempStyleSheet.cssRules.length);
              } catch (error) {
                context.log.warn("Error inserting rule from remote css import", { rule, error });
              }
            }
          }
        });
      })
    );
    if (tempStyleSheet.cssRules.length)
      styleSheets.push(tempStyleSheet);
    const cssRules = [];
    styleSheets.forEach((sheet) => {
      unwrapCssLayers(sheet.cssRules, cssRules);
    });
    cssRules.filter((cssRule) => isCssFontFaceRule(cssRule) && hasCssUrl(cssRule.style.getPropertyValue("src")) && splitFontFamily(cssRule.style.getPropertyValue("font-family"))?.some((val) => fontFamilies.has(val))).forEach((value) => {
      const rule = value;
      const cssText = fontCssTexts.get(rule.cssText);
      if (cssText) {
        svgStyleElement.appendChild(ownerDocument.createTextNode(`${cssText}
`));
      } else {
        tasks.push(
          replaceCssUrlToDataUrl(
            rule.cssText,
            rule.parentStyleSheet ? rule.parentStyleSheet.href : null,
            context
          ).then((cssText2) => {
            cssText2 = filterPreferredFormat(cssText2, context);
            fontCssTexts.set(rule.cssText, cssText2);
            svgStyleElement.appendChild(ownerDocument.createTextNode(`${cssText2}
`));
          })
        );
      }
    });
  }
}
function parseCss(source) {
  if (source == null)
    return [];
  const result = [];
  let cssText = source.replace(COMMENTS_RE, "");
  while (true) {
    const matches = KEYFRAMES_RE.exec(cssText);
    if (!matches)
      break;
    result.push(matches[0]);
  }
  cssText = cssText.replace(KEYFRAMES_RE, "");
  const IMPORT_RE = /@import[\s\S]*?url\([^)]*\)[\s\S]*?;/gi;
  const UNIFIED_RE = new RegExp(
    // eslint-disable-next-line
    "((\\s*?(?:\\/\\*[\\s\\S]*?\\*\\/)?\\s*?@media[\\s\\S]*?){([\\s\\S]*?)}\\s*?})|(([\\s\\S]*?){([\\s\\S]*?)})",
    "gi"
  );
  while (true) {
    let matches = IMPORT_RE.exec(cssText);
    if (!matches) {
      matches = UNIFIED_RE.exec(cssText);
      if (!matches) {
        break;
      } else {
        IMPORT_RE.lastIndex = UNIFIED_RE.lastIndex;
      }
    } else {
      UNIFIED_RE.lastIndex = IMPORT_RE.lastIndex;
    }
    result.push(matches[0]);
  }
  return result;
}
function filterPreferredFormat(str, context) {
  const { font } = context;
  const preferredFormat = font ? font?.preferredFormat : void 0;
  return preferredFormat ? str.replace(FONT_SRC_RE, (match) => {
    while (true) {
      const [src, , format] = URL_WITH_FORMAT_RE.exec(match) || [];
      if (!format)
        return "";
      if (format === preferredFormat)
        return `src: ${src};`;
    }
  }) : str;
}
function unwrapCssLayers(rules, out = []) {
  for (const rule of Array.from(rules)) {
    if (isLayerBlockRule(rule)) {
      out.push(...unwrapCssLayers(rule.cssRules));
    } else if ("cssRules" in rule) {
      unwrapCssLayers(rule.cssRules, out);
    } else {
      out.push(rule);
    }
  }
  return out;
}
function svgHasExternalResources(svg) {
  return SVG_EXTERNAL_RESOURCE_REGEX.test(svg.innerHTML);
}
async function domToForeignObjectSvg(node, options) {
  const context = await orCreateContext(node, options);
  if (isElementNode(context.node) && isSVGElementNode(context.node) && !svgHasExternalResources(context.node))
    return context.node;
  const {
    ownerDocument,
    log,
    tasks,
    svgStyleElement,
    svgDefsElement,
    svgStyles,
    font,
    progress,
    autoDestruct,
    onCloneNode,
    onEmbedNode,
    onCreateForeignObjectSvg
  } = context;
  log.time("clone node");
  const clone = await cloneNode(context.node, context, true);
  if (svgStyleElement && ownerDocument) {
    let allCssText = "";
    svgStyles.forEach((klasses, cssText) => {
      allCssText += `${klasses.join(",\n")} {
  ${cssText}
}
`;
    });
    svgStyleElement.appendChild(ownerDocument.createTextNode(allCssText));
  }
  log.timeEnd("clone node");
  await onCloneNode?.(clone);
  if (font !== false && isElementNode(clone)) {
    log.time("embed web font");
    await embedWebFont(clone, context);
    log.timeEnd("embed web font");
  }
  log.time("embed node");
  embedNode(clone, context);
  const count = tasks.length;
  let current = 0;
  const runTask = async () => {
    while (true) {
      const task = tasks.pop();
      if (!task)
        break;
      try {
        await task;
      } catch (error) {
        context.log.warn("Failed to run task", error);
      }
      progress?.(++current, count);
    }
  };
  progress?.(current, count);
  await Promise.all([...Array.from({ length: 4 })].map(runTask));
  log.timeEnd("embed node");
  await onEmbedNode?.(clone);
  const svg = createForeignObjectSvg(clone, context);
  svgDefsElement && svg.insertBefore(svgDefsElement, svg.children[0]);
  svgStyleElement && svg.insertBefore(svgStyleElement, svg.children[0]);
  autoDestruct && destroyContext(context);
  await onCreateForeignObjectSvg?.(svg);
  return svg;
}
function createForeignObjectSvg(clone, context) {
  const { width, height } = context;
  const svg = createSvg(width, height, clone.ownerDocument);
  const foreignObject = svg.ownerDocument.createElementNS(svg.namespaceURI, "foreignObject");
  foreignObject.setAttributeNS(null, "x", "0%");
  foreignObject.setAttributeNS(null, "y", "0%");
  foreignObject.setAttributeNS(null, "width", "100%");
  foreignObject.setAttributeNS(null, "height", "100%");
  foreignObject.append(clone);
  svg.appendChild(foreignObject);
  return svg;
}
async function domToCanvas(node, options) {
  const context = await orCreateContext(node, options);
  const svg = await domToForeignObjectSvg(context);
  const dataUrl = svgToDataUrl(svg, context.isEnable("removeControlCharacter"));
  if (!context.autoDestruct) {
    context.svgStyleElement = createStyleElement(context.ownerDocument);
    context.svgDefsElement = context.ownerDocument?.createElementNS(XMLNS, "defs");
    context.svgStyles.clear();
  }
  const image = createImage(dataUrl, svg.ownerDocument);
  return await imageToCanvas(image, context);
}
async function domToBlob(node, options) {
  const context = await orCreateContext(node, options);
  const { log, type, quality, dpi } = context;
  const canvas2 = await domToCanvas(context);
  log.time("canvas to blob");
  const blob = await canvasToBlob(canvas2, type, quality);
  if (["image/png", "image/jpeg"].includes(type) && dpi) {
    const arrayBuffer = await blobToArrayBuffer(blob.slice(0, 33));
    let uint8Array = new Uint8Array(arrayBuffer);
    if (type === "image/png") {
      uint8Array = changePngDpi(uint8Array, dpi);
    } else if (type === "image/jpeg") {
      uint8Array = changeJpegDpi(uint8Array, dpi);
    }
    log.timeEnd("canvas to blob");
    return new Blob([uint8Array, blob.slice(33)], { type });
  }
  log.timeEnd("canvas to blob");
  return blob;
}
async function domToDataUrl(node, options) {
  const context = await orCreateContext(node, options);
  const { log, quality, type, dpi } = context;
  const canvas2 = await domToCanvas(context);
  log.time("canvas to data url");
  let dataUrl = canvas2.toDataURL(type, quality);
  if (["image/png", "image/jpeg"].includes(type) && dpi && SUPPORT_ATOB && SUPPORT_BTOA) {
    const [format, body] = dataUrl.split(",");
    let headerLength = 0;
    let overwritepHYs = false;
    if (type === "image/png") {
      const b64Index = detectPhysChunkFromDataUrl(body);
      if (b64Index >= 0) {
        headerLength = Math.ceil((b64Index + 28) / 3) * 4;
        overwritepHYs = true;
      } else {
        headerLength = 33 / 3 * 4;
      }
    } else if (type === "image/jpeg") {
      headerLength = 18 / 3 * 4;
    }
    const stringHeader = body.substring(0, headerLength);
    const restOfData = body.substring(headerLength);
    const headerBytes = window.atob(stringHeader);
    const uint8Array = new Uint8Array(headerBytes.length);
    for (let i = 0; i < uint8Array.length; i++) {
      uint8Array[i] = headerBytes.charCodeAt(i);
    }
    const finalArray = type === "image/png" ? changePngDpi(uint8Array, dpi, overwritepHYs) : changeJpegDpi(uint8Array, dpi);
    const base64Header = window.btoa(String.fromCharCode(...finalArray));
    dataUrl = [format, ",", base64Header, restOfData].join("");
  }
  log.timeEnd("canvas to data url");
  return dataUrl;
}
async function domToSvg(node, options) {
  const context = await orCreateContext(node, options);
  const { width, height, ownerDocument } = context;
  const dataUrl = await domToDataUrl(context);
  const svg = createSvg(width, height, ownerDocument);
  const svgImage = svg.ownerDocument.createElementNS(svg.namespaceURI, "image");
  svgImage.setAttributeNS(null, "href", dataUrl);
  svgImage.setAttributeNS(null, "height", "100%");
  svgImage.setAttributeNS(null, "width", "100%");
  svg.appendChild(svgImage);
  return svgToDataUrl(svg, context.isEnable("removeControlCharacter"));
}
async function domToImage(node, options) {
  const context = await orCreateContext(node, options);
  const { ownerDocument, width, height, scale, type } = context;
  const url = type === "image/svg+xml" ? await domToSvg(context) : await domToDataUrl(context);
  const image = createImage(url, ownerDocument);
  image.width = Math.floor(width * scale);
  image.height = Math.floor(height * scale);
  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  return image;
}
async function domToJpeg(node, options) {
  return domToDataUrl(
    await orCreateContext(node, { ...options, type: "image/jpeg" })
  );
}
async function domToPixel(node, options) {
  const context = await orCreateContext(node, options);
  const canvas2 = await domToCanvas(context);
  return canvas2.getContext("2d").getImageData(0, 0, canvas2.width, canvas2.height).data;
}
async function domToPng(node, options) {
  return domToDataUrl(
    await orCreateContext(node, { ...options, type: "image/png" })
  );
}
async function domToWebp(node, options) {
  return domToDataUrl(
    await orCreateContext(node, { ...options, type: "image/webp" })
  );
}
var _P, _H, _Y, _S, pngDataTable, b64PhysSignature1, b64PhysSignature2, b64PhysSignature3, PREFIX, IN_BROWSER, SUPPORT_WEB_WORKER, SUPPORT_ATOB, SUPPORT_BTOA, USER_AGENT, IN_CHROME, IN_SAFARI, IN_FIREFOX, isContext, isCssFontFaceRule, isCSSImportRule, isLayerBlockRule, isElementNode, isSVGElementNode, isSVGImageElementNode, isSVGUseElementNode, isHTMLElementNode, isCommentNode, isTextNode, isImageElement, isVideoElement, isCanvasElement, isTextareaElement, isInputElement, isStyleElement, isScriptElement, isSelectElement, isSlotElement, isIFrameElement, consoleWarn, isDataUrl, XMLNS, blobToDataUrl, blobToArrayBuffer, uuid, uid, ignoredStyles, includedAttributes, pseudoClasses, scrollbarPseudoClasses, excludeParentNodes, NORMAL_ATTRIBUTE_RE, URL_RE, properties, COMMENTS_RE, KEYFRAMES_RE, URL_WITH_FORMAT_RE, FONT_SRC_RE, SVG_EXTERNAL_RESOURCE_REGEX;
var init_modern_screenshot = __esm({
  "modern-screenshot.mjs"() {
    _P = "p".charCodeAt(0);
    _H = "H".charCodeAt(0);
    _Y = "Y".charCodeAt(0);
    _S = "s".charCodeAt(0);
    b64PhysSignature1 = "AAlwSFlz";
    b64PhysSignature2 = "AAAJcEhZ";
    b64PhysSignature3 = "AAAACXBI";
    PREFIX = "[modern-screenshot]";
    IN_BROWSER = typeof window !== "undefined";
    SUPPORT_WEB_WORKER = IN_BROWSER && "Worker" in window;
    SUPPORT_ATOB = IN_BROWSER && "atob" in window;
    SUPPORT_BTOA = IN_BROWSER && "btoa" in window;
    USER_AGENT = IN_BROWSER ? window.navigator?.userAgent : "";
    IN_CHROME = USER_AGENT.includes("Chrome");
    IN_SAFARI = USER_AGENT.includes("AppleWebKit") && !IN_CHROME;
    IN_FIREFOX = USER_AGENT.includes("Firefox");
    isContext = (value) => value && "__CONTEXT__" in value;
    isCssFontFaceRule = (rule) => rule.constructor.name === "CSSFontFaceRule";
    isCSSImportRule = (rule) => rule.constructor.name === "CSSImportRule";
    isLayerBlockRule = (rule) => rule.constructor.name === "CSSLayerBlockRule";
    isElementNode = (node) => node.nodeType === 1;
    isSVGElementNode = (node) => typeof node.className === "object";
    isSVGImageElementNode = (node) => node.tagName === "image";
    isSVGUseElementNode = (node) => node.tagName === "use";
    isHTMLElementNode = (node) => isElementNode(node) && typeof node.style !== "undefined" && !isSVGElementNode(node);
    isCommentNode = (node) => node.nodeType === 8;
    isTextNode = (node) => node.nodeType === 3;
    isImageElement = (node) => node.tagName === "IMG";
    isVideoElement = (node) => node.tagName === "VIDEO";
    isCanvasElement = (node) => node.tagName === "CANVAS";
    isTextareaElement = (node) => node.tagName === "TEXTAREA";
    isInputElement = (node) => node.tagName === "INPUT";
    isStyleElement = (node) => node.tagName === "STYLE";
    isScriptElement = (node) => node.tagName === "SCRIPT";
    isSelectElement = (node) => node.tagName === "SELECT";
    isSlotElement = (node) => node.tagName === "SLOT";
    isIFrameElement = (node) => node.tagName === "IFRAME";
    consoleWarn = (...args) => console.warn(PREFIX, ...args);
    isDataUrl = (url) => url.startsWith("data:");
    XMLNS = "http://www.w3.org/2000/svg";
    blobToDataUrl = (blob) => readBlob(blob, "dataUrl");
    blobToArrayBuffer = (blob) => readBlob(blob, "arrayBuffer");
    uuid = /* @__PURE__ */ (function uuid2() {
      let counter = 0;
      const random = () => `0000${(Math.random() * 36 ** 4 << 0).toString(36)}`.slice(-4);
      return () => {
        counter += 1;
        return `u${random()}${counter}`;
      };
    })();
    uid = 0;
    ignoredStyles = [
      "width",
      "height",
      "-webkit-text-fill-color"
    ];
    includedAttributes = [
      "stroke",
      "fill"
    ];
    pseudoClasses = [
      "::before",
      "::after"
      // '::placeholder', TODO
    ];
    scrollbarPseudoClasses = [
      "::-webkit-scrollbar",
      "::-webkit-scrollbar-button",
      // '::-webkit-scrollbar:horizontal', TODO
      "::-webkit-scrollbar-thumb",
      "::-webkit-scrollbar-track",
      "::-webkit-scrollbar-track-piece",
      // '::-webkit-scrollbar:vertical', TODO
      "::-webkit-scrollbar-corner",
      "::-webkit-resizer"
    ];
    excludeParentNodes = /* @__PURE__ */ new Set([
      "symbol"
      // test/fixtures/svg.symbol.html
    ]);
    NORMAL_ATTRIBUTE_RE = /^[\w-:]+$/;
    URL_RE = /url\((['"]?)([^'"]+?)\1\)/g;
    properties = [
      "background-image",
      "border-image-source",
      "-webkit-border-image",
      "-webkit-mask-image",
      "list-style-image"
    ];
    COMMENTS_RE = /(\/\*[\s\S]*?\*\/)/g;
    KEYFRAMES_RE = /((@.*?keyframes [\s\S]*?){([\s\S]*?}\s*?)})/gi;
    URL_WITH_FORMAT_RE = /url\([^)]+\)\s*format\((["']?)([^"']+)\1\)/g;
    FONT_SRC_RE = /src:\s*(?:url\([^)]+\)\s*format\([^)]+\)[,;]\s*)+/g;
    SVG_EXTERNAL_RESOURCE_REGEX = /\bx?link:?href\s*=\s*["'](?!data:)[^"']+["']/i;
  }
});

// discord/discord.js
import {
  characters,
  chat as chat2,
  eventSource,
  event_types,
  getPastCharacterChats,
  getThumbnailUrl,
  name1,
  openCharacterChat,
  saveSettingsDebounced,
  selectCharacterById,
  this_chid
} from "/script.js";
import { extension_settings as extension_settings2 } from "/scripts/extensions.js";
import { groups as groups2, openGroupById, openGroupChat, selected_group } from "/scripts/group-chats.js";
import { getUserAvatar, user_avatar } from "/scripts/personas.js";
import { power_user } from "/scripts/power-user.js";
import { formatCreatorNotes } from "/scripts/chats.js";
import { timestampToMoment } from "/scripts/utils.js";

// discord/discord-composer.js
var $el = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return (
    /** @type {HTMLElement} */
    t.content.firstElementChild
  );
};
var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function option(id) {
  const el2 = [...document.querySelectorAll(`#options [id="${id}"]`)].find((x) => !x.classList.contains("displayNone") && /** @type {HTMLElement} */
  x.style.display !== "none");
  if (!el2) return null;
  return () => $(el2).trigger("click");
}
function wand(id) {
  const el2 = document.getElementById(id);
  if (!el2 || el2.closest(".extension_container")?.style.display === "none" || el2.style.display === "none") return null;
  return () => $(el2).trigger("click");
}
function groups() {
  const g = (title, items) => ({ title, items: items.filter((i) => i.run) });
  return [
    g("Reply", [
      { icon: "fa-rotate-right", label: "Regenerate", run: option("option_regenerate") },
      { icon: "fa-arrow-right", label: "Continue", run: option("option_continue") },
      { icon: "fa-user-secret", label: "Write my reply for me", run: option("option_impersonate") }
    ]),
    g("This chat", [
      { icon: "fa-comment-medical", label: "Start new chat", run: option("option_start_new_chat") },
      { icon: "fa-folder-open", label: "Manage chats", run: option("option_select_chat") },
      { icon: "fa-flag-checkered", label: "Save checkpoint", run: option("option_new_bookmark") },
      { icon: "fa-trash-can", label: "Delete messages", run: option("option_delete_mes") },
      { icon: "fa-users", label: "Turn into a group", run: option("option_convert_to_group") },
      { icon: "fa-xmark", label: "Close chat", run: option("option_close_chat") }
    ]),
    g("Add to the prompt", [
      { icon: "fa-note-sticky", label: "Author's Note", run: option("option_toggle_AN") },
      { icon: "fa-paperclip", label: "Attach a file", run: wand("attachFile") },
      { icon: "fa-database", label: "Data Bank", run: wand("manageAttachments") },
      { icon: "fa-brain", label: "Long-term memory", run: wand("wlm-wand-item") }
    ]),
    g("Tools", [
      { icon: "fa-paintbrush", label: "Generate image", run: wand("sd_gen") },
      { icon: "fa-envelope-open-text", label: "Caption an image", run: wand("send_picture") },
      { icon: "fa-bullhorn", label: "Read the chat aloud", run: wand("ttsExtensionNarrateAll") },
      { icon: "fa-language", label: "Translate chat", run: wand("translate_chat") },
      { icon: "fa-calculator", label: "Token counter", run: wand("token_counter") },
      { icon: "fa-wand-magic-sparkles", label: "All extension tools", run: () => $("#extensionsMenuButton").trigger("click") }
    ])
  ].filter((x) => x.items.length);
}
var open = null;
function closeComposerMenu() {
  open?.remove();
  open = null;
  document.getElementById("options_button")?.classList.remove("wtd-plus-open");
}
function showMenu(anchor) {
  closeComposerMenu();
  const list = groups();
  open = $el(`<div class="wtd-cm" role="menu">${list.map((grp, gi) => `
        <div class="wtd-cm-title">${esc(grp.title)}</div>
        ${grp.items.map((it, i) => `<div class="wtd-cm-item" role="menuitem" tabindex="0" data-g="${gi}" data-i="${i}">
            <i class="fa-solid ${it.icon}"></i><span>${esc(it.label)}</span></div>`).join("")}`).join("")}</div>`);
  document.body.append(open);
  anchor.classList.add("wtd-plus-open");
  const r = anchor.getBoundingClientRect();
  open.style.left = Math.max(8, Math.min(r.left - 8, window.innerWidth - open.offsetWidth - 8)) + "px";
  open.style.bottom = window.innerHeight - r.top + 12 + "px";
  open.addEventListener("click", (e) => {
    const item = (
      /** @type {HTMLElement} */
      e.target.closest(".wtd-cm-item")
    );
    if (!item) return;
    e.stopPropagation();
    const action = list[Number(item.dataset.g)].items[Number(item.dataset.i)];
    closeComposerMenu();
    action.run();
  });
  open.addEventListener("keydown", (e) => {
    const items = [...open.querySelectorAll(".wtd-cm-item")];
    const i = items.indexOf(
      /** @type {HTMLElement} */
      document.activeElement
    );
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (e.key === "Enter" && i >= 0) {
      e.preventDefault();
      items[i].click();
    } else if (e.key === "Escape") {
      closeComposerMenu();
      anchor.focus();
    }
  });
  open.querySelector(".wtd-cm-item")?.focus({ preventScroll: true });
}
function installComposerMenu() {
  const button = document.getElementById("options_button");
  if (!button) return;
  button.title = "More actions";
  button.setAttribute("aria-label", "More actions");
  button.addEventListener("click", (e) => {
    if (!document.body.classList.contains("wtd")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (open) closeComposerMenu();
    else showMenu(button);
  }, true);
  document.addEventListener("click", (e) => {
    if (open && !open.contains(
      /** @type {Node} */
      e.target
    ) && e.target !== button) closeComposerMenu();
  });
  window.addEventListener("resize", closeComposerMenu);
}

// discord/discord-message-menu.js
import { chat, main_api } from "/script.js";
import { itemizedParams, itemizedPrompts } from "/scripts/itemized-prompts.js";
var LONG_PRESS_MS = 450;
var MOVE_TOLERANCE = 10;
var $el2 = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return (
    /** @type {HTMLElement} */
    t.content.firstElementChild
  );
};
var esc2 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var fmt = (n) => Number(n || 0).toLocaleString();
var isPhone = () => window.matchMedia("(max-width: 900px)").matches;
function pressMesButton(mes, selector) {
  const b = mes.querySelector(selector);
  if (!b) return false;
  $(b).trigger("click");
  return true;
}
function runOption(id) {
  const option2 = $("#options").find("#" + id);
  if (option2.length) option2.first().trigger("click");
}
function isLastMessage(mes) {
  return mes.classList.contains("last_mes");
}
function actionsFor(mes) {
  const id = Number(mes.getAttribute("mesid"));
  const isUser = mes.getAttribute("is_user") === "true";
  const hidden = mes.getAttribute("is_system") === "true";
  const last = isLastMessage(mes);
  const has = (sel) => !!mes.querySelector(sel);
  const groups3 = [];
  groups3.push([
    { icon: "fa-pencil", label: "Edit", run: () => pressMesButton(mes, ".mes_edit") },
    !isUser && last && { icon: "fa-rotate-right", label: "Regenerate", run: () => runOption("option_regenerate") },
    last && { icon: "fa-arrow-right", label: "Continue", run: () => runOption("option_continue") }
  ]);
  groups3.push([
    { icon: "fa-copy", label: "Copy text", run: () => pressMesButton(mes, ".mes_copy") },
    has(".mds-share-one") && { icon: "fa-share-nodes", label: "Share as a picture", run: () => mes.querySelector(".mds-share-one").click() },
    has(".mes_translate") && { icon: "fa-language", label: "Translate", run: () => pressMesButton(mes, ".mes_translate") },
    has(".mes_narrate") && { icon: "fa-bullhorn", label: "Read aloud", run: () => pressMesButton(mes, ".mes_narrate") },
    has(".sd_message_gen") && { icon: "fa-paintbrush", label: "Generate image", run: () => pressMesButton(mes, ".sd_message_gen") }
  ]);
  groups3.push([
    { icon: "fa-code-branch", label: "Create branch", run: () => pressMesButton(mes, ".mes_create_branch") },
    { icon: "fa-flag-checkered", label: "Save checkpoint", run: () => pressMesButton(mes, ".mes_create_bookmark") },
    hidden ? { icon: "fa-eye", label: "Show to AI", run: () => pressMesButton(mes, ".mes_unhide") } : { icon: "fa-eye-slash", label: "Hide from AI", run: () => pressMesButton(mes, ".mes_hide") },
    !isUser && { icon: "fa-square-poll-horizontal", label: "Prompt and tokens", run: () => openTokens(id) }
  ]);
  groups3.push([
    {
      icon: "fa-trash-can",
      label: "Delete message",
      danger: true,
      // WT deletes a single message from its edit controls, with its own confirmation.
      run: () => {
        if (pressMesButton(mes, ".mes_edit")) setTimeout(() => pressMesButton(mes, ".mes_edit_delete"), 50);
      }
    }
  ]);
  return groups3.map((g) => g.filter(Boolean)).filter((g) => g.length);
}
var open2 = null;
function closeMessageMenu() {
  open2?.remove();
  open2 = null;
  document.querySelectorAll("#chat .mes.wtd-menu-target").forEach((m) => m.classList.remove("wtd-menu-target"));
}
function itemsHtml(groups3) {
  return groups3.map((g) => `<div class="wtd-mm-group">${g.map((a, i) => `
        <div class="wtd-mm-item${a.danger ? " danger" : ""}" role="menuitem" tabindex="0" data-i="${i}">
            <span>${esc2(a.label)}</span><i class="fa-solid ${a.icon}"></i></div>`).join("")}</div>`).join('<div class="wtd-mm-sep"></div>');
}
function wireItems(root, groups3) {
  root.querySelectorAll(".wtd-mm-group").forEach((groupEl, gi) => {
    groupEl.querySelectorAll(".wtd-mm-item").forEach((itemEl) => {
      itemEl.addEventListener("click", (e) => {
        e.stopPropagation();
        const action = groups3[gi][Number(itemEl.dataset.i)];
        closeMessageMenu();
        action.run();
      });
    });
  });
}
function showMenu2(mes, x, y) {
  closeMessageMenu();
  const groups3 = actionsFor(mes);
  mes.classList.add("wtd-menu-target");
  if (isPhone()) {
    const name = mes.querySelector(".name_text")?.textContent?.trim() || "";
    const raw = chat[Number(mes.getAttribute("mesid"))]?.mes ?? mes.querySelector(".mes_text")?.textContent ?? "";
    const preview = String(raw).replace(/¦¦[^¦]*¦¦/g, " ").replace(/\[[^\]\n]*\]/g, " ").replace(/[*_]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
    open2 = $el2(`<div class="wtd-sheet-wrap" role="dialog" aria-label="Message actions">
            <div class="wtd-sheet">
                <div class="wtd-sheet-grip"></div>
                <div class="wtd-sheet-head"><strong>${esc2(name)}</strong><span>${esc2(preview)}</span></div>
                ${itemsHtml(groups3)}
            </div></div>`);
    document.body.append(open2);
    open2.addEventListener("click", (e) => {
      if (e.target === open2) closeMessageMenu();
    });
  } else {
    open2 = $el2(`<div class="wtd-mm" role="menu">${itemsHtml(groups3)}</div>`);
    document.body.append(open2);
    const w = open2.offsetWidth;
    const h = open2.offsetHeight;
    open2.style.left = Math.max(8, Math.min(x, window.innerWidth - w - 8)) + "px";
    open2.style.top = Math.max(8, Math.min(y, window.innerHeight - h - 8)) + "px";
  }
  wireItems(open2, groups3);
  open2.querySelector(".wtd-mm-item")?.focus({ preventScroll: true });
}
function messageFrom(target) {
  const mes = target instanceof Element ? target.closest("#chat .mes[mesid]") : null;
  if (!mes || mes.querySelector(".edit_textarea")) return null;
  return (
    /** @type {HTMLElement} */
    mes
  );
}
function installMessageMenu() {
  const chatEl = document.getElementById("chat");
  if (!chatEl) return;
  chatEl.addEventListener("contextmenu", (e) => {
    const mes = messageFrom(e.target);
    if (!mes) return;
    if (e.target instanceof Element && e.target.closest("a, img, textarea, input")) return;
    if (String(window.getSelection?.() || "").length) return;
    e.preventDefault();
    showMenu2(mes, e.clientX, e.clientY);
  });
  chatEl.addEventListener("click", (e) => {
    const hint = e.target instanceof Element ? e.target.closest(".extraMesButtonsHint") : null;
    if (!hint) return;
    const mes = messageFrom(hint);
    if (!mes) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const r = hint.getBoundingClientRect();
    showMenu2(mes, r.right - 220, r.bottom + 4);
  }, true);
  let timer = null;
  let start2 = null;
  let pressed = false;
  const cancel = () => {
    clearTimeout(timer);
    timer = null;
    start2 = null;
  };
  chatEl.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return cancel();
    const mes = messageFrom(e.target);
    if (!mes || e.target instanceof Element && e.target.closest("a, textarea, input, .mes_button, .swipe_left, .swipe_right")) return;
    const t = e.touches[0];
    start2 = { x: t.clientX, y: t.clientY };
    timer = setTimeout(() => {
      timer = null;
      pressed = true;
      navigator.vibrate?.(10);
      showMenu2(mes, start2?.x ?? 0, start2?.y ?? 0);
    }, LONG_PRESS_MS);
  }, { passive: true });
  chatEl.addEventListener("touchmove", (e) => {
    if (!start2) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - start2.x) > MOVE_TOLERANCE || Math.abs(t.clientY - start2.y) > MOVE_TOLERANCE) cancel();
  }, { passive: true });
  chatEl.addEventListener("touchend", (e) => {
    cancel();
    if (pressed) e.preventDefault();
  }, { passive: false });
  document.addEventListener("click", (e) => {
    if (!pressed) return;
    pressed = false;
    if (open2?.contains(
      /** @type {Node} */
      e.target
    )) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  chatEl.addEventListener("touchstart", () => {
    pressed = false;
  }, { passive: true, capture: true });
  chatEl.addEventListener("touchcancel", cancel, { passive: true });
  document.addEventListener("click", (e) => {
    if (open2 && !open2.contains(
      /** @type {Node} */
      e.target
    )) closeMessageMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (!open2) return;
    if (e.key === "Escape") {
      closeMessageMenu();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const items = [...open2.querySelectorAll(".wtd-mm-item")];
      const i = items.indexOf(
        /** @type {HTMLElement} */
        document.activeElement
      );
      const next = items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length];
      next?.focus();
      e.preventDefault();
    }
    if (e.key === "Enter" && document.activeElement?.classList.contains("wtd-mm-item")) {
      document.activeElement.click();
      e.preventDefault();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || isPhone()) return;
    const area = e.target instanceof HTMLTextAreaElement && e.target.id === "curEditTextarea" ? e.target : null;
    if (!area) return;
    const mes = area.closest(".mes");
    const done2 = mes?.querySelector(".mes_edit_done");
    if (!done2) return;
    e.preventDefault();
    $(done2).trigger("click");
  });
  window.addEventListener("resize", closeMessageMenu);
  document.getElementById("chat")?.addEventListener("scroll", () => {
    if (open2 && !isPhone()) closeMessageMenu();
  }, { passive: true });
}
function tokenParts(p) {
  if (p.this_main_api === "openai") {
    return [
      ["System prompt", p.oaiSystemTokens],
      ["Character card", (p.oaiPromptTokens || 0) + (p.beforeScenarioAnchorTokens || 0) + (p.afterScenarioAnchorTokens || 0)],
      ["Persona", p.userPersonaStringTokens],
      ["Lorebooks", p.worldInfoStringTokens],
      ["Chat history", p.ActualChatHistoryTokens],
      ["Extensions", (p.allAnchorsTokens || 0) + (p.summarizeStringTokens || 0) + (p.chatVectorsStringTokens || 0) + (p.dataBankVectorsStringTokens || 0)],
      ["Bias", p.oaiBiasTokens]
    ];
  }
  return [
    ["Character card", p.storyStringTokens],
    ["Persona", p.userPersonaStringTokens],
    ["Lorebooks", p.worldInfoStringTokens],
    ["Examples", p.examplesStringTokens],
    ["Chat history", p.ActualChatHistoryTokens],
    ["Extensions", p.allAnchorsTokens],
    ["Instructions", p.instructionTokens],
    ["Bias", p.promptBiasTokens]
  ];
}
var PART_COLORS = {
  "System prompt": "#5865f2",
  "Character card": "#eb459e",
  "Persona": "#3ba55c",
  "Lorebooks": "#f0b232",
  "Chat history": "#00a8fc",
  "Extensions": "#9b84ee",
  "Bias": "#e67e22",
  "Examples": "#80848e",
  "Instructions": "#1abc9c"
};
var partColor = (label) => PART_COLORS[label] ?? "#80848e";
async function openTokens(mesId) {
  const message = chat[mesId];
  let body;
  let model = message?.extra?.model || "";
  try {
    const set = itemizedPrompts.findIndex((x) => Number(x.mesId) === Number(mesId));
    if (set === -1) throw new Error("none");
    const p = await itemizedParams(itemizedPrompts, set, mesId);
    model = p.modelUsed || model;
    const parts = tokenParts(p).map(([label, n]) => [label, Math.max(0, Number(n) || 0)]).filter(([, n]) => n > 0);
    const total = parts.reduce((s, [, n]) => s + n, 0);
    const budget = Number(p.thisPrompt_max_context) || 0;
    const bar = parts.map(([label, n]) => `<span style="flex:${n};background:${partColor(label)}"></span>`).join("");
    const rows = parts.map(([label, n]) => `<div class="wtd-tok-row"><i style="background:${partColor(label)}"></i>
            <span>${esc2(label)}</span><b>${fmt(n)}</b><em>${total ? Math.round(n / total * 100) : 0}%</em></div>`).join("");
    const reply = message?.extra?.token_count;
    const secs = message?.gen_started && message?.gen_finished ? ((new Date(message.gen_finished).getTime() - new Date(message.gen_started).getTime()) / 1e3).toFixed(1) : null;
    body = `
            <div class="wtd-tok-total"><b>${fmt(total)}</b> of ${budget ? fmt(budget) : "?"} context tokens used</div>
            <div class="wtd-tok-bar">${bar}</div>
            <div class="wtd-tok-rows">${rows}</div>
            ${reply || secs ? `<div class="wtd-tok-reply">This reply: ${reply ? `<b>${fmt(reply)}</b> tokens` : ""}${reply && secs ? ", " : ""}${secs ? `<b>${secs} s</b>` : ""}</div>` : ""}
            <div class="wtd-tok-note">Preset: ${esc2(p.presetName)}. Tokenizer: ${esc2(p.selectedTokenizer || "")}.</div>`;
  } catch {
    body = '<div class="wtd-tok-empty">No breakdown saved for this reply. WT keeps it for replies generated in this browser, so swipe or regenerate to see one.</div>';
  }
  const modal = $el2(`<div class="wtd-modal-wrap" role="dialog" aria-label="Prompt and tokens">
        <div class="wtd-modal">
            <div class="wtd-modal-head"><div><h2>Prompt and tokens</h2><div class="wtd-modal-sub">${esc2(model || main_api || "")}</div></div>
                <i class="fa-solid fa-xmark wtd-icon-btn" data-close title="Close" role="button" tabindex="0"></i></div>
            <div class="wtd-modal-body">${body}</div>
            <div class="wtd-modal-foot">
                <div class="wtd-btn wtd-btn-ghost" data-raw role="button" tabindex="0">Show full prompt</div>
                ${globalThis.WeylandStudio?.openPromptInspector ? '<div class="wtd-btn wtd-btn-ghost" data-advanced role="button" tabindex="0">Advanced view</div>' : ""}
                <div class="wtd-btn" data-close role="button" tabindex="0">Done</div></div>
        </div></div>`);
  document.body.append(modal);
  const close = () => modal.remove();
  modal.addEventListener("click", (e) => {
    const t = (
      /** @type {HTMLElement} */
      e.target
    );
    if (t === modal || t.closest("[data-close]")) close();
    if (t.closest("[data-advanced]")) {
      close();
      globalThis.WeylandStudio.openPromptInspector(mesId);
    }
    if (t.closest("[data-raw]")) {
      close();
      const mes = document.querySelector(`#chat .mes[mesid="${mesId}"]`);
      if (mes) pressMesButton(
        /** @type {HTMLElement} */
        mes,
        ".mes_prompt"
      );
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  modal.querySelector("[data-close].wtd-btn")?.focus();
}

// discord/discord-settings.js
var $el3 = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return (
    /** @type {HTMLElement} */
    t.content.firstElementChild
  );
};
var isPhone2 = () => window.matchMedia("(max-width: 900px)").matches;
var SECTIONS = [
  { heading: "WeylandTavern" },
  { id: "api", drawer: "#sys-settings-button", icon: "fa-plug", label: "Connection" },
  { id: "ai", drawer: "#ai-config-button", icon: "fa-sliders", label: "AI response" },
  { id: "formatting", drawer: "#advanced-formatting-button", icon: "fa-font", label: "Formatting" },
  { heading: "Story" },
  { id: "lore", drawer: "#WI-SP-button", icon: "fa-book-atlas", label: "Lorebooks" },
  { id: "persona", drawer: "#persona-management-button", icon: "fa-face-smile", label: "Personas" },
  { id: "backgrounds", drawer: "#logo_block", icon: "fa-panorama", label: "Backgrounds" },
  { heading: "App" },
  { id: "user", drawer: "#user-settings-button", icon: "fa-user-gear", label: "User settings" },
  { id: "extensions", drawer: "#extensions-settings-button", icon: "fa-cubes", label: "Extensions and layout" }
];
var BY_ID = Object.fromEntries(SECTIONS.filter((s) => s.id).map((s) => [s.id, s]));
function drawerContent(section) {
  return document.querySelector(`${section.drawer} .drawer-content`);
}
function toggleOf(section) {
  return document.querySelector(`${section.drawer} > .drawer-toggle`);
}
function openSection() {
  return SECTIONS.find((s) => s.id && drawerContent(s)?.classList.contains("openDrawer")) || null;
}
var frame = null;
function render() {
  if (!frame) return;
  const current = openSection();
  frame.querySelectorAll(".wtd-set-item").forEach((el2) => {
    const on = !!current && el2.getAttribute("data-section") === current.id;
    el2.classList.toggle("active", on);
    el2.setAttribute("aria-current", on ? "page" : "false");
  });
  const title = document.querySelector("#wtd-settings-chrome .wtd-set-back span");
  if (title) title.textContent = current?.label || "Settings";
  document.body.classList.toggle("wtd-settings-section", !!current);
}
function show(section) {
  const current = openSection();
  if (current?.id === section.id) {
    render();
    return;
  }
  const toggle = toggleOf(section);
  if (toggle) $(toggle).trigger("click");
  setTimeout(render, 0);
}
function openSettings(id) {
  document.body.classList.remove("wtd-nav-open", "wtd-members-open");
  document.body.classList.add("wtd-settings");
  const section = BY_ID[id] || (!isPhone2() ? openSection() || BY_ID.api : null);
  if (section) show(section);
  else render();
  document.querySelector("#wtd-settings-chrome .wtd-set-close")?.focus({ preventScroll: true });
}
function closeOpenSection() {
  const current = openSection();
  const toggle = current && toggleOf(current);
  if (toggle) $(toggle).trigger("click");
}
function closeSettings() {
  if (!document.body.classList.contains("wtd-settings")) return;
  closeOpenSection();
  document.body.classList.remove("wtd-settings", "wtd-settings-section");
}
function installSettings() {
  frame = $el3(`<div id="wtd-settings-frame" role="dialog" aria-label="Settings">
        <nav class="wtd-set-side" aria-label="Settings sections"><div class="wtd-set-list">
            ${SECTIONS.map((s) => s.heading ? `<div class="wtd-set-heading">${s.heading}</div>` : `<div class="wtd-set-item" data-section="${s.id}" role="button" tabindex="0"><i class="fa-solid ${s.icon}"></i><span>${s.label}</span></div>`).join("")}
        </div></nav>
    </div>`);
  const chrome = $el3(`<div id="wtd-settings-chrome">
        <div class="wtd-set-back" role="button" tabindex="0"><i class="fa-solid fa-arrow-left"></i><span>Settings</span></div>
        <div class="wtd-set-close" role="button" tabindex="0" aria-label="Close settings">
            <span class="wtd-set-x"><i class="fa-solid fa-xmark"></i></span><span class="wtd-set-esc">ESC</span></div>
    </div>`);
  document.body.append(frame, chrome);
  const onClick = (e) => {
    const t = (
      /** @type {HTMLElement} */
      e.target
    );
    const item = t.closest(".wtd-set-item");
    if (item) {
      show(BY_ID[item.getAttribute("data-section")]);
      return;
    }
    if (t.closest(".wtd-set-close")) {
      closeSettings();
      return;
    }
    if (t.closest(".wtd-set-back")) {
      closeOpenSection();
      setTimeout(render, 0);
    }
  };
  const onKey = (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLElement && e.target.matches('[role="button"]')) {
      e.preventDefault();
      e.target.click();
    }
  };
  for (const el2 of [frame, chrome]) {
    el2.addEventListener("click", onClick);
    el2.addEventListener("keydown", onKey);
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !document.body.classList.contains("wtd-settings")) return;
    if (document.querySelector(".popup[open], dialog[open], .wtd-modal-wrap")) return;
    if (document.activeElement instanceof HTMLElement && document.activeElement.closest(".select2-container--open")) return;
    if (isPhone2() && openSection()) {
      closeOpenSection();
      setTimeout(render, 0);
      return;
    }
    closeSettings();
  });
  let closeTimer = null;
  const watch = new MutationObserver(() => {
    const current = openSection();
    clearTimeout(closeTimer);
    if (current && !document.body.classList.contains("wtd-settings")) document.body.classList.add("wtd-settings");
    if (!current && document.body.classList.contains("wtd-settings") && !isPhone2()) {
      closeTimer = setTimeout(() => {
        if (!openSection()) document.body.classList.remove("wtd-settings", "wtd-settings-section");
      }, 450);
    }
    render();
  });
  for (const s of SECTIONS) {
    const el2 = s.id && drawerContent(s);
    if (el2) watch.observe(el2, { attributes: true, attributeFilter: ["class"] });
  }
}

// discord/discord-standalone.js
import { saveSettings } from "/script.js";
import { disableExtension, extension_settings } from "/scripts/extensions.js";
var LAYOUT_KEY = "weylandUiLayout";
var STREAMLINED = "streamlined-ui";
var PANEL_BODY_ID = "wtd-standalone-body";
var streamlinedOn = () => !(extension_settings.disabledExtensions || []).includes(STREAMLINED);
var isOn = () => extension_settings[LAYOUT_KEY] === "discord" && !streamlinedOn();
function pickerOffersDiscord() {
  return !!document.querySelector('[data-layout="discord"]');
}
async function setLayout(on) {
  extension_settings[LAYOUT_KEY] = on ? "discord" : "full";
  if (on && streamlinedOn()) {
    await disableExtension(STREAMLINED);
    return;
  }
  await saveSettings();
  location.reload();
}
function place() {
  const host = document.getElementById("extensions_settings2") || document.getElementById("extensions_settings");
  if (!host) return false;
  if (document.getElementById("wtd-standalone")) return true;
  const panel = document.createElement("div");
  panel.id = "wtd-standalone";
  panel.className = "inline-drawer";
  panel.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Weyland Discorgi Layout</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" id="${PANEL_BODY_ID}">
            <label class="checkbox_label" title="Characters on the left, chats as channels, members on the right">
                <input type="checkbox" id="wtd-standalone-use"><span>Use the Discorgi layout</span>
            </label>
            <small class="wtd-standalone-note">Switching saves your settings and reloads WT.${streamlinedOn() ? " Turning it on also switches off Streamlined UI." : ""}</small>
        </div>`;
  const box2 = (
    /** @type {HTMLInputElement} */
    panel.querySelector("#wtd-standalone-use")
  );
  box2.checked = isOn();
  box2.addEventListener("change", async () => {
    box2.disabled = true;
    try {
      await setLayout(box2.checked);
    } catch (error) {
      console.error("[Discorgi layout] Could not switch layouts", error);
      box2.disabled = false;
      box2.checked = isOn();
      globalThis.toastr?.error("Could not switch layouts. Try again, or use Manage extensions.", "Weyland Discorgi Layout");
    }
  });
  host.append(panel);
  return true;
}
function installStandaloneSwitch() {
  const go = () => {
    if (pickerOffersDiscord()) return true;
    return place();
  };
  setTimeout(() => {
    if (go()) return;
    const observer = new MutationObserver(() => {
      if (go()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }, 1500);
}

// discord/discord.js
var LAYOUT_KEY2 = "weylandUiLayout";
var STREAMLINED2 = "streamlined-ui";
var MEMBERS_KEY = "wtd-members-hidden";
var SCENE_KEY = "wtd-scene-view";
var PLAIN_TEXT_KEY = "weylandDiscordPlainText";
var PHONE_QUERY = "(max-width: 900px)";
function discordLayoutActive() {
  return extension_settings2[LAYOUT_KEY2] === "discord" && Array.isArray(extension_settings2.disabledExtensions) && extension_settings2.disabledExtensions.includes(STREAMLINED2);
}
var state = {
  /** In a group: the member whose profile the right column shows, or null for the member list. */
  profile: null,
  chats: [],
  chatsKey: null,
  loading: false
};
var $el4 = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return (
    /** @type {HTMLElement} */
    t.content.firstElementChild
  );
};
var esc3 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var isPhone3 = () => window.matchMedia(PHONE_QUERY).matches;
function isFav(c) {
  const f = c?.fav ?? c?.data?.extensions?.fav;
  return f === true || f === "true";
}
function activeKey() {
  if (selected_group) return "g:" + selected_group;
  if (this_chid !== void 0 && characters[this_chid]) return "c:" + characters[this_chid].avatar;
  return "home";
}
function currentGroup() {
  return selected_group ? groups2.find((g) => g.id === selected_group) : null;
}
function currentChar() {
  return !selected_group && this_chid !== void 0 ? characters[this_chid] : null;
}
function currentChatFile() {
  const g = currentGroup();
  if (g) return g.chat_id;
  return currentChar()?.chat;
}
function servers() {
  const list = [];
  characters.forEach((c, i) => {
    if (!c) return;
    list.push({
      type: "char",
      id: String(i),
      key: "c:" + c.avatar,
      name: c.name,
      fav: isFav(c),
      img: getThumbnailUrl("avatar", c.avatar),
      last: Number(c.date_last_chat) || 0
    });
  });
  groups2.forEach((g) => {
    list.push({
      type: "group",
      id: g.id,
      key: "g:" + g.id,
      name: g.name,
      fav: isFav(g),
      minis: (g.members || []).slice(0, 4).map((a) => getThumbnailUrl("avatar", a)),
      last: Number(g.date_last_chat) || 0
    });
  });
  const favs = list.filter((s) => s.fav).sort((a, b) => a.name.localeCompare(b.name));
  const rest = list.filter((s) => !s.fav).sort((a, b) => b.last - a.last || a.name.localeCompare(b.name));
  return { favs, rest };
}
function stripJsonl(name) {
  return String(name).replace(/\.jsonl$/i, "");
}
function chatLabel(file, ownerName) {
  let rest = stripJsonl(file);
  if (ownerName && rest.startsWith(ownerName + " - ")) rest = rest.slice(ownerName.length + 3);
  const m = rest.match(/^(\d{4})-(\d{2})-(\d{2})\s?@(\d{2})h\s?(\d{2})m\s?(\d{2})s(?:\s?(\d+)ms)?$/);
  if (!m) return rest;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return d.toLocaleDateString(void 0, { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" });
}
async function loadChats() {
  const key = activeKey();
  const g = currentGroup();
  const c = currentChar();
  let chats = [];
  if (g) {
    chats = [...g.chats || []].reverse().map((f) => ({ file: stripJsonl(f) }));
  } else if (c) {
    try {
      const list = await getPastCharacterChats(this_chid);
      const when = (x) => {
        try {
          return timestampToMoment(x.last_mes).valueOf() || 0;
        } catch {
          return 0;
        }
      };
      chats = list.map((x) => ({ file: stripJsonl(x.file_name), count: x.chat_items, last: when(x) })).sort((a, b) => b.last - a.last || b.file.localeCompare(a.file));
    } catch (error) {
      console.error("[Discorgi layout] Could not list chats", error);
    }
  }
  const open3 = currentChatFile();
  if (open3 && !chats.some((x) => x.file === stripJsonl(open3))) chats.unshift({ file: stripJsonl(open3) });
  if (activeKey() !== key) return;
  state.chats = chats;
  state.chatsKey = key;
}
var DRAWERS = {
  api: "#sys-settings-button",
  ai: "#ai-config-button",
  formatting: "#advanced-formatting-button",
  lore: "#WI-SP-button",
  user: "#user-settings-button",
  backgrounds: "#logo_block",
  extensions: "#extensions-settings-button",
  persona: "#persona-management-button",
  characters: "#rightNavHolder"
};
function toggleDrawer(name) {
  const toggle = document.querySelector(`${DRAWERS[name]} > .drawer-toggle`);
  if (toggle) $(toggle).trigger("click");
  closeMenus();
  document.body.classList.remove("wtd-nav-open", "wtd-members-open");
}
function closeOpenDrawers() {
  document.querySelectorAll("#top-settings-holder .drawer-content.openDrawer:not(.pinnedOpen)").forEach((el2) => {
    const toggle = el2.closest(".drawer")?.querySelector(":scope > .drawer-toggle");
    if (toggle) $(toggle).trigger("click");
  });
}
function runOption2(id) {
  const option2 = $("#options").find("#" + id);
  if (option2.length) option2.first().trigger("click");
}
var ICONS = {
  // A plain chat bubble for Home. Not the Weyland logo, which Weybot already uses.
  home: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-4.3 3.4A1 1 0 0 1 3 20.6V6a2 2 0 0 1 1-2z"/></svg>'
};
function railItem(s, activeK) {
  const on = s.key === activeK;
  const inner = s.type === "group" ? `<span class="wtd-minis wtd-minis-${Math.min(s.minis.length, 4)}">${s.minis.map((m) => `<img src="${esc3(m)}" alt="" loading="lazy">`).join("")}</span>` : `<img src="${esc3(s.img)}" alt="" loading="lazy">`;
  return `<div class="wtd-rail-item${on ? " active" : ""}" data-type="${s.type}" data-id="${esc3(s.id)}" data-tip="${esc3(s.name)}" role="button" tabindex="0" aria-label="${esc3(s.name)}">
        <span class="wtd-pill"></span><span class="wtd-rail-btn">${inner}</span></div>`;
}
function downloaderOpener() {
  const el2 = document.getElementById("weylandOpenDownloader") || document.getElementById("wt-char-menu-btn") || document.getElementById("wt-nav-button");
  return el2 instanceof HTMLElement ? el2 : null;
}
function renderRail() {
  const rail = document.getElementById("wtd-rail");
  if (!rail) return;
  const k = activeKey();
  const { favs, rest } = servers();
  rail.innerHTML = `
        <div class="wtd-rail-item wtd-home${k === "home" ? " active" : ""}" data-type="home" data-tip="Home" role="button" tabindex="0" aria-label="Home">
            <span class="wtd-pill"></span><span class="wtd-rail-btn">${ICONS.home}</span></div>
        <div class="wtd-rail-sep"></div>
        <div class="wtd-rail-list">
            ${favs.map((s) => railItem(s, k)).join("")}
            ${favs.length && rest.length ? '<div class="wtd-rail-sep"></div>' : ""}
            ${rest.map((s) => railItem(s, k)).join("")}
            <div class="wtd-rail-sep"></div>
            <div class="wtd-rail-item wtd-rail-action" data-type="characters" data-tip="All characters" role="button" tabindex="0" aria-label="All characters">
                <span class="wtd-pill"></span><span class="wtd-rail-btn"><i class="fa-solid fa-address-book"></i></span></div>
            ${downloaderOpener() ? `<div class="wtd-rail-item wtd-rail-action wtd-rail-green" data-type="downloader" data-tip="Character Downloader" role="button" tabindex="0" aria-label="Character Downloader">
                <span class="wtd-pill"></span><span class="wtd-rail-btn"><i class="fa-solid fa-plus"></i></span></div>` : `<div class="wtd-rail-item wtd-rail-action wtd-rail-green" data-type="create" data-tip="Create or import a character" role="button" tabindex="0" aria-label="Create or import a character">
                <span class="wtd-pill"></span><span class="wtd-rail-btn"><i class="fa-solid fa-plus"></i></span></div>`}
        </div>`;
}
function renderChannels() {
  const box2 = document.getElementById("wtd-channels");
  if (!box2) return;
  const g = currentGroup();
  const c = currentChar();
  const owner = g?.name ?? c?.name;
  const open3 = stripJsonl(currentChatFile() || "");
  let body;
  if (!owner) {
    const { favs, rest } = servers();
    const recent = [...favs, ...rest].filter((s) => s.last).sort((a, b) => b.last - a.last).slice(0, 12);
    body = `
            <div class="wtd-ch-item wtd-ch-home active" data-act="home"><i class="fa-solid fa-house"></i><span>What's new</span></div>
            <div class="wtd-ch-item" data-act="characters"><i class="fa-solid fa-address-book"></i><span>All characters</span></div>
            <div class="wtd-ch-heading"><span>Recent</span></div>
            ${recent.map((s) => `<div class="wtd-ch-item wtd-ch-dm" data-type="${s.type}" data-id="${esc3(s.id)}">
                ${s.type === "group" ? '<span class="wtd-dm-avatar wtd-dm-group"><i class="fa-solid fa-users"></i></span>' : `<img class="wtd-dm-avatar" src="${esc3(s.img)}" alt="">`}
                <span>${esc3(s.name)}</span></div>`).join("")}`;
  } else {
    body = `
            <div class="wtd-ch-heading"><span>Chats</span><i class="fa-solid fa-plus wtd-ch-new" data-act="new" title="Start a new chat" role="button" tabindex="0"></i></div>
            ${state.chats.map((x) => `<div class="wtd-ch-item${x.file === open3 ? " active" : ""}" data-file="${esc3(x.file)}" title="${esc3(x.file)}">
                <i class="fa-solid fa-hashtag"></i><span>${esc3(chatLabel(x.file, owner))}</span></div>`).join("")}
            <div class="wtd-ch-item wtd-ch-manage" data-act="manage"><i class="fa-solid fa-folder-open"></i><span>Manage chats</span></div>`;
  }
  box2.innerHTML = `
        <div class="wtd-ch-header" ${owner ? 'data-act="card" role="button" tabindex="0" title="Character details"' : ""}>
            <span>${esc3(owner ?? "Home")}</span>${owner ? '<i class="fa-solid fa-chevron-down"></i>' : ""}</div>
        <div class="wtd-ch-list">${body}</div>
        <div class="wtd-user">
            <span class="wtd-user-av"><img class="wtd-user-avatar" src="${esc3(getUserAvatar(user_avatar))}" alt=""></span>
            <div class="wtd-user-names"><div class="wtd-user-name">${esc3(name1)}</div><div class="wtd-user-sub">${esc3(personaTitle() ? `Persona: ${personaTitle()}` : "Persona")}</div></div>
            <i class="fa-solid fa-face-smile wtd-icon-btn" data-act="persona" title="Personas" role="button" tabindex="0"></i>
            <i class="fa-solid fa-gear wtd-icon-btn" data-act="settings" title="Settings" role="button" tabindex="0"></i>
        </div>`;
}
function sceneLocation() {
  for (let i = (chat2?.length || 0) - 1; i >= 0 && i >= chat2.length - 30; i--) {
    const m = chat2[i];
    if (!m || m.is_user || m.is_system) continue;
    const line = String(m.mes || "").split("\n").find((l) => l.trim().startsWith("¦¦"));
    const parts = line?.trim().replace(/^¦¦|¦¦$/g, "").split("~").map((x) => x.trim()) || [];
    if (parts.length >= 3 && parts[2]) return parts[2];
  }
  return "";
}
function renderHeader() {
  const bar = document.getElementById("wtd-topbar");
  if (!bar) return;
  const g = currentGroup();
  const c = currentChar();
  const owner = g?.name ?? c?.name;
  const open3 = currentChatFile();
  const title = owner ? chatLabel(open3 || "", owner) : "Home";
  const sub = owner ? sceneLocation() || owner : "WeylandTavern";
  const box2 = (
    /** @type {HTMLTextAreaElement} */
    document.getElementById("send_textarea")
  );
  if (box2) {
    if (box2.dataset.wtdPlaceholder === void 0) box2.dataset.wtdPlaceholder = box2.placeholder;
    box2.placeholder = owner ? `Message #${title}` : box2.dataset.wtdPlaceholder;
  }
  bar.innerHTML = `
        <i class="fa-solid fa-bars wtd-icon-btn wtd-only-phone" data-act="nav" title="Characters and chats" role="button" tabindex="0"></i>
        <i class="fa-solid ${owner ? "fa-hashtag" : "fa-house"} wtd-top-hash"></i>
        <span class="wtd-top-title">${esc3(title)}</span>
        ${sub ? `<span class="wtd-top-sep"></span><span class="wtd-top-sub">${esc3(sub)}</span>` : ""}
        <span class="wtd-top-spacer"></span>
        ${owner ? `<i class="fa-solid fa-image wtd-icon-btn wtd-scene-toggle" data-act="scene" title="${document.body.classList.contains("wtd-vn") ? "Turn off VN mode" : document.body.classList.contains("wtd-scene") ? "Back to the chat view" : "Scene view: the background and characters around the chat"}" role="button" tabindex="0" aria-pressed="${document.body.classList.contains("wtd-scene") || document.body.classList.contains("wtd-vn")}"></i>` : ""}
        <i class="fa-solid fa-book-atlas wtd-icon-btn" data-act="lore" title="Lorebooks" role="button" tabindex="0"></i>
        <i class="fa-solid ${owner ? "fa-users" : "fa-address-book"} wtd-icon-btn wtd-members-toggle" data-act="members" title="${document.body.classList.contains("wtd-members-hidden") ? "Show" : "Hide"} ${owner ? "member list" : "character list"}" role="button" tabindex="0"></i>`;
}
function memberRow(name, img, sub, extraClass = "", data = "") {
  return `<div class="wtd-member ${extraClass}" ${data}>
        <span class="wtd-member-av"><img src="${esc3(img)}" alt="" loading="lazy"></span>
        <div class="wtd-member-names"><div class="wtd-member-name">${esc3(name)}</div>${sub ? `<div class="wtd-member-sub">${esc3(sub)}</div>` : ""}</div></div>`;
}
var creditOfNotes = null;
import("/scripts/extensions/Weyland-WeyPhone/lib/mien.js").then((m) => {
  creditOfNotes = m.expressionCredit;
  refresh({ reloadChats: false });
}).catch(() => {
});
function artCredit(c) {
  try {
    return creditOfNotes?.(c?.data?.creator_notes || c?.creatorcomment || "") || null;
  } catch {
    return null;
  }
}
function personaTitle() {
  return power_user?.persona_descriptions?.[user_avatar]?.title || "";
}
function artLine(c) {
  const credit = artCredit(c);
  return credit ? `Art by ${credit.artist}` : "";
}
function profileHtml(c, { back: back2 = false } = {}) {
  const credit = artCredit(c);
  const bg = backgroundOnScreen();
  let notes = "";
  const raw = String(c.data?.creator_notes || c.creatorcomment || "").replace(/\{\{char\}\}/gi, c.name);
  try {
    notes = formatCreatorNotes(raw, c.avatar);
  } catch {
    notes = "";
  }
  return `<div class="wtd-profile">
        ${back2 ? '<div class="wtd-prof-back" data-act="profile-back" role="button" tabindex="0"><i class="fa-solid fa-arrow-left"></i><span>Members</span></div>' : ""}
        <div class="wtd-prof-banner"${bg ? ` style="background-image:${esc3(thumbOf(bg))}"` : ""}></div>
        <span class="wtd-prof-av"><img src="${esc3(getThumbnailUrl("avatar", c.avatar))}" alt=""></span>
        <div class="wtd-prof-card">
            <div class="wtd-prof-name">${esc3(c.name)}</div>
            ${credit ? `<div class="wtd-prof-h">Expressions</div>
            <div class="wtd-prof-credit"><i class="fa-solid fa-paintbrush" aria-hidden="true"></i><div>
                <div>Made by <strong>${esc3(credit.artist)}</strong></div>
                ${credit.backgrounds ? `<div>Backgrounds removed by <strong>${esc3(credit.backgrounds)}</strong></div>` : ""}</div></div>` : ""}
            ${notes.trim() ? `<div class="wtd-prof-h">Creator's notes</div><div class="wtd-prof-notes">${notes}</div>` : ""}
            ${back2 ? "" : '<div class="wtd-prof-actions"><span class="wtd-btn wtd-btn-small" data-act="card" role="button" tabindex="0"><i class="fa-solid fa-id-card"></i>Character details</span></div>'}
        </div>
    </div>`;
}
function renderMembers() {
  const box2 = document.getElementById("wtd-members");
  if (!box2) return;
  const g = currentGroup();
  const c = currentChar();
  document.body.classList.toggle("wtd-home", !g && !c);
  if (!g && !c) {
    renderRoster(box2);
    return;
  }
  let rows = "";
  document.body.classList.toggle("wtd-profile-open", !g || !!state.profile);
  if (g && state.profile) {
    const m = characters.find((x) => x.avatar === state.profile);
    if (m) {
      box2.innerHTML = profileHtml(m, { back: true });
      return;
    }
    state.profile = null;
    document.body.classList.remove("wtd-profile-open");
  }
  if (!g) rows += profileHtml(c);
  if (g) {
    const members = (g.members || []).map((a) => characters.find((x) => x.avatar === a)).filter(Boolean);
    const muted = new Set(g.disabled_members || []);
    const on = members.filter((m) => !muted.has(m.avatar));
    const off = members.filter((m) => muted.has(m.avatar));
    rows += `<div class="wtd-mem-heading">Characters, ${on.length}</div>`;
    rows += on.map((m) => memberRow(m.name, getThumbnailUrl("avatar", m.avatar), artLine(m), "", `data-avatar="${esc3(m.avatar)}"`)).join("");
    if (off.length) {
      rows += `<div class="wtd-mem-heading">Muted, ${off.length}</div>`;
      rows += off.map((m) => memberRow(m.name, getThumbnailUrl("avatar", m.avatar), "Muted", "wtd-muted", `data-avatar="${esc3(m.avatar)}"`)).join("");
    }
  } else {
    rows += '<div class="wtd-mem-heading">In this chat</div>';
    rows += memberRow(c.name, getThumbnailUrl("avatar", c.avatar), "", "", `data-avatar="${esc3(c.avatar)}"`);
  }
  if (g) rows += '<div class="wtd-mem-heading">Persona</div>';
  rows += memberRow(name1, getUserAvatar(user_avatar), personaTitle(), "wtd-you");
  box2.innerHTML = `<div class="wtd-mem-list">${rows}</div>`;
}
var roster = { query: "", sort: "recent", filter: "all" };
function renderRoster(box2) {
  const { favs, rest } = servers();
  const all = [...favs, ...rest];
  const q = roster.query.trim().toLowerCase();
  let list = all.filter((s) => (roster.filter === "all" || roster.filter === "favs" && s.fav || roster.filter === "groups" && s.type === "group") && (!q || s.name.toLowerCase().includes(q)));
  list = roster.sort === "az" ? list.sort((a, b) => a.name.localeCompare(b.name)) : list.sort((a, b) => b.last - a.last || a.name.localeCompare(b.name));
  const chip = (id, label) => `<span class="wtd-chip${roster.filter === id ? " on" : ""}" data-filter="${id}" role="button" tabindex="0">${label}</span>`;
  const hadFocus = document.activeElement?.id === "wtd-roster-search";
  box2.innerHTML = `
        <div class="wtd-roster-head">
            <div class="wtd-roster-search"><input id="wtd-roster-search" type="search" placeholder="Search characters" value="${esc3(roster.query)}" autocomplete="off"><i class="fa-solid fa-magnifying-glass"></i></div>
            <div class="wtd-roster-tools">${chip("all", "All")}${chip("favs", "Favorites")}${chip("groups", "Groups")}
                <span class="wtd-roster-sort" data-sort role="button" tabindex="0" title="Change the order">${roster.sort === "az" ? "A to Z" : "Recent"} <i class="fa-solid fa-sort"></i></span></div>
        </div>
        <div class="wtd-mem-heading">Characters, ${list.length}</div>
        <div class="wtd-roster-list">${list.map((s) => `<div class="wtd-member wtd-roster-item" data-type="${s.type}" data-id="${esc3(s.id)}" role="button" tabindex="0">
            ${s.type === "group" ? `<span class="wtd-roster-avatar"><span class="wtd-minis wtd-minis-${Math.min(s.minis.length, 4)}">${s.minis.map((m) => `<img src="${esc3(m)}" alt="" loading="lazy">`).join("")}</span></span>` : `<img src="${esc3(s.img)}" alt="" loading="lazy">`}
            <div class="wtd-member-names"><div class="wtd-member-name">${esc3(s.name)}</div>${s.type === "group" ? '<div class="wtd-member-sub">Group</div>' : ""}</div>
            ${s.fav ? '<i class="fa-solid fa-star wtd-fav" title="Favorite"></i>' : ""}</div>`).join("") || '<div class="wtd-roster-empty">No characters match.</div>'}</div>
        <div class="wtd-roster-foot"><span class="wtd-btn wtd-btn-small" data-act="characters" role="button" tabindex="0"><i class="fa-solid fa-address-book"></i>Advanced View</span></div>`;
  const input = (
    /** @type {HTMLInputElement} */
    box2.querySelector("#wtd-roster-search")
  );
  if (hadFocus && input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}
function renderAll() {
  renderRail();
  renderChannels();
  renderHeader();
  renderMembers();
}
var refreshTimer = null;
function refresh({ reloadChats = true } = {}) {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    renderAll();
    if (reloadChats) {
      await loadChats();
      renderChannels();
      renderHeader();
    }
  }, 60);
}
function closeMenus() {
  document.getElementById("wtd-settings-menu")?.remove();
}
var tip;
function showTip(target) {
  if (isPhone3()) return;
  tip ??= document.body.appendChild($el4('<div id="wtd-tip" role="tooltip"></div>'));
  tip.textContent = target.dataset.tip;
  const r = target.getBoundingClientRect();
  tip.style.top = r.top + r.height / 2 + "px";
  tip.style.left = r.right + 12 + "px";
  tip.classList.add("show");
}
function hideTip() {
  tip?.classList.remove("show");
}
async function pickServer(type, id) {
  hideTip();
  if (type === "home") {
    if (activeKey() !== "home") runOption2("option_close_chat");
    return;
  }
  if (type === "characters") {
    toggleDrawer("characters");
    return;
  }
  if (type === "create") {
    if (!document.querySelector("#right-nav-panel")?.classList.contains("openDrawer")) toggleDrawer("characters");
    setTimeout(() => $("#rm_button_create").trigger("click"), 250);
    return;
  }
  if (type === "downloader") {
    downloaderOpener()?.click();
    return;
  }
  if (type === "group") {
    if (selected_group !== id) await openGroupById(id);
  } else if (selected_group || String(this_chid) !== String(id)) {
    await selectCharacterById(id);
  }
}
async function pickChat(file) {
  if (file === stripJsonl(currentChatFile() || "")) return;
  if (selected_group) await openGroupChat(selected_group, file);
  else await openCharacterChat(file);
}
function onAction(act, target) {
  switch (act) {
    case "nav":
      document.body.classList.toggle("wtd-nav-open");
      document.body.classList.remove("wtd-members-open");
      break;
    case "members":
      if (isPhone3() || window.matchMedia("(max-width: 1200px)").matches) {
        document.body.classList.toggle("wtd-members-open");
        document.body.classList.remove("wtd-nav-open");
      } else {
        const hidden = document.body.classList.toggle("wtd-members-hidden");
        try {
          localStorage.setItem(MEMBERS_KEY, hidden ? "1" : "0");
        } catch {
        }
        renderHeader();
      }
      break;
    case "scene": {
      if (document.body.classList.contains("wtd-vn")) {
        $("#waifuMode").prop("checked", false).trigger("change");
        break;
      }
      const on = document.body.classList.toggle("wtd-scene");
      try {
        localStorage.setItem(SCENE_KEY, on ? "1" : "0");
      } catch {
      }
      renderHeader();
      break;
    }
    case "lore":
      openSettings("lore");
      break;
    case "persona":
      openSettings("persona");
      break;
    case "settings":
      openSettings();
      break;
    case "card":
      toggleDrawer("characters");
      break;
    case "profile-back":
      state.profile = null;
      renderMembers();
      break;
    case "characters":
      toggleDrawer("characters");
      break;
    case "home":
      break;
    case "new":
      runOption2("option_start_new_chat");
      document.body.classList.remove("wtd-nav-open");
      break;
    case "manage":
      runOption2("option_select_chat");
      document.body.classList.remove("wtd-nav-open");
      break;
  }
}
var TABLET_QUERY = "(max-width: 1200px)";
function swipeExcluded(target) {
  if (!(target instanceof Element)) return true;
  if (target.closest('input, textarea, select, [contenteditable="true"], .wtd-sheet, dialog, .popup, #qr--bar')) return true;
  if (target.closest("#chat .mes.last_mes")) return true;
  for (let el2 = target; el2 && el2 !== document.body; el2 = el2.parentElement) {
    if (el2.scrollWidth > el2.clientWidth + 2) {
      const ox = getComputedStyle(el2).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
  }
  return false;
}
function installSwipes() {
  let g = null;
  const panelOf = (which) => document.getElementById(which === "nav" ? "wtd-nav" : "wtd-members");
  const isOpen = (which) => document.body.classList.contains(which === "nav" ? "wtd-nav-open" : "wtd-members-open");
  const setOpen = (which, on) => {
    document.body.classList.toggle(which === "nav" ? "wtd-nav-open" : "wtd-members-open", on);
    if (on) document.body.classList.remove(which === "nav" ? "wtd-members-open" : "wtd-nav-open");
  };
  const reset = (panel) => {
    if (panel) {
      panel.style.transition = "";
      panel.style.transform = "";
    }
  };
  document.addEventListener("touchstart", (e) => {
    g = null;
    if (e.touches.length !== 1 || !window.matchMedia(TABLET_QUERY).matches) return;
    if (document.body.classList.contains("wtd-settings")) return;
    if (document.querySelector("#top-settings-holder .drawer-content.openDrawer:not(.pinnedOpen), dialog[open], .wtd-sheet")) return;
    const open3 = isOpen("nav") ? "nav" : isOpen("members") ? "members" : null;
    if (!open3 && swipeExcluded(e.target)) return;
    const t = e.touches[0];
    g = { x0: t.clientX, y0: t.clientY, t0: performance.now(), dx: 0, open: open3, which: null, panel: null, width: 0, locked: false };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!g) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x0;
    const dy = t.clientY - g.y0;
    if (!g.locked) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        g = null;
        return;
      }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (g.open === "nav" && dx < 0) g.which = "nav";
      else if (g.open === "members" && dx > 0) g.which = "members";
      else if (!g.open && dx > 0 && isPhone3()) g.which = "nav";
      else if (!g.open && dx < 0) g.which = "members";
      if (!g.which) {
        g = null;
        return;
      }
      g.panel = panelOf(g.which);
      if (!g.panel) {
        g = null;
        return;
      }
      g.width = g.panel.getBoundingClientRect().width || 1;
      g.panel.style.transition = "none";
      g.locked = true;
    }
    e.preventDefault();
    g.dx = dx;
    const w = g.width;
    let off;
    if (g.which === "nav") off = g.open ? Math.min(0, dx) : Math.min(0, -w + dx);
    else off = g.open ? Math.max(0, dx) : Math.max(0, w + dx);
    off = Math.max(-w, Math.min(w, off));
    g.panel.style.transform = `translateX(${off}px)`;
  }, { passive: false });
  const end = () => {
    if (!g?.locked) {
      g = null;
      return;
    }
    const { which, panel, width, open: open3 } = g;
    const dist = Math.abs(g.dx);
    const speed = dist / Math.max(1, performance.now() - g.t0);
    const commit = dist > width * 0.33 || speed > 0.5;
    reset(panel);
    setOpen(which, commit ? !open3 : !!open3);
    g = null;
  };
  document.addEventListener("touchend", end, { passive: true });
  document.addEventListener("touchcancel", end, { passive: true });
}
function wireEvents(app) {
  app.addEventListener("click", async (e) => {
    const t = (
      /** @type {HTMLElement} */
      e.target
    );
    const act = t.closest("[data-act]");
    if (act) {
      e.stopPropagation();
      onAction(act.dataset.act, act);
      return;
    }
    const server = t.closest(".wtd-rail-item, .wtd-ch-dm");
    if (server) {
      document.body.classList.remove("wtd-members-open");
      await pickServer(server.dataset.type, server.dataset.id);
      return;
    }
    const chan = t.closest(".wtd-ch-item[data-file]");
    if (chan) {
      document.body.classList.remove("wtd-nav-open");
      await pickChat(chan.dataset.file);
      return;
    }
    const filter = t.closest("[data-filter]");
    if (filter) {
      roster.filter = filter.getAttribute("data-filter");
      renderMembers();
      return;
    }
    if (t.closest("[data-sort]")) {
      roster.sort = roster.sort === "az" ? "recent" : "az";
      renderMembers();
      return;
    }
    const pick = t.closest(".wtd-roster-item");
    if (pick) {
      document.body.classList.remove("wtd-members-open");
      await pickServer(pick.getAttribute("data-type"), pick.getAttribute("data-id"));
      return;
    }
    const member = t.closest(".wtd-member[data-avatar]");
    if (member) {
      if (currentGroup()) {
        state.profile = member.getAttribute("data-avatar");
        renderMembers();
      } else toggleDrawer("characters");
    }
  });
  app.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLElement && e.target.matches('[role="button"]')) {
      e.preventDefault();
      e.target.click();
    }
  });
  app.addEventListener("input", (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.id === "wtd-roster-search") {
      roster.query = t.value;
      renderMembers();
    }
  });
  app.addEventListener("mouseover", (e) => {
    const item = (
      /** @type {HTMLElement} */
      e.target.closest?.(".wtd-rail-item")
    );
    if (item) showTip(item);
    else hideTip();
  });
  app.addEventListener("mouseleave", hideTip);
  document.getElementById("wtd-rail")?.addEventListener("scroll", hideTip, { passive: true });
  document.getElementById("wtd-scrim")?.addEventListener("click", () => {
    document.body.classList.remove("wtd-nav-open", "wtd-members-open");
    closeOpenDrawers();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (document.querySelector(".popup[open], dialog[open]")) return;
    closeMenus();
    document.body.classList.remove("wtd-nav-open", "wtd-members-open");
  });
  document.addEventListener("click", (e) => {
    const menu = document.getElementById("wtd-settings-menu");
    if (menu && !menu.contains(
      /** @type {Node} */
      e.target
    )) closeMenus();
  });
  const events = [
    event_types.CHAT_CHANGED,
    event_types.CHAT_CREATED,
    event_types.CHAT_DELETED,
    event_types.GROUP_CHAT_CREATED,
    event_types.GROUP_CHAT_DELETED,
    event_types.GROUP_UPDATED,
    event_types.CHARACTER_EDITED,
    event_types.CHARACTER_DELETED,
    event_types.CHARACTER_RENAMED,
    event_types.APP_READY
  ].filter(Boolean);
  for (const ev of events) eventSource.on(ev, () => refresh());
  eventSource.on(event_types.CHAT_CHANGED, () => {
    state.profile = null;
  });
  eventSource.on(event_types.CHAT_CHANGED, closeMessageMenu);
  eventSource.on(event_types.CHAT_CHANGED, closeComposerMenu);
  eventSource.on(event_types.SETTINGS_UPDATED, () => refresh({ reloadChats: false }));
  for (const ev of [event_types.CHARACTER_MESSAGE_RENDERED, event_types.MESSAGE_SWIPED, event_types.MESSAGE_EDITED].filter(Boolean)) eventSource.on(ev, () => renderHeader());
  if (event_types.PERSONA_CHANGED) eventSource.on(event_types.PERSONA_CHANGED, () => refresh({ reloadChats: false }));
}
var BG_KEY = "wtd-chat-backgrounds";
var BG_LIMIT = 300;
var bgCache = null;
var autoBackground;
function readBgCache() {
  if (bgCache) return bgCache;
  try {
    bgCache = JSON.parse(localStorage.getItem(BG_KEY) || "{}") || {};
  } catch {
    bgCache = {};
  }
  return bgCache;
}
function chatKey(owner, file) {
  return owner + "|" + stripJsonl(file);
}
function backgroundOnScreen() {
  for (const id of ["bg_custom", "bg1"]) {
    const v = document.getElementById(id)?.style.backgroundImage;
    if (v && v !== "none" && !v.includes("data:image")) return v;
  }
  return null;
}
var bgTimer = null;
function rememberBackground() {
  clearTimeout(bgTimer);
  bgTimer = setTimeout(() => {
    const owner = selected_group || currentChar()?.avatar;
    const file = currentChatFile();
    const url = backgroundOnScreen();
    if (!owner || !file || !url) return;
    const cache = readBgCache();
    const key = chatKey(owner, file);
    if (cache[key] === url) return;
    delete cache[key];
    cache[key] = url;
    const keys = Object.keys(cache);
    for (const k of keys.slice(0, Math.max(0, keys.length - BG_LIMIT))) delete cache[k];
    try {
      localStorage.setItem(BG_KEY, JSON.stringify(cache));
    } catch {
    }
  }, 800);
}
function thumbOf(cssUrl) {
  const m = String(cssUrl).match(/url\(["']?backgrounds\/([^"')]+)["']?\)/);
  return m ? `url("${getThumbnailUrl("bg", decodeURIComponent(m[1]))}")` : cssUrl;
}
async function guessBackground(text, charName) {
  if (autoBackground === void 0) {
    try {
      autoBackground = await import("/scripts/extensions/quick-reply-ext/src/autoBackground.js");
    } catch {
      autoBackground = null;
    }
  }
  if (!autoBackground?.pickBackgroundForReply || !text) return null;
  try {
    const { pick } = autoBackground.pickBackgroundForReply(text, { userName: name1, card: charName });
    return pick?.file ? `url("${getThumbnailUrl("bg", pick.file)}")` : null;
  } catch {
    return null;
  }
}
function previewText(text) {
  return String(text ?? "").replace(/¦¦[^¦]*¦¦/g, " ").replace(/^\s*(?:\[[^\]\n]*\]\s*){1,3}$/gm, " ").replace(/\[(?:P|I)\d{3}\]/g, " ").replace(/__([^_]+):__/g, "$1:").replace(/[*_]/g, "").replace(/\s+/g, " ").trim();
}
async function decorateRecentChats() {
  const cards = document.querySelectorAll("#chat .recentChatList .recentChat:not([data-wtd])");
  const cache = readBgCache();
  for (const card of cards) {
    if (!(card instanceof HTMLElement)) continue;
    card.dataset.wtd = "1";
    const groupId = card.dataset.group;
    const owner = groupId || card.dataset.avatar;
    const msg = card.querySelector(".chatMessage");
    const raw = msg?.getAttribute("title") || msg?.textContent || "";
    if (msg) msg.textContent = previewText(raw) || raw;
    const group = groupId ? groups2.find((g) => g.id === groupId) : null;
    const avatar = card.querySelector(".avatar");
    if (group && avatar) {
      const minis = (group.members || []).slice(0, 4).map((a) => getThumbnailUrl("avatar", a));
      avatar.classList.remove("avatar_collage", "collage_2", "collage_3", "collage_4");
      avatar.innerHTML = `<span class="wtd-minis wtd-minis-${Math.min(minis.length, 4)}">${minis.map((m) => `<img src="${esc3(m)}" alt="" loading="lazy">`).join("")}</span>`;
    }
    const remembered = owner && card.dataset.file ? cache[chatKey(owner, card.dataset.file)] : null;
    const charName = group ? group.name : characters.find((c) => c.avatar === card.dataset.avatar)?.name;
    const url = remembered ? thumbOf(remembered) : await guessBackground(raw, charName);
    if (url) {
      card.style.setProperty("--wtd-card-bg", url);
      card.classList.add("wtd-has-bg");
    }
  }
}
var GUIDE_SUBS = {
  character: "Who is who on campus",
  dorm: "Floors and rooms",
  world: "The world so far",
  timeline: "What happened when",
  help: "Slash commands and tricks",
  version: "What is in this build",
  weybooru: "Browse Weybooru",
  patreon: "Support Weyland",
  discord: "Join the community"
};
function guideKey(btn) {
  const type = btn.getAttribute("data-info-type");
  if (type) return type;
  const href = btn.getAttribute("href") || "";
  return ["weybooru", "patreon", "discord"].find((k) => href.includes(k)) || "";
}
function newestRecent(panel) {
  return panel.querySelector(".welcomeRecent .recentChat");
}
function heroBackground(panel) {
  const cache = readBgCache();
  for (const card of panel.querySelectorAll(".welcomeRecent .recentChat")) {
    if (!(card instanceof HTMLElement)) continue;
    const owner = card.dataset.group || card.dataset.avatar;
    const remembered = owner && card.dataset.file ? cache[chatKey(owner, card.dataset.file)] : null;
    if (remembered) return remembered;
    const thumb = card.style.getPropertyValue("--wtd-card-bg").match(/[?&]file=([^&"')]+)/);
    if (thumb) return `url("backgrounds/${encodeURIComponent(decodeURIComponent(thumb[1]))}")`;
  }
  return 'url("img/postcard-front.webp")';
}
function renderHomeHero(panel) {
  const top = newestRecent(panel);
  const name = top?.querySelector(".characterName")?.textContent?.trim() || "";
  const bg = heroBackground(panel);
  const hasDownloader = !!panel.querySelector("#welcomeOpenDownloader");
  const key = `${name}|${bg}|${hasDownloader}`;
  let hero = panel.querySelector(":scope > .wtd-hero");
  if (hero && hero.dataset.key === key) return;
  hero?.remove();
  hero = $el4(`<section class="wtd-hero">
        <div class="wtd-hero-bg" style="background-image:${esc3(bg)}"></div>
        <div class="wtd-hero-body">
            <h1>Welcome back to Weyland</h1>
            <p>Pick up a recent chat, or meet someone new from the roster.</p>
            <div class="wtd-hero-actions">
                ${name ? `<button type="button" class="wtd-btn" data-act="hero-continue">Continue with ${esc3(name)}</button>` : ""}
                ${hasDownloader ? '<button type="button" class="wtd-btn wtd-btn-grey" data-act="hero-downloader">Open Character Downloader</button>' : ""}
            </div>
        </div></section>`);
  hero.dataset.key = key;
  hero.addEventListener("click", (e) => {
    const act = e.target instanceof Element ? e.target.closest("[data-act]")?.getAttribute("data-act") : null;
    if (act === "hero-continue") newestRecent(panel)?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    if (act === "hero-downloader") panel.querySelector("#welcomeOpenDownloader")?.click();
  });
  panel.prepend(hero);
}
function decorateHomePanel() {
  const panel = document.querySelector("#chat .welcomePanel");
  if (!(panel instanceof HTMLElement)) return;
  renderHomeHero(panel);
  for (const [id, title] of [["paw-patrol-login", "Paw Patrol key"], ["hm-tracker", "Message cooldown tracker"]]) {
    const box2 = panel.querySelector(`#${id}`);
    if (box2 && !box2.querySelector(":scope > .wtd-card-h")) box2.prepend($el4(`<h2 class="wtd-card-h">${title}</h2>`));
  }
  for (const btn of panel.querySelectorAll(".welcomeInfoButtons .info_button:not([data-wtd])")) {
    if (!(btn instanceof HTMLElement)) continue;
    btn.dataset.wtd = "1";
    const icon2 = btn.querySelector("i");
    const label = btn.textContent.trim();
    const sub = GUIDE_SUBS[guideKey(btn)] || "";
    btn.textContent = "";
    const ic = $el4('<span class="wtd-tile-ic"></span>');
    if (icon2) ic.append(icon2);
    btn.append(ic, $el4(`<span class="wtd-tile-txt"><span class="wtd-tile-t">${esc3(label)}</span>${sub ? `<span class="wtd-tile-s">${esc3(sub)}</span>` : ""}</span>`));
  }
}
function watchHome() {
  let pending = false;
  const run = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(async () => {
      pending = false;
      await decorateRecentChats();
      decorateHomePanel();
    });
  };
  const chat3 = document.getElementById("chat");
  if (chat3) new MutationObserver(run).observe(chat3, { childList: true, subtree: true });
  run();
  for (const id of ["bg1", "bg_custom"]) {
    const el2 = document.getElementById(id);
    if (el2) new MutationObserver(rememberBackground).observe(el2, { attributes: true, attributeFilter: ["style"] });
  }
  eventSource.on(event_types.CHAT_CHANGED, rememberBackground);
}
function watchVnMode() {
  const sync = () => {
    const on = document.body.classList.contains("waifuMode");
    if (on === document.body.classList.contains("wtd-vn")) return;
    document.body.classList.toggle("wtd-vn", on);
    renderHeader();
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  sync();
}
function renderIntro() {
  const box2 = document.getElementById("chat");
  if (!box2) return;
  const first = box2.querySelector('.mes[mesid="0"]');
  const old = document.getElementById("wtd-intro");
  const g = currentGroup();
  const c = currentChar();
  const owner = g?.name ?? c?.name;
  if (!first || !owner) {
    old?.remove();
    return;
  }
  const title = chatLabel(currentChatFile() || "", owner);
  const key = `${owner}|${title}`;
  if (old && old.dataset.key === key && old.nextElementSibling === first) return;
  old?.remove();
  const pic = g ? `<span class="wtd-intro-av wtd-minis wtd-minis-${Math.min((g.members || []).length, 4)}">${(g.members || []).slice(0, 4).map((a) => `<img src="${esc3(getThumbnailUrl("avatar", a))}" alt="">`).join("")}</span>` : `<span class="wtd-intro-av"><img src="${esc3(getThumbnailUrl("avatar", c.avatar))}" alt=""></span>`;
  const el2 = $el4(`<div id="wtd-intro">${pic}
        <div class="wtd-intro-title">Welcome to #${esc3(title)}</div>
        <div class="wtd-intro-sub">The start of this chat with ${esc3(owner)}.</div></div>`);
  el2.dataset.key = key;
  first.before(el2);
}
function watchIntro() {
  const box2 = document.getElementById("chat");
  if (!box2) return;
  let t = null;
  new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(renderIntro, 50);
  }).observe(box2, { childList: true });
}
function applyTextColors() {
  document.body.classList.toggle("wtd-plain-text", extension_settings2[PLAIN_TEXT_KEY] === true);
}
function placeTextColorsToggle() {
  const panel = document.getElementById(PANEL_BODY_ID);
  const picker = panel || !document.querySelector('[data-layout="discord"]') ? null : document.getElementById("weyland_ui_switch");
  if (!panel && !picker?.parentElement) return false;
  if (document.getElementById("wtd-text-colors")) return true;
  const row = $el4(`<label id="wtd-text-colors" class="checkbox_label" title="Off: every kind of text in the plain Discorgi colors">
        <input type="checkbox"><span>Colored quotes, thoughts and underlined text</span></label>`);
  const box2 = (
    /** @type {HTMLInputElement} */
    row.querySelector("input")
  );
  box2.checked = extension_settings2[PLAIN_TEXT_KEY] !== true;
  box2.addEventListener("change", () => {
    extension_settings2[PLAIN_TEXT_KEY] = !box2.checked;
    applyTextColors();
    saveSettingsDebounced();
  });
  if (panel) panel.append(row);
  else picker.after(row);
  return true;
}
function watchTextColorsToggle() {
  applyTextColors();
  if (placeTextColorsToggle()) return;
  const observer = new MutationObserver(() => {
    if (placeTextColorsToggle()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}
function mount() {
  if (document.getElementById("wtd-app")) return;
  const app = $el4(`<div id="wtd-app">
        <div id="wtd-nav"><nav id="wtd-rail" aria-label="Characters"></nav><aside id="wtd-channels" aria-label="Chats"></aside></div>
        <header id="wtd-topbar"></header>
        <aside id="wtd-members" aria-label="Members"></aside>
    </div>`);
  document.body.append(app, $el4('<div id="wtd-scrim"></div>'));
  try {
    if (localStorage.getItem(MEMBERS_KEY) === "1") document.body.classList.add("wtd-members-hidden");
    if (localStorage.getItem(SCENE_KEY) === "1") document.body.classList.add("wtd-scene");
  } catch {
  }
  wireEvents(app);
  installSwipes();
  watchVnMode();
  watchIntro();
  watchHome();
  watchTextColorsToggle();
  installMessageMenu();
  installComposerMenu();
  installSettings();
  renderAll();
  refresh();
}
function startDiscordLayout() {
  installStandaloneSwitch();
  if (!discordLayoutActive()) return;
  document.body.classList.add("wtd");
  mount();
  console.log("[Discorgi layout] Active");
}

// discord/pack.js
import { extension_settings as extension_settings3 } from "/scripts/extensions.js";
import { saveSettingsDebounced as saveSettingsDebounced2 } from "/script.js";
import { power_user as power_user2 } from "/scripts/power-user.js";

// host.js
var running = /* @__PURE__ */ new Map();
var settings = () => ({});
var asset = (name) => name;
var studio = { render() {
}, say() {
}, ask() {
} };
function connect(host) {
  ({ running, settings, asset } = host);
  if (host.studio) studio = host.studio;
}
var isOurs = (power_user6) => Object.values(settings().packs).some((pack) => Object.values(pack.themes || {}).includes(power_user6.theme));

// discord/palette.js
var CLASSIC_KEY = "weylandDiscordClassic";
var canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 });
var pen = canvas.getContext("2d", { willReadFrequently: true });
function parse(css) {
  if (!css || !CSS.supports("color", css)) return null;
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = css;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}
var mix = (a, b, share) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * share);
var light = (c) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
var contrast = (a, b) => {
  const x = light(a), y = light(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
function until(color, toward, on, least) {
  let c = color;
  for (let i = 0; i < 20 && contrast(c, on) < least; i++) c = mix(c, toward, 0.12);
  return c;
}
function paletteFrom(read) {
  const black = [0, 0, 0], white = [255, 255, 255];
  const text = (parse(read("BodyColor")) || [220, 220, 210]).slice(0, 3);
  const tint = parse(read("BlurTintColor")) || [23, 23, 23, 1];
  const dark = tint[3] > 0.3 ? light(tint) < light(text) : light(text) > 0.35, far = dark ? black : white, near = dark ? white : black;
  let chat3 = mix(dark ? [18, 18, 20] : [250, 250, 250], tint, tint[3]);
  chat3 = until(chat3, far, near, 11);
  const ink = until(text, near, chat3, 7), down = (n) => mix(chat3, black, n), up = (n) => mix(chat3, ink, n);
  const side = down(dark ? 0.22 : 0.04), pick = (name, fall) => {
    const c = parse(read(name));
    return c && c[3] > 0.3 ? c.slice(0, 3) : fall;
  };
  const quote = until(pick("QuoteColor", ink), ink, chat3, 4.5), em = until(pick("EmColor", ink), ink, chat3, 4.5);
  return {
    "--wtd-rail": down(dark ? 0.42 : 0.09),
    "--wtd-side": side,
    "--wtd-chat": chat3,
    "--wtd-user": down(dark ? 0.34 : 0.07),
    "--wtd-hover": up(0.07),
    "--wtd-active": up(0.14),
    "--wtd-line": up(0.15),
    "--wtd-input": up(0.08),
    "--wtd-text": ink,
    "--wtd-soft": until(mix(ink, chat3, 0.18), ink, chat3, 5.5),
    "--wtd-muted": until(mix(ink, chat3, 0.36), ink, side, 4.8),
    "--wtd-head": mix(ink, near, 0.4),
    "--wtd-accent": until(pick("QuoteColor", [88, 101, 242]), black, white, 4.5),
    "--wtd-pop": dark ? down(0.5) : chat3,
    "--wtd-edge": up(0.1),
    "--wtd-btn": up(0.2),
    "--wtd-btn-hover": up(0.28),
    "--wtd-btn-text": near,
    "--wtd-link": until([0, 168, 252], ink, chat3, 4.5),
    "--wtd-quote": quote,
    "--wtd-em": em,
    "--wtd-under": until(pick("UnderlineColor", ink), ink, chat3, 4.5),
    "--SmartThemeQuoteColor": quote,
    "--SmartThemeEmColor": em,
    "--SmartThemeUnderlineColor": until(pick("UnderlineColor", ink), ink, chat3, 4.5)
  };
}
var CLASSIC = `--wtd-rail: #1e1f22; --wtd-side: #2b2d31; --wtd-chat: #313338; --wtd-user: #232428; --wtd-hover: #35373c; --wtd-active: #404249; --wtd-line: #3f4147; --wtd-input: #383a40; --wtd-text: #dbdee1; --wtd-soft: #b5bac1; --wtd-muted: #949ba4; --wtd-head: #f2f3f5; --wtd-accent: #5865f2; --wtd-green: #23a559; --wtd-pop: #111214; --wtd-edge: #26272b; --wtd-btn: #4e5058; --wtd-btn-hover: #6d6f78; --wtd-btn-text: #ffffff; --wtd-link: #00a8fc; --wtd-quote: #ffd866; --wtd-em: #aeadad; --wtd-under: #ab9df2; --SmartThemeQuoteColor: #ffd866; --SmartThemeEmColor: #aeadad; --SmartThemeUnderlineColor: #ab9df2; --wt-header-font: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif; font-family: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;`;
var style = document.createElement("style");
style.id = "wtd-palette";
var classic = () => false;
function applyPalette() {
  if (classic()) {
    style.textContent = `html body.wtd.wtd.wtd { ${CLASSIC} }`;
    return;
  }
  const at = getComputedStyle(document.documentElement);
  const colors = paletteFrom((name) => at.getPropertyValue(`--SmartTheme${name}`).trim());
  const text = `body.wtd { ${Object.entries(colors).map(([k, c]) => `${k}: rgb(${c.map(Math.round).join(" ")});`).join(" ")} --wt-header-font: var(--mainFontFamily); font-family: var(--mainFontFamily); }`;
  if (style.textContent !== text) style.textContent = text;
}
function watchPalette(isClassic) {
  classic = isClassic;
  document.head.append(style);
  new MutationObserver(applyPalette).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  applyPalette();
}

// discord/pack.js
var ownColors = () => /^Discor(?:gi|d)( Full| Lite)?( Light)?$/.test(power_user2.theme);
async function startLayout() {
  if (discordLayoutActive()) {
    const sheet = Object.assign(document.createElement("link"), { rel: "stylesheet", href: asset("discord.css") });
    const loaded2 = new Promise((done2) => {
      sheet.onload = done2;
      sheet.onerror = done2;
    });
    sheet.dataset.weytheme = "layout";
    document.head.append(sheet);
    await loaded2;
    watchPalette(() => extension_settings3[CLASSIC_KEY] === true && !ownColors());
  }
  startDiscordLayout();
}
var hooks = {
  options() {
    if (!discordLayoutActive()) return null;
    return {
      title: "Discorgi layout",
      items: [
        ...ownColors() ? [] : [{ key: "theme", type: "switch", label: "Use my theme's colors", note: "Off keeps Discorgi's own grays", value: extension_settings3[CLASSIC_KEY] !== true }],
        { key: "colors", type: "switch", label: "Colored quotes, thoughts and underlined text", value: extension_settings3[PLAIN_TEXT_KEY] !== true }
      ]
    };
  },
  setOption(key, value) {
    if (key === "theme") {
      extension_settings3[CLASSIC_KEY] = !value;
      applyPalette();
      saveSettingsDebounced2();
    }
    if (key !== "colors") return;
    extension_settings3[PLAIN_TEXT_KEY] = !value;
    applyTextColors();
    saveSettingsDebounced2();
    const twin = (
      /** @type {HTMLInputElement|null} */
      document.querySelector("#wtd-text-colors input")
    );
    if (twin) twin.checked = value;
  }
};

// room.js
import { saveSettings as saveSettings2 } from "/script.js";
import { power_user as power_user4 } from "/scripts/power-user.js";

// vn.js
import { saveSettingsDebounced as saveSettingsDebounced3 } from "/script.js";
import { power_user as power_user3 } from "/scripts/power-user.js";
var box = () => (
  /** @type {HTMLInputElement|null} */
  document.getElementById("waifuMode")
);
function view() {
  for (const [id, pack] of running) {
    try {
      const item = [pack.hooks?.options?.()].flat().flatMap((g) => g?.items || []).find((i) => i.key === "vn");
      if (item) return [id, pack, !!item.value];
    } catch {
    }
  }
  return null;
}
var sceneView = () => settings().view === true;
var following = "";
function follow() {
  const now = view();
  if (!now) {
    following = "";
    return;
  }
  const [id, pack, open3] = now;
  if (id !== following && typeof settings().view === "boolean") {
    following = id;
    if (open3 !== sceneView()) pack.hooks.setOption?.("vn", sceneView());
  } else {
    following = id;
    if (open3 !== settings().view) {
      settings().view = open3;
      saveSettingsDebounced3();
    }
  }
}
function setSceneView(on) {
  settings().view = on;
  saveSettingsDebounced3();
  following = "";
  follow();
}
function watchViews() {
  let last = "";
  const look2 = () => {
    const now = `${power_user3.theme} ${[...document.body.classList].filter((c) => c.endsWith("-vn") && c !== "mds-vn").join(" ")}`;
    if (now === last) return;
    last = now;
    follow();
  };
  new MutationObserver(look2).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  globalThis.jQuery("#themes").on("change", () => setTimeout(look2));
  look2();
}
var mark = () => {
  const now = view();
  document.body.classList.toggle("mds-vn", !!power_user3.waifuMode && !!now && now[0] !== "fourteen-online");
};
function themeChanged() {
  const want = settings().vn;
  if (isOurs(power_user3) && typeof want === "boolean" && box() && power_user3.waifuMode !== want) {
    box().checked = want;
    globalThis.jQuery("#waifuMode").trigger("change", ["studio"]);
  }
  mark();
}
function followVnMode() {
  const $2 = globalThis.jQuery;
  watchViews();
  $2("#waifuMode").on("change", (_, from) => {
    if (from !== "studio") {
      if (isOurs(power_user3)) {
        settings().vn = !!power_user3.waifuMode;
        saveSettingsDebounced3();
      }
      setSceneView(!!power_user3.waifuMode);
    }
    mark();
  });
  $2("#themes").on("change", () => setTimeout(themeChanged));
  mark();
}

// room.js
var DEFAULT_THEME = "Weyland";
var hidesBehind = () => /\.\w+-vn\b/.test(power_user4.custom_css || "");
var isLight = () => {
  const [r, g, b] = (String(power_user4.blur_tint_color || "").match(/[\d.]+/g) || [0, 0, 0]).map(Number);
  return r * 0.3 + g * 0.59 + b * 0.11 >= 128;
};
var isDressed = () => power_user4.theme !== DEFAULT_THEME && isOurs(power_user4);
var bigArt = () => String(power_user4.custom_css || "").match(/\.mes\.(wf|af|df|fr|ca|el|pa|ps|so)-now\b/)?.[1];
var room = () => {
  document.body.classList.toggle("mds-room", settings().room !== false);
  document.body.classList.toggle("mds-behind", settings().behind !== false && hidesBehind());
  document.body.toggleAttribute("data-mds-column", !!bigArt());
  document.body.dataset.mdsSmall = settings().small === true && bigArt() || "";
  document.body.classList.toggle("mds-light", isLight());
  document.body.classList.toggle("mds-dressed", isDressed());
  document.body.classList.toggle("mds-aesthetica-light", /^Aesthetica( Full)? Light$/.test(power_user4.theme));
};
function watchLook() {
  let last = null;
  new MutationObserver(() => {
    if (power_user4.custom_css !== last) {
      last = power_user4.custom_css;
      room();
    }
  }).observe(document.head, { childList: true, subtree: true });
}
var sharedHooks = {
  options: () => ({ title: "For every theme", items: [
    { key: "vn", type: "switch", label: "VN view on phones", note: "The scene on top, the chat below it. In themes that have a handle or button for it, that does the same", value: sceneView() },
    { key: "behind", type: "switch", label: "Expressions behind the chat", note: "On phones, characters stand behind the text in the full screen chat", value: settings().behind !== false },
    { key: "room", type: "switch", label: "Make room for two", note: "On wide screens the chat gets narrower while a second character is there", value: settings().room !== false },
    { key: "small", type: "switch", label: "Smaller character pictures", note: "The newest message gets the same picture size as the ones above it", value: settings().small === true }
  ] }),
  setOption(key, value) {
    if (key === "vn") setSceneView(!!value);
    if (["room", "behind", "small"].includes(key)) {
      settings()[key] = !!value;
      saveSettings2();
      room();
    }
  }
};

// files.js
import { getRequestHeaders, saveSettingsDebounced as saveSettingsDebounced4 } from "/script.js";

// modal.js
var el = (tag, props = {}, ...children) => {
  const x = Object.assign(document.createElement(tag), props);
  x.append(...children.filter(Boolean));
  return x;
};
var styles = () => Promise.all(["/css/fontawesome.min.css", "/css/solid.min.css", studio.style, asset("core.css")].filter(Boolean).map((href) => new Promise((done2) => {
  const link = el("link", { rel: "stylesheet", href });
  link.onload = link.onerror = () => done2(link);
  styles.box.append(link);
})));
async function openModal(o = {}) {
  const host = el("div", { className: "mds-modal-host" }), root = host.attachShadow({ mode: "open" }), values = {}, from = (
    /** @type {HTMLElement|null} */
    document.activeElement
  );
  const groups3 = (o.groups || [{ items: o.items || [] }]).map((g) => ({ ...g, items: (g.items || []).filter(fits) }));
  for (const item of groups3.flatMap((g) => g.items)) if (item.key && !["info", "button", "progress", "own"].includes(item.type)) values[item.key] = item.value;
  const body = el("div", { className: "mds-slot mds-modal-body" }), problem = el("p", { className: "mds-modal-problem", role: "alert", hidden: true });
  const dialog = el("dialog", { className: `mds-app mds-modal${o.wide ? " is-wide" : ""}` });
  dialog.setAttribute("aria-label", o.title || "Window");
  for (const [key, name] of [["paint", "--mds-paint"], ["back", "--k2"], ["text", "--t"], ["on", "--mds-on"]]) if (o.colors?.[key]) dialog.style.setProperty(name, o.colors[key]);
  return new Promise((done2) => {
    const close = (answer) => {
      dialog.close();
      host.remove();
      from?.focus?.({ preventScroll: true });
      done2(answer);
    };
    const finish = (button) => {
      const wrong = o.check?.({ ...values });
      problem.hidden = !wrong;
      problem.textContent = wrong || "";
      if (!wrong) close(button ? { ...values, button } : { ...values });
    };
    const draw2 = () => {
      const focus = root.activeElement?.getAttribute("data-opt");
      body.replaceChildren(...groups3.flatMap((g) => [g.title && el("h3", { textContent: g.title }), g.items.length && el("div", { className: "mds-list" }, ...g.items.map((item) => control({ ...item, ...item.key in values ? { value: values[item.key] } : {} }, (value) => {
        if (item.key in values) values[item.key] = value;
        else item.run?.({ ...values });
        o.change?.(item.key, value, { ...values });
        const now = root.activeElement;
        if (!(now instanceof HTMLInputElement && now.type === "range")) draw2();
      })))]).filter(Boolean));
      if (focus) body.querySelector(`[data-opt="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    };
    draw2();
    const own = o.draw ? el("div", { className: "mds-modal-own" }) : null;
    if (own) o.draw(own, values);
    dialog.append(
      el("header", {}, el("strong", { textContent: o.title || "" }), el("button", { type: "button", className: "mds-mini", ariaLabel: "Close", onclick: () => close(null) }, el("i", { className: "fa-solid fa-xmark" }))),
      el("div", { className: "mds-modal-scroll" }, o.text && el("p", { textContent: o.text }), own, body, problem),
      el("footer", {}, o.cancel === false ? null : el("button", { type: "button", className: "mds-btn", textContent: o.cancel || "Cancel", onclick: () => close(null) }), o.other && el("button", { type: "button", className: "mds-btn", textContent: o.other, onclick: () => finish("other") }), el("button", { type: "button", className: "mds-btn mds-go", textContent: o.action || "Done", onclick: () => finish() }))
    );
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      close(null);
    });
    for (const type of ["click", "pointerdown", "mousedown", "touchstart", "keydown", "keyup"]) host.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    dialog.addEventListener("pointerdown", (e) => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(null);
      }
    });
    document.body.append(host);
    styles.box = root;
    styles().then(() => {
      root.append(dialog);
      dialog.showModal();
    });
  });
}

// files.js
var post = async (url, body) => {
  const response = await fetch(url, { method: "POST", headers: getRequestHeaders(), body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
};
var toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});
async function createThumb(file, size) {
  const picture3 = await createImageBitmap(file), share = Math.min(1, size / Math.max(picture3.width, picture3.height));
  const canvas2 = Object.assign(document.createElement("canvas"), { width: Math.round(picture3.width * share), height: Math.round(picture3.height * share) });
  canvas2.getContext("2d").drawImage(picture3, 0, 0, canvas2.width, canvas2.height);
  return new Promise((done2) => {
    canvas2.toBlob((b) => done2(b || file), "image/webp", 0.9);
  });
}
var ENDINGS = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/avif": "avif" };
function forTheme(id, version2) {
  const all = () => (settings().looks ||= {})[id] ||= {};
  return {
    version: version2,
    /** The theme's own settings. They are saved with WT's, so every device has them, and stay when the theme is updated. */
    get: (key, other) => all()[key] ?? other,
    set(key, value) {
      if (value === void 0 || value === null) delete all()[key];
      else all()[key] = value;
      saveSettingsDebounced4();
    },
    /** Saves a picture of the player's own and returns its address. The one it replaces is deleted. */
    async savePicture(key, blob) {
      const files = all().files ||= {}, old = files[key];
      delete files[key];
      if (blob) {
        const ending = ENDINGS[blob.type];
        if (!ending) throw new Error("This is not a picture that every browser can show");
        const { path } = await (await post("/api/files/upload", { name: `mds-look-${id}-${key.replace(/\W/g, "")}-${Date.now().toString(36)}.${ending}`, data: await toBase64(blob) })).json();
        files[key] = path.startsWith("/") ? path : `/${path}`;
      }
      saveSettingsDebounced4();
      if (old) await post("/api/files/delete", { path: old }).catch(() => {
      });
      return files[key] || "";
    },
    picture: (key) => all().files?.[key] || "",
    /** Draws the app again, and lets Mika say something in it */
    refresh: () => studio.render(),
    say: (text) => studio.say(String(text)),
    /** Opens a window over WT. See modal.js. */
    modal: openModal
  };
}

// controls.js
var SHARED = /* @__PURE__ */ new Set(["vn"]);
var pages = /* @__PURE__ */ new Map();
var drawn = /* @__PURE__ */ new Map();
var make = (tag, props = {}, ...children) => {
  const { data = {}, aria = {}, ...rest } = props, el2 = Object.assign(document.createElement(tag), rest);
  for (const [k, v] of Object.entries(data)) el2.dataset[k] = v;
  for (const [k, v] of Object.entries(aria)) el2.setAttribute(k === "role" ? k : `aria-${k}`, String(v));
  el2.append(...children.filter((c) => c !== null && c !== void 0 && c !== ""));
  return el2;
};
var icon = (name) => make("i", { className: `fa-solid fa-${name}`, aria: { hidden: true } });
var words = (o) => make("span", {}, String(o.label ?? ""), o.note ? make("small", {}, String(o.note)) : null);
var clamp = (v, min, max) => Math.min(max, Math.max(min, v));
var choicesOf = (o) => (o.choices || []).map((c) => Array.isArray(c) ? c : [c, c]);
var hex = (v) => /^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? `#${[...v.slice(1)].map((c) => c + c).join("")}` : "#000000";
var CONTROLS = {
  switch: (o, { set }) => make("label", { className: "mds-row" }, words(o), make("input", { type: "checkbox", checked: !!o.value, disabled: !!o.disabled, data: { opt: o.key }, aria: { role: "switch" }, onchange: (e) => set(e.target.checked) })),
  check: (o, { set }) => make("label", { className: "mds-row mds-tickrow" }, make("input", { type: "checkbox", checked: !!o.value, disabled: !!o.disabled, data: { opt: o.key }, onchange: (e) => set(e.target.checked) }), words(o)),
  /** Several at once. The value is a list of the ticked ones. */
  checks: (o, { set }) => {
    const now = new Set(o.value || []);
    return make("div", { className: "mds-row mds-stack", aria: { role: "group", label: o.label } }, words(o), make("div", { className: "mds-many" }, ...choicesOf(o).map(([v, l, { note } = {}]) => make("label", { className: "mds-tickrow" }, make("input", { type: "checkbox", checked: now.has(v), disabled: !!o.disabled, data: { opt: `${o.key}:${v}` }, onchange: (e) => {
      now[e.target.checked ? "add" : "delete"](v);
      set(choicesOf(o).map(([x]) => x).filter((x) => now.has(x)));
    } }), words({ label: l, note })))));
  },
  /** One of a few, each on a line of its own with room for a note */
  radio: (o, { set }) => make("div", { className: "mds-row mds-stack", aria: { role: "radiogroup", label: o.label } }, words(o), make("div", { className: "mds-many" }, ...choicesOf(o).map(([v, l, { note } = {}]) => make("button", { type: "button", className: "mds-choice mds-tickrow", disabled: !!o.disabled, data: { opt: `${o.key}:${v}` }, aria: { role: "radio", checked: v === o.value }, onclick: () => set(v) }, words({ label: l, note }))))),
  choice: (o, { set }) => make("label", { className: "mds-row mds-stack" }, words(o), make("select", { disabled: !!o.disabled, data: { opt: o.key }, onchange: (e) => set(choicesOf(o)[e.target.selectedIndex][0]) }, ...choicesOf(o).map(([v, l]) => new Option(l, v, false, v === o.value)))),
  /** A few choices side by side, as words, colors or pictures */
  pills: (o, { set }) => make("div", { className: "mds-row mds-stack" }, words(o), make("div", { className: "mds-pills", aria: { role: "radiogroup", label: o.label } }, ...choicesOf(o).map(([v, l, look2 = {}]) => {
    const b = make("button", { type: "button", disabled: !!o.disabled, title: l, className: look2.picture ? "has-picture" : look2.color ? "has-color" : "", data: { opt: `${o.key}:${v}` }, aria: { role: "radio", checked: v === o.value, label: l }, onclick: () => set(v) }, look2.picture ? make("img", { src: look2.picture, alt: "" }) : look2.color ? "" : String(l));
    if (look2.color) b.style.setProperty("--pill", look2.color);
    return b;
  }))),
  slider: (o, { set, live }) => {
    const shown = (v) => o.format ? String(o.format(v)) : `${v}${o.unit || ""}`, out = make("output", {}, shown(o.value ?? o.min ?? 0));
    const input = make("input", { type: "range", min: String(o.min ?? 0), max: String(o.max ?? 100), step: String(o.step ?? 1), disabled: !!o.disabled, data: { opt: o.key }, oninput: () => {
      out.textContent = shown(input.valueAsNumber);
      live(input.valueAsNumber);
    }, onchange: () => set(input.valueAsNumber) });
    input.value = String(o.value ?? o.min ?? 0);
    return make("label", { className: "mds-row mds-stack" }, make("span", { className: "mds-with" }, words(o), out), input);
  },
  /** A slider with two ends. The value is [from, to]. */
  range: (o, { set, live }) => {
    const min = o.min ?? 0, max = o.max ?? 100, now = [...o.value || [min, max]], show2 = (v) => o.format ? String(o.format(v)) : `${v}${o.unit || ""}`, out = make("output"), track = make("div", { className: "mds-two" });
    const draw2 = () => {
      out.textContent = `${show2(now[0])} to ${show2(now[1])}`;
      now.forEach((v, i) => track.style.setProperty(i ? "--to" : "--from", String((v - min) / (max - min || 1))));
    };
    track.append(...[0, 1].map((i) => {
      const input = make("input", { type: "range", min: String(min), max: String(max), step: String(o.step ?? 1), disabled: !!o.disabled, data: { opt: `${o.key}:${i}` }, aria: { label: `${o.label}, ${i ? "to" : "from"}` }, oninput: () => {
        now[i] = i ? Math.max(input.valueAsNumber, now[0]) : Math.min(input.valueAsNumber, now[1]);
        input.value = String(now[i]);
        draw2();
        live([...now]);
      }, onchange: () => set([...now]) });
      input.value = String(now[i]);
      return input;
    }));
    draw2();
    return make("div", { className: "mds-row mds-stack" }, make("span", { className: "mds-with" }, words(o), out), track);
  },
  date: (o, { set }) => make("label", { className: "mds-row" }, words(o), make("input", { type: "date", className: "mds-short", min: o.min || "", max: o.max || "", value: o.value || "", disabled: !!o.disabled, data: { opt: o.key }, onchange: (e) => set(e.target.value) })),
  time: (o, { set }) => make("label", { className: "mds-row" }, words(o), make("input", { type: "time", className: "mds-short", value: o.value || "", disabled: !!o.disabled, data: { opt: o.key }, onchange: (e) => set(e.target.value) })),
  /** How far along something is, from 0 to 1 */
  progress: (o) => make("div", { className: "mds-row mds-stack mds-info" }, make("span", { className: "mds-with" }, words(o), make("output", {}, `${Math.round((o.value || 0) * 100)}%`)), make("progress", { max: 1, value: o.value || 0, aria: { label: o.label } })),
  /** A row that opens a window over WT, with any of these controls in it. The theme gets all of its values at once, when the player is done. */
  modal: (o, { set }) => make("button", { type: "button", className: "mds-row", disabled: !!o.disabled, data: { opt: o.key }, onclick: async () => {
    const got = await openModal({ title: o.label, ...o.modal });
    if (got) set(got);
  } }, words(o), icon(o.icon || "up-right-from-square")),
  number: (o, { set }) => make("label", { className: "mds-row" }, words(o), make("input", { type: "number", className: "mds-short", min: String(o.min ?? ""), max: String(o.max ?? ""), step: String(o.step ?? 1), value: String(o.value ?? ""), disabled: !!o.disabled, data: { opt: o.key }, onchange: (e) => {
    const v = e.target.valueAsNumber;
    set(Number.isNaN(v) ? null : clamp(v, o.min ?? -Infinity, o.max ?? Infinity));
  } })),
  color: (o, { set, live }) => make(
    "div",
    { className: "mds-row" },
    words(o),
    o.reset !== void 0 && o.value !== o.reset ? make("button", { type: "button", className: "mds-mini", title: "Back to the theme's own color", data: { opt: `${o.key}:reset` }, aria: { label: `Put ${o.label} back` }, onclick: () => set(o.reset) }, icon("rotate-left")) : null,
    make("input", { type: "color", value: hex(o.value), disabled: !!o.disabled, data: { opt: o.key }, aria: { label: o.label }, oninput: (e) => live(e.target.value), onchange: (e) => set(e.target.value) })
  ),
  text: (o, { set }) => make("label", { className: "mds-row mds-stack" }, words(o), make("input", { type: "text", value: String(o.value ?? ""), placeholder: o.placeholder || "", maxLength: o.max || 200, disabled: !!o.disabled, autocomplete: "off", data: { opt: o.key }, onchange: (e) => set(e.target.value) })),
  long: (o, { set }) => make("label", { className: "mds-row mds-stack" }, words(o), make("textarea", { value: String(o.value ?? ""), placeholder: o.placeholder || "", maxLength: o.max || 4e3, rows: o.rows || 4, disabled: !!o.disabled, data: { opt: o.key }, onchange: (e) => set(e.target.value) })),
  /** Something to do. With `ask` the app makes sure first. */
  button: (o, { set }) => make("button", { type: "button", className: "mds-row", disabled: !!o.disabled, data: { opt: o.key }, onclick: () => o.ask ? studio.ask({ title: o.ask.title || `${o.label}?`, text: o.ask.text || "", action: o.ask.action || o.label, run: () => set(true), back: true }) : set(true) }, words(o), icon(o.icon || "chevron-right")),
  /** A picture of the player's own. The theme gets the File, or null when it's taken away, and gives back an address to show. */
  picture: (o, { set }) => {
    const input = make("input", { type: "file", accept: "image/*", hidden: true, onchange: async () => {
      const f = input.files[0];
      input.value = "";
      if (f) set(o.size ? await createThumb(f, o.size) : f);
    } });
    return make(
      "div",
      { className: "mds-row" },
      words(o),
      o.value ? make("img", { className: "mds-thumb", src: o.value, alt: "" }) : null,
      o.value ? make("button", { type: "button", className: "mds-mini", data: { opt: `${o.key}:remove` }, aria: { label: `Remove ${o.label}` }, onclick: () => set(null) }, icon("trash-can")) : null,
      make("button", { type: "button", className: "mds-mini", disabled: !!o.disabled, data: { opt: o.key }, aria: { label: `Pick ${o.label}` }, onclick: () => input.click() }, icon(o.value ? "arrows-rotate" : "plus")),
      input
    );
  },
  page: (o, { open: open3 }) => make("button", { type: "button", className: "mds-row", disabled: !!o.disabled, data: { opt: o.key }, onclick: open3 }, words(o), icon("chevron-right")),
  info: (o) => make("div", { className: "mds-row mds-info" }, words(o)),
  /** Anything else. The theme draws it: `draw(box, { set, refresh })` runs once, and may return a function that runs at every redraw. */
  own: (o, { id, set }) => {
    const key = `${id} ${o.key}`;
    if (!drawn.has(key)) {
      const box2 = make("div", { className: "mds-row mds-own" });
      drawn.set(key, { box: box2, again: o.draw?.(box2, { set, refresh: refresh2 }) });
    } else drawn.get(key).again?.();
    return drawn.get(key).box;
  }
};
function control(o, set) {
  try {
    const el2 = (CONTROLS[o.type] || CONTROLS.info)(o, { id: "modal", set, live: set, open() {
    } });
    if (o.disabled) el2.classList.add("is-off");
    return el2;
  } catch (error) {
    console.error(`[Design Studio] A window has a broken control, ${o.key}`, error);
    return null;
  }
}
var fits = (o) => o && !o.hidden && (!o.only || o.only === "phone" === matchMedia("(max-width: 1000px)").matches);
function groupsOf(id, hooks2) {
  let all = null;
  try {
    all = hooks2?.options?.();
  } catch (error) {
    console.error(`[Design Studio] ${id} has broken options`, error);
  }
  return (Array.isArray(all) ? all : [all]).filter(Boolean).map((g) => ({ ...g, items: (g.items || []).filter((o) => fits(o) && !(running.has(id) && SHARED.has(o.key))) })).filter((g) => g.items.length);
}
var LISTS = {
  /** The theme that is on comes first. */
  theme: () => [...running].map(([id, pack]) => [id, pack.hooks]),
  shared: () => [["core:layout", hooks], ["core:shared", sharedHooks]]
};
var boxes = /* @__PURE__ */ new Map();
var soon = 0;
function refresh2() {
  clearTimeout(soon);
  soon = setTimeout(() => {
    for (const [name, box2] of boxes) if (box2.isConnected) fill(name, box2);
  }, 0);
}
function drawRow(name, id, hooks2, o) {
  const give = (value) => {
    try {
      return hooks2.setOption?.(o.key, value);
    } catch (error) {
      console.error(`[Design Studio] ${id} could not change ${o.key}`, error);
      return null;
    }
  };
  const set = (value) => {
    Promise.resolve(give(value)).catch((error) => console.error(`[Design Studio] ${id} could not change ${o.key}`, error)).finally(() => {
      refresh2();
      setTimeout(studio.render, 400);
    });
  };
  try {
    const el2 = (CONTROLS[o.type] || CONTROLS.info)(o, { id, set, live: o.live ? give : () => {
    }, open: () => {
      pages.set(name, [...pages.get(name) || [], [id, o.key]]);
      refresh2();
    } });
    if (o.disabled) el2.classList.add("is-off");
    return el2;
  } catch (error) {
    console.error(`[Design Studio] ${id} has a broken option, ${o.key}`, error);
    return null;
  }
}
var draw = (name, id, hooks2, g) => [g.title ? make("h3", {}, g.title) : null, make("div", { className: "mds-list" }, ...g.items.map((o) => drawRow(name, id, hooks2, o)).filter(Boolean))].filter(Boolean);
function fill(name, box2) {
  if (!LISTS[name]) return;
  boxes.set(name, box2);
  if (!box2.dataset.ready) {
    box2.dataset.ready = "true";
    for (const type of ["change", "click"]) box2.addEventListener(type, (e) => e.stopPropagation());
    box2.addEventListener("input", (e) => {
      e.target.dataset.typing = "true";
    }, true);
    box2.addEventListener("change", (e) => {
      delete e.target.dataset.typing;
    }, true);
  }
  const held = box2.contains(document.activeElement) ? (
    /** @type {HTMLElement} */
    document.activeElement
  ) : null, focus = held?.dataset.opt;
  if (held?.dataset.typing) return;
  const lists = LISTS[name]();
  let rows = [], path = pages.get(name) || [];
  if (path.length) {
    const [id] = path[0], hooks2 = lists.find(([x]) => x === id)?.[1];
    let groups3 = groupsOf(id, hooks2), at = null;
    for (const [, key] of path) {
      at = groups3.flatMap((g) => g.items).find((o) => o.type === "page" && o.key === key);
      if (!at) break;
      const inner = at.groups || [{ items: at.items }];
      groups3 = inner.map((g) => ({ ...g, items: (g.items || []).filter(fits) })).filter((g) => g.items.length);
    }
    if (at) rows = [make("button", { type: "button", className: "mds-back", data: { opt: "mds:back" }, onclick: () => {
      back();
    } }, icon("chevron-left"), ` ${at.label}`), ...groups3.flatMap((g) => draw(name, id, hooks2, g))];
    else {
      pages.delete(name);
      path = [];
    }
  }
  if (!path.length) rows = lists.flatMap(([id, hooks2]) => groupsOf(id, hooks2).flatMap((g) => draw(name, id, hooks2, g)));
  box2.replaceChildren(...rows);
  if (focus) box2.querySelector(`[data-opt="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}
function back() {
  for (const [name, path] of pages) if (path.length) {
    pages.set(name, path.slice(0, -1));
    refresh2();
    return true;
  }
  return false;
}
var closed = () => pages.clear();

// faces.js
var FOLDERS = { avatar: "/characters/", persona: "/User Avatars/" };
var SMALL = 512;
var known = /* @__PURE__ */ new Map();
async function cutOut(url) {
  const img = new Image(), c = Object.assign(document.createElement("canvas"), { width: 24, height: 24 }), pen2 = c.getContext("2d", { willReadFrequently: true });
  img.src = url;
  await img.decode();
  pen2.drawImage(img, 0, 0, 24, 24);
  return [[0, 0], [23, 0], [0, 23], [23, 23]].every(([x, y]) => pen2.getImageData(x, y, 1, 1).data[3] < 40);
}
async function firstBytes(url) {
  const response = await fetch(url, { headers: { Range: "bytes=0-25" }, signal: AbortSignal.timeout(8e3) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const reader = response.body.getReader(), head = [];
  for (let step = await reader.read(); !step.done && head.length < 26; step = await reader.read()) head.push(...step.value.subarray(0, 26 - head.length));
  reader.cancel().catch(() => {
  });
  return head;
}
async function measure(url) {
  const head = await firstBytes(url).catch(() => []);
  let width, height, clear = false;
  if (head.length === 26 && head[1] === 80 && head[2] === 78 && head[3] === 71) {
    const view2 = new DataView(new Uint8Array(head).buffer);
    [width, height] = [view2.getUint32(16), view2.getUint32(20)];
    clear = [3, 4, 6].includes(head[25]);
  } else {
    const img = new Image();
    img.src = url;
    await img.decode();
    [width, height] = [img.naturalWidth, img.naturalHeight];
    clear = !head.length;
  }
  const even = Math.abs(width / height - 1) < 0.1;
  return { square: width / height > 0.9, whole: even && (width <= SMALL || clear && await cutOut(url).catch(() => false)) };
}
function shapeOf(src, original) {
  if (!known.has(src)) {
    const ask = async (waits) => {
      try {
        return await measure(original);
      } catch (error) {
        if (!waits.length) throw error;
        await new Promise((done2) => setTimeout(done2, waits[0]));
        return ask(waits.slice(1));
      }
    };
    known.set(src, ask([1500, 6e3, 2e4]).catch(() => {
      known.delete(src);
      return {};
    }));
  }
  return known.get(src);
}
var crest = (img, on) => {
  const box2 = img.closest("#chat .avatar"), css = on && box2 && getComputedStyle(box2);
  if (!css || !css.getPropertyValue("--vis").trim()) {
    if (box2) delete box2.dataset.mdsCrest;
    return false;
  }
  box2.dataset.mdsCrest = parseFloat(css.getPropertyValue("--up")) > 0 ? "above" : "framed";
  return true;
};
function unwhole(img) {
  crest(img, false);
  if (img.dataset.mdsWhole) {
    delete img.dataset.mdsWhole;
    if (img.dataset.jrPx === void 0) img.style.removeProperty("content");
  }
}
function release(img) {
  unwhole(img);
  if (img.dataset.mdsCentered) {
    delete img.dataset.mdsCentered;
    img.style.removeProperty("object-position");
  }
}
async function place2(img) {
  const url = new URL(img.src, location.href), folder = url.pathname === "/thumbnail" && FOLDERS[url.searchParams.get("type")];
  if (!folder) {
    release(img);
    return;
  }
  const src = img.src;
  const original = folder + encodeURIComponent(url.searchParams.get("file")), { square, whole } = await shapeOf(src, original);
  if (img.src !== src) return;
  const banner = img.clientHeight > 0 && img.clientWidth / img.clientHeight > 1.25;
  if (whole && crest(img, true)) return;
  if (!square || banner) {
    release(img);
    return;
  }
  img.dataset.mdsCentered = "true";
  img.style.setProperty("object-position", "50% 50%", "important");
  if (whole && img.dataset.jrPx === void 0) {
    img.dataset.mdsWhole = "true";
    img.style.setProperty("content", `url("${original}${url.searchParams.has("t") ? `?t=${url.searchParams.get("t")}` : ""}")`);
  } else unwhole(img);
}
function centerFaces() {
  document.addEventListener("load", (event) => {
    if (event.target instanceof HTMLImageElement) place2(event.target);
  }, true);
  const all = () => {
    for (const img of document.images) if (img.complete && img.naturalWidth) place2(img);
  };
  all();
  let soon2 = 0;
  const again = () => {
    clearTimeout(soon2);
    soon2 = setTimeout(all, 300);
  };
  new MutationObserver(again).observe(document.head, { childList: true, subtree: true, characterData: true });
  new MutationObserver(again).observe(document.body, { attributes: true, attributeFilter: ["class", "data-mds-small"] });
  addEventListener("resize", again);
}

// keep.js
import { saveSettingsDebounced as saveSettingsDebounced5 } from "/script.js";
import { power_user as power_user5 } from "/scripts/power-user.js";
var OPTIONS = { hideChatAvatarsEnabled: "hideChatAvatars_enabled", messageTokensEnabled: "message_token_count_enabled", messageTimerEnabled: "timer_enabled", mesIDDisplayEnabled: "mesIDDisplay_enabled" };
var choices = () => settings().choices ||= {};
var ours = () => Object.values(settings().packs).some((pack) => Object.values(pack.themes || {}).includes(power_user5.theme));
var mark2 = () => document.body.classList.toggle("mds-hide", choices().hideChatAvatars_enabled === true && power_user5.hideChatAvatars_enabled === true);
function apply() {
  if (ours()) for (const [id, key] of Object.entries(OPTIONS)) {
    const box2 = (
      /** @type {HTMLInputElement|null} */
      document.getElementById(id)
    ), want = choices()[key];
    if (!box2 || typeof want !== "boolean" || power_user5[key] === want) continue;
    box2.checked = want;
    box2.dispatchEvent(new Event("input", { bubbles: true }));
  }
  mark2();
}
function keepChoices() {
  document.addEventListener("input", (e) => {
    const key = e.isTrusted && e.target instanceof HTMLInputElement && OPTIONS[e.target.id];
    if (!key || !ours()) return;
    choices()[key] = e.target.checked;
    saveSettingsDebounced5();
    setTimeout(mark2);
  });
  globalThis.jQuery("#themes").on("change", apply);
  mark2();
}
function noticeChoice() {
  const key = "hideChatAvatars_enabled", theme = [...running.values()].flatMap((p) => [...p.themes?.values() || []]).find((t) => t.name === power_user5.theme);
  if (theme && typeof theme[key] === "boolean" && typeof choices()[key] !== "boolean" && power_user5[key] !== theme[key]) {
    choices()[key] = power_user5[key];
    saveSettingsDebounced5();
  }
  mark2();
}

// menus.js
var picture = (el2) => getComputedStyle(el2).backgroundImage;
function fit(dialog) {
  if (!dialog.querySelector(".weyland-menu")) return;
  const parchment = picture(dialog).includes("/Menu_Body");
  dialog.classList.toggle("mds-menu", !parchment);
  dialog.classList.toggle("mds-parchment", parchment);
  dialog.querySelectorAll(".menu_button.result-control").forEach((el2) => el2.classList.toggle("mds-menu-key", picture(el2).includes("/Menu_Button")));
}
function watchMenus() {
  new MutationObserver((records) => {
    for (const { addedNodes } of records) for (const el2 of addedNodes) if (el2 instanceof HTMLDialogElement && el2.matches(".popup")) fit(el2);
  }).observe(document.body, { childList: true });
}

// share.js
import { saveSettings as saveSettings3 } from "/script.js";

// hide.js
import { getContext } from "/scripts/extensions.js";
var LABELS = { user: "User", char: "Character" };
var BLANK = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="288" height="288"><rect width="96" height="96" fill="#4a5063"/><g fill="#a9b0c4"><circle cx="48" cy="38" r="17"/><path d="M14 96c0-20 15-34 34-34s34 14 34 34z"/></g></svg>')}`;
var PLAIN = /* @__PURE__ */ new Set(["you", "user", "me", "i", "character", "narrator", "system", "assistant"]);
var SMALL2 = /* @__PURE__ */ new Set(["the", "and", "of", "von", "van", "der", "den", "del", "los", "las", "mrs", "miss", "mister", "lady", "lord", "sir", "king", "queen", "prince", "princess", "doctor", "professor", "captain", "scene", "direction", "your", "our", "his", "her", "with", "from"]);
var WORDS = new Set("will may mark rose grace hope joy faith art bill jack drew pat rob sue dawn eve ivy lily daisy summer autumn winter april june august hunter angel ash sky river rain star ray grant frank chase kit max sunny violet ruby jade amber olive ginger pepper honey crystal melody harmony raven robin wolf fox crow dean earl duke page reed cliff glen heath storm scarlet skip gene dale lance norm rich chance destiny trinity sage basil clay stone baker carter miles gray black white brown green wood woods young long short love moon sun snow night day light bell bear cat bunny kitty baby master mistress".split(" "));
var escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
var plain = (name) => name.replace(/\s*[([{].*?[)\]}]\s*/g, " ").trim();
function ways(name) {
  const short = plain(name), low = name.toLowerCase();
  const parts = short.split(/[\s\-_.,"“”]+/).filter((w) => w.length > 2 && !SMALL2.has(w.toLowerCase()));
  const handles = [low, short.toLowerCase()].flatMap((n) => ["", "_", "-", "."].map((gap) => n.split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(gap)));
  return [name, short, ...parts, ...handles].filter((w) => w.length > 1);
}
function cast() {
  const c = getContext(), names = { user: /* @__PURE__ */ new Set([c.name1]), char: /* @__PURE__ */ new Set([c.name2]) };
  for (const m of c.chat) if (m.name && !(m.is_system && !m.is_user)) names[m.is_user ? "user" : "char"].add(m.name);
  const group = c.groupId && c.groups?.find((g) => g.id === c.groupId);
  for (const file of group?.members || []) names.char.add(c.characters.find((x) => x.avatar === file)?.name);
  for (const set of Object.values(names)) {
    set.delete("");
    set.delete(void 0);
  }
  return names;
}
function renamer(names, sides) {
  const to = /* @__PURE__ */ new Map();
  for (const side of sides) for (const name of names[side]) for (const way of ways(name)) if (!to.has(way.toLowerCase())) to.set(way.toLowerCase(), { way, label: LABELS[side] });
  const list = [...to.keys()].sort((a, b) => b.length - a.length);
  if (!list.length) return (text) => text;
  const find = new RegExp(`(?<![\\p{L}\\p{N}])((?:\\p{L}{1,3}[-–—])*)(${list.map((w) => `${escape(w)}${/\p{L}$/u.test(w) ? `${escape(w.at(-1))}*` : ""}`).join("|")})(?![\\p{L}\\p{N}])`, "giu");
  const entry = (word) => {
    let w = word.toLowerCase();
    while (w && !to.has(w)) w = w.slice(0, -1);
    return to.get(w);
  };
  return (text, strict = false) => text.replace(find, (all, stutter, word, at) => {
    const { way, label } = entry(word), low = way.toLowerCase(), small = word === word.toLowerCase();
    if (!strict && (PLAIN.has(low) || small && WORDS.has(low) && way !== low)) return all;
    const kept = stutter && !low.startsWith(stutter.split(/[-–—]/)[0].toLowerCase()) ? stutter : "";
    const loud = word.length > 1 && !small && word === word.toUpperCase() && way !== way.toUpperCase();
    const quiet = text[at - 1] === "@" || small && way !== low;
    return kept + (loud ? label.toUpperCase() : quiet ? label.toLowerCase() : label);
  });
}
function hide(copy, { user, char }) {
  const sides = [user && "user", char && "char"].filter(Boolean);
  if (!sides.length) return;
  const change = renamer(cast(), sides), doc = copy.ownerDocument;
  const mine = copy.getAttribute("is_user") === "true" ? "user" : "char";
  const walker = doc.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!n.parentElement?.closest("style, script, .custom-message-mode")) n.data = change(n.data);
  }
  for (const el2 of [copy, ...copy.querySelectorAll("*")]) for (const a of [...el2.attributes]) if (/^(data-(?!mode$)|title$|alt$|aria-label$|ch_name$)/.test(a.name)) a.value = change(a.value, true);
  if (!sides.includes(mine)) return;
  for (const el2 of copy.querySelectorAll(".ch_name .name_text")) el2.textContent = LABELS[mine];
  if (mine === "char") {
    copy.setAttribute("ch_name", "");
    for (const el2 of copy.querySelectorAll(".ch_name")) el2.style.setProperty("display", "none", "important");
  }
  for (const name of [...copy.classList]) {
    const art = name.match(/^(\w+)-art$/)?.[1];
    if (art) {
      copy.classList.remove(name, `${art}-right`);
      copy.classList.add(`${art}-bare`);
      copy.style.removeProperty(`--${name}`);
      copy.style.setProperty("--up", "0px", "important");
    }
  }
  for (const img of copy.querySelectorAll(".avatar img")) {
    img.removeAttribute("srcset");
    img.src = BLANK;
    img.style.setProperty("object-position", "50% 50%", "important");
  }
}

// share.js
var DOTS = "...";
var MARGIN = 28;
var MAX = 9.5 * 1024 * 1024;
var TOOLS = ".mes_buttons, .mes_edit_buttons, .swipe_left, .swipe_right, .swipeRightBlock, .swipes-counter, .mesIDDisplay, .mes_timer, .tokenCounterDisplay, .timestamp, .mes_ghost, .mes_reasoning_details, .mes_bookmark, .for_checkbox, .del_checkbox, .mes_bias, .edit_textarea, script";
var HEADER = ".custom-message-header, .custom-muse-strip";
var esc4 = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
var look = () => ({ scene: !document.body.classList.contains("wtd"), noHeader: false, user: false, char: false, ...settings().share });
function textNodes(box2) {
  const walker = document.createTreeWalker(box2, NodeFilter.SHOW_TEXT), out = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!n.parentElement?.closest(`${HEADER}, style, script`)) out.push(n);
  }
  return out;
}
function selectedPart() {
  const sel = getSelection();
  if (!sel?.rangeCount || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const near = (n) => n.nodeType === 1 ? n : n.parentElement;
  const box2 = near(range.startContainer)?.closest("#chat .mes_text") || near(range.endContainer)?.closest("#chat .mes_text");
  if (!box2 || box2.querySelector("textarea")) return null;
  let at = 0, start2 = -1, end = -1, all = "";
  for (const n of textNodes(box2)) {
    if (range.intersectsNode(n)) {
      const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : n.length;
      if (b > a) {
        if (start2 < 0) start2 = at + a;
        end = at + b;
      }
    }
    at += n.length;
    all += n.data;
  }
  if (start2 < 0 || !all.slice(start2, end).trim()) return null;
  while (/\s/.test(all[start2])) start2++;
  while (/\s/.test(all[end - 1])) end--;
  const word = /[\p{L}\p{N}'’]/u;
  while (start2 > 0 && word.test(all[start2]) && word.test(all[start2 - 1])) start2--;
  while (end < all.length && word.test(all[end - 1]) && word.test(all[end])) end++;
  return { mes: box2.closest(".mes"), start: start2, end };
}
function trim(box2, { start: start2, end }) {
  const nodes = textNodes(box2), all = nodes.map((n) => n.data).join("");
  const before = !!all.slice(0, start2).trim(), after = !!all.slice(end).trim();
  let at = 0, first = null, last = null;
  for (const n of nodes) {
    const a = Math.max(0, start2 - at), b = Math.min(n.length, end - at);
    at += n.length;
    if (b > a) {
      n.data = n.data.slice(a, b);
      if (n.data.trim()) {
        first ||= n;
        last = n;
      }
    } else n.data = "";
  }
  if (last && after) last.data = last.data.trimEnd() + DOTS;
  if (first && before) first.data = DOTS + first.data.trimStart();
  for (const el2 of [...box2.querySelectorAll("*")].reverse()) if (!el2.closest(HEADER) && !el2.textContent.trim()) el2.remove();
  for (const br of box2.querySelectorAll("br")) if (!br.previousSibling || !br.nextSibling) br.remove();
}
var loaded = (el2) => new Promise((done2) => {
  el2.onload = el2.onerror = done2;
  setTimeout(done2, 6e3);
});
var inlined = /* @__PURE__ */ new Map();
var inline = (url) => {
  if (!inlined.has(url)) inlined.set(url, fetch(url, { signal: AbortSignal.timeout(6e3) }).then((r) => r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))).then((b) => new Promise((done2) => {
    const reader = new FileReader();
    reader.onload = () => done2(String(reader.result));
    reader.onerror = () => done2("");
    reader.readAsDataURL(b);
  })).catch(() => {
    inlined.delete(url);
    return "";
  }));
  return inlined.get(url);
};
async function pseudoPictures(doc, top) {
  const rules = [], view2 = doc.defaultView;
  await Promise.all([top, ...top.querySelectorAll("*")].flatMap((el2, i) => ["::before", "::after"].map(async (which) => {
    const css = view2.getComputedStyle(el2, which);
    if (css.content === "none") return;
    for (const key of ["background-image", "mask-image"]) {
      const from = css.getPropertyValue(key), urls = [...from.matchAll(/url\("?((?!data:)[^")]+)"?\)/g)].map((m) => m[1]);
      if (!urls.length) continue;
      let to = from;
      for (const url of urls) {
        const data = await inline(url);
        if (data) to = to.replace(url, data);
      }
      el2.setAttribute("data-mds-p", String(i));
      rules.push(`html body [data-mds-p="${i}"][data-mds-p]${which} { ${key}: ${to} !important; }`);
    }
  })));
  if (rules.length) doc.head.append(Object.assign(doc.createElement("style"), { textContent: rules.join("\n") }));
}
async function stage(mes, part, { noHeader, user, char }) {
  const frame2 = document.createElement("iframe");
  frame2.setAttribute("aria-hidden", "true");
  frame2.tabIndex = -1;
  frame2.style.cssText = `position:fixed;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;border:0;opacity:0;pointer-events:none;z-index:-1`;
  frame2.srcdoc = `<!doctype html><html><head><base href="${esc4(document.baseURI)}"></head><body></body></html>`;
  const ready = loaded(frame2);
  document.body.append(frame2);
  await ready;
  const doc = frame2.contentDocument, waits = [];
  for (const from of document.querySelectorAll('link[rel~="stylesheet"], style')) {
    if (from.closest("#chat")) continue;
    const to = doc.importNode(from, true);
    if (from.localName === "link") {
      to.href = from.href;
      to.disabled = from.disabled;
      waits.push(loaded(to));
    }
    doc.head.append(to);
  }
  for (const [from, to] of [[document.documentElement, doc.documentElement], [document.body, doc.body]]) for (const a of from.attributes) if (a.name !== "expressions-sides") to.setAttribute(a.name, a.value);
  for (const c of [...doc.body.classList]) if (/-vn$|-scene$/.test(c)) doc.body.classList.remove(c);
  const real = document.getElementById("sheld");
  const sheld = doc.importNode(real, false), chat3 = doc.importNode(document.getElementById("chat"), false), copy = doc.importNode(mes, true);
  copy.classList.remove("last_mes", "selected");
  copy.querySelectorAll(TOOLS).forEach((el2) => el2.remove());
  if (noHeader) copy.querySelectorAll(HEADER).forEach((el2) => el2.remove());
  const text = copy.querySelector(".mes_text");
  if (part && text) trim(text, part);
  hide(copy, { user, char });
  chat3.append(copy);
  sheld.append(chat3);
  doc.body.append(sheld);
  const set = (el2, rules) => {
    for (const [k, v] of Object.entries(rules)) el2.style.setProperty(k, v, "important");
  };
  const free = { position: "relative", inset: "auto", height: "auto", "min-height": "0", "max-height": "none", margin: "0", transform: "none", transition: "none", animation: "none", "box-sizing": "border-box" };
  set(doc.body, { overflow: "visible", height: "auto", "text-rendering": "geometricPrecision" });
  set(sheld, { ...free, display: "block", overflow: "visible", width: `${Math.round(Math.min(760, Math.max(360, real.clientWidth)))}px`, "border-radius": "18px" });
  set(chat3, { ...free, display: "block", overflow: "visible", width: "100%", padding: "14px", mask: "none", "-webkit-mask": "none", "border-radius": "18px" });
  set(copy, { "margin-bottom": "0", opacity: "1", animation: "none", "content-visibility": "visible" });
  await Promise.all(waits);
  await pseudoPictures(doc, sheld);
  void sheld.offsetHeight;
  await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 8e3))]);
  await Promise.all([...doc.images].map((i) => i.decode().catch(() => {
  })));
  for (const el2 of copy.querySelectorAll(`${HEADER}, :is(${HEADER}) *, .ch_name, .name_text`)) {
    const css = doc.defaultView.getComputedStyle(el2), line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.5;
    if (css.flexWrap === "wrap" && css.display.includes("flex")) {
      const boxes2 = [...el2.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width);
      if (boxes2.every((r) => r.top < boxes2[0].bottom - 2)) set(el2, { "flex-wrap": "nowrap" });
    } else if (!el2.children.length && el2.textContent.trim() && el2.getBoundingClientRect().height < line * 1.7) set(el2, { "white-space": "nowrap" });
  }
  return { frame: frame2, doc, sheld, chat: chat3, copy };
}
async function sceneImage() {
  for (const id of ["bg_custom", "bg1"]) {
    const el2 = document.getElementById(id), url = el2 && getComputedStyle(el2).backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1];
    if (!url) continue;
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      return img;
    } catch {
    }
  }
  return null;
}
var blurOf = (style2) => Number(String(style2.backdropFilter || style2.webkitBackdropFilter || "").match(/blur\(([\d.]+)px/)?.[1] || 0);
async function picture2(mes, part, want) {
  const { domToCanvas: domToCanvas2 } = await Promise.resolve().then(() => (init_modern_screenshot(), modern_screenshot_exports));
  const s = await stage(mes, part, want);
  try {
    const box2 = s.sheld.getBoundingClientRect(), view2 = s.doc.defaultView;
    const css = (el2, pseudo) => view2.getComputedStyle(el2, pseudo);
    const root = getComputedStyle(document.documentElement);
    const plain2 = document.body.classList.contains("wtd") ? css(s.sheld).getPropertyValue("--wtd-chat") : paletteFrom((n) => root.getPropertyValue(`--SmartTheme${n}`))["--wtd-chat"];
    const image = want.scene ? await sceneImage() : null, pad = image ? MARGIN : 0;
    for (let scale = 2; ; scale -= 0.5) {
      const top = await domToCanvas2(s.sheld, { scale, width: Math.ceil(box2.width), height: Math.ceil(box2.height), backgroundColor: null, timeout: 15e3 });
      const out = document.createElement("canvas"), ctx = out.getContext("2d");
      out.width = top.width + pad * 2 * scale;
      out.height = top.height + pad * 2 * scale;
      ctx.fillStyle = plain2 || "#1d2128";
      ctx.fillRect(0, 0, out.width, out.height);
      if (image) {
        const zoom = Math.max(out.width / image.naturalWidth, out.height / image.naturalHeight), w = image.naturalWidth * zoom, h = image.naturalHeight * zoom;
        const draw2 = () => ctx.drawImage(image, (out.width - w) / 2, (out.height - h) / 2, w, h);
        draw2();
        for (const [el2, pseudo] of [[s.sheld], [s.sheld, "::before"], [s.chat], [s.copy]]) {
          const px = blurOf(css(el2, pseudo));
          if (!px) continue;
          const r = el2.getBoundingClientRect();
          ctx.save();
          ctx.beginPath();
          ctx.roundRect((r.left - box2.left + pad) * scale, (r.top - box2.top + pad) * scale, r.width * scale, r.height * scale, (parseFloat(css(el2).borderTopLeftRadius) || 0) * scale);
          ctx.clip();
          ctx.filter = `blur(${px * scale}px)`;
          draw2();
          ctx.restore();
        }
      }
      ctx.drawImage(top, pad * scale, pad * scale);
      const blob = await new Promise((done2, fail) => out.toBlob((b) => b ? done2(b) : fail(new Error("The picture came out empty")), "image/png"));
      if (blob.size <= MAX || scale <= 1) return blob;
    }
  } finally {
    s.frame.remove();
  }
}
var canCopy = () => !!(globalThis.ClipboardItem && navigator.clipboard?.write);
function openShare(mes, part = null) {
  document.querySelector(".mds-share")?.remove();
  const sender = mes.getAttribute("ch_name") || "message", hasHeader = !!mes.querySelector(HEADER);
  const box2 = document.createElement("dialog");
  box2.className = "mds-share";
  box2.setAttribute("aria-label", "Share a picture of this message");
  const want = look();
  const name = () => want[mes.getAttribute("is_user") === "true" ? "user" : "char"] ? "message" : sender;
  box2.innerHTML = `<header><strong>${part ? "Share this part" : "Share this message"}</strong><button type="button" data-do="close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header>
        <div class="mds-share-view" aria-live="polite"><p>drawing it...</p></div>
        <div class="mds-share-set"><label><input type="checkbox" data-set="scene" ${want.scene ? "checked" : ""}>Scene behind it</label>
            ${hasHeader ? `<label><input type="checkbox" data-set="noHeader" ${want.noHeader ? "checked" : ""}>Hide header</label>` : ""}
            <label><input type="checkbox" data-set="user" ${want.user ? "checked" : ""}>Hide my persona</label>
            <label><input type="checkbox" data-set="char" ${want.char ? "checked" : ""}>Hide the character</label></div>
        ${part ? "" : '<p class="mds-share-tip">Only want a part?<br>Select it in the message first.</p>'}
        <footer>${canCopy() ? '<button type="button" data-do="copy" disabled>Copy</button>' : ""}<button type="button" data-do="save" disabled>Save PNG</button></footer>`;
  document.body.append(box2);
  const view2 = box2.querySelector(".mds-share-view"), buttons = [...box2.querySelectorAll("footer button")];
  let blob = null, url = "", turn = 0;
  const draw2 = async () => {
    const mine = ++turn;
    buttons.forEach((b) => {
      b.disabled = true;
    });
    view2.classList.add("is-busy");
    try {
      const made = await picture2(mes, part, want);
      if (mine !== turn || !box2.isConnected) return;
      blob = made;
      URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      view2.innerHTML = `<img src="${url}" alt="The picture of ${esc4(sender)}'s message">`;
      buttons.forEach((b) => {
        b.disabled = false;
      });
    } catch (error) {
      console.error("[Design Studio] Could not draw the message", error);
      if (mine === turn) view2.innerHTML = "<p>I couldn't draw this one. Your screenshot tool can still save the day.</p>";
    } finally {
      if (mine === turn) view2.classList.remove("is-busy");
    }
  };
  const close = () => {
    turn++;
    URL.revokeObjectURL(url);
    box2.close();
    box2.remove();
  };
  box2.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  box2.addEventListener("change", (e) => {
    const key = (
      /** @type {HTMLInputElement} */
      e.target.dataset.set
    );
    if (!key) return;
    want[key] = /** @type {HTMLInputElement} */
    e.target.checked;
    settings().share = { ...settings().share, [key]: want[key] };
    saveSettings3();
    draw2();
  });
  box2.addEventListener("click", async (e) => {
    if (e.target === box2) return close();
    const b = (
      /** @type {HTMLElement} */
      e.target.closest("[data-do]")
    ), what = b?.getAttribute("data-do");
    if (what === "close") close();
    if (what === "save") {
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "message"}-${mes.getAttribute("mesid") || ""}.png`;
      a.click();
      b.textContent = "Saved";
    }
    if (what === "copy") {
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        b.textContent = "Copied";
      } catch (error) {
        console.warn("[Design Studio] The browser refused the copy", error);
        b.textContent = "Copy was blocked";
      }
    }
    if (what === "copy" || what === "save") setTimeout(() => {
      if (b.isConnected) b.textContent = what === "copy" ? "Copy" : "Save PNG";
    }, 1800);
  });
  box2.showModal();
  draw2();
}
var ICON = "fa-share-nodes";
function addButton(mes) {
  const list = mes.querySelector(".extraMesButtons");
  if (!list || list.querySelector(".mds-share-one")) return;
  const b = document.createElement("div");
  b.className = `mes_button mds-share-one fa-solid ${ICON}`;
  b.title = "Share as a picture";
  list.append(b);
}
function startSharing() {
  const template = document.querySelector("#message_template .mes"), chat3 = document.getElementById("chat");
  if (!template || !chat3) return;
  addButton(template);
  chat3.querySelectorAll(".mes").forEach(addButton);
  document.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("#chat .mds-share-one") : null;
    if (b) openShare(b.closest(".mes"));
  });
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "mds-share-chip";
  chip.hidden = true;
  chip.innerHTML = `<i class="fa-solid ${ICON}" aria-hidden="true"></i>Share this part`;
  document.body.append(chip);
  let part = null, timer = 0;
  const place4 = () => {
    part = document.querySelector(".mds-share[open]") ? null : selectedPart();
    chip.hidden = !part;
    if (!part) return;
    const rects = getSelection().getRangeAt(0).getClientRects(), end = rects[rects.length - 1], view2 = chat3.getBoundingClientRect();
    if (!end || end.bottom < view2.top || end.top > view2.bottom) {
      chip.hidden = true;
      return;
    }
    const w = chip.offsetWidth, h = chip.offsetHeight;
    chip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, end.right - w / 2))}px`;
    chip.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, end.bottom + 10))}px`;
  };
  const soon2 = () => {
    clearTimeout(timer);
    timer = setTimeout(place4, 180);
  };
  document.addEventListener("selectionchange", soon2);
  chat3.addEventListener("scroll", () => {
    if (!chip.hidden) soon2();
  }, { passive: true });
  chip.addEventListener("pointerdown", (e) => e.preventDefault());
  chip.addEventListener("click", () => {
    const p = part;
    chip.hidden = true;
    if (p) openShare(p.mes, p);
  });
}

// shield.js
var APPS = "#wp-panel, #wt-modal-overlay, #wbv-modal-overlay";
var APP_SELECTORS = APPS.split(", ");
var NOT_INSIDE = `:where(:not(${APP_SELECTORS.map((s) => `body:is(.mds-dressed, .wtd) ${s}, body:is(.mds-dressed, .wtd) ${s} *`).join(", ")}))`;
function partsOf(list) {
  const parts = [""];
  let depth = 0, quote = "";
  for (const c of list) {
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if ("([".includes(c)) depth++;
    else if (")]".includes(c)) depth--;
    else if (c === "," && !depth) {
      parts.push("");
      continue;
    }
    parts[parts.length - 1] += c;
  }
  return parts.map((part) => part.trim());
}
function shielded(part) {
  if (part.includes("&") || APP_SELECTORS.some((s) => part.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "").includes(s))) return part;
  const end = part.search(/::?(before|after|placeholder|selection|marker|backdrop|file-selector-button|first-line|first-letter|-webkit-[\w-]+|-moz-[\w-]+)(\([^)]*\))?(:[\w-]+)*$/);
  return end < 0 ? part + NOT_INSIDE : `${part.slice(0, end) || "*"}${NOT_INSIDE}${part.slice(end)}`;
}
function walk(rules) {
  for (const rule of rules) {
    if (rule instanceof CSSStyleRule) {
      const next = partsOf(rule.selectorText).map(shielded).join(", ");
      if (next !== rule.selectorText) rule.selectorText = next;
    } else if (rule.cssRules && !(rule instanceof CSSKeyframesRule)) walk(rule.cssRules);
  }
}
var done = /* @__PURE__ */ new WeakSet();
function walkShadows(sheet) {
  if (!sheet || done.has(sheet) || !sheet.href || new URL(sheet.href).origin !== location.origin) return;
  const rules = [...sheet.cssRules];
  for (const rule of rules) if (rule instanceof CSSImportRule) walkShadows(rule.styleSheet);
  walk(rules.filter((rule) => /noShadows/.test(rule.selectorText || "")));
  done.add(sheet);
}
function shieldAll() {
  for (const sheet of document.styleSheets) {
    if (/^\/(style|css\/toggle-dependent)\.css$/.test(sheet.href ? new URL(sheet.href).pathname : "")) {
      try {
        walkShadows(sheet);
      } catch {
      }
      continue;
    }
    const from = (
      /** @type {HTMLElement} */
      sheet.ownerNode
    );
    if (done.has(sheet) || !(from?.id === "custom-style" || from?.dataset?.weytheme)) continue;
    try {
      walk(sheet.cssRules);
      done.add(sheet);
    } catch {
    }
  }
}
function watchThemes() {
  new MutationObserver(shieldAll).observe(document.head, { childList: true, subtree: true, characterData: true });
  document.head.addEventListener("load", shieldAll, true);
  shieldAll();
}

// index.js
var version = "";
function start(host) {
  connect(host);
  ({ version } = host);
  startLayout();
  startSharing();
  centerFaces();
  keepChoices();
  room();
  watchLook();
  watchMenus();
  watchThemes();
}
var packsStarted = () => followVnMode();
var themesReady = () => noticeChoice();
function place3(name, box2, info) {
  if (name === "options-theme") fill("theme", box2);
  if (name === "options-shared") fill("shared", box2);
}
var layouts = () => [];
var currentLayout = () => "";
var useLayout = async (id) => false;
var themeTools = (id) => forTheme(id, version);
export {
  back,
  closed,
  currentLayout,
  discordLayoutActive,
  layouts,
  openModal,
  openShare,
  packsStarted,
  picture2 as picture,
  place3 as place,
  refresh2 as refresh,
  sharedHooks,
  start,
  themeTools,
  themesReady,
  useLayout
};
/*! modern-screenshot 4.7.0, https://github.com/qq15725/modern-screenshot
The MIT License (MIT)

Copyright (c) 2021-present wxm

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/
