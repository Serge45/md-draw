(function () {
  'use strict';

  if (window.__mdoInitialized) {
    return;
  }
  window.__mdoInitialized = true;

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var XHTML_NS = 'http://www.w3.org/1999/xhtml';
  var LASER_FADE_MS = 1500;
  var MAX_HISTORY = 100;
  var MAX_CANVAS_DIM = 16384;
  var MAX_CANVAS_AREA = 128 * 1024 * 1024;
  var ERASER_CLICK_THRESHOLD = 5;
  var MIN_POINT_DIST = 1.5;
  var EMA_CURRENT_WEIGHT = 0.68;
  var MAGNETIC_SNAP_RAD = (6 * Math.PI) / 180;
  var STORAGE_PREFIX = 'mdo.doc.v1.';
  var STORAGE_INDEX_KEY = 'mdo.doc.index.v1';
  var STORAGE_AUTOSAVE_KEY = 'mdo.autosave';
  var MAX_STORED_DOCS = 30;
  var SAVE_DEBOUNCE_MS = 280;
  var ANCHOR_BLOCK_SELECTOR = 'h1, h2, h3, h4, h5, h6, p, pre, table, blockquote, li, img, figure, hr';

  var PALETTE = [
    { id: 'red', value: '#EF4444', className: 'mdo-color-red' },
    { id: 'blue', value: '#3B82F6', className: 'mdo-color-blue' },
    { id: 'green', value: '#22C55E', className: 'mdo-color-green' },
    { id: 'yellow', value: '#FACC15', className: 'mdo-color-yellow' },
    { id: 'adaptive', value: 'adaptive', className: 'mdo-color-adaptive' }
  ];

  var SIZE_MAP = {
    pen: [2.5, 4.5, 8],
    highlighter: [14, 22, 32],
    arrow: [2.5, 4.5, 8],
    rect: [2.5, 4.5, 8],
    text: [14, 18, 26],
    badge: [12, 16, 22],
    laser: [3.5, 5, 7],
    eraser: [10, 18, 30]
  };

  var TOOL_IDS = ['select', 'pen', 'highlighter', 'arrow', 'rect', 'text', 'badge', 'laser', 'eraser'];

  var I18N = {
    en: {
      modeBrowse: 'Browse',
      modeDraw: 'Draw',
      modeBrowseTitle: 'Browse Mode (click to enter Draw Mode, shortcut Alt+D)',
      modeDrawTitle: 'Draw Mode (click to return to Browse Mode, shortcut Alt+D / Esc)',
      toastDraw: 'Draw Mode (press Esc to return to Browse)',
      toastBrowse: 'Browse Mode (text selection & links enabled)',
      toastCleared: 'Cleared all strokes',
      toolbarAria: 'Markdown Draw Overlay Toolbar',
      collapseToolbar: 'Collapse toolbar',
      expandToolbar: 'Expand toolbar',
      tools: {
        select: 'Select, Move & Resize (V · drag corners to resize, click colors/sizes to restyle, Del to delete)',
        pen: 'Pen (hold Shift for straight line)',
        highlighter: 'Highlighter (hold Shift for straight line)',
        arrow: 'Arrow (hold Shift for 15° snap)',
        rect: 'Rectangle (hold Shift for square)',
        text: 'Text Note (T · click to type, Enter to save, Shift+Enter new line)',
        badge: 'Step Badge (click to stamp ①②③, Shift+click resets to ①)',
        laser: 'Laser Pointer (auto-fades in 1.5s)',
        eraser: 'Eraser (click stroke/shape to delete / drag to erase)'
      },
      colors: {
        red: 'Red',
        blue: 'Blue',
        green: 'Green',
        yellow: 'Yellow',
        adaptive: 'Adaptive Black/White'
      },
      sizePrefix: 'Stroke size: ',
      sizes: ['Small', 'Medium', 'Large'],
      undoTitle: 'Undo (Ctrl/Cmd+Z)',
      undoAria: 'Undo',
      redoTitle: 'Redo (Ctrl/Cmd+Y)',
      redoAria: 'Redo',
      clearTitle: 'Clear all strokes',
      clearAria: 'Clear all strokes',
      hideAnnotationsTitle: 'Hide annotations (Alt+H)',
      showAnnotationsTitle: 'Show hidden annotations (Alt+H)',
      toastAnnotationsHidden: 'Annotations hidden (press Alt+H to show)',
      toastAnnotationsShown: 'Annotations visible',
      exportTitle: 'Export annotated PNG screenshot & copy to clipboard',
      exportAria: 'Export PNG screenshot',
      moreTitle: 'Storage & annotation file options',
      moreAria: 'More options',
      autoSaveLabel: 'Auto-save per file',
      onLabel: 'ON',
      offLabel: 'OFF',
      exportJsonLabel: 'Export annotations (.mdo.json)',
      importJsonLabel: 'Import annotations (.mdo.json)',
      toastAutoSaveOn: 'Per-file auto-save enabled',
      toastAutoSaveOff: 'Per-file auto-save disabled',
      toastJsonExported: 'Exported annotations (.mdo.json)',
      toastJsonImported: 'Imported {0} annotation(s)',
      toastJsonInvalid: 'Invalid .mdo.json annotation file',
      toastExportedBoth: 'PNG downloaded & copied to clipboard',
      toastExportedFileOnly: 'PNG downloaded',
      toastExportedFallbackBoth: 'Strict CSP: exported annotation layer PNG & copied',
      toastExportedFallbackFileOnly: 'Strict CSP: exported annotation layer PNG',
      toastExportFailed: 'Failed to export PNG screenshot',
      langBadge: 'EN',
      langSwitchTitle: 'Language: English (click to switch to 繁體中文)'
    },
    'zh-TW': {
      modeBrowse: '瀏覽',
      modeDraw: '繪圖',
      modeBrowseTitle: '目前為瀏覽模式（點擊進入繪圖，快捷鍵 Alt+D）',
      modeDrawTitle: '目前為繪圖模式（點擊切換回瀏覽，快捷鍵 Alt+D / Esc）',
      toastDraw: '繪圖模式 (按 Esc 退回瀏覽)',
      toastBrowse: '瀏覽模式 (可正常選取與點擊連結)',
      toastCleared: '已清空所有筆跡',
      toolbarAria: 'Markdown Draw Overlay 工具列',
      collapseToolbar: '收合標註工具列',
      expandToolbar: '展開標註工具列',
      tools: {
        select: '選取、移動與縮放 (V · 拖曳四角縮放，點色盤/粗細改樣式，Delete 刪除)',
        pen: '畫筆 (Pen · 按住 Shift 可拉直線)',
        highlighter: '螢光筆 (Highlighter · 按住 Shift 可拉直線)',
        arrow: '箭頭 (Arrow · 按住 Shift 鎖定 15°)',
        rect: '矩形框 (Rectangle · 按住 Shift 鎖定正方形)',
        text: '文字標籤 (Text · T · 點擊輸入，Enter 送出，Shift+Enter 換行)',
        badge: '步驟編號 (Badge · 點擊蓋 ①②③，按住 Shift 重設為 ①)',
        laser: '雷射筆 (Laser Pointer · 1.5秒自動漸隱)',
        eraser: '橡皮擦 (Eraser · 點擊刪整條 / 拖曳局部擦除)'
      },
      colors: {
        red: '紅色',
        blue: '藍色',
        green: '綠色',
        yellow: '黃色',
        adaptive: '自適應黑/白'
      },
      sizePrefix: '筆刷粗細：',
      sizes: ['細', '中', '粗'],
      undoTitle: '復原 (Ctrl/Cmd+Z)',
      undoAria: '復原',
      redoTitle: '重做 (Ctrl/Cmd+Y)',
      redoAria: '重做',
      clearTitle: '一鍵清空所有筆跡',
      clearAria: '清空所有筆跡',
      hideAnnotationsTitle: '暫時隱藏標註 (Alt+H)',
      showAnnotationsTitle: '顯示已隱藏的標註 (Alt+H)',
      toastAnnotationsHidden: '已暫時隱藏標註 (按 Alt+H 顯示)',
      toastAnnotationsShown: '已顯示標註',
      exportTitle: '匯出標註截圖 PNG（同時嘗試複製進剪貼簿）',
      exportAria: '匯出標註截圖',
      moreTitle: '筆跡記憶與 .mdo.json 匯出/匯入',
      moreAria: '更多選項',
      autoSaveLabel: '依文件自動記憶',
      onLabel: '開',
      offLabel: '關',
      exportJsonLabel: '匯出標註檔 (.mdo.json)',
      importJsonLabel: '匯入標註檔 (.mdo.json)',
      toastAutoSaveOn: '已開啟依文件自動記憶',
      toastAutoSaveOff: '已關閉依文件自動記憶',
      toastJsonExported: '已匯出標註檔 (.mdo.json)',
      toastJsonImported: '已匯入 {0} 筆標註',
      toastJsonInvalid: '無效的 .mdo.json 標註檔案',
      toastExportedBoth: '已下載 PNG 截圖並複製到剪貼簿',
      toastExportedFileOnly: '已下載 PNG 截圖',
      toastExportedFallbackBoth: '受 Webview CSP 限制：已改為匯出標註圖層 PNG 並複製',
      toastExportedFallbackFileOnly: '受 Webview CSP 限制：已改為匯出標註圖層 PNG',
      toastExportFailed: '匯出 PNG 截圖失敗',
      langBadge: '中',
      langSwitchTitle: '語言：繁體中文（點擊切換為 English）'
    }
  };

  function detectInitialLocale() {
    var attrLang = document.documentElement
      ? document.documentElement.getAttribute('data-mdo-lang')
      : '';
    var forced = attrLang || window.__mdoLang || '';
    if (forced === 'en' || forced === 'zh-TW') {
      return forced;
    }
    try {
      var saved = window.localStorage ? window.localStorage.getItem('mdo.lang') : '';
      if (saved === 'en' || saved === 'zh-TW') {
        return saved;
      }
    } catch (_err) {
      // Ignore storage access errors in sandboxed webviews
    }
    var navLang =
      (typeof navigator !== 'undefined' &&
        (navigator.language || (navigator.languages && navigator.languages[0]))) ||
      (document.documentElement ? document.documentElement.lang : '') ||
      'en';
    return String(navLang).toLowerCase().indexOf('zh') === 0 ? 'zh-TW' : 'en';
  }

  function loadAutoSavePref() {
    try {
      if (window.localStorage) {
        return window.localStorage.getItem(STORAGE_AUTOSAVE_KEY) !== '0';
      }
    } catch (_err) {
      // Ignore storage access errors in sandboxed webviews
    }
    return true;
  }

  var state = {
    lang: detectInitialLocale(),
    mode: 'browse', // 'browse' | 'draw'
    tool: 'pen', // 'pen' | 'highlighter' | 'arrow' | 'rect' | 'laser' | 'eraser'
    sizeIndex: 1, // 0 = S, 1 = M, 2 = L
    toolColors: {
      pen: '#EF4444',
      highlighter: '#FACC15',
      laser: '#EF4444'
    },
    strokes: [],
    undoStack: [],
    redoStack: [],
    laserStrokes: [],
    collapsed: false,
    autoSave: loadAutoSavePref(),
    popoverOpen: false,
    isExporting: false,
    annotationsHidden: false
  };

  function msg() {
    return I18N[state.lang] || I18N.en;
  }

  // Runtime interaction state
  var activeStroke = null;
  var activeLaserStroke = null;
  var activePointerId = null;

  var erasePreSnapshot = null;
  var eraseDidMutate = false;
  var eraseStartPt = null;
  var eraseLastPt = null;
  var eraseMaxDist = 0;
  var hoverPt = null;
  var isShiftPressed = false;

  var selectedIndices = [];
  var selectMode = null; // null | 'drag' | 'marquee'
  var selectStartPt = null;
  var selectCurrentPt = null;
  var selectMarqueeBase = [];
  var selectDragDx = 0;
  var selectDragDy = 0;
  var selectDidMove = false;
  var selectResizeHandle = null; // null | 'nw' | 'ne' | 'se' | 'sw'
  var selectResizeOrigBBox = null;
  var selectResizeAnchor = null;
  var selectResizeScaleX = 1;
  var selectResizeScaleY = 1;
  var selectDragCopy = false;
  var selectRotateCenter = null;
  var selectRotateStartAngle = 0;
  var selectRotateDelta = 0;
  var selectEndpointWhich = null; // null | 'start' | 'end'
  var selectEndpointPt = null;
  var copiedStrokes = [];
  var pasteCount = 0;
  var activeTextEdit = null; // { x, y, editIndex, color, width }

  var cssWidth = 0;
  var cssHeight = 0;
  var effectiveDpr = 1;
  var resizeRafId = 0;
  var laserRafId = 0;
  var toastTimerId = 0;
  var saveTimerId = 0;
  var isReattaching = false;
  var resizeObserver = null;
  var observedMpePreviewEl = null;
  var currentDocRawId = '';
  var currentDocKey = '';

  // DOM references
  var canvasLayer = null;
  var staticCanvas = null;
  var liveCanvas = null;
  var textInputEl = null;
  var staticCtx = null;
  var liveCtx = null;

  var toolbar = null;
  var modeBtn = null;
  var modeLabel = null;
  var collapseBtn = null;
  var toastEl = null;
  var popoverEl = null;
  var fileInputEl = null;

  var toolButtons = {};
  var colorButtons = {};
  var sizeButtons = [];
  var undoBtn = null;
  var redoBtn = null;
  var clearBtn = null;
  var visibilityBtn = null;
  var exportBtn = null;
  var langBtn = null;
  var moreBtn = null;
  var autoSaveItem = null;
  var autoSaveLabelEl = null;
  var autoSaveBadge = null;
  var exportJsonItem = null;
  var importJsonItem = null;

  function createSvgIcon(paths) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    for (var i = 0; i < paths.length; i++) {
      var spec = paths[i];
      var el = document.createElementNS(SVG_NS, spec.tag || 'path');
      for (var attr in spec) {
        if (attr !== 'tag' && Object.prototype.hasOwnProperty.call(spec, attr)) {
          el.setAttribute(attr, spec[attr]);
        }
      }
      svg.appendChild(el);
    }
    return svg;
  }

  function getToolIcon(toolId) {
    if (toolId === 'select') {
      return createSvgIcon([{ d: 'M4 4l7.07 17 2.51-7.39L21 11.07z' }]);
    }
    if (toolId === 'pen') {
      return createSvgIcon([
        { d: 'M12 20h9' },
        { d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z' }
      ]);
    }
    if (toolId === 'highlighter') {
      return createSvgIcon([
        { d: 'm9 11-6 6v3h9l3-3' },
        { d: 'm22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4' }
      ]);
    }
    if (toolId === 'arrow') {
      return createSvgIcon([
        { d: 'M5 19 19 5' },
        { d: 'M11 5h8v8' }
      ]);
    }
    if (toolId === 'rect') {
      return createSvgIcon([
        { tag: 'rect', x: '4', y: '5', width: '16', height: '14', rx: '2' }
      ]);
    }
    if (toolId === 'text') {
      return createSvgIcon([
        { d: 'M4 7V4h16v3' },
        { d: 'M9 20h6' },
        { d: 'M12 4v16' }
      ]);
    }
    if (toolId === 'badge') {
      return createSvgIcon([
        { tag: 'circle', cx: '12', cy: '12', r: '9' },
        { d: 'M10.5 9.5 12 8v8' },
        { d: 'M10.5 16h3' }
      ]);
    }
    if (toolId === 'laser') {
      return createSvgIcon([
        { tag: 'circle', cx: '12', cy: '12', r: '3' },
        { d: 'M12 2v3' },
        { d: 'M12 19v3' },
        { d: 'M2 12h3' },
        { d: 'M19 12h3' },
        { d: 'm4.93 4.93 2.12 2.12' },
        { d: 'm16.95 16.95 2.12 2.12' },
        { d: 'm19.07 4.93-2.12 2.12' },
        { d: 'm7.05 16.95-2.12 2.12' }
      ]);
    }
    return createSvgIcon([
      { d: 'm7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21' },
      { d: 'M22 21H7' },
      { d: 'm5 11 9 9' }
    ]);
  }

  function getActionIcon(action) {
    if (action === 'undo') {
      return createSvgIcon([
        { d: 'M9 14 4 9l5-5' },
        { d: 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11' }
      ]);
    }
    if (action === 'redo') {
      return createSvgIcon([
        { d: 'm15 14 5-5-5-5' },
        { d: 'M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13' }
      ]);
    }
    if (action === 'clear') {
      return createSvgIcon([
        { d: 'M3 6h18' },
        { d: 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6' },
        { d: 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2' }
      ]);
    }
    if (action === 'eye') {
      return createSvgIcon([
        { d: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z' },
        { tag: 'circle', cx: '12', cy: '12', r: '3' }
      ]);
    }
    if (action === 'eye-off') {
      return createSvgIcon([
        { d: 'M9.88 9.88a3 3 0 1 0 4.24 4.24' },
        { d: 'M10.73 5.08A10.43 10.43 0 0 1 12 5c6.4 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68' },
        { d: 'M6.61 6.61A13.526 13.526 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61' },
        { d: 'M2 2l20 20' }
      ]);
    }
    if (action === 'export') {
      return createSvgIcon([
        { d: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z' },
        { tag: 'circle', cx: '12', cy: '13', r: '3' }
      ]);
    }
    if (action === 'more') {
      return createSvgIcon([
        { tag: 'circle', cx: '5', cy: '12', r: '1.5', fill: 'currentColor', stroke: 'none' },
        { tag: 'circle', cx: '12', cy: '12', r: '1.5', fill: 'currentColor', stroke: 'none' },
        { tag: 'circle', cx: '19', cy: '12', r: '1.5', fill: 'currentColor', stroke: 'none' }
      ]);
    }
    if (action === 'collapse') {
      return createSvgIcon([
        { d: 'm9 18 6-6-6-6' }
      ]);
    }
    return createSvgIcon([
      { d: 'M12 20h9' },
      { d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z' }
    ]);
  }

  function parseCssRgb(colorStr) {
    if (!colorStr) {
      return null;
    }
    var match = colorStr.match(
      /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i
    );
    if (!match) {
      return null;
    }
    return {
      r: Number(match[1]),
      g: Number(match[2]),
      b: Number(match[3]),
      a: match[4] !== undefined ? Number(match[4]) : 1
    };
  }

  function isLightSurface() {
    var candidates = [
      document.querySelector('.crossnote[data-for="preview"]'),
      document.body,
      document.documentElement
    ];
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (!el || typeof window.getComputedStyle !== 'function') {
        continue;
      }
      var parsed = parseCssRgb(window.getComputedStyle(el).backgroundColor);
      if (parsed && parsed.a > 0.1) {
        var luminance = 0.299 * parsed.r + 0.587 * parsed.g + 0.114 * parsed.b;
        return luminance > 150;
      }
    }

    var body = document.body;
    if (!body) {
      return false;
    }
    return (
      body.classList.contains('vscode-light') ||
      body.classList.contains('vscode-high-contrast-light')
    );
  }

  function resolveColor(colorValue) {
    if (colorValue === 'adaptive') {
      return isLightSurface() ? '#1E293B' : '#F8FAFC';
    }
    return colorValue;
  }

  function getActiveColor() {
    if (state.tool === 'highlighter') {
      return state.toolColors.highlighter;
    }
    if (state.tool === 'laser') {
      return state.toolColors.laser;
    }
    return state.toolColors.pen;
  }

  function getActiveWidth() {
    var widths = SIZE_MAP[state.tool] || SIZE_MAP.pen;
    return widths[state.sizeIndex] !== undefined ? widths[state.sizeIndex] : widths[1];
  }

  function showToast(message) {
    if (!toastEl) {
      return;
    }
    toastEl.textContent = message;
    toastEl.classList.add('mdo-toast-visible');
    if (toastTimerId) {
      clearTimeout(toastTimerId);
    }
    toastTimerId = setTimeout(function () {
      if (toastEl) {
        toastEl.classList.remove('mdo-toast-visible');
      }
      toastTimerId = 0;
    }, 1300);
  }

  function pushUndoSnapshot(snapshot) {
    state.undoStack.push(snapshot);
    if (state.undoStack.length > MAX_HISTORY) {
      state.undoStack.shift();
    }
    state.redoStack = [];
  }

  function undo() {
    if (state.undoStack.length === 0) {
      return;
    }
    state.redoStack.push(state.strokes.slice());
    if (state.redoStack.length > MAX_HISTORY) {
      state.redoStack.shift();
    }
    state.strokes = state.undoStack.pop();
    clearSelection();
    reconcileStrokesToAnchors();
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
    scheduleSaveStrokes();
  }

  function redo() {
    if (state.redoStack.length === 0) {
      return;
    }
    state.undoStack.push(state.strokes.slice());
    if (state.redoStack.length > MAX_HISTORY) {
      state.redoStack.shift();
    }
    state.strokes = state.redoStack.pop();
    clearSelection();
    reconcileStrokesToAnchors();
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
    scheduleSaveStrokes();
  }

  function clearAll() {
    if (state.strokes.length === 0) {
      return;
    }
    pushUndoSnapshot(state.strokes.slice());
    state.strokes = [];
    state.annotationsHidden = false;
    clearSelection();
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
    scheduleSaveStrokes();
    showToast(msg().toastCleared);
  }

  function setMode(nextMode, withToast) {
    if (state.mode === nextMode) {
      return;
    }
    if (nextMode === 'browse') {
      commitTextEditor();
      cancelOrCommitInFlightInteraction();
      clearSelection();
      hoverPt = null;
      if (canvasLayer) {
        canvasLayer.classList.add('mdo-pointer-outside');
      }
      renderLiveCanvas();
    }
    state.mode = nextMode;
    updateUI();
    if (withToast) {
      showToast(nextMode === 'draw' ? msg().toastDraw : msg().toastBrowse);
    }
  }

  function toggleMode(withToast) {
    setMode(state.mode === 'draw' ? 'browse' : 'draw', withToast);
  }

  function setTool(nextTool) {
    if (nextTool !== 'text') {
      commitTextEditor();
    }
    if (nextTool !== 'select') {
      clearSelection();
    }
    state.tool = nextTool;
    if (state.mode !== 'draw') {
      setMode('draw', false);
    } else {
      updateUI();
      renderLiveCanvas();
    }
  }

  function selectColor(colorValue) {
    if (state.tool === 'select' && selectedIndices.length > 0) {
      var changedColor = false;
      var nextStrokes = [];
      for (var i = 0; i < state.strokes.length; i++) {
        if (isIndexSelected(i) && state.strokes[i].color !== colorValue) {
          changedColor = true;
          nextStrokes.push(cloneStrokeStyled(state.strokes[i], colorValue, null));
        } else {
          nextStrokes.push(state.strokes[i]);
        }
      }
      if (changedColor) {
        pushUndoSnapshot(state.strokes.slice());
        state.strokes = nextStrokes;
        renderStaticCanvas();
        scheduleSaveStrokes();
      }
      updateUI();
      renderLiveCanvas();
      return;
    }

    if (state.tool === 'highlighter') {
      state.toolColors.highlighter = colorValue;
    } else if (state.tool === 'laser') {
      state.toolColors.laser = colorValue;
    } else {
      state.toolColors.pen = colorValue;
      if (state.tool === 'eraser' || state.tool === 'select') {
        clearSelection();
        state.tool = 'pen';
      }
    }
    if (state.mode !== 'draw') {
      state.mode = 'draw';
    }
    updateUI();
    renderLiveCanvas();
  }

  function selectSize(index) {
    state.sizeIndex = index;
    if (state.tool === 'select' && selectedIndices.length > 0) {
      var changedSize = false;
      var nextStrokes = [];
      for (var i = 0; i < state.strokes.length; i++) {
        var stroke = state.strokes[i];
        if (isIndexSelected(i)) {
          var widths = SIZE_MAP[stroke.tool] || SIZE_MAP.pen;
          var targetW = widths[index] !== undefined ? widths[index] : widths[1];
          if (Math.abs(stroke.width - targetW) > 0.05) {
            changedSize = true;
            nextStrokes.push(cloneStrokeStyled(stroke, null, targetW));
          } else {
            nextStrokes.push(stroke);
          }
        } else {
          nextStrokes.push(stroke);
        }
      }
      if (changedSize) {
        pushUndoSnapshot(state.strokes.slice());
        state.strokes = nextStrokes;
        renderStaticCanvas();
        scheduleSaveStrokes();
      }
    }
    updateUI();
    renderLiveCanvas();
  }

  function toggleAnnotationsHidden(withToast) {
    state.annotationsHidden = !state.annotationsHidden;
    if (state.annotationsHidden) {
      commitTextEditor();
      cancelOrCommitInFlightInteraction();
      clearSelection();
      renderLiveCanvas();
    }
    updateUI();
    if (withToast) {
      showToast(state.annotationsHidden ? msg().toastAnnotationsHidden : msg().toastAnnotationsShown);
    }
  }

  function closePopover() {
    if (!state.popoverOpen) {
      return;
    }
    state.popoverOpen = false;
    updateUI();
  }

  function togglePopover() {
    state.popoverOpen = !state.popoverOpen;
    updateUI();
  }

  function toggleCollapsed() {
    state.collapsed = !state.collapsed;
    if (state.collapsed) {
      state.popoverOpen = false;
    }
    updateUI();
  }

  // Geometry & Smooth Curve Rendering
  function dist(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function distToSegmentSq(p, a, b) {
    var l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
    if (l2 === 0) {
      return (p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y);
    }
    var t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
    if (t < 0) {
      t = 0;
    } else if (t > 1) {
      t = 1;
    }
    var projX = a.x + t * (b.x - a.x);
    var projY = a.y + t * (b.y - a.y);
    return (p.x - projX) * (p.x - projX) + (p.y - projY) * (p.y - projY);
  }

  function distPointToPolyline(pt, points) {
    if (!points || points.length === 0) {
      return Infinity;
    }
    if (points.length === 1) {
      return dist(pt, points[0]);
    }
    var minSq = Infinity;
    for (var i = 0; i < points.length - 1; i++) {
      var sq = distToSegmentSq(pt, points[i], points[i + 1]);
      if (sq < minSq) {
        minSq = sq;
      }
    }
    return Math.sqrt(minSq);
  }

  function getStrokeBBox(points) {
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }

  function densifyPoints(points, maxStep) {
    if (points.length <= 1) {
      return points.slice();
    }
    var result = [points[0]];
    for (var i = 1; i < points.length; i++) {
      var prev = points[i - 1];
      var curr = points[i];
      var d = dist(prev, curr);
      if (d > maxStep) {
        var steps = Math.ceil(d / maxStep);
        for (var s = 1; s < steps; s++) {
          var t = s / steps;
          result.push({
            x: prev.x + (curr.x - prev.x) * t,
            y: prev.y + (curr.y - prev.y) * t
          });
        }
      }
      result.push(curr);
    }
    return result;
  }

  function drawSmoothPath(ctx, points, width) {
    if (!points || points.length === 0) {
      return;
    }
    if (points.length === 1) {
      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, width / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    if (points.length === 2) {
      ctx.lineTo(points[1].x, points[1].y);
      ctx.stroke();
      return;
    }
    var mid0X = (points[0].x + points[1].x) * 0.5;
    var mid0Y = (points[0].y + points[1].y) * 0.5;
    ctx.lineTo(mid0X, mid0Y);
    for (var i = 1; i < points.length - 1; i++) {
      var midX = (points[i].x + points[i + 1].x) * 0.5;
      var midY = (points[i].y + points[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    var last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  function getArrowWingPoints(start, end, width) {
    var len = dist(start, end);
    if (len < 4) {
      return null;
    }
    var angle = Math.atan2(end.y - start.y, end.x - start.x);
    var headLen = Math.min(len * 0.45, Math.max(12, width * 3.4));
    var headAngle = Math.PI / 6;
    return [
      {
        x: end.x - headLen * Math.cos(angle - headAngle),
        y: end.y - headLen * Math.sin(angle - headAngle)
      },
      {
        x: end.x - headLen * Math.cos(angle + headAngle),
        y: end.y - headLen * Math.sin(angle + headAngle)
      }
    ];
  }

  function rotatePointAround(pt, cx, cy, angle) {
    var cos = Math.cos(angle);
    var sin = Math.sin(angle);
    var dx = pt.x - cx;
    var dy = pt.y - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos
    };
  }

  function drawRoundedRectStroke(ctx, start, end) {
    var x = Math.min(start.x, end.x);
    var y = Math.min(start.y, end.y);
    var w = Math.abs(end.x - start.x);
    var h = Math.abs(end.y - start.y);
    if (w < 0.5 && h < 0.5) {
      return;
    }
    var r = Math.min(6, w * 0.15, h * 0.15);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.stroke();
  }

  function getNextBadgeNumber(resetToOne) {
    if (resetToOne) {
      return 1;
    }
    for (var i = state.strokes.length - 1; i >= 0; i--) {
      var s = state.strokes[i];
      if (s && s.kind === 'badge' && typeof s.number === 'number' && s.number >= 1) {
        return s.number + 1;
      }
    }
    return 1;
  }

  function getBadgeContrastTextColor(resolvedHex) {
    if (typeof resolvedHex === 'string') {
      var m = resolvedHex.match(/^#([0-9a-f]{6})$/i);
      if (m) {
        var n = parseInt(m[1], 16);
        var r = (n >> 16) & 255;
        var g = (n >> 8) & 255;
        var b = n & 255;
        var lum = 0.299 * r + 0.587 * g + 0.114 * b;
        return lum > 165 ? '#1E293B' : '#FFFFFF';
      }
    }
    return '#FFFFFF';
  }

  function getTextFont(fontSize) {
    var family = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    if (textInputEl && typeof window.getComputedStyle === 'function') {
      var computedFamily = window.getComputedStyle(textInputEl).fontFamily;
      if (computedFamily) {
        family = computedFamily;
      }
    }
    return '600 ' + fontSize + 'px ' + family;
  }

  function getTextMetricsBox(stroke) {
    var fontSize = stroke.width || 18;
    var lines = String(stroke.text || '').split('\n');
    var lineHeight = Math.round(fontSize * 1.3);
    var maxW = 0;
    if (staticCtx) {
      staticCtx.save();
      staticCtx.font = getTextFont(fontSize);
      for (var i = 0; i < lines.length; i++) {
        var w = staticCtx.measureText(lines[i]).width;
        if (w > maxW) {
          maxW = w;
        }
      }
      staticCtx.restore();
    } else {
      for (var j = 0; j < lines.length; j++) {
        var approxW = lines[j].length * fontSize * 0.6;
        if (approxW > maxW) {
          maxW = approxW;
        }
      }
    }
    return {
      x: stroke.x || 0,
      y: stroke.y || 0,
      width: Math.max(12, maxW),
      height: Math.max(lineHeight, lines.length * lineHeight),
      lines: lines,
      lineHeight: lineHeight
    };
  }

  function drawCommittedStroke(ctx, stroke) {
    if (!stroke) {
      return;
    }
    var kind = stroke.kind || 'freehand';
    var resolved = resolveColor(stroke.color);
    ctx.save();
    ctx.globalAlpha = stroke.opacity;
    ctx.strokeStyle = resolved;
    ctx.fillStyle = resolved;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (kind === 'badge') {
      var bx = stroke.x;
      var by = stroke.y;
      var br = stroke.width;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = resolved;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isLightSurface() ? 'rgba(255, 255, 255, 0.9)' : 'rgba(15, 23, 42, 0.85)';
      ctx.stroke();

      ctx.fillStyle = getBadgeContrastTextColor(resolved);
      ctx.font = '700 ' + Math.round(br * 1.1) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(stroke.number || 1), bx, by + 0.5);
    } else if (kind === 'text') {
      var m = getTextMetricsBox(stroke);
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        var tcx = m.x + m.width * 0.5;
        var tcy = m.y + m.height * 0.5;
        ctx.translate(tcx, tcy);
        ctx.rotate(stroke.rotation);
        ctx.translate(-tcx, -tcy);
      }
      ctx.font = getTextFont(stroke.width || 18);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2.5, (stroke.width || 18) * 0.16);
      ctx.strokeStyle = isLightSurface() ? 'rgba(255, 255, 255, 0.84)' : 'rgba(15, 23, 42, 0.84)';
      ctx.fillStyle = resolved;
      for (var li = 0; li < m.lines.length; li++) {
        var ly = m.y + li * m.lineHeight + m.lineHeight * 0.5;
        ctx.strokeText(m.lines[li], m.x, ly);
        ctx.fillText(m.lines[li], m.x, ly);
      }
    } else if (kind === 'line' && stroke.start && stroke.end) {
      ctx.beginPath();
      ctx.moveTo(stroke.start.x, stroke.start.y);
      ctx.lineTo(stroke.end.x, stroke.end.y);
      ctx.stroke();
    } else if (kind === 'arrow' && stroke.start && stroke.end) {
      ctx.beginPath();
      ctx.moveTo(stroke.start.x, stroke.start.y);
      ctx.lineTo(stroke.end.x, stroke.end.y);
      ctx.stroke();
      var wings = getArrowWingPoints(stroke.start, stroke.end, stroke.width);
      if (wings) {
        ctx.beginPath();
        ctx.moveTo(wings[0].x, wings[0].y);
        ctx.lineTo(stroke.end.x, stroke.end.y);
        ctx.lineTo(wings[1].x, wings[1].y);
        ctx.stroke();
      }
    } else if (kind === 'rect' && stroke.start && stroke.end) {
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        var rcx = (stroke.start.x + stroke.end.x) * 0.5;
        var rcy = (stroke.start.y + stroke.end.y) * 0.5;
        ctx.translate(rcx, rcy);
        ctx.rotate(stroke.rotation);
        ctx.translate(-rcx, -rcy);
      }
      drawRoundedRectStroke(ctx, stroke.start, stroke.end);
    } else if (stroke.points && stroke.points.length > 0) {
      drawSmoothPath(ctx, stroke.points, stroke.width);
    }

    ctx.restore();
  }

  function drawLaserStroke(ctx, laserStroke, alpha) {
    if (!laserStroke || !laserStroke.points || laserStroke.points.length === 0 || alpha <= 0) {
      return;
    }
    var glowColor = resolveColor(laserStroke.color || '#EF4444');
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer glow pass
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = glowColor;
    ctx.fillStyle = glowColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 14;
    ctx.lineWidth = laserStroke.width * 1.45;
    drawSmoothPath(ctx, laserStroke.points, laserStroke.width * 1.45);

    // Inner bright core pass
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 4;
    ctx.lineWidth = laserStroke.width * 0.48;
    drawSmoothPath(ctx, laserStroke.points, laserStroke.width * 0.48);

    ctx.restore();
  }

  function drawToolCursor(ctx, pt) {
    if (!pt || state.mode !== 'draw' || state.tool === 'select' || state.tool === 'text') {
      return;
    }
    var width = getActiveWidth();
    var color = resolveColor(getActiveColor());
    var isLight = isLightSurface();
    var contrastStroke = isLight
      ? 'rgba(15, 23, 42, 0.72)'
      : 'rgba(248, 250, 252, 0.85)';

    ctx.save();

    if (state.tool === 'badge') {
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, width, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = contrastStroke;
      ctx.stroke();

      ctx.fillStyle = getBadgeContrastTextColor(color);
      ctx.font = '700 ' + Math.round(width * 1.1) + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(getNextBadgeNumber(isShiftPressed)), pt.x, pt.y + 0.5);
      ctx.restore();
      return;
    }

    if (state.tool === 'eraser') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, width, 0, Math.PI * 2);
      ctx.fillStyle = isLight
        ? 'rgba(0, 0, 0, 0.08)'
        : 'rgba(255, 255, 255, 0.10)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = contrastStroke;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (state.tool === 'laser') {
      var laserR = Math.max(3.5, width * 0.95);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, laserR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(10, width * 2.4);
      ctx.globalAlpha = 0.95;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1.5, laserR * 0.45), 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = color;
      ctx.shadowBlur = 3;
      ctx.globalAlpha = 1;
      ctx.fill();
      ctx.restore();
      return;
    }

    if (state.tool === 'highlighter') {
      var hiR = width / 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, hiR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.35;
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = contrastStroke;
      ctx.stroke();
      ctx.restore();
      return;
    }

    var dotR = Math.max(2, width / 2);

    if (state.tool === 'arrow' || state.tool === 'rect') {
      var innerGap = dotR + 3;
      var outerReach = dotR + 8;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - outerReach);
      ctx.lineTo(pt.x, pt.y - innerGap);
      ctx.moveTo(pt.x, pt.y + innerGap);
      ctx.lineTo(pt.x, pt.y + outerReach);
      ctx.moveTo(pt.x - outerReach, pt.y);
      ctx.lineTo(pt.x - innerGap, pt.y);
      ctx.moveTo(pt.x + innerGap, pt.y);
      ctx.lineTo(pt.x + outerReach, pt.y);
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = contrastStroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = contrastStroke;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Default: pen
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = contrastStroke;
    ctx.stroke();
    ctx.restore();
  }

  function drawSelectionOverlay(ctx) {
    if (state.mode !== 'draw' || state.tool !== 'select') {
      return;
    }

    if (isSingleEndpointSelection()) {
      var epStroke = state.strokes[selectedIndices[0]];
      var epDx = selectMode === 'drag' && selectDidMove ? selectDragDx : 0;
      var epDy = selectMode === 'drag' && selectDidMove ? selectDragDy : 0;
      var pStart =
        selectMode === 'endpoint' && selectDidMove && selectEndpointWhich === 'start' && selectEndpointPt
          ? selectEndpointPt
          : { x: epStroke.start.x + epDx, y: epStroke.start.y + epDy };
      var pEnd =
        selectMode === 'endpoint' && selectDidMove && selectEndpointWhich === 'end' && selectEndpointPt
          ? selectEndpointPt
          : { x: epStroke.end.x + epDx, y: epStroke.end.y + epDy };

      ctx.save();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(pStart.x, pStart.y);
      ctx.lineTo(pEnd.x, pEnd.y);
      ctx.stroke();
      ctx.setLineDash([]);

      var epPts = [pStart, pEnd];
      for (var ep = 0; ep < epPts.length; ep++) {
        ctx.beginPath();
        ctx.arc(epPts[ep].x, epPts[ep].y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = '#3B82F6';
        ctx.stroke();
      }
      ctx.restore();
    } else {
      var bbox = null;
      if (selectMode === 'rotate' && selectDidMove) {
        bbox = getActiveRotatedBBox();
      } else if (selectMode === 'resize' && selectDidMove) {
        bbox = getActiveResizedBBox();
      } else {
        var dx = selectDidMove ? selectDragDx : 0;
        var dy = selectDidMove ? selectDragDy : 0;
        bbox = getSelectionBBox(selectedIndices, dx, dy);
      }
      if (bbox) {
        var pad = 6;
        var x = bbox.minX - pad;
        var y = bbox.minY - pad;
        var w = bbox.maxX - bbox.minX + pad * 2;
        var h = bbox.maxY - bbox.minY + pad * 2;
        ctx.save();
        ctx.fillStyle = 'rgba(59, 130, 246, 0.06)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([]);

        var rotH = getRotationHandlePos(bbox);
        if (rotH) {
          ctx.beginPath();
          ctx.moveTo(rotH.x, rotH.stemY);
          ctx.lineTo(rotH.x, rotH.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(rotH.x, rotH.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.stroke();
        }

        var hs = 8;
        var corners = getSelectionHandles(bbox);
        ctx.fillStyle = '#FFFFFF';
        for (var c = 0; c < corners.length; c++) {
          ctx.fillRect(corners[c].x - hs / 2, corners[c].y - hs / 2, hs, hs);
          ctx.strokeRect(corners[c].x - hs / 2, corners[c].y - hs / 2, hs, hs);
        }
        ctx.restore();
      }
    }

    if (selectMode === 'marquee' && selectStartPt && selectCurrentPt) {
      var mx = Math.min(selectStartPt.x, selectCurrentPt.x);
      var my = Math.min(selectStartPt.y, selectCurrentPt.y);
      var mw = Math.abs(selectCurrentPt.x - selectStartPt.x);
      var mh = Math.abs(selectCurrentPt.y - selectStartPt.y);
      ctx.save();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx, my, mw, mh);
      ctx.restore();
    }
  }

  function renderStaticCanvas() {
    if (!staticCtx || cssWidth <= 0 || cssHeight <= 0) {
      return;
    }
    staticCtx.save();
    staticCtx.setTransform(1, 0, 0, 1, 0, 0);
    staticCtx.clearRect(0, 0, staticCanvas.width, staticCanvas.height);
    staticCtx.restore();

    var hideSelected =
      !selectDragCopy &&
      (selectMode === 'drag' ||
        selectMode === 'resize' ||
        selectMode === 'rotate' ||
        selectMode === 'endpoint') &&
      selectDidMove;
    var editingIdx = activeTextEdit && activeTextEdit.editIndex >= 0 ? activeTextEdit.editIndex : -1;
    for (var i = 0; i < state.strokes.length; i++) {
      if (hideSelected && isIndexSelected(i)) {
        continue;
      }
      if (i === editingIdx) {
        continue;
      }
      drawCommittedStroke(staticCtx, state.strokes[i]);
    }
  }

  function renderLiveCanvas(now) {
    if (!liveCtx || cssWidth <= 0 || cssHeight <= 0) {
      return;
    }
    var currentTime = typeof now === 'number' ? now : performance.now();

    liveCtx.save();
    liveCtx.setTransform(1, 0, 0, 1, 0, 0);
    liveCtx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
    liveCtx.restore();

    if (
      selectMode === 'endpoint' &&
      selectDidMove &&
      selectEndpointWhich &&
      selectEndpointPt &&
      isSingleEndpointSelection()
    ) {
      drawCommittedStroke(
        liveCtx,
        cloneStrokeWithEndpoint(
          state.strokes[selectedIndices[0]],
          selectEndpointWhich,
          selectEndpointPt
        )
      );
    } else if (
      selectMode === 'rotate' &&
      selectDidMove &&
      selectRotateCenter &&
      selectedIndices.length > 0
    ) {
      for (var rt = 0; rt < selectedIndices.length; rt++) {
        var rtIdx = selectedIndices[rt];
        if (state.strokes[rtIdx]) {
          drawCommittedStroke(
            liveCtx,
            cloneStrokeRotated(
              state.strokes[rtIdx],
              selectRotateCenter.x,
              selectRotateCenter.y,
              selectRotateDelta
            )
          );
        }
      }
    } else if (selectMode === 'resize' && selectDidMove && selectResizeAnchor && selectedIndices.length > 0) {
      for (var r = 0; r < selectedIndices.length; r++) {
        var rIdx = selectedIndices[r];
        if (state.strokes[rIdx]) {
          drawCommittedStroke(
            liveCtx,
            cloneStrokeScaled(
              state.strokes[rIdx],
              selectResizeAnchor.x,
              selectResizeAnchor.y,
              selectResizeScaleX,
              selectResizeScaleY
            )
          );
        }
      }
    } else if (selectMode === 'drag' && selectDidMove && selectedIndices.length > 0) {
      liveCtx.save();
      liveCtx.translate(selectDragDx, selectDragDy);
      for (var s = 0; s < selectedIndices.length; s++) {
        var idx = selectedIndices[s];
        if (state.strokes[idx]) {
          drawCommittedStroke(liveCtx, state.strokes[idx]);
        }
      }
      liveCtx.restore();
    }

    if (activeStroke) {
      drawCommittedStroke(liveCtx, activeStroke);
    }

    for (var i = 0; i < state.laserStrokes.length; i++) {
      var lStroke = state.laserStrokes[i];
      var alpha = 1;
      if (lStroke.endedAt !== null) {
        var elapsed = currentTime - lStroke.endedAt;
        var p = Math.min(1, Math.max(0, elapsed / LASER_FADE_MS));
        alpha = (1 - p) * (1 - p);
      }
      drawLaserStroke(liveCtx, lStroke, alpha);
    }

    if (state.mode === 'draw' && state.tool === 'select') {
      drawSelectionOverlay(liveCtx);
    } else if (hoverPt) {
      drawToolCursor(liveCtx, hoverPt);
    }
  }

  function startLaserLoop() {
    if (laserRafId) {
      return;
    }
    var tick = function (now) {
      laserRafId = 0;
      var remaining = [];
      for (var i = 0; i < state.laserStrokes.length; i++) {
        var lStroke = state.laserStrokes[i];
        if (lStroke.endedAt === null || now - lStroke.endedAt < LASER_FADE_MS) {
          remaining.push(lStroke);
        }
      }
      state.laserStrokes = remaining;
      renderLiveCanvas(now);

      if (state.laserStrokes.length > 0) {
        laserRafId = requestAnimationFrame(tick);
      }
    };
    laserRafId = requestAnimationFrame(tick);
  }

  // Vector Eraser
  function getShapeSegments(stroke) {
    var kind = stroke.kind || 'freehand';
    if (!stroke.start || !stroke.end) {
      return [];
    }
    if (kind === 'line') {
      return [[stroke.start, stroke.end]];
    }
    if (kind === 'arrow') {
      var segs = [[stroke.start, stroke.end]];
      var wings = getArrowWingPoints(stroke.start, stroke.end, stroke.width);
      if (wings) {
        segs.push([wings[0], stroke.end], [wings[1], stroke.end]);
      }
      return segs;
    }
    if (kind === 'rect') {
      var minX = Math.min(stroke.start.x, stroke.end.x);
      var maxX = Math.max(stroke.start.x, stroke.end.x);
      var minY = Math.min(stroke.start.y, stroke.end.y);
      var maxY = Math.max(stroke.start.y, stroke.end.y);
      var tl = { x: minX, y: minY };
      var tr = { x: maxX, y: minY };
      var br = { x: maxX, y: maxY };
      var bl = { x: minX, y: maxY };
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        var rcx = (minX + maxX) * 0.5;
        var rcy = (minY + maxY) * 0.5;
        tl = rotatePointAround(tl, rcx, rcy, stroke.rotation);
        tr = rotatePointAround(tr, rcx, rcy, stroke.rotation);
        br = rotatePointAround(br, rcx, rcy, stroke.rotation);
        bl = rotatePointAround(bl, rcx, rcy, stroke.rotation);
      }
      return [
        [tl, tr],
        [tr, br],
        [br, bl],
        [bl, tl]
      ];
    }
    return [];
  }

  function orientationSign(a, b, c) {
    var v = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
    if (Math.abs(v) < 1e-6) {
      return 0;
    }
    return v > 0 ? 1 : 2;
  }

  function onSegmentBox(p, q, r) {
    return (
      q.x <= Math.max(p.x, r.x) &&
      q.x >= Math.min(p.x, r.x) &&
      q.y <= Math.max(p.y, r.y) &&
      q.y >= Math.min(p.y, r.y)
    );
  }

  function segmentsIntersect(a1, a2, b1, b2) {
    var o1 = orientationSign(a1, a2, b1);
    var o2 = orientationSign(a1, a2, b2);
    var o3 = orientationSign(b1, b2, a1);
    var o4 = orientationSign(b1, b2, a2);
    if (o1 !== o2 && o3 !== o4) {
      return true;
    }
    if (o1 === 0 && onSegmentBox(a1, b1, a2)) return true;
    if (o2 === 0 && onSegmentBox(a1, b2, a2)) return true;
    if (o3 === 0 && onSegmentBox(b1, a1, b2)) return true;
    if (o4 === 0 && onSegmentBox(b1, a2, b2)) return true;
    return false;
  }

  function distSegmentToSegment(a1, a2, b1, b2) {
    if (segmentsIntersect(a1, a2, b1, b2)) {
      return 0;
    }
    return Math.sqrt(
      Math.min(
        distToSegmentSq(a1, b1, b2),
        distToSegmentSq(a2, b1, b2),
        distToSegmentSq(b1, a1, a2),
        distToSegmentSq(b2, a1, a2)
      )
    );
  }

  function getAnyStrokeBBox(stroke) {
    var kind = stroke.kind || 'freehand';
    if (kind === 'badge') {
      var br = stroke.width || 16;
      return {
        minX: stroke.x - br,
        minY: stroke.y - br,
        maxX: stroke.x + br,
        maxY: stroke.y + br
      };
    }
    if (kind === 'text') {
      var m = getTextMetricsBox(stroke);
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        var tcx = m.x + m.width * 0.5;
        var tcy = m.y + m.height * 0.5;
        return getStrokeBBox([
          rotatePointAround({ x: m.x, y: m.y }, tcx, tcy, stroke.rotation),
          rotatePointAround({ x: m.x + m.width, y: m.y }, tcx, tcy, stroke.rotation),
          rotatePointAround({ x: m.x + m.width, y: m.y + m.height }, tcx, tcy, stroke.rotation),
          rotatePointAround({ x: m.x, y: m.y + m.height }, tcx, tcy, stroke.rotation)
        ]);
      }
      return {
        minX: m.x,
        minY: m.y,
        maxX: m.x + m.width,
        maxY: m.y + m.height
      };
    }
    if (kind === 'freehand') {
      return getStrokeBBox(stroke.points || []);
    }
    var segs = getShapeSegments(stroke);
    var pts = [];
    for (var i = 0; i < segs.length; i++) {
      pts.push(segs[i][0], segs[i][1]);
    }
    return getStrokeBBox(pts);
  }

  // Block Anchoring Helpers
  function hashTextShort(str) {
    var norm = String(str || '').replace(/\s+/g, ' ').trim().slice(0, 64);
    if (!norm) {
      return '';
    }
    var hash = 0x811c9dc5;
    for (var i = 0; i < norm.length; i++) {
      hash ^= norm.charCodeAt(i);
      hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0;
    }
    return ('00000000' + hash.toString(16)).slice(-8);
  }

  function isOverlayDomNode(el) {
    var cur = el;
    while (cur && cur.nodeType === 1) {
      var id = cur.id;
      if (
        id === 'mdo-canvas-layer' ||
        id === 'mdo-toolbar' ||
        id === 'mdo-toast' ||
        id === 'mdo-popover' ||
        id === 'mdo-text-input'
      ) {
        return true;
      }
      cur = cur.parentNode;
    }
    return false;
  }

  function collectAnchorBlocks() {
    if (!canvasLayer) {
      return [];
    }
    var root = document.querySelector('.crossnote[data-for="preview"]') || document.body;
    if (!root || !root.querySelectorAll) {
      return [];
    }
    var layerRect = canvasLayer.getBoundingClientRect();
    var nodes = root.querySelectorAll(ANCHOR_BLOCK_SELECTOR);
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || isOverlayDomNode(el)) {
        continue;
      }
      var rect = el.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) {
        continue;
      }
      var tag = String(el.tagName || '').toLowerCase();
      var textSrc =
        tag === 'img'
          ? el.getAttribute('alt') || el.getAttribute('src') || ''
          : el.textContent || '';
      out.push({
        index: out.length,
        tag: tag,
        line: el.getAttribute('data-line') || '',
        textHash: hashTextShort(textSrc),
        left: rect.left - layerRect.left,
        top: rect.top - layerRect.top,
        right: rect.right - layerRect.left,
        bottom: rect.bottom - layerRect.top,
        width: rect.width,
        height: rect.height
      });
    }
    return out;
  }

  function cloneAnchor(anchor) {
    if (!anchor || typeof anchor !== 'object') {
      return null;
    }
    return {
      line: anchor.line || '',
      tag: anchor.tag || '',
      index: typeof anchor.index === 'number' ? anchor.index : 0,
      textHash: anchor.textHash || '',
      refX: anchor.refX,
      refY: anchor.refY,
      refW: anchor.refW,
      refH: anchor.refH
    };
  }

  function computeAnchorForStroke(stroke, cachedBlocks) {
    if (!stroke || !canvasLayer) {
      return null;
    }
    var bbox = getAnyStrokeBBox(stroke);
    if (!isFinite(bbox.minX) || !isFinite(bbox.minY)) {
      return null;
    }
    var cx = (bbox.minX + bbox.maxX) * 0.5;
    var cy = (bbox.minY + bbox.maxY) * 0.5;
    var blocks = cachedBlocks || collectAnchorBlocks();
    if (blocks.length === 0) {
      return null;
    }

    var best = null;
    var bestArea = Infinity;
    var i;
    for (i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (
        cx >= b.left - 8 &&
        cx <= b.right + 8 &&
        cy >= b.top - 8 &&
        cy <= b.bottom + 8
      ) {
        var area = Math.max(1, b.width * b.height);
        if (area < bestArea) {
          bestArea = area;
          best = b;
        }
      }
    }

    if (!best) {
      var bestDistSq = Infinity;
      for (i = 0; i < blocks.length; i++) {
        var blk = blocks[i];
        var clampedX = Math.max(blk.left, Math.min(cx, blk.right));
        var clampedY = Math.max(blk.top, Math.min(cy, blk.bottom));
        var dx = cx - clampedX;
        var dy = cy - clampedY;
        var dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = blk;
        }
      }
    }

    if (!best) {
      return null;
    }
    return {
      line: best.line,
      tag: best.tag,
      index: best.index,
      textHash: best.textHash,
      refX: round1(best.left),
      refY: round1(best.top),
      refW: round1(best.width),
      refH: round1(best.height)
    };
  }

  function resolveAnchorBlock(anchor, blocks) {
    if (!anchor || !blocks || blocks.length === 0) {
      return null;
    }
    var i;
    var candidates = [];

    // Tier 1: data-line + tag match
    if (anchor.line) {
      for (i = 0; i < blocks.length; i++) {
        if (blocks[i].line === anchor.line && blocks[i].tag === anchor.tag) {
          candidates.push(blocks[i]);
        }
      }
      if (candidates.length === 1) {
        return candidates[0];
      }
      if (candidates.length > 1) {
        var bestCand = candidates[0];
        var bestScore = Infinity;
        for (i = 0; i < candidates.length; i++) {
          var c = candidates[i];
          var hashPenalty = anchor.textHash && c.textHash !== anchor.textHash ? 10000 : 0;
          var score = hashPenalty + Math.abs(c.index - (anchor.index || 0));
          if (score < bestScore) {
            bestScore = score;
            bestCand = c;
          }
        }
        return bestCand;
      }

      // Tier 2: data-line match
      for (i = 0; i < blocks.length; i++) {
        if (blocks[i].line === anchor.line) {
          return blocks[i];
        }
      }
    }

    // Tier 3: tag + textHash match
    if (anchor.textHash) {
      var hashMatches = [];
      for (i = 0; i < blocks.length; i++) {
        if (blocks[i].tag === anchor.tag && blocks[i].textHash === anchor.textHash) {
          hashMatches.push(blocks[i]);
        }
      }
      if (hashMatches.length > 0) {
        var closest = hashMatches[0];
        var minIdxDiff = Math.abs(closest.index - (anchor.index || 0));
        for (i = 1; i < hashMatches.length; i++) {
          var diff = Math.abs(hashMatches[i].index - (anchor.index || 0));
          if (diff < minIdxDiff) {
            minIdxDiff = diff;
            closest = hashMatches[i];
          }
        }
        return closest;
      }
    }

    // Tier 4: index + tag fallback
    if (
      typeof anchor.index === 'number' &&
      blocks[anchor.index] &&
      blocks[anchor.index].tag === anchor.tag
    ) {
      return blocks[anchor.index];
    }

    return null;
  }

  function reconcileStrokesToAnchors() {
    if (state.strokes.length === 0 || activePointerId !== null || !canvasLayer) {
      return false;
    }
    var blocks = collectAnchorBlocks();
    if (blocks.length === 0) {
      return false;
    }
    var changed = false;
    var nextStrokes = [];
    for (var i = 0; i < state.strokes.length; i++) {
      var stroke = state.strokes[i];
      if (!stroke || !stroke.anchor) {
        nextStrokes.push(stroke);
        continue;
      }
      var block = resolveAnchorBlock(stroke.anchor, blocks);
      if (!block) {
        nextStrokes.push(stroke);
        continue;
      }
      var dx = block.left - stroke.anchor.refX;
      var dy = block.top - stroke.anchor.refY;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        var moved = cloneStrokeTranslated(stroke, dx, dy);
        moved.anchor = {
          line: block.line,
          tag: block.tag,
          index: block.index,
          textHash: block.textHash,
          refX: round1(block.left),
          refY: round1(block.top),
          refW: round1(block.width),
          refH: round1(block.height)
        };
        nextStrokes.push(moved);
        changed = true;
      } else {
        nextStrokes.push(stroke);
      }
    }
    if (changed) {
      state.strokes = nextStrokes;
    }
    return changed;
  }

  // Selection & Move Helpers
  function isIndexSelected(idx) {
    return selectedIndices.indexOf(idx) !== -1;
  }

  function clearSelection() {
    selectedIndices = [];
    selectMode = null;
    selectStartPt = null;
    selectCurrentPt = null;
    selectMarqueeBase = [];
    selectDragDx = 0;
    selectDragDy = 0;
    selectDidMove = false;
    selectResizeHandle = null;
    selectResizeOrigBBox = null;
    selectResizeAnchor = null;
    selectResizeScaleX = 1;
    selectResizeScaleY = 1;
    selectDragCopy = false;
    selectRotateCenter = null;
    selectRotateStartAngle = 0;
    selectRotateDelta = 0;
    selectEndpointWhich = null;
    selectEndpointPt = null;
    if (canvasLayer) {
      canvasLayer.classList.remove('mdo-select-move');
      canvasLayer.classList.remove('mdo-select-dragging');
      canvasLayer.classList.remove('mdo-select-nwse');
      canvasLayer.classList.remove('mdo-select-nesw');
      canvasLayer.classList.remove('mdo-select-rotate');
      canvasLayer.classList.remove('mdo-select-endpoint');
    }
  }

  function cloneStrokeTranslated(stroke, dx, dy) {
    var kind = stroke.kind || 'freehand';
    var anchor = cloneAnchor(stroke.anchor);
    if (kind === 'badge') {
      return {
        kind: 'badge',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        x: stroke.x + dx,
        y: stroke.y + dy,
        number: stroke.number,
        anchor: anchor
      };
    }
    if (kind === 'text') {
      var tOut = {
        kind: 'text',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        x: stroke.x + dx,
        y: stroke.y + dy,
        text: stroke.text,
        anchor: anchor
      };
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        tOut.rotation = stroke.rotation;
      }
      return tOut;
    }
    if (kind === 'freehand') {
      var pts = [];
      var srcPts = stroke.points || [];
      for (var i = 0; i < srcPts.length; i++) {
        pts.push({ x: srcPts[i].x + dx, y: srcPts[i].y + dy });
      }
      return {
        kind: 'freehand',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        points: pts,
        anchor: anchor
      };
    }
    var out = {
      kind: kind,
      tool: stroke.tool,
      color: stroke.color,
      width: stroke.width,
      opacity: stroke.opacity,
      start: { x: stroke.start.x + dx, y: stroke.start.y + dy },
      end: { x: stroke.end.x + dx, y: stroke.end.y + dy },
      anchor: anchor
    };
    if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
      out.rotation = stroke.rotation;
    }
    return out;
  }

  function cloneStrokeScaled(stroke, anchorX, anchorY, sx, sy) {
    var kind = stroke.kind || 'freehand';
    var anchor = cloneAnchor(stroke.anchor);
    if (kind === 'badge') {
      var bScale = Math.max(0.2, (sx + sy) * 0.5);
      return {
        kind: 'badge',
        tool: stroke.tool,
        color: stroke.color,
        width: Math.max(8, Math.min(48, stroke.width * bScale)),
        opacity: stroke.opacity,
        x: anchorX + (stroke.x - anchorX) * sx,
        y: anchorY + (stroke.y - anchorY) * sy,
        number: stroke.number,
        anchor: anchor
      };
    }
    if (kind === 'text') {
      var tScale = Math.max(0.2, (sx + sy) * 0.5);
      var tScaled = {
        kind: 'text',
        tool: stroke.tool,
        color: stroke.color,
        width: Math.max(10, Math.min(64, stroke.width * tScale)),
        opacity: stroke.opacity,
        x: anchorX + (stroke.x - anchorX) * sx,
        y: anchorY + (stroke.y - anchorY) * sy,
        text: stroke.text,
        anchor: anchor
      };
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        tScaled.rotation = stroke.rotation;
      }
      return tScaled;
    }
    if (kind === 'freehand') {
      var pts = [];
      var srcPts = stroke.points || [];
      for (var i = 0; i < srcPts.length; i++) {
        pts.push({
          x: anchorX + (srcPts[i].x - anchorX) * sx,
          y: anchorY + (srcPts[i].y - anchorY) * sy
        });
      }
      return {
        kind: 'freehand',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        points: pts,
        anchor: anchor
      };
    }
    var out = {
      kind: kind,
      tool: stroke.tool,
      color: stroke.color,
      width: stroke.width,
      opacity: stroke.opacity,
      start: {
        x: anchorX + (stroke.start.x - anchorX) * sx,
        y: anchorY + (stroke.start.y - anchorY) * sy
      },
      end: {
        x: anchorX + (stroke.end.x - anchorX) * sx,
        y: anchorY + (stroke.end.y - anchorY) * sy
      },
      anchor: anchor
    };
    if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
      out.rotation = stroke.rotation;
    }
    return out;
  }

  function cloneStrokeStyled(stroke, nextColor, nextWidth) {
    var kind = stroke.kind || 'freehand';
    var color = nextColor || stroke.color;
    var width = nextWidth !== null && nextWidth !== undefined ? nextWidth : stroke.width;
    var anchor = cloneAnchor(stroke.anchor);
    if (kind === 'badge') {
      return {
        kind: 'badge',
        tool: stroke.tool,
        color: color,
        width: width,
        opacity: stroke.opacity,
        x: stroke.x,
        y: stroke.y,
        number: stroke.number,
        anchor: anchor
      };
    }
    if (kind === 'text') {
      var tStyled = {
        kind: 'text',
        tool: stroke.tool,
        color: color,
        width: width,
        opacity: stroke.opacity,
        x: stroke.x,
        y: stroke.y,
        text: stroke.text,
        anchor: anchor
      };
      if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
        tStyled.rotation = stroke.rotation;
      }
      return tStyled;
    }
    if (kind === 'freehand') {
      var pts = [];
      var srcPts = stroke.points || [];
      for (var i = 0; i < srcPts.length; i++) {
        pts.push({ x: srcPts[i].x, y: srcPts[i].y });
      }
      return {
        kind: 'freehand',
        tool: stroke.tool,
        color: color,
        width: width,
        opacity: stroke.opacity,
        points: pts,
        anchor: anchor
      };
    }
    var out = {
      kind: kind,
      tool: stroke.tool,
      color: color,
      width: width,
      opacity: stroke.opacity,
      start: { x: stroke.start.x, y: stroke.start.y },
      end: { x: stroke.end.x, y: stroke.end.y },
      anchor: anchor
    };
    if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
      out.rotation = stroke.rotation;
    }
    return out;
  }

  function cloneStrokeRotated(stroke, cx, cy, angle) {
    var kind = stroke.kind || 'freehand';
    var anchor = cloneAnchor(stroke.anchor);
    if (kind === 'badge') {
      var rp = rotatePointAround({ x: stroke.x, y: stroke.y }, cx, cy, angle);
      return {
        kind: 'badge',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        x: rp.x,
        y: rp.y,
        number: stroke.number,
        anchor: anchor
      };
    }
    if (kind === 'text') {
      var tm = getTextMetricsBox(stroke);
      var tcx = tm.x + tm.width * 0.5;
      var tcy = tm.y + tm.height * 0.5;
      var newTCenter = rotatePointAround({ x: tcx, y: tcy }, cx, cy, angle);
      var tdx = newTCenter.x - tcx;
      var tdy = newTCenter.y - tcy;
      var nextTRot = (stroke.rotation || 0) + angle;
      var tRotOut = {
        kind: 'text',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        x: stroke.x + tdx,
        y: stroke.y + tdy,
        text: stroke.text,
        anchor: anchor
      };
      if (Math.abs(nextTRot) > 1e-4) {
        tRotOut.rotation = nextTRot;
      }
      return tRotOut;
    }
    if (kind === 'freehand') {
      var pts = [];
      var srcPts = stroke.points || [];
      for (var i = 0; i < srcPts.length; i++) {
        pts.push(rotatePointAround(srcPts[i], cx, cy, angle));
      }
      return {
        kind: 'freehand',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        points: pts,
        anchor: anchor
      };
    }
    if (kind === 'rect') {
      var rcx = (stroke.start.x + stroke.end.x) * 0.5;
      var rcy = (stroke.start.y + stroke.end.y) * 0.5;
      var newCenter = rotatePointAround({ x: rcx, y: rcy }, cx, cy, angle);
      var dx = newCenter.x - rcx;
      var dy = newCenter.y - rcy;
      var nextRot = (stroke.rotation || 0) + angle;
      var rectOut = {
        kind: 'rect',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        start: { x: stroke.start.x + dx, y: stroke.start.y + dy },
        end: { x: stroke.end.x + dx, y: stroke.end.y + dy },
        anchor: anchor
      };
      if (Math.abs(nextRot) > 1e-4) {
        rectOut.rotation = nextRot;
      }
      return rectOut;
    }
    return {
      kind: kind,
      tool: stroke.tool,
      color: stroke.color,
      width: stroke.width,
      opacity: stroke.opacity,
      start: rotatePointAround(stroke.start, cx, cy, angle),
      end: rotatePointAround(stroke.end, cx, cy, angle),
      anchor: anchor
    };
  }

  function cloneStrokeWithEndpoint(stroke, which, pt) {
    var anchor = cloneAnchor(stroke.anchor);
    return {
      kind: stroke.kind,
      tool: stroke.tool,
      color: stroke.color,
      width: stroke.width,
      opacity: stroke.opacity,
      start:
        which === 'start'
          ? { x: pt.x, y: pt.y }
          : { x: stroke.start.x, y: stroke.start.y },
      end:
        which === 'end'
          ? { x: pt.x, y: pt.y }
          : { x: stroke.end.x, y: stroke.end.y },
      anchor: anchor
    };
  }

  function getRawSelectionBBox(indices) {
    if (!indices || indices.length === 0) {
      return null;
    }
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var found = false;
    for (var i = 0; i < indices.length; i++) {
      var stroke = state.strokes[indices[i]];
      if (!stroke) {
        continue;
      }
      var b = getAnyStrokeBBox(stroke);
      if (!isFinite(b.minX) || !isFinite(b.minY) || !isFinite(b.maxX) || !isFinite(b.maxY)) {
        continue;
      }
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
      found = true;
    }
    return found ? { minX: minX, minY: minY, maxX: maxX, maxY: maxY } : null;
  }

  function getSelectionHandles(bbox) {
    var pad = 6;
    var x = bbox.minX - pad;
    var y = bbox.minY - pad;
    var w = bbox.maxX - bbox.minX + pad * 2;
    var h = bbox.maxY - bbox.minY + pad * 2;
    return [
      { id: 'nw', x: x, y: y },
      { id: 'ne', x: x + w, y: y },
      { id: 'se', x: x + w, y: y + h },
      { id: 'sw', x: x, y: y + h }
    ];
  }

  function hitTestSelectionHandle(pt, bbox) {
    if (!pt || !bbox) {
      return null;
    }
    var handles = getSelectionHandles(bbox);
    for (var i = 0; i < handles.length; i++) {
      if (Math.abs(pt.x - handles[i].x) <= 9 && Math.abs(pt.y - handles[i].y) <= 9) {
        return handles[i].id;
      }
    }
    return null;
  }

  function getSelectionUniformColor() {
    if (selectedIndices.length === 0) {
      return null;
    }
    var first = state.strokes[selectedIndices[0]];
    if (!first) {
      return null;
    }
    var color = first.color;
    for (var i = 1; i < selectedIndices.length; i++) {
      var s = state.strokes[selectedIndices[i]];
      if (!s || s.color !== color) {
        return null;
      }
    }
    return color;
  }

  function getSelectionUniformSizeIndex() {
    if (selectedIndices.length === 0) {
      return -1;
    }
    var matchedIdx = -1;
    for (var i = 0; i < selectedIndices.length; i++) {
      var s = state.strokes[selectedIndices[i]];
      if (!s) {
        return -1;
      }
      var widths = SIZE_MAP[s.tool] || SIZE_MAP.pen;
      var found = -1;
      for (var w = 0; w < widths.length; w++) {
        if (Math.abs(s.width - widths[w]) <= 0.05) {
          found = w;
          break;
        }
      }
      if (found === -1) {
        return -1;
      }
      if (matchedIdx === -1) {
        matchedIdx = found;
      } else if (matchedIdx !== found) {
        return -1;
      }
    }
    return matchedIdx;
  }

  function applyScaleToSelection(anchorX, anchorY, sx, sy) {
    var blocks = collectAnchorBlocks();
    var nextStrokes = [];
    for (var i = 0; i < state.strokes.length; i++) {
      if (isIndexSelected(i)) {
        var scaled = cloneStrokeScaled(state.strokes[i], anchorX, anchorY, sx, sy);
        scaled.anchor = computeAnchorForStroke(scaled, blocks);
        nextStrokes.push(scaled);
      } else {
        nextStrokes.push(state.strokes[i]);
      }
    }
    state.strokes = nextStrokes;
  }

  function getActiveResizedBBox() {
    if (!selectResizeAnchor || selectedIndices.length === 0) {
      return null;
    }
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var found = false;
    for (var i = 0; i < selectedIndices.length; i++) {
      var s = state.strokes[selectedIndices[i]];
      if (!s) {
        continue;
      }
      var scaled = cloneStrokeScaled(
        s,
        selectResizeAnchor.x,
        selectResizeAnchor.y,
        selectResizeScaleX,
        selectResizeScaleY
      );
      var b = getAnyStrokeBBox(scaled);
      var pad = Math.max(4, scaled.width * 0.5);
      if (b.minX - pad < minX) minX = b.minX - pad;
      if (b.minY - pad < minY) minY = b.minY - pad;
      if (b.maxX + pad > maxX) maxX = b.maxX + pad;
      if (b.maxY + pad > maxY) maxY = b.maxY + pad;
      found = true;
    }
    return found ? { minX: minX, minY: minY, maxX: maxX, maxY: maxY } : null;
  }

  function getSelectionBBox(indices, dx, dy) {
    if (!indices || indices.length === 0) {
      return null;
    }
    var shiftX = dx || 0;
    var shiftY = dy || 0;
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var found = false;
    for (var i = 0; i < indices.length; i++) {
      var stroke = state.strokes[indices[i]];
      if (!stroke) {
        continue;
      }
      var b = getAnyStrokeBBox(stroke);
      if (!isFinite(b.minX) || !isFinite(b.minY) || !isFinite(b.maxX) || !isFinite(b.maxY)) {
        continue;
      }
      var pad = Math.max(4, stroke.width * 0.5);
      if (b.minX - pad + shiftX < minX) minX = b.minX - pad + shiftX;
      if (b.minY - pad + shiftY < minY) minY = b.minY - pad + shiftY;
      if (b.maxX + pad + shiftX > maxX) maxX = b.maxX + pad + shiftX;
      if (b.maxY + pad + shiftY > maxY) maxY = b.maxY + pad + shiftY;
      found = true;
    }
    return found ? { minX: minX, minY: minY, maxX: maxX, maxY: maxY } : null;
  }

  function isPointInBBox(pt, bbox, pad) {
    if (!pt || !bbox) {
      return false;
    }
    var p = pad || 0;
    return (
      pt.x >= bbox.minX - p &&
      pt.x <= bbox.maxX + p &&
      pt.y >= bbox.minY - p &&
      pt.y <= bbox.maxY + p
    );
  }

  function hitTestStrokeAtPoint(pt) {
    for (var i = state.strokes.length - 1; i >= 0; i--) {
      var stroke = state.strokes[i];
      var kind = stroke.kind || 'freehand';
      if (kind === 'badge') {
        if (dist(pt, { x: stroke.x, y: stroke.y }) <= (stroke.width || 16) + 4) {
          return i;
        }
        continue;
      }
      if (kind === 'text') {
        var tm = getTextMetricsBox(stroke);
        var testPt = pt;
        if (stroke.rotation && Math.abs(stroke.rotation) > 1e-4) {
          testPt = rotatePointAround(
            pt,
            tm.x + tm.width * 0.5,
            tm.y + tm.height * 0.5,
            -stroke.rotation
          );
        }
        if (
          isPointInBBox(
            testPt,
            { minX: tm.x, minY: tm.y, maxX: tm.x + tm.width, maxY: tm.y + tm.height },
            6
          )
        ) {
          return i;
        }
        continue;
      }
      var pad = Math.max(8, stroke.width * 0.5 + 5);
      var bbox = getAnyStrokeBBox(stroke);
      if (!isPointInBBox(pt, bbox, pad)) {
        continue;
      }
      if (kind !== 'freehand') {
        var shapeSegs = getShapeSegments(stroke);
        for (var s = 0; s < shapeSegs.length; s++) {
          if (Math.sqrt(distToSegmentSq(pt, shapeSegs[s][0], shapeSegs[s][1])) <= pad) {
            return i;
          }
        }
      } else if (distPointToPolyline(pt, stroke.points) <= pad) {
        return i;
      }
    }
    return -1;
  }

  function getStrokesInMarquee(a, b) {
    var mMinX = Math.min(a.x, b.x);
    var mMaxX = Math.max(a.x, b.x);
    var mMinY = Math.min(a.y, b.y);
    var mMaxY = Math.max(a.y, b.y);
    var hits = [];
    for (var i = 0; i < state.strokes.length; i++) {
      var stroke = state.strokes[i];
      var pad = Math.max(2, stroke.width * 0.5);
      var bbox = getAnyStrokeBBox(stroke);
      if (
        bbox.maxX + pad >= mMinX &&
        bbox.minX - pad <= mMaxX &&
        bbox.maxY + pad >= mMinY &&
        bbox.minY - pad <= mMaxY
      ) {
        hits.push(i);
      }
    }
    return hits;
  }

  function mergeUniqueSorted(a, b) {
    var map = {};
    var out = [];
    var i;
    for (i = 0; i < a.length; i++) {
      if (!map[a[i]]) {
        map[a[i]] = true;
        out.push(a[i]);
      }
    }
    for (i = 0; i < b.length; i++) {
      if (!map[b[i]]) {
        map[b[i]] = true;
        out.push(b[i]);
      }
    }
    out.sort(function (x, y) {
      return x - y;
    });
    return out;
  }

  function isSingleEndpointSelection() {
    if (selectedIndices.length !== 1) {
      return false;
    }
    var s = state.strokes[selectedIndices[0]];
    return Boolean(s && (s.kind === 'arrow' || s.kind === 'line') && s.start && s.end);
  }

  function hitTestEndpointHandle(pt) {
    if (!pt || !isSingleEndpointSelection()) {
      return null;
    }
    var s = state.strokes[selectedIndices[0]];
    if (dist(pt, s.end) <= 10) {
      return 'end';
    }
    if (dist(pt, s.start) <= 10) {
      return 'start';
    }
    return null;
  }

  function getRotationHandlePos(bbox) {
    if (!bbox) {
      return null;
    }
    var pad = 6;
    var cx = (bbox.minX + bbox.maxX) * 0.5;
    var topY = bbox.minY - pad;
    return { x: cx, y: topY - 20, stemY: topY };
  }

  function hitTestRotationHandle(pt, bbox) {
    if (!pt || !bbox || isSingleEndpointSelection()) {
      return false;
    }
    var h = getRotationHandlePos(bbox);
    return Boolean(h && dist(pt, h) <= 9);
  }

  function applyRotationToSelection(cx, cy, angle) {
    var blocks = collectAnchorBlocks();
    var nextStrokes = [];
    for (var i = 0; i < state.strokes.length; i++) {
      if (isIndexSelected(i)) {
        var rotated = cloneStrokeRotated(state.strokes[i], cx, cy, angle);
        rotated.anchor = computeAnchorForStroke(rotated, blocks);
        nextStrokes.push(rotated);
      } else {
        nextStrokes.push(state.strokes[i]);
      }
    }
    state.strokes = nextStrokes;
  }

  function getActiveRotatedBBox() {
    if (!selectRotateCenter || selectedIndices.length === 0) {
      return null;
    }
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    var found = false;
    for (var i = 0; i < selectedIndices.length; i++) {
      var s = state.strokes[selectedIndices[i]];
      if (!s) {
        continue;
      }
      var rotated = cloneStrokeRotated(
        s,
        selectRotateCenter.x,
        selectRotateCenter.y,
        selectRotateDelta
      );
      var b = getAnyStrokeBBox(rotated);
      var pad = Math.max(4, rotated.width * 0.5);
      if (b.minX - pad < minX) minX = b.minX - pad;
      if (b.minY - pad < minY) minY = b.minY - pad;
      if (b.maxX + pad > maxX) maxX = b.maxX + pad;
      if (b.maxY + pad > maxY) maxY = b.maxY + pad;
      found = true;
    }
    return found ? { minX: minX, minY: minY, maxX: maxX, maxY: maxY } : null;
  }

  function duplicateSelectedStrokes(dx, dy) {
    if (selectedIndices.length === 0) {
      return;
    }
    pushUndoSnapshot(state.strokes.slice());
    var blocks = collectAnchorBlocks();
    var added = [];
    var newIndices = [];
    var baseIdx = state.strokes.length;
    for (var i = 0; i < selectedIndices.length; i++) {
      var orig = state.strokes[selectedIndices[i]];
      if (!orig) {
        continue;
      }
      var copy = cloneStrokeTranslated(orig, dx, dy);
      copy.anchor = computeAnchorForStroke(copy, blocks);
      added.push(copy);
      newIndices.push(baseIdx + added.length - 1);
    }
    if (added.length > 0) {
      state.strokes = state.strokes.concat(added);
      selectedIndices = newIndices;
      renderStaticCanvas();
      renderLiveCanvas();
      updateUI();
      scheduleSaveStrokes();
    }
  }

  function copySelectedStrokes() {
    if (selectedIndices.length === 0) {
      return;
    }
    var list = [];
    for (var i = 0; i < selectedIndices.length; i++) {
      var orig = state.strokes[selectedIndices[i]];
      if (orig) {
        list.push(cloneStrokeTranslated(orig, 0, 0));
      }
    }
    copiedStrokes = list;
    pasteCount = 0;
  }

  function pasteCopiedStrokes() {
    if (copiedStrokes.length === 0) {
      return;
    }
    pasteCount += 1;
    var offset = 16 * pasteCount;
    pushUndoSnapshot(state.strokes.slice());
    var blocks = collectAnchorBlocks();
    var added = [];
    var newIndices = [];
    var baseIdx = state.strokes.length;
    for (var i = 0; i < copiedStrokes.length; i++) {
      var copy = cloneStrokeTranslated(copiedStrokes[i], offset, offset);
      copy.anchor = computeAnchorForStroke(copy, blocks);
      added.push(copy);
      newIndices.push(baseIdx + added.length - 1);
    }
    if (added.length > 0) {
      state.strokes = state.strokes.concat(added);
      selectedIndices = newIndices;
      if (state.tool !== 'select') {
        state.tool = 'select';
      }
      renderStaticCanvas();
      renderLiveCanvas();
      updateUI();
      scheduleSaveStrokes();
    }
  }

  function updateSelectCursorClass(pt) {
    if (!canvasLayer) {
      return;
    }
    if (state.mode !== 'draw' || state.tool !== 'select') {
      canvasLayer.classList.remove('mdo-select-move');
      canvasLayer.classList.remove('mdo-select-dragging');
      canvasLayer.classList.remove('mdo-select-nwse');
      canvasLayer.classList.remove('mdo-select-nesw');
      canvasLayer.classList.remove('mdo-select-rotate');
      canvasLayer.classList.remove('mdo-select-endpoint');
      return;
    }
    if (selectMode === 'endpoint') {
      canvasLayer.classList.remove('mdo-select-move');
      canvasLayer.classList.remove('mdo-select-dragging');
      canvasLayer.classList.remove('mdo-select-nwse');
      canvasLayer.classList.remove('mdo-select-nesw');
      canvasLayer.classList.remove('mdo-select-rotate');
      canvasLayer.classList.add('mdo-select-endpoint');
      return;
    }
    if (selectMode === 'rotate' || (selectMode === 'drag' && selectDidMove)) {
      canvasLayer.classList.add('mdo-select-dragging');
      canvasLayer.classList.remove('mdo-select-move');
      canvasLayer.classList.remove('mdo-select-nwse');
      canvasLayer.classList.remove('mdo-select-nesw');
      canvasLayer.classList.remove('mdo-select-rotate');
      canvasLayer.classList.remove('mdo-select-endpoint');
      return;
    }
    if (selectMode === 'resize' && selectResizeHandle) {
      canvasLayer.classList.remove('mdo-select-move');
      canvasLayer.classList.remove('mdo-select-dragging');
      canvasLayer.classList.remove('mdo-select-rotate');
      canvasLayer.classList.remove('mdo-select-endpoint');
      var isNwse = selectResizeHandle === 'nw' || selectResizeHandle === 'se';
      canvasLayer.classList.toggle('mdo-select-nwse', isNwse);
      canvasLayer.classList.toggle('mdo-select-nesw', !isNwse);
      return;
    }
    canvasLayer.classList.remove('mdo-select-dragging');
    canvasLayer.classList.remove('mdo-select-nwse');
    canvasLayer.classList.remove('mdo-select-nesw');
    canvasLayer.classList.remove('mdo-select-rotate');
    canvasLayer.classList.remove('mdo-select-endpoint');
    if (pt) {
      if (hitTestEndpointHandle(pt)) {
        canvasLayer.classList.remove('mdo-select-move');
        canvasLayer.classList.add('mdo-select-endpoint');
        return;
      }
      var selBBox = getSelectionBBox(selectedIndices, 0, 0);
      if (hitTestRotationHandle(pt, selBBox)) {
        canvasLayer.classList.remove('mdo-select-move');
        canvasLayer.classList.add('mdo-select-rotate');
        return;
      }
      var handle = !isSingleEndpointSelection() ? hitTestSelectionHandle(pt, selBBox) : null;
      if (handle) {
        canvasLayer.classList.remove('mdo-select-move');
        var hoverNwse = handle === 'nw' || handle === 'se';
        canvasLayer.classList.toggle('mdo-select-nwse', hoverNwse);
        canvasLayer.classList.toggle('mdo-select-nesw', !hoverNwse);
        return;
      }
      if ((selBBox && isPointInBBox(pt, selBBox, 6)) || hitTestStrokeAtPoint(pt) !== -1) {
        canvasLayer.classList.add('mdo-select-move');
        return;
      }
    }
    canvasLayer.classList.remove('mdo-select-move');
  }

  function applyTranslationToSelection(dx, dy) {
    var blocks = collectAnchorBlocks();
    var nextStrokes = [];
    for (var i = 0; i < state.strokes.length; i++) {
      if (isIndexSelected(i)) {
        var moved = cloneStrokeTranslated(state.strokes[i], dx, dy);
        moved.anchor = computeAnchorForStroke(moved, blocks);
        nextStrokes.push(moved);
      } else {
        nextStrokes.push(state.strokes[i]);
      }
    }
    state.strokes = nextStrokes;
  }

  function deleteSelectedStrokes() {
    if (selectedIndices.length === 0) {
      return;
    }
    pushUndoSnapshot(state.strokes.slice());
    var nextStrokes = [];
    for (var i = 0; i < state.strokes.length; i++) {
      if (!isIndexSelected(i)) {
        nextStrokes.push(state.strokes[i]);
      }
    }
    state.strokes = nextStrokes;
    clearSelection();
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
    scheduleSaveStrokes();
  }

  function nudgeSelectedStrokes(dx, dy) {
    if (selectedIndices.length === 0) {
      return;
    }
    pushUndoSnapshot(state.strokes.slice());
    applyTranslationToSelection(dx, dy);
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
    scheduleSaveStrokes();
  }

  function eraseAlongSegment(segStart, segEnd) {
    if (state.strokes.length === 0) {
      return false;
    }
    var eraserRadius = SIZE_MAP.eraser[state.sizeIndex] || SIZE_MAP.eraser[1];
    var segMinX = Math.min(segStart.x, segEnd.x);
    var segMaxX = Math.max(segStart.x, segEnd.x);
    var segMinY = Math.min(segStart.y, segEnd.y);
    var segMaxY = Math.max(segStart.y, segEnd.y);

    var nextStrokes = [];
    var changed = false;

    for (var i = 0; i < state.strokes.length; i++) {
      var stroke = state.strokes[i];
      var kind = stroke.kind || 'freehand';
      var effectiveRadius = eraserRadius + stroke.width * 0.35;
      var bbox = getAnyStrokeBBox(stroke);

      if (
        segMaxX + effectiveRadius < bbox.minX ||
        segMinX - effectiveRadius > bbox.maxX ||
        segMaxY + effectiveRadius < bbox.minY ||
        segMinY - effectiveRadius > bbox.maxY
      ) {
        nextStrokes.push(stroke);
        continue;
      }

      if (kind === 'badge') {
        var bRad = eraserRadius + (stroke.width || 16);
        if (distToSegmentSq({ x: stroke.x, y: stroke.y }, segStart, segEnd) <= bRad * bRad) {
          changed = true;
        } else {
          nextStrokes.push(stroke);
        }
        continue;
      }

      if (kind === 'text') {
        var tMinX = bbox.minX - eraserRadius;
        var tMaxX = bbox.maxX + eraserRadius;
        var tMinY = bbox.minY - eraserRadius;
        var tMaxY = bbox.maxY + eraserRadius;
        var hitText =
          (segStart.x >= tMinX && segStart.x <= tMaxX && segStart.y >= tMinY && segStart.y <= tMaxY) ||
          (segEnd.x >= tMinX && segEnd.x <= tMaxX && segEnd.y >= tMinY && segEnd.y <= tMaxY) ||
          segmentsIntersect(segStart, segEnd, { x: tMinX, y: tMinY }, { x: tMaxX, y: tMinY }) ||
          segmentsIntersect(segStart, segEnd, { x: tMaxX, y: tMinY }, { x: tMaxX, y: tMaxY }) ||
          segmentsIntersect(segStart, segEnd, { x: tMaxX, y: tMaxY }, { x: tMinX, y: tMaxY }) ||
          segmentsIntersect(segStart, segEnd, { x: tMinX, y: tMaxY }, { x: tMinX, y: tMinY });
        if (hitText) {
          changed = true;
        } else {
          nextStrokes.push(stroke);
        }
        continue;
      }

      if (kind !== 'freehand') {
        var shapeSegs = getShapeSegments(stroke);
        var hitShape = false;
        for (var sIdx = 0; sIdx < shapeSegs.length; sIdx++) {
          if (
            distSegmentToSegment(segStart, segEnd, shapeSegs[sIdx][0], shapeSegs[sIdx][1]) <=
            effectiveRadius
          ) {
            hitShape = true;
            break;
          }
        }
        if (hitShape) {
          changed = true;
        } else {
          nextStrokes.push(stroke);
        }
        continue;
      }

      var effSq = effectiveRadius * effectiveRadius;

      if (stroke.points.length === 1) {
        if (distToSegmentSq(stroke.points[0], segStart, segEnd) <= effSq) {
          changed = true;
        } else {
          nextStrokes.push(stroke);
        }
        continue;
      }

      var dense = densifyPoints(stroke.points, 3.5);
      var currentRun = [];
      var runs = [];
      var hitAny = false;

      for (var j = 0; j < dense.length; j++) {
        var pt = dense[j];
        if (distToSegmentSq(pt, segStart, segEnd) <= effSq) {
          hitAny = true;
          if (currentRun.length >= 2) {
            runs.push(currentRun);
          }
          currentRun = [];
        } else {
          currentRun.push(pt);
        }
      }
      if (currentRun.length >= 2) {
        runs.push(currentRun);
      }

      if (!hitAny) {
        nextStrokes.push(stroke);
      } else {
        changed = true;
        var cachedBlocks = runs.length > 0 ? collectAnchorBlocks() : null;
        for (var r = 0; r < runs.length; r++) {
          var runStroke = {
            kind: 'freehand',
            tool: stroke.tool,
            color: stroke.color,
            width: stroke.width,
            opacity: stroke.opacity,
            points: runs[r]
          };
          runStroke.anchor = computeAnchorForStroke(runStroke, cachedBlocks);
          nextStrokes.push(runStroke);
        }
      }
    }

    if (changed) {
      state.strokes = nextStrokes;
    }
    return changed;
  }

  function eraseWholeStrokeAtPoint(pt) {
    if (state.strokes.length === 0) {
      return false;
    }
    var eraserRadius = SIZE_MAP.eraser[state.sizeIndex] || SIZE_MAP.eraser[1];
    for (var i = state.strokes.length - 1; i >= 0; i--) {
      var stroke = state.strokes[i];
      var kind = stroke.kind || 'freehand';
      var hitDist = eraserRadius + stroke.width * 0.5 + 3;

      if (kind === 'badge') {
        if (dist(pt, { x: stroke.x, y: stroke.y }) <= eraserRadius + (stroke.width || 16) + 3) {
          var nextBadgeList = state.strokes.slice();
          nextBadgeList.splice(i, 1);
          state.strokes = nextBadgeList;
          return true;
        }
        continue;
      }

      if (kind === 'text') {
        var tBBox = getAnyStrokeBBox(stroke);
        if (isPointInBBox(pt, tBBox, eraserRadius + 4)) {
          var nextTextList = state.strokes.slice();
          nextTextList.splice(i, 1);
          state.strokes = nextTextList;
          return true;
        }
        continue;
      }

      if (kind !== 'freehand') {
        var shapeSegs = getShapeSegments(stroke);
        var hitShape = false;
        for (var s = 0; s < shapeSegs.length; s++) {
          if (Math.sqrt(distToSegmentSq(pt, shapeSegs[s][0], shapeSegs[s][1])) <= hitDist) {
            hitShape = true;
            break;
          }
        }
        if (hitShape) {
          var nextShapeList = state.strokes.slice();
          nextShapeList.splice(i, 1);
          state.strokes = nextShapeList;
          return true;
        }
        continue;
      }

      if (distPointToPolyline(pt, stroke.points) <= hitDist) {
        var next = state.strokes.slice();
        next.splice(i, 1);
        state.strokes = next;
        return true;
      }
    }
    return false;
  }

  // Pointer Input
  function getCanvasPoint(e) {
    var rect = liveCanvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function appendSmoothedPoint(points, rawPt) {
    var last = points[points.length - 1];
    if (dist(last, rawPt) < MIN_POINT_DIST) {
      return false;
    }
    var smoothed = {
      x: last.x + (rawPt.x - last.x) * EMA_CURRENT_WEIGHT,
      y: last.y + (rawPt.y - last.y) * EMA_CURRENT_WEIGHT
    };
    points.push(smoothed);
    return true;
  }

  function snapStraightLine(start, end, mode) {
    var dx = end.x - start.x;
    var dy = end.y - start.y;
    var r = Math.sqrt(dx * dx + dy * dy);
    if (r < 1) {
      return { x: end.x, y: end.y };
    }
    if (mode === 'square') {
      var side = Math.max(Math.abs(dx), Math.abs(dy));
      return {
        x: start.x + (dx < 0 ? -side : side),
        y: start.y + (dy < 0 ? -side : side)
      };
    }
    if (mode === 'angle15') {
      var step = Math.PI / 12;
      var snapped = Math.round(Math.atan2(dy, dx) / step) * step;
      return {
        x: start.x + Math.cos(snapped) * r,
        y: start.y + Math.sin(snapped) * r
      };
    }
    // Magnetic horizontal/vertical snap within ±6 degrees
    var angle = Math.atan2(dy, dx);
    var sinThreshold = Math.sin(MAGNETIC_SNAP_RAD);
    if (Math.abs(Math.sin(angle)) <= sinThreshold) {
      return { x: end.x, y: start.y };
    }
    if (Math.abs(Math.cos(angle)) <= sinThreshold) {
      return { x: start.x, y: end.y };
    }
    return { x: end.x, y: end.y };
  }

  function normalizeCommittedStroke(stroke) {
    if (!stroke) {
      return null;
    }
    var kind = stroke.kind || 'freehand';
    var normalized = null;
    if (kind === 'line' || kind === 'arrow' || kind === 'rect') {
      if (!stroke.start || !stroke.end) {
        return null;
      }
      if ((kind === 'arrow' || kind === 'rect') && dist(stroke.start, stroke.end) < 3) {
        return null;
      }
      normalized = {
        kind: kind,
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        start: { x: stroke.start.x, y: stroke.start.y },
        end: { x: stroke.end.x, y: stroke.end.y }
      };
    } else {
      if (!stroke.points || stroke.points.length === 0) {
        return null;
      }
      normalized = {
        kind: 'freehand',
        tool: stroke.tool,
        color: stroke.color,
        width: stroke.width,
        opacity: stroke.opacity,
        points: stroke.points
      };
    }
    normalized.anchor = computeAnchorForStroke(normalized);
    return normalized;
  }

  function autoSizeTextEditor() {
    if (!textInputEl) {
      return;
    }
    var val = String(textInputEl.value || '');
    var lines = val.split('\n');
    var longest = 6;
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].length > longest) {
        longest = lines[i].length;
      }
    }
    textInputEl.style.width = 'auto';
    textInputEl.style.height = 'auto';
    var fontSize = activeTextEdit ? activeTextEdit.width : 18;
    var minW = Math.max(96, Math.ceil(longest * fontSize * 0.65) + 22);
    textInputEl.style.width = Math.max(minW, textInputEl.scrollWidth + 8) + 'px';
    textInputEl.style.height = Math.max(Math.round(fontSize * 1.5) + 6, textInputEl.scrollHeight + 2) + 'px';
  }

  function openTextEditor(x, y, editIndex) {
    if (!textInputEl) {
      return;
    }
    if (activeTextEdit) {
      commitTextEditor();
    }
    var existing = editIndex >= 0 && state.strokes[editIndex] ? state.strokes[editIndex] : null;
    var color = existing ? existing.color : getActiveColor();
    var width = existing ? existing.width : getActiveWidth();
    var initialText = existing ? String(existing.text || '') : '';
    var posX = existing ? existing.x : x;
    var posY = existing ? existing.y : y;

    activeTextEdit = {
      x: posX,
      y: posY,
      editIndex: existing ? editIndex : -1,
      color: color,
      width: width
    };

    var lineHeight = Math.round(width * 1.3);
    textInputEl.value = initialText;
    textInputEl.style.left = Math.max(0, posX - 7) + 'px';
    textInputEl.style.top = Math.max(0, posY - 4) + 'px';
    textInputEl.style.fontSize = width + 'px';
    textInputEl.style.lineHeight = lineHeight + 'px';
    textInputEl.style.color = resolveColor(color);
    textInputEl.style.display = 'block';
    autoSizeTextEditor();
    if (existing) {
      renderStaticCanvas();
      renderLiveCanvas();
    }
    setTimeout(function () {
      if (textInputEl && activeTextEdit) {
        textInputEl.focus();
        var len = textInputEl.value.length;
        textInputEl.setSelectionRange(len, len);
      }
    }, 0);
  }

  function commitTextEditor() {
    if (!activeTextEdit || !textInputEl) {
      return;
    }
    var edit = activeTextEdit;
    var raw = String(textInputEl.value || '').replace(/\s+$/, '');
    activeTextEdit = null;
    textInputEl.style.display = 'none';
    textInputEl.value = '';

    if (raw.trim().length > 0) {
      pushUndoSnapshot(state.strokes.slice());
      if (edit.editIndex >= 0 && state.strokes[edit.editIndex]) {
        var orig = state.strokes[edit.editIndex];
        var updated = {
          kind: 'text',
          tool: 'text',
          color: orig.color,
          width: orig.width,
          opacity: orig.opacity,
          x: orig.x,
          y: orig.y,
          text: raw
        };
        if (orig.rotation && Math.abs(orig.rotation) > 1e-4) {
          updated.rotation = orig.rotation;
        }
        updated.anchor = computeAnchorForStroke(updated);
        var nextList = state.strokes.slice();
        nextList[edit.editIndex] = updated;
        state.strokes = nextList;
      } else {
        var created = {
          kind: 'text',
          tool: 'text',
          color: edit.color,
          width: edit.width,
          opacity: 1.0,
          x: edit.x,
          y: edit.y,
          text: raw
        };
        created.anchor = computeAnchorForStroke(created);
        state.strokes = state.strokes.concat([created]);
      }
      scheduleSaveStrokes();
    }
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
  }

  function cancelTextEditor() {
    if (!activeTextEdit || !textInputEl) {
      return;
    }
    activeTextEdit = null;
    textInputEl.style.display = 'none';
    textInputEl.value = '';
    renderStaticCanvas();
    renderLiveCanvas();
  }

  function cancelOrCommitInFlightInteraction() {
    commitTextEditor();
    if (selectMode === 'drag') {
      if (
        selectDidMove &&
        (Math.abs(selectDragDx) > 0.5 || Math.abs(selectDragDy) > 0.5)
      ) {
        if (selectDragCopy) {
          duplicateSelectedStrokes(selectDragDx, selectDragDy);
        } else {
          pushUndoSnapshot(state.strokes.slice());
          applyTranslationToSelection(selectDragDx, selectDragDy);
          scheduleSaveStrokes();
        }
      }
      selectMode = null;
      selectStartPt = null;
      selectDragDx = 0;
      selectDragDy = 0;
      selectDidMove = false;
      selectDragCopy = false;
      renderStaticCanvas();
      renderLiveCanvas();
    } else if (selectMode === 'marquee') {
      selectMode = null;
      selectStartPt = null;
      selectCurrentPt = null;
      selectMarqueeBase = [];
      renderLiveCanvas();
    } else if (selectMode === 'resize') {
      if (
        selectDidMove &&
        selectResizeAnchor &&
        (Math.abs(selectResizeScaleX - 1) > 0.005 || Math.abs(selectResizeScaleY - 1) > 0.005)
      ) {
        pushUndoSnapshot(state.strokes.slice());
        applyScaleToSelection(
          selectResizeAnchor.x,
          selectResizeAnchor.y,
          selectResizeScaleX,
          selectResizeScaleY
        );
        scheduleSaveStrokes();
      }
      selectMode = null;
      selectDidMove = false;
      selectResizeHandle = null;
      selectResizeOrigBBox = null;
      selectResizeAnchor = null;
      selectResizeScaleX = 1;
      selectResizeScaleY = 1;
      renderStaticCanvas();
      renderLiveCanvas();
    } else if (selectMode === 'rotate') {
      if (selectDidMove && selectRotateCenter && Math.abs(selectRotateDelta) > 0.01) {
        pushUndoSnapshot(state.strokes.slice());
        applyRotationToSelection(selectRotateCenter.x, selectRotateCenter.y, selectRotateDelta);
        scheduleSaveStrokes();
      }
      selectMode = null;
      selectDidMove = false;
      selectRotateCenter = null;
      selectRotateStartAngle = 0;
      selectRotateDelta = 0;
      renderStaticCanvas();
      renderLiveCanvas();
    } else if (selectMode === 'endpoint') {
      if (selectDidMove && selectEndpointWhich && selectEndpointPt && isSingleEndpointSelection()) {
        pushUndoSnapshot(state.strokes.slice());
        var epIdx = selectedIndices[0];
        var epUpdated = cloneStrokeWithEndpoint(state.strokes[epIdx], selectEndpointWhich, selectEndpointPt);
        epUpdated.anchor = computeAnchorForStroke(epUpdated);
        var nextEpStrokes = state.strokes.slice();
        nextEpStrokes[epIdx] = epUpdated;
        state.strokes = nextEpStrokes;
        scheduleSaveStrokes();
      }
      selectMode = null;
      selectDidMove = false;
      selectEndpointWhich = null;
      selectEndpointPt = null;
      renderStaticCanvas();
      renderLiveCanvas();
    }
    if (activeStroke) {
      var committed = normalizeCommittedStroke(activeStroke);
      if (committed) {
        pushUndoSnapshot(state.strokes.slice());
        state.strokes = state.strokes.concat([committed]);
        renderStaticCanvas();
        scheduleSaveStrokes();
      }
      activeStroke = null;
    }
    if (activeLaserStroke) {
      activeLaserStroke.endedAt = performance.now();
      activeLaserStroke = null;
      startLaserLoop();
    }
    if (erasePreSnapshot && eraseDidMutate) {
      pushUndoSnapshot(erasePreSnapshot);
      scheduleSaveStrokes();
    }
    erasePreSnapshot = null;
    eraseDidMutate = false;
    eraseStartPt = null;
    eraseLastPt = null;
    eraseMaxDist = 0;
    activePointerId = null;
  }

  function handlePointerDown(e) {
    if (state.mode !== 'draw') {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    if (activePointerId !== null) {
      return;
    }

    closePopover();
    e.preventDefault();
    if (state.tool !== 'text' && typeof window.focus === 'function') {
      try {
        window.focus();
      } catch (_err) {
        // Ignore focus errors in sandboxed frames
      }
    }
    isShiftPressed = Boolean(e.shiftKey);
    activePointerId = e.pointerId;
    if (liveCanvas.setPointerCapture) {
      try {
        liveCanvas.setPointerCapture(e.pointerId);
      } catch (_err) {
        // Ignore if element cannot capture pointer
      }
    }

    var pt = getCanvasPoint(e);
    if (e.pointerType !== 'touch') {
      hoverPt = pt;
      if (canvasLayer) {
        canvasLayer.classList.remove('mdo-pointer-outside');
      }
    } else {
      hoverPt = null;
    }

    if (state.annotationsHidden && state.tool !== 'laser') {
      state.annotationsHidden = false;
      updateUI();
    }

    if (state.tool === 'select') {
      var hitEp = !e.shiftKey ? hitTestEndpointHandle(pt) : null;
      if (hitEp) {
        selectMode = 'endpoint';
        selectEndpointWhich = hitEp;
        selectEndpointPt = pt;
        selectDidMove = false;
        updateSelectCursorClass(pt);
        renderLiveCanvas();
        return;
      }
      var selBBox = getSelectionBBox(selectedIndices, 0, 0);
      if (!e.shiftKey && hitTestRotationHandle(pt, selBBox)) {
        var rotRaw = getRawSelectionBBox(selectedIndices);
        if (rotRaw) {
          var rCx = (rotRaw.minX + rotRaw.maxX) * 0.5;
          var rCy = (rotRaw.minY + rotRaw.maxY) * 0.5;
          selectMode = 'rotate';
          selectRotateCenter = { x: rCx, y: rCy };
          selectRotateStartAngle = Math.atan2(pt.y - rCy, pt.x - rCx);
          selectRotateDelta = 0;
          selectDidMove = false;
          updateSelectCursorClass(pt);
          renderLiveCanvas();
          return;
        }
      }
      var hitHandle = !e.shiftKey && !isSingleEndpointSelection() && selBBox ? hitTestSelectionHandle(pt, selBBox) : null;
      if (hitHandle) {
        var rawBBox = getRawSelectionBBox(selectedIndices);
        if (rawBBox) {
          selectMode = 'resize';
          selectResizeHandle = hitHandle;
          selectResizeOrigBBox = rawBBox;
          selectResizeScaleX = 1;
          selectResizeScaleY = 1;
          selectDidMove = false;
          if (hitHandle === 'nw') {
            selectResizeAnchor = { x: rawBBox.maxX, y: rawBBox.maxY };
          } else if (hitHandle === 'ne') {
            selectResizeAnchor = { x: rawBBox.minX, y: rawBBox.maxY };
          } else if (hitHandle === 'se') {
            selectResizeAnchor = { x: rawBBox.minX, y: rawBBox.minY };
          } else {
            selectResizeAnchor = { x: rawBBox.maxX, y: rawBBox.minY };
          }
          updateSelectCursorClass(pt);
          renderLiveCanvas();
          return;
        }
      }
      if (!e.shiftKey && selBBox && isPointInBBox(pt, selBBox, 6)) {
        selectMode = 'drag';
        selectDragCopy = Boolean(e.altKey);
        selectStartPt = pt;
        selectDragDx = 0;
        selectDragDy = 0;
        selectDidMove = false;
      } else {
        var hitIdx = hitTestStrokeAtPoint(pt);
        if (hitIdx !== -1) {
          if (e.shiftKey) {
            if (isIndexSelected(hitIdx)) {
              selectedIndices = selectedIndices.filter(function (idx) {
                return idx !== hitIdx;
              });
              selectMode = null;
            } else {
              selectedIndices = mergeUniqueSorted(selectedIndices, [hitIdx]);
              selectMode = 'drag';
              selectDragCopy = Boolean(e.altKey);
              selectStartPt = pt;
              selectDragDx = 0;
              selectDragDy = 0;
              selectDidMove = false;
            }
          } else {
            if (!isIndexSelected(hitIdx)) {
              selectedIndices = [hitIdx];
            }
            selectMode = 'drag';
            selectDragCopy = Boolean(e.altKey);
            selectStartPt = pt;
            selectDragDx = 0;
            selectDragDy = 0;
            selectDidMove = false;
          }
        } else {
          if (!e.shiftKey) {
            selectedIndices = [];
          }
          selectMode = 'marquee';
          selectStartPt = pt;
          selectCurrentPt = pt;
          selectMarqueeBase = selectedIndices.slice();
        }
      }
      updateSelectCursorClass(pt);
      renderLiveCanvas();
      return;
    }

    if (state.tool === 'text') {
      if (liveCanvas.releasePointerCapture) {
        try {
          if (liveCanvas.hasPointerCapture && liveCanvas.hasPointerCapture(e.pointerId)) {
            liveCanvas.releasePointerCapture(e.pointerId);
          }
        } catch (_err) {}
      }
      activePointerId = null;
      if (activeTextEdit) {
        commitTextEditor();
      } else {
        openTextEditor(pt.x, pt.y, -1);
      }
      return;
    }

    if (state.tool === 'badge') {
      if (liveCanvas.releasePointerCapture) {
        try {
          if (liveCanvas.hasPointerCapture && liveCanvas.hasPointerCapture(e.pointerId)) {
            liveCanvas.releasePointerCapture(e.pointerId);
          }
        } catch (_err) {}
      }
      activePointerId = null;
      var badgeStroke = {
        kind: 'badge',
        tool: 'badge',
        color: getActiveColor(),
        width: getActiveWidth(),
        opacity: 1.0,
        x: pt.x,
        y: pt.y,
        number: getNextBadgeNumber(Boolean(e.shiftKey))
      };
      badgeStroke.anchor = computeAnchorForStroke(badgeStroke);
      pushUndoSnapshot(state.strokes.slice());
      state.strokes = state.strokes.concat([badgeStroke]);
      renderStaticCanvas();
      renderLiveCanvas();
      updateUI();
      scheduleSaveStrokes();
      return;
    }

    if (state.tool === 'eraser') {
      erasePreSnapshot = state.strokes.slice();
      eraseDidMutate = false;
      eraseStartPt = pt;
      eraseLastPt = pt;
      eraseMaxDist = 0;
      renderLiveCanvas();
      return;
    }

    if (state.tool === 'laser') {
      activeLaserStroke = {
        color: getActiveColor(),
        width: getActiveWidth(),
        points: [pt],
        endedAt: null
      };
      state.laserStrokes.push(activeLaserStroke);
      startLaserLoop();
      renderLiveCanvas();
      return;
    }

    if (state.tool === 'arrow' || state.tool === 'rect') {
      activeStroke = {
        kind: state.tool,
        tool: state.tool,
        color: getActiveColor(),
        width: getActiveWidth(),
        opacity: 1.0,
        start: pt,
        end: pt
      };
      renderLiveCanvas();
      return;
    }

    activeStroke = {
      kind: e.shiftKey ? 'line' : 'freehand',
      tool: state.tool,
      color: getActiveColor(),
      width: getActiveWidth(),
      opacity: state.tool === 'highlighter' ? 0.35 : 1.0,
      points: [pt],
      start: pt,
      end: pt
    };
    renderLiveCanvas();
  }

  function handlePointerMove(e) {
    isShiftPressed = Boolean(e.shiftKey);
    if (state.mode !== 'draw') {
      return;
    }

    if (activePointerId === null) {
      if (e.pointerType !== 'touch') {
        hoverPt = getCanvasPoint(e);
        if (canvasLayer) {
          canvasLayer.classList.remove('mdo-pointer-outside');
        }
        if (state.tool === 'select') {
          updateSelectCursorClass(hoverPt);
        }
        renderLiveCanvas();
      }
      return;
    }

    if (e.pointerId !== activePointerId) {
      return;
    }

    if (state.tool === 'select') {
      var sPt = getCanvasPoint(e);
      if (e.pointerType !== 'touch') {
        hoverPt = sPt;
      }
      if (selectMode === 'drag' && selectStartPt) {
        var dx = sPt.x - selectStartPt.x;
        var dy = sPt.y - selectStartPt.y;
        var wasMoving = selectDidMove;
        if (!selectDidMove && Math.sqrt(dx * dx + dy * dy) >= 2) {
          selectDidMove = true;
          updateSelectCursorClass(sPt);
        }
        selectDragDx = dx;
        selectDragDy = dy;
        if (!wasMoving && selectDidMove) {
          renderStaticCanvas();
        }
        renderLiveCanvas();
      } else if (selectMode === 'marquee' && selectStartPt) {
        selectCurrentPt = sPt;
        var hits = getStrokesInMarquee(selectStartPt, selectCurrentPt);
        selectedIndices = mergeUniqueSorted(selectMarqueeBase, hits);
        renderLiveCanvas();
      } else if (selectMode === 'resize' && selectResizeOrigBBox && selectResizeAnchor) {
        var origW = selectResizeOrigBBox.maxX - selectResizeOrigBBox.minX;
        var origH = selectResizeOrigBBox.maxY - selectResizeOrigBBox.minY;
        var newW = origW;
        var newH = origH;
        if (selectResizeHandle === 'nw') {
          newW = Math.max(8, selectResizeAnchor.x - sPt.x);
          newH = Math.max(8, selectResizeAnchor.y - sPt.y);
        } else if (selectResizeHandle === 'ne') {
          newW = Math.max(8, sPt.x - selectResizeAnchor.x);
          newH = Math.max(8, selectResizeAnchor.y - sPt.y);
        } else if (selectResizeHandle === 'se') {
          newW = Math.max(8, sPt.x - selectResizeAnchor.x);
          newH = Math.max(8, sPt.y - selectResizeAnchor.y);
        } else if (selectResizeHandle === 'sw') {
          newW = Math.max(8, selectResizeAnchor.x - sPt.x);
          newH = Math.max(8, sPt.y - selectResizeAnchor.y);
        }
        var sx = origW >= 1 ? newW / origW : 1;
        var sy = origH >= 1 ? newH / origH : 1;
        if (e.shiftKey && origW >= 1 && origH >= 1) {
          var u = Math.max(sx, sy);
          sx = u;
          sy = u;
        }
        var wasResizing = selectDidMove;
        if (!selectDidMove && (Math.abs(sx - 1) > 0.005 || Math.abs(sy - 1) > 0.005)) {
          selectDidMove = true;
          updateSelectCursorClass(sPt);
        }
        selectResizeScaleX = sx;
        selectResizeScaleY = sy;
        if (!wasResizing && selectDidMove) {
          renderStaticCanvas();
        }
        renderLiveCanvas();
      } else if (selectMode === 'rotate' && selectRotateCenter) {
        var curAngle = Math.atan2(sPt.y - selectRotateCenter.y, sPt.x - selectRotateCenter.x);
        var delta = curAngle - selectRotateStartAngle;
        if (e.shiftKey) {
          var rotStep = Math.PI / 12;
          delta = Math.round(delta / rotStep) * rotStep;
        }
        var wasRotating = selectDidMove;
        if (!selectDidMove && Math.abs(delta) > 0.01) {
          selectDidMove = true;
          updateSelectCursorClass(sPt);
        }
        selectRotateDelta = delta;
        if (!wasRotating && selectDidMove) {
          renderStaticCanvas();
        }
        renderLiveCanvas();
      } else if (selectMode === 'endpoint' && selectEndpointWhich && isSingleEndpointSelection()) {
        var epStroke = state.strokes[selectedIndices[0]];
        var fixedPt = selectEndpointWhich === 'start' ? epStroke.end : epStroke.start;
        var targetPt = e.shiftKey
          ? snapStraightLine(fixedPt, sPt, epStroke.kind === 'arrow' ? 'angle15' : 'magnetic')
          : sPt;
        var origEp = selectEndpointWhich === 'start' ? epStroke.start : epStroke.end;
        var wasEpMoving = selectDidMove;
        if (!selectDidMove && dist(origEp, targetPt) >= 2) {
          selectDidMove = true;
          updateSelectCursorClass(sPt);
        }
        selectEndpointPt = targetPt;
        if (!wasEpMoving && selectDidMove) {
          renderStaticCanvas();
        }
        renderLiveCanvas();
      }
      return;
    }

    var events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    var list = events && events.length > 0 ? events : [e];

    if (state.tool === 'eraser' && eraseLastPt) {
      var anyErased = false;
      for (var i = 0; i < list.length; i++) {
        var pt = getCanvasPoint(list[i]);
        var movedFromStart = dist(eraseStartPt, pt);
        if (movedFromStart > eraseMaxDist) {
          eraseMaxDist = movedFromStart;
        }
        if (eraseMaxDist >= ERASER_CLICK_THRESHOLD) {
          if (eraseAlongSegment(eraseLastPt, pt)) {
            eraseDidMutate = true;
            anyErased = true;
          }
        }
        eraseLastPt = pt;
        if (e.pointerType !== 'touch') {
          hoverPt = pt;
        }
      }
      if (anyErased) {
        renderStaticCanvas();
      }
      renderLiveCanvas();
      return;
    }

    if (activeLaserStroke) {
      var laserAdded = false;
      var lastLaserPt = null;
      for (var l = 0; l < list.length; l++) {
        var lPt = getCanvasPoint(list[l]);
        lastLaserPt = lPt;
        if (appendSmoothedPoint(activeLaserStroke.points, lPt)) {
          laserAdded = true;
        }
      }
      if (e.pointerType !== 'touch' && lastLaserPt) {
        hoverPt = lastLaserPt;
      }
      if (laserAdded || e.pointerType !== 'touch') {
        renderLiveCanvas();
      }
      return;
    }

    if (!activeStroke) {
      return;
    }

    var latestPt = getCanvasPoint(list[list.length - 1]);

    if (activeStroke.kind === 'arrow') {
      activeStroke.end = e.shiftKey ? snapStraightLine(activeStroke.start, latestPt, 'angle15') : latestPt;
      if (e.pointerType !== 'touch') {
        hoverPt = activeStroke.end;
      }
      renderLiveCanvas();
      return;
    }

    if (activeStroke.kind === 'rect') {
      activeStroke.end = e.shiftKey ? snapStraightLine(activeStroke.start, latestPt, 'square') : latestPt;
      if (e.pointerType !== 'touch') {
        hoverPt = activeStroke.end;
      }
      renderLiveCanvas();
      return;
    }

    if (activeStroke.kind === 'line' || e.shiftKey) {
      activeStroke.kind = 'line';
      activeStroke.end = e.shiftKey
        ? snapStraightLine(activeStroke.start, latestPt, 'magnetic')
        : latestPt;
      if (e.pointerType !== 'touch') {
        hoverPt = activeStroke.end;
      }
      renderLiveCanvas();
      return;
    }

    var added = false;
    for (var k = 0; k < list.length; k++) {
      var samplePt = getCanvasPoint(list[k]);
      if (appendSmoothedPoint(activeStroke.points, samplePt)) {
        added = true;
      }
    }
    if (e.pointerType !== 'touch') {
      hoverPt = latestPt;
    }
    if (added || e.pointerType !== 'touch') {
      renderLiveCanvas();
    }
  }

  function finishPointerInteraction(e, isCancel) {
    if (e.pointerId !== activePointerId) {
      return;
    }

    if (liveCanvas.releasePointerCapture) {
      try {
        if (liveCanvas.hasPointerCapture && liveCanvas.hasPointerCapture(e.pointerId)) {
          liveCanvas.releasePointerCapture(e.pointerId);
        }
      } catch (_err) {
        // Ignore release errors
      }
    }

    if (e.pointerType === 'touch' || isCancel) {
      hoverPt = null;
      if (canvasLayer) {
        canvasLayer.classList.add('mdo-pointer-outside');
      }
    } else {
      var endPt = getCanvasPoint(e);
      if (endPt.x < 0 || endPt.y < 0 || endPt.x > cssWidth || endPt.y > cssHeight) {
        hoverPt = null;
        if (canvasLayer) {
          canvasLayer.classList.add('mdo-pointer-outside');
        }
      } else {
        hoverPt = endPt;
      }
    }

    if (state.tool === 'select') {
      if (selectMode === 'drag') {
        if (
          !isCancel &&
          selectDidMove &&
          (Math.abs(selectDragDx) > 0.5 || Math.abs(selectDragDy) > 0.5)
        ) {
          if (selectDragCopy) {
            duplicateSelectedStrokes(selectDragDx, selectDragDy);
          } else {
            pushUndoSnapshot(state.strokes.slice());
            applyTranslationToSelection(selectDragDx, selectDragDy);
            scheduleSaveStrokes();
          }
        }
        selectMode = null;
        selectDidMove = false;
        selectDragCopy = false;
        selectDragDx = 0;
        selectDragDy = 0;
        selectStartPt = null;
        activePointerId = null;
        renderStaticCanvas();
        renderLiveCanvas();
        updateUI();
        updateSelectCursorClass(hoverPt);
        return;
      }
      if (selectMode === 'marquee') {
        if (isCancel) {
          selectedIndices = selectMarqueeBase.slice();
        }
        selectMode = null;
        selectStartPt = null;
        selectCurrentPt = null;
        selectMarqueeBase = [];
        activePointerId = null;
        renderLiveCanvas();
        updateUI();
        updateSelectCursorClass(hoverPt);
        return;
      }
      if (selectMode === 'resize') {
        if (
          !isCancel &&
          selectDidMove &&
          selectResizeAnchor &&
          (Math.abs(selectResizeScaleX - 1) > 0.005 || Math.abs(selectResizeScaleY - 1) > 0.005)
        ) {
          pushUndoSnapshot(state.strokes.slice());
          applyScaleToSelection(
            selectResizeAnchor.x,
            selectResizeAnchor.y,
            selectResizeScaleX,
            selectResizeScaleY
          );
          scheduleSaveStrokes();
        }
        selectMode = null;
        selectDidMove = false;
        selectResizeHandle = null;
        selectResizeOrigBBox = null;
        selectResizeAnchor = null;
        selectResizeScaleX = 1;
        selectResizeScaleY = 1;
        activePointerId = null;
        renderStaticCanvas();
        renderLiveCanvas();
        updateUI();
        updateSelectCursorClass(hoverPt);
        return;
      }
      if (selectMode === 'rotate') {
        if (
          !isCancel &&
          selectDidMove &&
          selectRotateCenter &&
          Math.abs(selectRotateDelta) > 0.01
        ) {
          pushUndoSnapshot(state.strokes.slice());
          applyRotationToSelection(selectRotateCenter.x, selectRotateCenter.y, selectRotateDelta);
          scheduleSaveStrokes();
        }
        selectMode = null;
        selectDidMove = false;
        selectRotateCenter = null;
        selectRotateStartAngle = 0;
        selectRotateDelta = 0;
        activePointerId = null;
        renderStaticCanvas();
        renderLiveCanvas();
        updateUI();
        updateSelectCursorClass(hoverPt);
        return;
      }
      if (selectMode === 'endpoint') {
        if (
          !isCancel &&
          selectDidMove &&
          selectEndpointWhich &&
          selectEndpointPt &&
          isSingleEndpointSelection()
        ) {
          pushUndoSnapshot(state.strokes.slice());
          var epIdx = selectedIndices[0];
          var epUpdated = cloneStrokeWithEndpoint(
            state.strokes[epIdx],
            selectEndpointWhich,
            selectEndpointPt
          );
          epUpdated.anchor = computeAnchorForStroke(epUpdated);
          var nextEpStrokes = state.strokes.slice();
          nextEpStrokes[epIdx] = epUpdated;
          state.strokes = nextEpStrokes;
          scheduleSaveStrokes();
        }
        selectMode = null;
        selectDidMove = false;
        selectEndpointWhich = null;
        selectEndpointPt = null;
        activePointerId = null;
        renderStaticCanvas();
        renderLiveCanvas();
        updateUI();
        updateSelectCursorClass(hoverPt);
        return;
      }
      activePointerId = null;
      renderLiveCanvas();
      updateSelectCursorClass(hoverPt);
      return;
    }

    if (state.tool === 'eraser') {
      var pt = getCanvasPoint(e);
      if (!isCancel && eraseMaxDist < ERASER_CLICK_THRESHOLD) {
        if (eraseWholeStrokeAtPoint(pt)) {
          eraseDidMutate = true;
          renderStaticCanvas();
        }
      }
      if (eraseDidMutate && erasePreSnapshot) {
        pushUndoSnapshot(erasePreSnapshot);
        scheduleSaveStrokes();
      }
      erasePreSnapshot = null;
      eraseDidMutate = false;
      eraseStartPt = null;
      eraseLastPt = null;
      eraseMaxDist = 0;
      activePointerId = null;
      updateUI();
      renderLiveCanvas();
      return;
    }

    if (activeLaserStroke) {
      activeLaserStroke.endedAt = performance.now();
      activeLaserStroke = null;
      activePointerId = null;
      startLaserLoop();
      renderLiveCanvas();
      return;
    }

    if (activeStroke) {
      if (!isCancel) {
        var committed = normalizeCommittedStroke(activeStroke);
        if (committed) {
          pushUndoSnapshot(state.strokes.slice());
          state.strokes = state.strokes.concat([committed]);
          renderStaticCanvas();
          scheduleSaveStrokes();
        }
      }
      activeStroke = null;
      activePointerId = null;
      updateUI();
      renderLiveCanvas();
      return;
    }

    activePointerId = null;
  }

  function handlePointerLeave() {
    if (hoverPt && activePointerId === null) {
      hoverPt = null;
      if (canvasLayer) {
        canvasLayer.classList.add('mdo-pointer-outside');
      }
      renderLiveCanvas();
    }
  }

  // Canvas Sizing, Scroll Tracking & DPR
  function computeEffectiveDpr(w, h) {
    var rawDpr = window.devicePixelRatio || 1;
    var dpr = Math.max(1, rawDpr);
    if (w <= 0 || h <= 0) {
      return dpr;
    }
    var maxByWidth = MAX_CANVAS_DIM / w;
    var maxByHeight = MAX_CANVAS_DIM / h;
    var maxByArea = Math.sqrt(MAX_CANVAS_AREA / (w * h));
    var capped = Math.min(dpr, maxByWidth, maxByHeight, maxByArea);
    return Math.max(0.5, capped);
  }

  function syncCanvasSize() {
    if (!canvasLayer || !staticCanvas || !liveCanvas) {
      return;
    }

    // Temporarily collapse overlay so shrinking document height is measured accurately
    canvasLayer.style.width = '0px';
    canvasLayer.style.height = '0px';

    var docEl = document.documentElement;
    var body = document.body;
    var nextW = Math.max(
      docEl ? docEl.scrollWidth : 0,
      body ? body.scrollWidth : 0,
      docEl ? docEl.clientWidth : 0
    );
    var nextH = Math.max(
      docEl ? docEl.scrollHeight : 0,
      body ? body.scrollHeight : 0,
      docEl ? docEl.clientHeight : 0
    );

    canvasLayer.style.width = nextW + 'px';
    canvasLayer.style.height = nextH + 'px';

    var nextDpr = computeEffectiveDpr(nextW, nextH);
    var changed =
      nextW !== cssWidth ||
      nextH !== cssHeight ||
      Math.abs(nextDpr - effectiveDpr) > 0.001;

    if (!changed) {
      if (reconcileStrokesToAnchors()) {
        renderStaticCanvas();
        renderLiveCanvas();
        scheduleSaveStrokes();
      }
      return;
    }

    cssWidth = nextW;
    cssHeight = nextH;
    effectiveDpr = nextDpr;

    var bufW = Math.max(1, Math.round(cssWidth * effectiveDpr));
    var bufH = Math.max(1, Math.round(cssHeight * effectiveDpr));

    staticCanvas.width = bufW;
    staticCanvas.height = bufH;
    liveCanvas.width = bufW;
    liveCanvas.height = bufH;

    staticCtx.setTransform(effectiveDpr, 0, 0, effectiveDpr, 0, 0);
    liveCtx.setTransform(effectiveDpr, 0, 0, effectiveDpr, 0, 0);

    var movedOnResize = reconcileStrokesToAnchors();
    renderStaticCanvas();
    renderLiveCanvas();
    if (movedOnResize) {
      scheduleSaveStrokes();
    }
  }

  function scheduleSyncSize() {
    if (resizeRafId) {
      return;
    }
    resizeRafId = requestAnimationFrame(function () {
      resizeRafId = 0;
      syncCanvasSize();
    });
  }

  // Per-Document Persistence & .mdo.json Export/Import
  function getRawDocumentId() {
    var meta = document.getElementById('vscode-markdown-preview-data');
    if (meta) {
      var rawSettings = meta.getAttribute('data-settings');
      if (rawSettings) {
        try {
          var parsed = JSON.parse(rawSettings);
          if (parsed && typeof parsed.source === 'string' && parsed.source) {
            return parsed.source;
          }
        } catch (_err) {
          // Ignore malformed data-settings JSON
        }
      }
    }
    if (document.body) {
      var sourceUri = document.body.getAttribute('data-source-uri');
      if (sourceUri) {
        return sourceUri;
      }
    }
    var firstHeading = document.querySelector('h1, h2');
    var headingText = firstHeading ? String(firstHeading.textContent || '').trim().slice(0, 60) : '';
    return [window.location.pathname || '', document.title || '', headingText].join('|');
  }

  function computeDocKey(rawId) {
    var hash = 0x811c9dc5;
    var str = String(rawId || 'default');
    for (var i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0;
    }
    return STORAGE_PREFIX + ('00000000' + hash.toString(16)).slice(-8);
  }

  function round1(num) {
    return Math.round(num * 10) / 10;
  }

  function compactAnchor(anchor) {
    if (!anchor || typeof anchor !== 'object') {
      return null;
    }
    if (typeof anchor.refX !== 'number' || typeof anchor.refY !== 'number') {
      return null;
    }
    return {
      line: String(anchor.line || ''),
      tag: String(anchor.tag || ''),
      index: typeof anchor.index === 'number' ? anchor.index : 0,
      textHash: String(anchor.textHash || ''),
      refX: round1(anchor.refX),
      refY: round1(anchor.refY),
      refW: typeof anchor.refW === 'number' ? round1(anchor.refW) : 0,
      refH: typeof anchor.refH === 'number' ? round1(anchor.refH) : 0
    };
  }

  function compactStrokes(strokes) {
    var out = [];
    for (var i = 0; i < strokes.length; i++) {
      var s = strokes[i];
      if (!s) continue;
      var kind = s.kind || 'freehand';
      var anchor = compactAnchor(s.anchor);
      if (kind === 'badge') {
        if (typeof s.x !== 'number' || typeof s.y !== 'number') continue;
        var badgeItem = {
          kind: 'badge',
          tool: s.tool,
          color: s.color,
          width: round1(s.width),
          opacity: round1(s.opacity * 100) / 100,
          x: round1(s.x),
          y: round1(s.y),
          number: s.number || 1
        };
        if (anchor) {
          badgeItem.anchor = anchor;
        }
        out.push(badgeItem);
      } else if (kind === 'text') {
        if (typeof s.x !== 'number' || typeof s.y !== 'number' || !s.text) continue;
        var textItem = {
          kind: 'text',
          tool: s.tool,
          color: s.color,
          width: round1(s.width),
          opacity: round1(s.opacity * 100) / 100,
          x: round1(s.x),
          y: round1(s.y),
          text: String(s.text)
        };
        if (typeof s.rotation === 'number' && Math.abs(s.rotation) > 1e-4) {
          textItem.rotation = Math.round(s.rotation * 1000) / 1000;
        }
        if (anchor) {
          textItem.anchor = anchor;
        }
        out.push(textItem);
      } else if (kind === 'line' || kind === 'arrow' || kind === 'rect') {
        if (!s.start || !s.end) continue;
        var shapeItem = {
          kind: kind,
          tool: s.tool,
          color: s.color,
          width: round1(s.width),
          opacity: round1(s.opacity * 100) / 100,
          start: { x: round1(s.start.x), y: round1(s.start.y) },
          end: { x: round1(s.end.x), y: round1(s.end.y) }
        };
        if (kind === 'rect' && typeof s.rotation === 'number' && Math.abs(s.rotation) > 1e-4) {
          shapeItem.rotation = Math.round(s.rotation * 1000) / 1000;
        }
        if (anchor) {
          shapeItem.anchor = anchor;
        }
        out.push(shapeItem);
      } else if (s.points && s.points.length > 0) {
        var pts = [];
        for (var j = 0; j < s.points.length; j++) {
          pts.push({ x: round1(s.points[j].x), y: round1(s.points[j].y) });
        }
        var freeItem = {
          kind: 'freehand',
          tool: s.tool,
          color: s.color,
          width: round1(s.width),
          opacity: round1(s.opacity * 100) / 100,
          points: pts
        };
        if (anchor) {
          freeItem.anchor = anchor;
        }
        out.push(freeItem);
      }
    }
    return out;
  }

  function isValidPoint(pt) {
    return Boolean(pt && typeof pt.x === 'number' && typeof pt.y === 'number' && isFinite(pt.x) && isFinite(pt.y));
  }

  function sanitizeAnchor(raw) {
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    if (
      typeof raw.refX !== 'number' ||
      !isFinite(raw.refX) ||
      typeof raw.refY !== 'number' ||
      !isFinite(raw.refY)
    ) {
      return null;
    }
    var refW = typeof raw.refW === 'number' && isFinite(raw.refW) && raw.refW >= 0 ? raw.refW : 0;
    var refH = typeof raw.refH === 'number' && isFinite(raw.refH) && raw.refH >= 0 ? raw.refH : 0;
    var idx = typeof raw.index === 'number' && isFinite(raw.index) && raw.index >= 0 ? Math.floor(raw.index) : 0;
    return {
      line: typeof raw.line === 'string' ? raw.line.slice(0, 32) : '',
      tag: typeof raw.tag === 'string' ? raw.tag.slice(0, 16) : '',
      index: idx,
      textHash: typeof raw.textHash === 'string' ? raw.textHash.slice(0, 16) : '',
      refX: raw.refX,
      refY: raw.refY,
      refW: refW,
      refH: refH
    };
  }

  function sanitizeStrokes(list) {
    if (!Array.isArray(list)) {
      return [];
    }
    var valid = [];
    var limit = Math.min(list.length, 5000);
    for (var i = 0; i < limit; i++) {
      var s = list[i];
      if (!s || typeof s !== 'object') continue;
      var kind = s.kind || 'freehand';
      if (kind !== 'freehand' && kind !== 'line' && kind !== 'arrow' && kind !== 'rect' && kind !== 'text' && kind !== 'badge') continue;
      var tool = s.tool;
      if (tool !== 'pen' && tool !== 'highlighter' && tool !== 'arrow' && tool !== 'rect' && tool !== 'text' && tool !== 'badge') continue;
      var color = s.color;
      if (typeof color !== 'string' || (color !== 'adaptive' && !/^#[0-9a-f]{3,8}$/i.test(color))) continue;
      if (typeof s.width !== 'number' || !isFinite(s.width) || s.width <= 0 || s.width > 64) continue;
      var opacity = typeof s.opacity === 'number' && isFinite(s.opacity) ? Math.max(0.05, Math.min(1, s.opacity)) : 1;
      var anchor = sanitizeAnchor(s.anchor);

      if (kind === 'badge') {
        if (typeof s.x !== 'number' || !isFinite(s.x) || typeof s.y !== 'number' || !isFinite(s.y)) continue;
        var num = typeof s.number === 'number' && isFinite(s.number) ? Math.max(1, Math.min(999, Math.floor(s.number))) : 1;
        var badgeObj = { kind: 'badge', tool: 'badge', color: color, width: s.width, opacity: opacity, x: s.x, y: s.y, number: num };
        if (anchor) badgeObj.anchor = anchor;
        valid.push(badgeObj);
      } else if (kind === 'text') {
        if (typeof s.x !== 'number' || !isFinite(s.x) || typeof s.y !== 'number' || !isFinite(s.y)) continue;
        if (typeof s.text !== 'string' || !s.text.trim()) continue;
        var textObj = { kind: 'text', tool: 'text', color: color, width: s.width, opacity: opacity, x: s.x, y: s.y, text: s.text.slice(0, 2000) };
        if (typeof s.rotation === 'number' && isFinite(s.rotation) && Math.abs(s.rotation) > 1e-4) {
          textObj.rotation = s.rotation;
        }
        if (anchor) textObj.anchor = anchor;
        valid.push(textObj);
      } else if (kind === 'freehand') {
        if (!Array.isArray(s.points) || s.points.length === 0) continue;
        var pts = [];
        var ptLimit = Math.min(s.points.length, 20000);
        for (var j = 0; j < ptLimit; j++) {
          if (isValidPoint(s.points[j])) {
            pts.push({ x: s.points[j].x, y: s.points[j].y });
          }
        }
        if (pts.length > 0) {
          var freeObj = { kind: 'freehand', tool: tool, color: color, width: s.width, opacity: opacity, points: pts };
          if (anchor) {
            freeObj.anchor = anchor;
          }
          valid.push(freeObj);
        }
      } else {
        if (!isValidPoint(s.start) || !isValidPoint(s.end)) continue;
        var shapeObj = {
          kind: kind,
          tool: tool,
          color: color,
          width: s.width,
          opacity: opacity,
          start: { x: s.start.x, y: s.start.y },
          end: { x: s.end.x, y: s.end.y }
        };
        if (
          kind === 'rect' &&
          typeof s.rotation === 'number' &&
          isFinite(s.rotation) &&
          Math.abs(s.rotation) > 1e-4
        ) {
          shapeObj.rotation = s.rotation;
        }
        if (anchor) {
          shapeObj.anchor = anchor;
        }
        valid.push(shapeObj);
      }
    }
    return valid;
  }

  function readStorageIndex() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(STORAGE_INDEX_KEY) : '';
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_err) {
      return [];
    }
  }

  function writeStorageIndex(indexList) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(indexList));
      }
    } catch (_err) {
      // Ignore storage index errors
    }
  }

  function saveCurrentDocStrokes() {
    if (!state.autoSave || !currentDocKey || !window.localStorage) {
      return;
    }
    try {
      var indexList = readStorageIndex().filter(function (entry) {
        return entry && entry.key !== currentDocKey;
      });
      if (state.strokes.length === 0) {
        window.localStorage.removeItem(currentDocKey);
        writeStorageIndex(indexList);
        return;
      }
      var payload = JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        source: currentDocRawId,
        strokes: compactStrokes(state.strokes)
      });
      try {
        window.localStorage.setItem(currentDocKey, payload);
      } catch (_quotaErr) {
        while (indexList.length > 0) {
          var oldest = indexList.shift();
          if (oldest && oldest.key) {
            window.localStorage.removeItem(oldest.key);
          }
          try {
            window.localStorage.setItem(currentDocKey, payload);
            break;
          } catch (_retryErr) {
            // Continue evicting
          }
        }
      }
      indexList.push({ key: currentDocKey, savedAt: Date.now() });
      while (indexList.length > MAX_STORED_DOCS) {
        var evicted = indexList.shift();
        if (evicted && evicted.key) {
          window.localStorage.removeItem(evicted.key);
        }
      }
      writeStorageIndex(indexList);
    } catch (_err) {
      // Ignore storage failures in sandboxed environments
    }
  }

  function scheduleSaveStrokes() {
    if (!state.autoSave) {
      return;
    }
    if (saveTimerId) {
      clearTimeout(saveTimerId);
    }
    saveTimerId = setTimeout(function () {
      saveTimerId = 0;
      saveCurrentDocStrokes();
    }, SAVE_DEBOUNCE_MS);
  }

  function flushSaveStrokes() {
    if (saveTimerId) {
      clearTimeout(saveTimerId);
      saveTimerId = 0;
      saveCurrentDocStrokes();
    }
  }

  function loadDocStrokesForKey(docKey) {
    if (!state.autoSave || !docKey || !window.localStorage) {
      return [];
    }
    try {
      var raw = window.localStorage.getItem(docKey);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.strokes) ? sanitizeStrokes(parsed.strokes) : [];
    } catch (_err) {
      return [];
    }
  }

  function checkDocumentChanged() {
    var nextRawId = getRawDocumentId();
    if (!nextRawId || nextRawId === currentDocRawId) {
      return;
    }
    flushSaveStrokes();
    currentDocRawId = nextRawId;
    currentDocKey = computeDocKey(nextRawId);
    state.undoStack = [];
    state.redoStack = [];
    state.annotationsHidden = false;
    state.strokes = state.autoSave ? loadDocStrokesForKey(currentDocKey) : [];
    clearSelection();
    reconcileStrokesToAnchors();
    renderStaticCanvas();
    renderLiveCanvas();
    updateUI();
  }

  function toggleAutoSave() {
    state.autoSave = !state.autoSave;
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_AUTOSAVE_KEY, state.autoSave ? '1' : '0');
      }
    } catch (_err) {
      // Ignore storage access errors
    }
    if (state.autoSave && state.strokes.length > 0) {
      saveCurrentDocStrokes();
    }
    updateUI();
    showToast(state.autoSave ? msg().toastAutoSaveOn : msg().toastAutoSaveOff);
  }

  function getDocBaseFilename() {
    var src = String(currentDocRawId || document.title || 'markdown-draw');
    var tail = src.split(/[\\/]/).pop() || 'markdown-draw';
    tail = tail.split('|')[0].replace(/\.md$/i, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    return tail || 'markdown-draw';
  }

  function triggerBlobDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) {
        a.parentNode.removeChild(a);
      }
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function exportStrokesJson() {
    closePopover();
    var payload = {
      format: 'markdown-draw-overlay',
      version: 1,
      exportedAt: new Date().toISOString(),
      source: currentDocRawId,
      strokes: compactStrokes(state.strokes)
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, getDocBaseFilename() + '.mdo.json');
    showToast(msg().toastJsonExported);
  }

  function importStrokesJson() {
    closePopover();
    if (!fileInputEl) {
      return;
    }
    fileInputEl.value = '';
    fileInputEl.click();
  }

  function handleImportFileSelected() {
    if (!fileInputEl || !fileInputEl.files || fileInputEl.files.length === 0) {
      return;
    }
    var file = fileInputEl.files[0];
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        var imported = parsed && Array.isArray(parsed.strokes) ? sanitizeStrokes(parsed.strokes) : null;
        if (!imported) {
          showToast(msg().toastJsonInvalid);
          return;
        }
        pushUndoSnapshot(state.strokes.slice());
        state.strokes = imported;
        clearSelection();
        reconcileStrokesToAnchors();
        renderStaticCanvas();
        renderLiveCanvas();
        updateUI();
        scheduleSaveStrokes();
        showToast(msg().toastJsonImported.replace('{0}', String(imported.length)));
      } catch (_err) {
        showToast(msg().toastJsonInvalid);
      }
    };
    reader.readAsText(file);
  }

  // Annotated PNG Screenshot Export
  function resolveSurfaceBgColor() {
    var candidates = [
      document.querySelector('.crossnote[data-for="preview"]'),
      document.body,
      document.documentElement
    ];
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (!el || typeof window.getComputedStyle !== 'function') continue;
      var bg = window.getComputedStyle(el).backgroundColor;
      var parsed = parseCssRgb(bg);
      if (parsed && parsed.a > 0.1) {
        return bg;
      }
    }
    return isLightSurface() ? '#ffffff' : '#1e1e1e';
  }

  function collectAccessibleCssText() {
    var parts = [];
    try {
      var sheets = document.styleSheets;
      for (var i = 0; i < sheets.length; i++) {
        var sheet = sheets[i];
        try {
          var rules = sheet.cssRules;
          if (!rules) continue;
          for (var j = 0; j < rules.length; j++) {
            var cssText = rules[j].cssText;
            if (cssText && cssText.indexOf('#mdo-') === -1) {
              parts.push(cssText);
            }
          }
        } catch (_secErr) {
          // Skip cross-origin restricted stylesheets
        }
      }
    } catch (_err) {
      // Ignore stylesheet iteration errors
    }

    var varDecls = [];
    if (typeof window.getComputedStyle === 'function') {
      var targets = [document.documentElement, document.body];
      for (var t = 0; t < targets.length; t++) {
        var target = targets[t];
        if (!target) continue;
        var cs = window.getComputedStyle(target);
        var decls = [];
        for (var k = 0; k < cs.length; k++) {
          var prop = cs[k];
          if (prop && prop.indexOf('--') === 0) {
            decls.push(prop + ':' + cs.getPropertyValue(prop) + ';');
          }
        }
        if (decls.length > 0) {
          varDecls.push((t === 0 ? ':root{' : 'body{') + decls.join('') + '}');
        }
      }
    }
    return varDecls.join('\n') + '\n' + parts.join('\n');
  }

  function tryImageElementToDataUrl(imgEl) {
    if (!imgEl || !imgEl.complete || !imgEl.naturalWidth || !imgEl.naturalHeight) {
      return null;
    }
    try {
      var w = imgEl.naturalWidth;
      var h = imgEl.naturalHeight;
      var maxDim = 2048;
      var scale = Math.max(w, h) > maxDim ? maxDim / Math.max(w, h) : 1;
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      var ctx = canvas.getContext('2d');
      ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png');
    } catch (_err) {
      return null;
    }
  }

  function loadCorsImageToDataUrl(url, timeoutMs) {
    return new Promise(function (resolve) {
      var img = new Image();
      var done = false;
      var timer = setTimeout(function () {
        if (!done) {
          done = true;
          resolve(null);
        }
      }, timeoutMs || 1200);
      img.onload = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(tryImageElementToDataUrl(img));
      };
      img.onerror = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(null);
      };
      img.crossOrigin = 'anonymous';
      img.src = url;
    });
  }

  function fetchImageToDataUrl(url, timeoutMs) {
    if (typeof fetch !== 'function') {
      return Promise.resolve(null);
    }
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) {
          done = true;
          resolve(null);
        }
      }, timeoutMs || 1200);
      fetch(url)
        .then(function (resp) {
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          return resp.blob();
        })
        .then(function (blob) {
          var reader = new FileReader();
          reader.onloadend = function () {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve(typeof reader.result === 'string' ? reader.result : null);
          };
          reader.readAsDataURL(blob);
        })
        .catch(function () {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(null);
        });
    });
  }

  function inlineSingleImagePair(pair) {
    var liveImg = pair.liveImg;
    var cloneImg = pair.cloneImg;
    var src = (liveImg && (liveImg.currentSrc || liveImg.src)) || cloneImg.getAttribute('src') || '';
    if (!src) {
      return Promise.resolve();
    }
    if (src.indexOf('data:') === 0) {
      cloneImg.setAttribute('src', src);
      return Promise.resolve();
    }

    // Tier 1: Direct canvas read from already-loaded live <img> (no network / no CSP needed)
    var direct = tryImageElementToDataUrl(liveImg);
    if (direct) {
      cloneImg.setAttribute('src', direct);
      return Promise.resolve();
    }

    // Tier 2: Re-load via img-src with crossOrigin="anonymous" (bypasses connect-src 'none')
    return loadCorsImageToDataUrl(src, 1200)
      .then(function (dataUrl) {
        if (dataUrl) {
          return dataUrl;
        }
        if (/^https?:/i.test(src)) {
          var busted = src + (src.indexOf('?') === -1 ? '?' : '&') + '_mdo_cors=1';
          return loadCorsImageToDataUrl(busted, 1200);
        }
        return null;
      })
      .then(function (dataUrl) {
        if (dataUrl) {
          return dataUrl;
        }
        // Tier 3: Fetch fallback (works when connect-src allows it, e.g. MPE)
        return fetchImageToDataUrl(src, 1200);
      })
      .then(function (dataUrl) {
        if (dataUrl) {
          cloneImg.setAttribute('src', dataUrl);
        } else {
          // Tier 4: Hide untrusted non-CORS external image so export canvas is never tainted
          cloneImg.removeAttribute('src');
          cloneImg.style.visibility = 'hidden';
        }
      });
  }

  function inlineImagePairs(imgPairs) {
    if (!imgPairs || imgPairs.length === 0) {
      return Promise.resolve();
    }
    var tasks = [];
    for (var i = 0; i < imgPairs.length; i++) {
      tasks.push(inlineSingleImagePair(imgPairs[i]));
    }
    return Promise.all(tasks);
  }

  function canvasToPngBlob(canvas) {
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(function (blob) {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Empty PNG blob'));
          }
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    });
  }

  var COPY_STYLE_PROPS = [
    'box-sizing',
    'display',
    'position',
    'float',
    'clear',
    'vertical-align',
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'border-top-width',
    'border-top-style',
    'border-top-color',
    'border-right-width',
    'border-right-style',
    'border-right-color',
    'border-bottom-width',
    'border-bottom-style',
    'border-bottom-color',
    'border-left-width',
    'border-left-style',
    'border-left-color',
    'border-top-left-radius',
    'border-top-right-radius',
    'border-bottom-right-radius',
    'border-bottom-left-radius',
    'overflow',
    'overflow-x',
    'overflow-y',
    'flex-direction',
    'flex-wrap',
    'justify-content',
    'align-items',
    'align-content',
    'gap',
    'row-gap',
    'column-gap',
    'flex-grow',
    'flex-shrink',
    'flex-basis',
    'align-self',
    'grid-template-columns',
    'grid-template-rows',
    'grid-column',
    'grid-row',
    'border-collapse',
    'border-spacing',
    'table-layout',
    'font-family',
    'font-size',
    'font-weight',
    'font-style',
    'line-height',
    'letter-spacing',
    'word-spacing',
    'white-space',
    'word-break',
    'overflow-wrap',
    'text-align',
    'text-decoration',
    'text-transform',
    'text-indent',
    'list-style-type',
    'list-style-position',
    'color',
    'background-color',
    'opacity',
    'box-shadow',
    'visibility'
  ];

  var SVG_COPY_STYLE_PROPS = [
    'fill',
    'stroke',
    'stroke-width',
    'stroke-dasharray',
    'stroke-linecap',
    'stroke-linejoin',
    'opacity',
    'visibility',
    'font-family',
    'font-size',
    'font-weight',
    'color'
  ];

  var IGNORED_EXPORT_IDS = {
    'mdo-canvas-layer': true,
    'mdo-toolbar': true,
    'mdo-toast': true,
    'mdo-popover': true,
    'mdo-import-input': true
  };

  var IGNORED_EXPORT_TAGS = {
    SCRIPT: true,
    STYLE: true,
    LINK: true,
    IFRAME: true,
    NOSCRIPT: true
  };

  function isIgnoredExportNode(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    if (el.id && IGNORED_EXPORT_IDS[el.id]) {
      return true;
    }
    var tag = el.tagName ? el.tagName.toUpperCase() : '';
    return Boolean(IGNORED_EXPORT_TAGS[tag]);
  }

  function hasDirectVisibleText(el) {
    var nodes = el.childNodes;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].nodeType === 3 && /\S/.test(nodes[i].nodeValue || '')) {
        return true;
      }
    }
    return false;
  }

  function copyComputedStylesTree(liveEl, cloneEl, isPinnedRoot, imgPairs) {
    if (!liveEl || !cloneEl || typeof window.getComputedStyle !== 'function') {
      return;
    }
    var cs = window.getComputedStyle(liveEl);
    var isSvgNode = liveEl.namespaceURI === SVG_NS;
    var tagLower = liveEl.tagName ? liveEl.tagName.toLowerCase() : '';

    if (tagLower === 'img' && imgPairs) {
      imgPairs.push({ liveImg: liveEl, cloneImg: cloneEl });
    }

    if (isSvgNode && tagLower !== 'svg') {
      for (var s = 0; s < SVG_COPY_STYLE_PROPS.length; s++) {
        var sProp = SVG_COPY_STYLE_PROPS[s];
        cloneEl.style.setProperty(sProp, cs.getPropertyValue(sProp));
      }
    } else {
      for (var i = 0; i < COPY_STYLE_PROPS.length; i++) {
        var prop = COPY_STYLE_PROPS[i];
        cloneEl.style.setProperty(prop, cs.getPropertyValue(prop));
      }
      var bgImg = cs.getPropertyValue('background-image');
      if (bgImg && bgImg.indexOf('gradient(') !== -1) {
        cloneEl.style.setProperty('background-image', bgImg);
      } else {
        cloneEl.style.setProperty('background-image', 'none');
      }
      if (tagLower === 'svg' || tagLower === 'img') {
        var boxRect = liveEl.getBoundingClientRect();
        if (boxRect.width > 0) {
          cloneEl.style.width = boxRect.width + 'px';
        }
        if (boxRect.height > 0) {
          cloneEl.style.height = boxRect.height + 'px';
        }
      }
    }

    if (isPinnedRoot) {
      var rect = liveEl.getBoundingClientRect();
      cloneEl.style.position = 'absolute';
      cloneEl.style.left = rect.left + 'px';
      cloneEl.style.top = rect.top + 'px';
      cloneEl.style.width = rect.width + 'px';
      cloneEl.style.margin = '0px';
      cloneEl.style.boxSizing = 'border-box';
    }

    var liveChildren = liveEl.children;
    var ci = 0;
    for (var li = 0; li < liveChildren.length; li++) {
      var liveChild = liveChildren[li];
      var cloneChild = cloneEl.children[ci];
      if (!cloneChild) {
        break;
      }
      if (isIgnoredExportNode(liveChild)) {
        cloneEl.removeChild(cloneChild);
      } else {
        copyComputedStylesTree(liveChild, cloneChild, false, imgPairs);
        ci++;
      }
    }

    if (liveEl.scrollLeft > 0 || liveEl.scrollTop > 0) {
      cloneEl.style.overflow = 'hidden';
      var innerShift = document.createElementNS(XHTML_NS, 'div');
      innerShift.style.transform =
        'translate(' + -liveEl.scrollLeft + 'px, ' + -liveEl.scrollTop + 'px)';
      while (cloneEl.firstChild) {
        innerShift.appendChild(cloneEl.firstChild);
      }
      cloneEl.appendChild(innerShift);
    }
  }

  function findExportContentContainer(vpH) {
    var container = document.querySelector('.crossnote[data-for="preview"]') || document.body;
    for (var depth = 0; depth < 6; depth++) {
      if (!container || hasDirectVisibleText(container)) {
        break;
      }
      var visibleChildren = [];
      for (var i = 0; i < container.children.length; i++) {
        var ch = container.children[i];
        if (!isIgnoredExportNode(ch)) {
          var r = ch.getBoundingClientRect();
          if (r.width > 0 || r.height > 0) {
            visibleChildren.push({ el: ch, rect: r });
          }
        }
      }
      if (
        visibleChildren.length === 1 &&
        visibleChildren[0].rect.height >= vpH * 0.5 &&
        visibleChildren[0].el.children.length > 1
      ) {
        container = visibleChildren[0].el;
      } else {
        break;
      }
    }
    return container;
  }

  function drawAnnotationsOnExportContext(ctx, offsetX, offsetY) {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    if (!state.annotationsHidden) {
      for (var i = 0; i < state.strokes.length; i++) {
        drawCommittedStroke(ctx, state.strokes[i]);
      }
    }
    var now = performance.now();
    for (var j = 0; j < state.laserStrokes.length; j++) {
      var lStroke = state.laserStrokes[j];
      var alpha = 1;
      if (lStroke.endedAt !== null) {
        var elapsed = now - lStroke.endedAt;
        var p = Math.min(1, Math.max(0, elapsed / LASER_FADE_MS));
        alpha = (1 - p) * (1 - p);
      }
      drawLaserStroke(ctx, lStroke, alpha);
    }
    ctx.restore();
  }

  function renderFullViewportCanvas(vpW, vpH, offsetX, offsetY, exportDpr, surfaceBg) {
    var exportBody = document.createElementNS(XHTML_NS, 'body');
    if (document.body && document.body.className) {
      exportBody.className = document.body.className;
    }
    exportBody.style.margin = '0';
    exportBody.style.padding = '0';
    exportBody.style.width = vpW + 'px';
    exportBody.style.height = vpH + 'px';
    exportBody.style.position = 'relative';
    exportBody.style.overflow = 'hidden';
    exportBody.style.backgroundColor = surfaceBg;

    var imgPairs = [];
    var container = findExportContentContainer(vpH);
    if (container && hasDirectVisibleText(container)) {
      var directClone = container.cloneNode(true);
      copyComputedStylesTree(container, directClone, true, imgPairs);
      exportBody.appendChild(directClone);
    } else if (container) {
      for (var i = 0; i < container.children.length; i++) {
        var child = container.children[i];
        if (isIgnoredExportNode(child)) {
          continue;
        }
        var rect = child.getBoundingClientRect();
        if (rect.width <= 0 && rect.height <= 0) {
          continue;
        }
        if (
          rect.bottom < -40 ||
          rect.top > vpH + 40 ||
          rect.right < -40 ||
          rect.left > vpW + 40
        ) {
          continue;
        }
        var cloneChild = child.cloneNode(true);
        copyComputedStylesTree(child, cloneChild, true, imgPairs);
        exportBody.appendChild(cloneChild);
      }
    }

    return inlineImagePairs(imgPairs).then(function () {
      var svgEl = document.createElementNS(SVG_NS, 'svg');
      svgEl.setAttribute('xmlns', SVG_NS);
      svgEl.setAttribute('width', String(vpW));
      svgEl.setAttribute('height', String(vpH));
      svgEl.setAttribute('viewBox', '0 0 ' + vpW + ' ' + vpH);

      var fo = document.createElementNS(SVG_NS, 'foreignObject');
      fo.setAttribute('width', '100%');
      fo.setAttribute('height', '100%');

      var htmlWrap = document.createElementNS(XHTML_NS, 'html');
      htmlWrap.setAttribute('xmlns', XHTML_NS);
      if (document.documentElement && document.documentElement.className) {
        htmlWrap.className = document.documentElement.className;
      }
      htmlWrap.style.margin = '0';
      htmlWrap.style.padding = '0';
      htmlWrap.style.width = vpW + 'px';
      htmlWrap.style.height = vpH + 'px';
      htmlWrap.style.overflow = 'hidden';

      var headEl = document.createElementNS(XHTML_NS, 'head');
      var styleEl = document.createElementNS(XHTML_NS, 'style');
      styleEl.textContent =
        collectAccessibleCssText() + '\nhtml, body { margin: 0; padding: 0; overflow: hidden; }';
      headEl.appendChild(styleEl);

      htmlWrap.appendChild(headEl);
      htmlWrap.appendChild(exportBody);
      fo.appendChild(htmlWrap);
      svgEl.appendChild(fo);

      var svgXml = new XMLSerializer().serializeToString(svgEl);
      var svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgXml);

      return new Promise(function (resolve, reject) {
        var img = new Image();
        var done = false;
        var timeoutId = setTimeout(function () {
          if (!done) {
            done = true;
            reject(new Error('SVG render timeout'));
          }
        }, 2000);
        img.onload = function () {
          if (done) return;
          done = true;
          clearTimeout(timeoutId);
          try {
            var outCanvas = document.createElement('canvas');
            outCanvas.width = Math.max(1, Math.round(vpW * exportDpr));
            outCanvas.height = Math.max(1, Math.round(vpH * exportDpr));
            var outCtx = outCanvas.getContext('2d');
            outCtx.setTransform(exportDpr, 0, 0, exportDpr, 0, 0);
            outCtx.fillStyle = surfaceBg;
            outCtx.fillRect(0, 0, vpW, vpH);
            outCtx.drawImage(img, 0, 0, vpW, vpH);
            drawAnnotationsOnExportContext(outCtx, offsetX, offsetY);
            canvasToPngBlob(outCanvas).then(resolve, reject);
          } catch (drawErr) {
            reject(drawErr);
          }
        };
        img.onerror = function () {
          if (done) return;
          done = true;
          clearTimeout(timeoutId);
          reject(new Error('SVG image load blocked'));
        };
        img.src = svgUrl;
      });
    });
  }

  function renderFallbackOverlayCanvas(vpW, vpH, offsetX, offsetY, exportDpr, surfaceBg) {
    var outCanvas = document.createElement('canvas');
    outCanvas.width = Math.max(1, Math.round(vpW * exportDpr));
    outCanvas.height = Math.max(1, Math.round(vpH * exportDpr));
    var outCtx = outCanvas.getContext('2d');
    outCtx.setTransform(exportDpr, 0, 0, exportDpr, 0, 0);
    outCtx.fillStyle = surfaceBg;
    outCtx.fillRect(0, 0, vpW, vpH);
    drawAnnotationsOnExportContext(outCtx, offsetX, offsetY);
    return canvasToPngBlob(outCanvas);
  }

  function formatTimestamp() {
    var d = new Date();
    function pad2(n) {
      return (n < 10 ? '0' : '') + n;
    }
    return (
      d.getFullYear() +
      pad2(d.getMonth() + 1) +
      pad2(d.getDate()) +
      '-' +
      pad2(d.getHours()) +
      pad2(d.getMinutes()) +
      pad2(d.getSeconds())
    );
  }

  function tryCopyPngToClipboard(blob) {
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function' ||
      typeof ClipboardItem === 'undefined'
    ) {
      return Promise.resolve(false);
    }
    try {
      var writePromise = navigator.clipboard
        .write([new ClipboardItem({ 'image/png': blob })])
        .then(function () {
          return true;
        })
        .catch(function () {
          return false;
        });
      var timeoutPromise = new Promise(function (resolve) {
        setTimeout(function () {
          resolve(false);
        }, 600);
      });
      return Promise.race([writePromise, timeoutPromise]);
    } catch (_err) {
      return Promise.resolve(false);
    }
  }

  function exportScreenshotPng() {
    if (state.isExporting) {
      return Promise.resolve();
    }
    closePopover();
    state.isExporting = true;
    updateUI();

    var vpW = Math.max(1, document.documentElement.clientWidth || window.innerWidth || 800);
    var vpH = Math.max(1, document.documentElement.clientHeight || window.innerHeight || 600);
    var canvasRect = liveCanvas
      ? liveCanvas.getBoundingClientRect()
      : { left: -(window.scrollX || 0), top: -(window.scrollY || 0) };
    var offsetX = canvasRect.left;
    var offsetY = canvasRect.top;
    var exportDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    var surfaceBg = resolveSurfaceBgColor();
    var usedFallback = false;

    return Promise.resolve()
      .then(function () {
        return renderFullViewportCanvas(vpW, vpH, offsetX, offsetY, exportDpr, surfaceBg);
      })
      .catch(function () {
        usedFallback = true;
        return renderFallbackOverlayCanvas(vpW, vpH, offsetX, offsetY, exportDpr, surfaceBg);
      })
      .then(function (blob) {
        triggerBlobDownload(blob, getDocBaseFilename() + '-' + formatTimestamp() + '.png');
        var t = msg();
        showToast(usedFallback ? t.toastExportedFallbackFileOnly : t.toastExportedFileOnly);
        return tryCopyPngToClipboard(blob).then(function (copied) {
          if (copied) {
            var tNow = msg();
            showToast(usedFallback ? tNow.toastExportedFallbackBoth : tNow.toastExportedBoth);
          }
        });
      })
      .catch(function () {
        showToast(msg().toastExportFailed);
      })
      .finally(function () {
        state.isExporting = false;
        updateUI();
      });
  }

  function toggleLanguage() {
    state.lang = state.lang === 'en' ? 'zh-TW' : 'en';
    try {
      if (window.localStorage) {
        window.localStorage.setItem('mdo.lang', state.lang);
      }
    } catch (_err) {
      // Ignore storage access errors in sandboxed webviews
    }
    applyLocale();
    updateUI();
  }

  function applyLocale() {
    var t = msg();
    if (toolbar) {
      toolbar.setAttribute('aria-label', t.toolbarAria);
    }
    for (var i = 0; i < TOOL_IDS.length; i++) {
      var tId = TOOL_IDS[i];
      var tBtn = toolButtons[tId];
      if (tBtn) {
        var toolLabel = t.tools[tId] || tId;
        tBtn.title = toolLabel;
        tBtn.setAttribute('aria-label', toolLabel);
      }
    }
    for (var c = 0; c < PALETTE.length; c++) {
      var swatch = PALETTE[c];
      var cBtn = colorButtons[swatch.value];
      if (cBtn) {
        var colorLabel = t.colors[swatch.id] || swatch.id;
        cBtn.title = colorLabel;
        cBtn.setAttribute('aria-label', colorLabel);
      }
    }
    for (var s = 0; s < sizeButtons.length; s++) {
      var sBtn = sizeButtons[s];
      if (sBtn) {
        var sizeLabel = t.sizePrefix + (t.sizes[s] || String(s + 1));
        sBtn.title = sizeLabel;
        sBtn.setAttribute('aria-label', sizeLabel);
      }
    }
    if (undoBtn) {
      undoBtn.title = t.undoTitle;
      undoBtn.setAttribute('aria-label', t.undoAria);
    }
    if (redoBtn) {
      redoBtn.title = t.redoTitle;
      redoBtn.setAttribute('aria-label', t.redoAria);
    }
    if (clearBtn) {
      clearBtn.title = t.clearTitle;
      clearBtn.setAttribute('aria-label', t.clearAria);
    }
    if (exportBtn) {
      exportBtn.title = t.exportTitle;
      exportBtn.setAttribute('aria-label', t.exportAria);
    }
    if (moreBtn) {
      moreBtn.title = t.moreTitle;
      moreBtn.setAttribute('aria-label', t.moreAria);
    }
    if (langBtn) {
      langBtn.textContent = t.langBadge;
      langBtn.title = t.langSwitchTitle;
      langBtn.setAttribute('aria-label', t.langSwitchTitle);
    }
    if (autoSaveLabelEl) {
      autoSaveLabelEl.textContent = t.autoSaveLabel;
    }
    if (exportJsonItem) {
      exportJsonItem.textContent = t.exportJsonLabel;
    }
    if (importJsonItem) {
      importJsonItem.textContent = t.importJsonLabel;
    }
  }

  // UI Construction & Synchronization
  function updateUI() {
    if (!canvasLayer || !toolbar) {
      return;
    }

    var t = msg();
    var isDraw = state.mode === 'draw';
    canvasLayer.classList.toggle('mdo-draw-mode', isDraw);
    canvasLayer.classList.toggle('mdo-tool-select', state.tool === 'select');
    canvasLayer.classList.toggle('mdo-tool-text', state.tool === 'text');
    canvasLayer.classList.toggle('mdo-annotations-hidden', state.annotationsHidden);
    if (!isDraw || state.tool !== 'select') {
      canvasLayer.classList.remove('mdo-select-move');
      canvasLayer.classList.remove('mdo-select-dragging');
      canvasLayer.classList.remove('mdo-select-nwse');
      canvasLayer.classList.remove('mdo-select-nesw');
      canvasLayer.classList.remove('mdo-select-rotate');
      canvasLayer.classList.remove('mdo-select-endpoint');
    }

    toolbar.classList.toggle('mdo-collapsed', state.collapsed);
    toolbar.classList.toggle('mdo-draw-active', isDraw);

    if (modeBtn && modeLabel) {
      modeBtn.classList.toggle('mdo-active', isDraw);
      modeBtn.setAttribute('aria-pressed', String(isDraw));
      modeLabel.textContent = isDraw ? t.modeDraw : t.modeBrowse;
      modeBtn.title = isDraw ? t.modeDrawTitle : t.modeBrowseTitle;
    }

    if (collapseBtn) {
      collapseBtn.title = state.collapsed ? t.expandToolbar : t.collapseToolbar;
      collapseBtn.setAttribute('aria-expanded', String(!state.collapsed));
      while (collapseBtn.firstChild) {
        collapseBtn.removeChild(collapseBtn.firstChild);
      }
      collapseBtn.appendChild(getActionIcon(state.collapsed ? 'expand' : 'collapse'));
      var dot = document.createElement('span');
      dot.className = 'mdo-collapse-dot';
      collapseBtn.appendChild(dot);
    }

    for (var tId in toolButtons) {
      if (Object.prototype.hasOwnProperty.call(toolButtons, tId)) {
        var tBtn = toolButtons[tId];
        var tActive = state.tool === tId;
        tBtn.classList.toggle('mdo-active', tActive);
        tBtn.setAttribute('aria-pressed', String(tActive));
      }
    }

    var activeColor = getActiveColor();
    var selColor = state.tool === 'select' && selectedIndices.length > 0 ? getSelectionUniformColor() : null;
    for (var cVal in colorButtons) {
      if (Object.prototype.hasOwnProperty.call(colorButtons, cVal)) {
        var cBtn = colorButtons[cVal];
        var cActive =
          state.tool === 'select'
            ? selColor !== null && cVal === selColor
            : cVal === activeColor && state.tool !== 'eraser';
        cBtn.classList.toggle('mdo-active', cActive);
        cBtn.setAttribute('aria-pressed', String(cActive));
      }
    }

    var selSizeIdx =
      state.tool === 'select' && selectedIndices.length > 0 ? getSelectionUniformSizeIndex() : -1;
    for (var i = 0; i < sizeButtons.length; i++) {
      var sBtn = sizeButtons[i];
      var sActive =
        state.tool === 'select' && selectedIndices.length > 0
          ? selSizeIdx !== -1 && i === selSizeIdx
          : i === state.sizeIndex;
      sBtn.classList.toggle('mdo-active', sActive);
      sBtn.setAttribute('aria-pressed', String(sActive));
    }

    if (undoBtn) {
      undoBtn.disabled = state.undoStack.length === 0;
    }
    if (redoBtn) {
      redoBtn.disabled = state.redoStack.length === 0;
    }
    if (clearBtn) {
      clearBtn.disabled = state.strokes.length === 0;
    }
    if (visibilityBtn) {
      visibilityBtn.disabled = state.strokes.length === 0 && !state.annotationsHidden;
      visibilityBtn.classList.toggle('mdo-active', state.annotationsHidden);
      visibilityBtn.setAttribute('aria-pressed', String(state.annotationsHidden));
      var visTitle = state.annotationsHidden ? t.showAnnotationsTitle : t.hideAnnotationsTitle;
      visibilityBtn.title = visTitle;
      visibilityBtn.setAttribute('aria-label', visTitle);
      while (visibilityBtn.firstChild) {
        visibilityBtn.removeChild(visibilityBtn.firstChild);
      }
      visibilityBtn.appendChild(getActionIcon(state.annotationsHidden ? 'eye-off' : 'eye'));
    }
    if (exportBtn) {
      exportBtn.disabled = state.isExporting;
    }
    if (moreBtn) {
      moreBtn.classList.toggle('mdo-active', state.popoverOpen);
      moreBtn.setAttribute('aria-expanded', String(state.popoverOpen));
    }
    if (popoverEl) {
      popoverEl.classList.toggle('mdo-popover-open', state.popoverOpen && !state.collapsed);
    }
    if (autoSaveBadge) {
      autoSaveBadge.textContent = state.autoSave ? t.onLabel : t.offLabel;
      autoSaveBadge.classList.toggle('mdo-on', state.autoSave);
    }
    if (autoSaveItem) {
      autoSaveItem.setAttribute('aria-checked', String(state.autoSave));
    }
  }

  function buildUI() {
    // 1. Canvas Overlay Layer
    canvasLayer = document.createElement('div');
    canvasLayer.id = 'mdo-canvas-layer';
    canvasLayer.classList.add('mdo-pointer-outside');

    staticCanvas = document.createElement('canvas');
    staticCanvas.id = 'mdo-static-canvas';
    staticCtx = staticCanvas.getContext('2d');

    liveCanvas = document.createElement('canvas');
    liveCanvas.id = 'mdo-live-canvas';
    liveCtx = liveCanvas.getContext('2d');

    textInputEl = document.createElement('textarea');
    textInputEl.id = 'mdo-text-input';
    textInputEl.rows = 1;
    textInputEl.setAttribute('spellcheck', 'false');
    textInputEl.addEventListener('input', autoSizeTextEditor);
    textInputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        commitTextEditor();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelTextEditor();
      }
    });
    textInputEl.addEventListener('blur', function () {
      if (activeTextEdit) {
        commitTextEditor();
      }
    });

    canvasLayer.appendChild(staticCanvas);
    canvasLayer.appendChild(liveCanvas);
    canvasLayer.appendChild(textInputEl);

    liveCanvas.addEventListener('pointerdown', handlePointerDown);
    liveCanvas.addEventListener('dblclick', function (e) {
      if (state.mode !== 'draw' || state.tool !== 'select') {
        return;
      }
      var pt = getCanvasPoint(e);
      var hitIdx = hitTestStrokeAtPoint(pt);
      if (hitIdx !== -1 && state.strokes[hitIdx] && state.strokes[hitIdx].kind === 'text') {
        clearSelection();
        openTextEditor(state.strokes[hitIdx].x, state.strokes[hitIdx].y, hitIdx);
      }
    });
    liveCanvas.addEventListener('pointermove', handlePointerMove);
    liveCanvas.addEventListener('pointerup', function (e) {
      finishPointerInteraction(e, false);
    });
    liveCanvas.addEventListener('pointercancel', function (e) {
      finishPointerInteraction(e, true);
    });
    liveCanvas.addEventListener('pointerleave', handlePointerLeave);
    liveCanvas.addEventListener('contextmenu', function (e) {
      if (state.mode === 'draw') {
        e.preventDefault();
      }
    });

    // 2. Floating Toolbar
    toolbar = document.createElement('div');
    toolbar.id = 'mdo-toolbar';
    toolbar.setAttribute('role', 'toolbar');

    var bodyWrap = document.createElement('div');
    bodyWrap.className = 'mdo-toolbar-body';

    // Mode Toggle Pill
    modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'mdo-mode-btn';
    var modeDot = document.createElement('span');
    modeDot.className = 'mdo-mode-dot';
    modeLabel = document.createElement('span');
    modeLabel.className = 'mdo-mode-label';
    var kbd = document.createElement('span');
    kbd.className = 'mdo-kbd';
    kbd.textContent = 'Alt+D';
    modeBtn.appendChild(modeDot);
    modeBtn.appendChild(modeLabel);
    modeBtn.appendChild(kbd);
    modeBtn.addEventListener('click', function () {
      toggleMode(false);
    });
    bodyWrap.appendChild(modeBtn);

    bodyWrap.appendChild(createDivider());

    // Tool Buttons
    var toolGroup = document.createElement('div');
    toolGroup.className = 'mdo-group';
    for (var t = 0; t < TOOL_IDS.length; t++) {
      (function (toolId) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mdo-icon-btn';
        btn.appendChild(getToolIcon(toolId));
        btn.addEventListener('click', function () {
          setTool(toolId);
        });
        toolButtons[toolId] = btn;
        toolGroup.appendChild(btn);
      })(TOOL_IDS[t]);
    }
    bodyWrap.appendChild(toolGroup);

    bodyWrap.appendChild(createDivider());

    // Color Palette
    var colorGroup = document.createElement('div');
    colorGroup.className = 'mdo-group';
    for (var c = 0; c < PALETTE.length; c++) {
      (function (swatch) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mdo-color-btn ' + swatch.className;
        btn.addEventListener('click', function () {
          selectColor(swatch.value);
        });
        colorButtons[swatch.value] = btn;
        colorGroup.appendChild(btn);
      })(PALETTE[c]);
    }
    bodyWrap.appendChild(colorGroup);

    bodyWrap.appendChild(createDivider());

    // Size Controls (S / M / L)
    var sizeGroup = document.createElement('div');
    sizeGroup.className = 'mdo-group';
    var sizeDotClasses = ['mdo-size-dot-s', 'mdo-size-dot-m', 'mdo-size-dot-l'];
    for (var s = 0; s < 3; s++) {
      (function (idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mdo-size-btn';
        var dot = document.createElement('span');
        dot.className = 'mdo-size-dot ' + sizeDotClasses[idx];
        btn.appendChild(dot);
        btn.addEventListener('click', function () {
          selectSize(idx);
        });
        sizeButtons.push(btn);
        sizeGroup.appendChild(btn);
      })(s);
    }
    bodyWrap.appendChild(sizeGroup);

    bodyWrap.appendChild(createDivider());

    // Undo / Redo / Clear All / Language Toggle
    var actionGroup = document.createElement('div');
    actionGroup.className = 'mdo-group';

    undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'mdo-icon-btn';
    undoBtn.appendChild(getActionIcon('undo'));
    undoBtn.addEventListener('click', undo);

    redoBtn = document.createElement('button');
    redoBtn.type = 'button';
    redoBtn.className = 'mdo-icon-btn';
    redoBtn.appendChild(getActionIcon('redo'));
    redoBtn.addEventListener('click', redo);

    clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'mdo-icon-btn mdo-clear-btn';
    clearBtn.appendChild(getActionIcon('clear'));
    clearBtn.addEventListener('click', clearAll);

    visibilityBtn = document.createElement('button');
    visibilityBtn.type = 'button';
    visibilityBtn.className = 'mdo-icon-btn';
    visibilityBtn.appendChild(getActionIcon('eye'));
    visibilityBtn.addEventListener('click', function () {
      toggleAnnotationsHidden(false);
    });

    exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'mdo-icon-btn';
    exportBtn.appendChild(getActionIcon('export'));
    exportBtn.addEventListener('click', exportScreenshotPng);

    langBtn = document.createElement('button');
    langBtn.type = 'button';
    langBtn.className = 'mdo-icon-btn mdo-lang-btn';
    langBtn.addEventListener('click', toggleLanguage);

    moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'mdo-icon-btn mdo-more-btn';
    moreBtn.setAttribute('aria-haspopup', 'menu');
    moreBtn.appendChild(getActionIcon('more'));
    moreBtn.addEventListener('click', togglePopover);

    actionGroup.appendChild(undoBtn);
    actionGroup.appendChild(redoBtn);
    actionGroup.appendChild(clearBtn);
    actionGroup.appendChild(visibilityBtn);
    actionGroup.appendChild(exportBtn);
    actionGroup.appendChild(langBtn);
    actionGroup.appendChild(moreBtn);
    bodyWrap.appendChild(actionGroup);

    bodyWrap.appendChild(createDivider());

    toolbar.appendChild(bodyWrap);

    // Collapse / Expand Button (always visible)
    collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'mdo-icon-btn mdo-collapse-btn';
    collapseBtn.addEventListener('click', toggleCollapsed);
    toolbar.appendChild(collapseBtn);

    // 3. Mode Toast
    toastEl = document.createElement('div');
    toastEl.id = 'mdo-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');

    // 4. More Popover Menu & Hidden File Input
    popoverEl = document.createElement('div');
    popoverEl.id = 'mdo-popover';
    popoverEl.setAttribute('role', 'menu');

    autoSaveItem = document.createElement('button');
    autoSaveItem.type = 'button';
    autoSaveItem.className = 'mdo-popover-item';
    autoSaveItem.setAttribute('role', 'menuitemcheckbox');
    autoSaveLabelEl = document.createElement('span');
    autoSaveBadge = document.createElement('span');
    autoSaveBadge.className = 'mdo-popover-check';
    autoSaveItem.appendChild(autoSaveLabelEl);
    autoSaveItem.appendChild(autoSaveBadge);
    autoSaveItem.addEventListener('click', toggleAutoSave);

    var popSep = document.createElement('div');
    popSep.className = 'mdo-popover-sep';
    popSep.setAttribute('aria-hidden', 'true');

    exportJsonItem = document.createElement('button');
    exportJsonItem.type = 'button';
    exportJsonItem.className = 'mdo-popover-item';
    exportJsonItem.setAttribute('role', 'menuitem');
    exportJsonItem.addEventListener('click', exportStrokesJson);

    importJsonItem = document.createElement('button');
    importJsonItem.type = 'button';
    importJsonItem.className = 'mdo-popover-item';
    importJsonItem.setAttribute('role', 'menuitem');
    importJsonItem.addEventListener('click', importStrokesJson);

    popoverEl.appendChild(autoSaveItem);
    popoverEl.appendChild(popSep);
    popoverEl.appendChild(exportJsonItem);
    popoverEl.appendChild(importJsonItem);

    fileInputEl = document.createElement('input');
    fileInputEl.id = 'mdo-import-input';
    fileInputEl.type = 'file';
    fileInputEl.accept = '.json,.mdo.json,application/json';
    fileInputEl.style.display = 'none';
    fileInputEl.addEventListener('change', handleImportFileSelected);

    ensureMounted();
    applyLocale();
    updateUI();
  }

  function createDivider() {
    var div = document.createElement('span');
    div.className = 'mdo-divider';
    div.setAttribute('aria-hidden', 'true');
    return div;
  }

  function ensureMounted() {
    if (!document.body || isReattaching) {
      return;
    }
    isReattaching = true;
    try {
      var mounted = false;
      if (canvasLayer && canvasLayer.parentNode !== document.body) {
        document.body.appendChild(canvasLayer);
        mounted = true;
      }
      if (toolbar && toolbar.parentNode !== document.body) {
        document.body.appendChild(toolbar);
      }
      if (toastEl && toastEl.parentNode !== document.body) {
        document.body.appendChild(toastEl);
      }
      if (popoverEl && popoverEl.parentNode !== document.body) {
        document.body.appendChild(popoverEl);
      }
      if (fileInputEl && fileInputEl.parentNode !== document.body) {
        document.body.appendChild(fileInputEl);
      }
      if (mounted) {
        syncCanvasSize();
      }
    } finally {
      isReattaching = false;
    }
  }

  // Keyboard Shortcuts
  function isEditableTarget(target) {
    if (!target || !target.tagName) {
      return false;
    }
    var tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || Boolean(target.isContentEditable);
  }

  function handleKeyDown(e) {
    var nextShift = Boolean(
      e.shiftKey || e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight'
    );
    if (nextShift !== isShiftPressed) {
      isShiftPressed = nextShift;
      if (state.mode === 'draw' && state.tool === 'badge' && hoverPt) {
        renderLiveCanvas();
      }
    }

    // Alt + D: Toggle Browse / Draw Mode
    if (
      e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      (e.code === 'KeyD' || (e.key && e.key.toLowerCase() === 'd'))
    ) {
      e.preventDefault();
      e.stopPropagation();
      toggleMode(true);
      return;
    }

    // Alt + H: Toggle Hide / Show Annotations
    if (
      e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      (e.code === 'KeyH' || (e.key && e.key.toLowerCase() === 'h'))
    ) {
      e.preventDefault();
      e.stopPropagation();
      toggleAnnotationsHidden(true);
      return;
    }

    // Escape: Close Popover, Cancel Text Edit, Clear Selection, or Return to Browse Mode
    if (e.key === 'Escape') {
      if (state.popoverOpen) {
        e.preventDefault();
        e.stopPropagation();
        closePopover();
        return;
      }
      if (activeTextEdit) {
        e.preventDefault();
        e.stopPropagation();
        cancelTextEditor();
        return;
      }
      if (state.mode === 'draw' && state.tool === 'select' && selectedIndices.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        clearSelection();
        renderLiveCanvas();
        updateUI();
        return;
      }
      if (state.mode === 'draw') {
        e.preventDefault();
        e.stopPropagation();
        setMode('browse', true);
        return;
      }
    }

    if (isEditableTarget(e.target)) {
      return;
    }

    var keyLower = e.key ? e.key.toLowerCase() : '';
    var mod = e.ctrlKey || e.metaKey;

    if (!mod && !e.altKey) {
      if (state.mode === 'draw' && !e.shiftKey && e.key >= '1' && e.key <= '9') {
        var toolIdx = Number(e.key) - 1;
        if (TOOL_IDS[toolIdx]) {
          e.preventDefault();
          e.stopPropagation();
          setTool(TOOL_IDS[toolIdx]);
          return;
        }
      }
      if (state.mode === 'draw' && keyLower === 'v') {
        e.preventDefault();
        e.stopPropagation();
        setTool('select');
        return;
      }
      if (state.mode === 'draw' && keyLower === 't') {
        e.preventDefault();
        e.stopPropagation();
        setTool('text');
        return;
      }
      if (state.mode === 'draw' && state.tool === 'select' && selectedIndices.length > 0) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          deleteSelectedStrokes();
          return;
        }
        var step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          nudgeSelectedStrokes(0, -step);
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          nudgeSelectedStrokes(0, step);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          nudgeSelectedStrokes(-step, 0);
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          nudgeSelectedStrokes(step, 0);
          return;
        }
      }
      return;
    }

    // Undo / Redo / Select All
    if (!mod || e.altKey) {
      return;
    }

    if (state.mode === 'draw' && state.tool === 'select' && keyLower === 'a' && state.strokes.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      var all = [];
      for (var ai = 0; ai < state.strokes.length; ai++) {
        all.push(ai);
      }
      selectedIndices = all;
      updateSelectCursorClass(hoverPt);
      renderLiveCanvas();
      return;
    }

    if (state.mode === 'draw' && state.tool === 'select') {
      if (keyLower === 'd' && selectedIndices.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        duplicateSelectedStrokes(16, 16);
        return;
      }
      if (keyLower === 'c' && selectedIndices.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        copySelectedStrokes();
        return;
      }
      if (keyLower === 'v' && copiedStrokes.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        pasteCopiedStrokes();
        return;
      }
    }

    if (keyLower === 'z' && !e.shiftKey) {
      if (state.undoStack.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        undo();
      }
    } else if (keyLower === 'y' || (keyLower === 'z' && e.shiftKey)) {
      if (state.redoStack.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        redo();
      }
    }
  }

  function handleKeyUp(e) {
    var isShiftKey = e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight';
    var nextShift = isShiftKey ? false : Boolean(e.shiftKey);
    if (nextShift !== isShiftPressed) {
      isShiftPressed = nextShift;
      if (state.mode === 'draw' && state.tool === 'badge' && hoverPt) {
        renderLiveCanvas();
      }
    }
  }

  function observeMpePreviewIfPresent() {
    if (!resizeObserver) {
      return;
    }
    var mpeEl = document.querySelector('.crossnote[data-for="preview"]');
    if (mpeEl && mpeEl !== observedMpePreviewEl) {
      if (observedMpePreviewEl && resizeObserver.unobserve) {
        try {
          resizeObserver.unobserve(observedMpePreviewEl);
        } catch (_err) {
          // Ignore unobserve errors on detached elements
        }
      }
      observedMpePreviewEl = mpeEl;
      resizeObserver.observe(mpeEl);
      scheduleSyncSize();
      renderStaticCanvas();
      renderLiveCanvas();
    }
  }

  function setupObserversAndListeners() {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(function () {
        scheduleSyncSize();
      });
      if (document.documentElement) {
        resizeObserver.observe(document.documentElement);
      }
      if (document.body) {
        resizeObserver.observe(document.body);
      }
      observeMpePreviewIfPresent();
    }

    if (typeof MutationObserver !== 'undefined' && document.body) {
      var mo = new MutationObserver(function (mutations) {
        var needsRemount = false;
        var hasChildChanges = false;
        var themeChanged = false;
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.type === 'childList') {
            hasChildChanges = true;
            if (
              (canvasLayer && !canvasLayer.isConnected) ||
              (toolbar && !toolbar.isConnected) ||
              (toastEl && !toastEl.isConnected) ||
              (popoverEl && !popoverEl.isConnected)
            ) {
              needsRemount = true;
            }
          } else if (m.type === 'attributes') {
            themeChanged = true;
          }
        }
        if (needsRemount) {
          ensureMounted();
          scheduleSyncSize();
        }
        if (hasChildChanges) {
          observeMpePreviewIfPresent();
        }
        if (themeChanged) {
          renderStaticCanvas();
          renderLiveCanvas();
        }
      });
      mo.observe(document.body, {
        childList: true,
        attributes: true,
        attributeFilter: ['class', 'data-preview-theme', 'style']
      });
    }

    document.addEventListener(
      'pointerdown',
      function (e) {
        if (!state.popoverOpen) {
          return;
        }
        var target = e.target;
        if (
          (popoverEl && popoverEl.contains(target)) ||
          (moreBtn && moreBtn.contains(target))
        ) {
          return;
        }
        closePopover();
      },
      true
    );

    window.addEventListener('resize', scheduleSyncSize);
    window.addEventListener('load', scheduleSyncSize, true);
    window.addEventListener('vscode.markdown.updateContent', function () {
      ensureMounted();
      checkDocumentChanged();
      scheduleSyncSize();
    });
    window.addEventListener('pagehide', flushSaveStrokes);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', function () {
      if (isShiftPressed) {
        isShiftPressed = false;
        if (state.mode === 'draw' && state.tool === 'badge' && hoverPt) {
          renderLiveCanvas();
        }
      }
    });
  }

  function init() {
    if (!document.body || document.body.getAttribute('for') === 'html-export') {
      return;
    }
    currentDocRawId = getRawDocumentId();
    currentDocKey = computeDocKey(currentDocRawId);
    if (state.autoSave) {
      state.strokes = loadDocStrokesForKey(currentDocKey);
    }
    buildUI();
    setupObserversAndListeners();
    syncCanvasSize();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
