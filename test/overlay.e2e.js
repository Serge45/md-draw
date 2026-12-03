'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const repoRoot = path.resolve(__dirname, '..');

function findBrowserExecutable() {
  const candidates = [];
  if (process.env.CHROME_PATH) {
    candidates.push(process.env.CHROME_PATH);
  }
  if (process.platform === 'win32') {
    candidates.push(
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    );
  }
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

const browserPath = findBrowserExecutable();
if (!browserPath) {
  console.error('No Chrome/Edge/Chromium executable found. Set CHROME_PATH to run E2E tests.');
  process.exit(1);
}

const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <link rel="stylesheet" href="/media/overlay.css" />
  <style>
    body {
      margin: 0;
      padding: 24px;
      background: #1e1e1e;
      color: #cccccc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 760px;
    }
    #markdown-body {
      max-width: 680px;
      margin: 0 auto;
      padding: 16px 24px;
    }
    h1, h2, p { margin: 0 0 14px 0; }
  </style>
</head>
<body class="vscode-dark" data-mdo-lang="en">
  <div id="markdown-body">
    <h1 data-line="0">Overlay E2E Regression Suite</h1>
    <p id="p-spacer" data-line="2" style="height: 40px;">Introductory paragraph spacer.</p>
    <h2 id="target-h2" data-line="6">Target Heading</h2>
    <p id="target-p" data-line="8">Target paragraph for block anchoring.</p>
  </div>
  <pre id="results"></pre>
  <script>
    window.__focusCount = 0;
    const origWinFocus = window.focus ? window.focus.bind(window) : null;
    window.focus = function () {
      window.__focusCount++;
      if (origWinFocus) {
        try { origWinFocus(); } catch (_) {}
      }
    };
    window.requestAnimationFrame = function (cb) {
      return setTimeout(function () { cb(performance.now()); }, 16);
    };
    window.cancelAnimationFrame = function (id) {
      clearTimeout(id);
    };
  </script>
  <script src="/media/overlay.js"></script>
  <script>
    (async function () {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(150);

      const checks = [];
      function assert(name, cond, detail) {
        checks.push({ name, ok: Boolean(cond), detail: cond ? undefined : detail });
      }

      const canvasLayer = document.getElementById('mdo-canvas-layer');
      const staticCanvas = document.getElementById('mdo-static-canvas');
      const liveCanvas = document.getElementById('mdo-live-canvas');
      const textInput = document.getElementById('mdo-text-input');
      const staticCtx = staticCanvas.getContext('2d');
      const liveCtx = liveCanvas.getContext('2d');
      const dpr = staticCanvas.width / staticCanvas.clientWidth;

      function countPixels(ctx, canvas, cx, cy, radiusCss) {
        const x0 = Math.max(0, Math.floor((cx - radiusCss) * dpr));
        const y0 = Math.max(0, Math.floor((cy - radiusCss) * dpr));
        const x1 = Math.min(canvas.width, Math.ceil((cx + radiusCss) * dpr));
        const y1 = Math.min(canvas.height, Math.ceil((cy + radiusCss) * dpr));
        const w = Math.max(1, x1 - x0);
        const h = Math.max(1, y1 - y0);
        const img = ctx.getImageData(x0, y0, w, h).data;
        let nonZero = 0;
        for (let i = 3; i < img.length; i += 4) {
          if (img[i] > 10) nonZero++;
        }
        return nonZero;
      }

      function sampleDominantRgb(ctx, canvas, cx, cy, radiusCss) {
        const x0 = Math.max(0, Math.floor((cx - radiusCss) * dpr));
        const y0 = Math.max(0, Math.floor((cy - radiusCss) * dpr));
        const x1 = Math.min(canvas.width, Math.ceil((cx + radiusCss) * dpr));
        const y1 = Math.min(canvas.height, Math.ceil((cy + radiusCss) * dpr));
        const w = Math.max(1, x1 - x0);
        const h = Math.max(1, y1 - y0);
        const img = ctx.getImageData(x0, y0, w, h).data;
        let maxA = 0;
        let best = [0, 0, 0];
        for (let i = 0; i < img.length; i += 4) {
          if (img[i + 3] > maxA) {
            maxA = img[i + 3];
            best = [img[i], img[i + 1], img[i + 2]];
          }
        }
        return best;
      }

      function countAllPixels(ctx, canvas) {
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let nonZero = 0;
        for (let i = 3; i < img.length; i += 4) {
          if (img[i] > 10) nonZero++;
        }
        return nonZero;
      }

      function ptr(type, x, y, extra) {
        const rect = liveCanvas.getBoundingClientRect();
        liveCanvas.dispatchEvent(new PointerEvent(type, Object.assign({
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          clientX: rect.left + x,
          clientY: rect.top + y,
          bubbles: true,
          cancelable: true
        }, extra || {})));
      }

      function key(k, extra) {
        window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({
          key: k,
          bubbles: true,
          cancelable: true
        }, extra || {})));
      }

      function getPersistedDoc() {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('mdo.doc.v1.')) {
            return JSON.parse(localStorage.getItem(k));
          }
        }
        return null;
      }

      function resetAll() {
        const clearBtn = document.querySelector('.mdo-clear-btn');
        if (clearBtn && !clearBtn.disabled) clearBtn.click();
        localStorage.clear();
      }

      // Enter Draw Mode
      document.querySelector('.mdo-mode-btn').click();
      await wait(30);

      const toolBtns = document.querySelectorAll('#mdo-toolbar .mdo-group:nth-of-type(1) .mdo-icon-btn');
      const colorBtns = document.querySelectorAll('#mdo-toolbar .mdo-color-btn');
      const sizeBtns = document.querySelectorAll('#mdo-toolbar .mdo-size-btn');

      // === 1. Quick 1-9 Tool Switching & Alt+H Hide/Show ===
      const keyOk = [];
      for (let i = 0; i < 9; i++) {
        key(String(i + 1));
        await wait(10);
        keyOk.push(toolBtns[i].classList.contains('mdo-active'));
      }
      assert('1-9 keys activate all 9 tools in order', keyOk.every(Boolean), keyOk);

      key('2'); // pen
      await wait(15);
      const focusBefore = window.__focusCount;
      ptr('pointerdown', 100, 120);
      ptr('pointermove', 200, 140);
      ptr('pointerup', 200, 140);
      await wait(15);
      assert('canvas click invokes window.focus()', window.__focusCount > focusBefore);

      key('h', { altKey: true, code: 'KeyH' });
      await wait(15);
      assert('Alt+H adds mdo-annotations-hidden', canvasLayer.classList.contains('mdo-annotations-hidden'));

      key('8'); // laser
      await wait(15);
      ptr('pointerdown', 100, 200);
      ptr('pointermove', 180, 200);
      ptr('pointerup', 180, 200);
      await wait(15);
      assert('laser keeps annotations hidden', canvasLayer.classList.contains('mdo-annotations-hidden'));

      key('2'); // pen
      await wait(15);
      ptr('pointerdown', 100, 220);
      ptr('pointermove', 180, 220);
      ptr('pointerup', 180, 220);
      await wait(15);
      assert('drawing with pen auto-unhides annotations', !canvasLayer.classList.contains('mdo-annotations-hidden'));

      resetAll();
      await wait(20);

      // === 2. Select, Move, Resize, Recolor, Width & Undo/Redo Immutability ===
      key('5'); // rect
      await wait(15);
      ptr('pointerdown', 100, 100);
      ptr('pointermove', 200, 180);
      ptr('pointerup', 200, 180);
      await wait(15);

      key('v');
      await wait(15);
      ptr('pointerdown', 150, 100);
      ptr('pointermove', 230, 150);
      ptr('pointerup', 230, 150);
      await wait(15);
      assert('drag move shifts rect pixels', countPixels(staticCtx, staticCanvas, 150, 100, 5) === 0 && countPixels(staticCtx, staticCanvas, 230, 150, 6) > 0);

      key('z', { ctrlKey: true });
      await wait(15);
      assert('Ctrl+Z restores pre-move rect', countPixels(staticCtx, staticCanvas, 150, 100, 6) > 0 && countPixels(staticCtx, staticCanvas, 230, 150, 5) === 0);

      key('y', { ctrlKey: true });
      await wait(15);
      assert('Ctrl+Y restores moved rect', countPixels(staticCtx, staticCanvas, 230, 150, 6) > 0);

      // Select moved rect at (230, 150) -> SE corner at (290, 240)
      ptr('pointerdown', 230, 150);
      ptr('pointerup', 230, 150);
      await wait(15);
      ptr('pointermove', 290, 240);
      await wait(15);
      assert('hovering SE handle sets mdo-select-nwse', canvasLayer.classList.contains('mdo-select-nwse'));

      ptr('pointerdown', 290, 240);
      ptr('pointermove', 350, 290);
      ptr('pointerup', 350, 290);
      await wait(15);
      assert('SE corner drag resizes rect', countPixels(staticCtx, staticCanvas, 230, 230, 5) === 0 && countPixels(staticCtx, staticCanvas, 260, 290, 6) > 0);

      colorBtns[1].click(); // blue
      await wait(15);
      const blueRgb = sampleDominantRgb(staticCtx, staticCanvas, 260, 290, 6);
      assert('recolor to blue stays in select mode', canvasLayer.classList.contains('mdo-tool-select') && blueRgb[2] > 200 && blueRgb[0] < 100, blueRgb);

      const beforeLarge = countAllPixels(staticCtx, staticCanvas);
      sizeBtns[2].click(); // large
      await wait(15);
      assert('changing size to Large thickens selected stroke', countAllPixels(staticCtx, staticCanvas) > beforeLarge);

      resetAll();
      await wait(20);

      // === 3. Duplicate, Copy/Paste, Alt+Drag, Rotation & Arrow Endpoint ===
      key('5'); // rect
      colorBtns[0].click(); // red
      sizeBtns[1].click(); // medium
      await wait(15);
      ptr('pointerdown', 100, 120);
      ptr('pointermove', 200, 180);
      ptr('pointerup', 200, 180);
      await wait(15);

      key('v');
      await wait(15);
      ptr('pointerdown', 150, 120);
      ptr('pointerup', 150, 120);
      await wait(15);

      key('d', { ctrlKey: true });
      await wait(15);
      assert('Ctrl+D duplicates rect +16px', countPixels(staticCtx, staticCanvas, 166, 136, 5) > 0);

      key('c', { ctrlKey: true });
      key('v', { ctrlKey: true });
      await wait(15);
      assert('Ctrl+C/V pastes rect +16px', countPixels(staticCtx, staticCanvas, 182, 152, 5) > 0);

      ptr('pointerdown', 182, 152, { altKey: true });
      ptr('pointermove', 282, 152, { altKey: true });
      ptr('pointerup', 282, 152, { altKey: true });
      await wait(15);
      assert('Alt+Drag duplicates while keeping original', countPixels(staticCtx, staticCanvas, 182, 152, 5) > 0 && countPixels(staticCtx, staticCanvas, 282, 152, 5) > 0);

      // Undo 3 copies
      key('z', { ctrlKey: true });
      key('z', { ctrlKey: true });
      key('z', { ctrlKey: true });
      await wait(15);

      // Select original rect and rotate ~45deg
      ptr('pointerdown', 150, 120);
      ptr('pointerup', 150, 120);
      await wait(15);
      ptr('pointermove', 150, 90);
      await wait(15);
      assert('hovering rotation handle sets mdo-select-rotate', canvasLayer.classList.contains('mdo-select-rotate'));

      ptr('pointerdown', 150, 90);
      ptr('pointermove', 192, 108);
      ptr('pointerup', 192, 108);
      await wait(320);
      const rotDoc = getPersistedDoc();
      assert('rotated rect clears old horizontal top edge and persists rotation', countPixels(staticCtx, staticCanvas, 150, 120, 4) === 0 && Boolean(rotDoc && rotDoc.strokes[0] && Math.abs(rotDoc.strokes[0].rotation) > 0.3));

      // Arrow endpoint drag
      key('4'); // arrow
      await wait(15);
      ptr('pointerdown', 100, 300);
      ptr('pointermove', 220, 300);
      ptr('pointerup', 220, 300);
      await wait(15);

      key('v');
      await wait(15);
      ptr('pointerdown', 160, 300);
      ptr('pointerup', 160, 300);
      await wait(15);
      ptr('pointermove', 220, 300);
      await wait(15);
      assert('hovering arrow endpoint sets mdo-select-endpoint', canvasLayer.classList.contains('mdo-select-endpoint'));

      ptr('pointerdown', 220, 300);
      ptr('pointermove', 220, 380);
      ptr('pointerup', 220, 380);
      await wait(15);
      assert('arrow endpoint drag keeps start fixed and moves end', countPixels(staticCtx, staticCanvas, 100, 300, 5) > 0 && countPixels(staticCtx, staticCanvas, 220, 300, 5) === 0 && countPixels(staticCtx, staticCanvas, 220, 380, 6) > 0);

      resetAll();
      await wait(20);

      // === 4. Text Alignment & Double-Click Edit Regression ===
      key('t');
      await wait(15);
      ptr('pointerdown', 100, 120);
      ptr('pointerup', 100, 120);
      await wait(15);
      const tiRect = textInput.getBoundingClientRect();
      const lcRect = liveCanvas.getBoundingClientRect();
      assert('inline text editor aligns left+7 and top+4 with click point', Math.round((tiRect.left - lcRect.left) + 7) === 100 && Math.round((tiRect.top - lcRect.top) + 4) === 120);

      textInput.value = 'Bottleneck';
      textInput.dispatchEvent(new Event('input', { bubbles: true }));
      textInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await wait(15);
      assert('committed text pixels render at target origin', countPixels(staticCtx, staticCanvas, 115, 130, 14) > 0);

      // Double-click text in select mode reopens editor
      key('v');
      await wait(15);
      const rect = liveCanvas.getBoundingClientRect();
      liveCanvas.dispatchEvent(new MouseEvent('dblclick', {
        clientX: rect.left + 115,
        clientY: rect.top + 130,
        bubbles: true,
        cancelable: true
      }));
      await wait(15);
      assert('dblclick text in select mode reopens editor with text', textInput.style.display === 'block' && textInput.value === 'Bottleneck');
      textInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await wait(15);

      resetAll();
      await wait(20);

      // === 5. Step Badge Numbering & Immediate Shift Preview Regression ===
      key('7'); // badge
      await wait(15);
      ptr('pointerdown', 100, 220); ptr('pointerup', 100, 220);
      ptr('pointerdown', 200, 220); ptr('pointerup', 200, 220);
      ptr('pointerdown', 300, 220); ptr('pointerup', 300, 220);

      ptr('pointermove', 400, 220);
      await wait(15);
      const snapBadgeCursor = () => liveCtx.getImageData(
        Math.floor((400 - 12) * dpr),
        Math.floor((220 - 12) * dpr),
        Math.ceil(24 * dpr),
        Math.ceil(24 * dpr)
      ).data;
      const beforeShift = snapBadgeCursor();
      // Simulate IME-style Shift keydown (key: 'Process', code: 'ShiftLeft')
      key('Process', { code: 'ShiftLeft', shiftKey: true });
      await wait(15);
      const duringShift = snapBadgeCursor();
      let diffCount = 0;
      for (let i = 0; i < beforeShift.length; i++) {
        if (beforeShift[i] !== duringShift[i]) diffCount++;
      }
      assert('ShiftLeft immediately updates badge cursor preview without mouse move', diffCount > 0);
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', code: 'ShiftLeft', shiftKey: false, bubbles: true }));
      await wait(15);

      // Stamp Shift+click (1) then normal click (must be 2, not 4)
      ptr('pointerdown', 400, 220, { shiftKey: true }); ptr('pointerup', 400, 220, { shiftKey: true });
      ptr('pointerdown', 460, 220); ptr('pointerup', 460, 220);
      await wait(320);
      const badgeDoc = getPersistedDoc();
      const badgeNums = badgeDoc && Array.isArray(badgeDoc.strokes) ? badgeDoc.strokes.map((s) => s.number) : [];
      assert('badge sequence continues 1,2,3 -> Shift+click(1) -> click(2)', JSON.stringify(badgeNums) === JSON.stringify([1, 2, 3, 1, 2]), badgeNums);

      resetAll();
      await wait(20);

      // === 6. Block Anchoring Regression ===
      const h2El = document.getElementById('target-h2');
      const pEl = document.getElementById('target-p');
      const mdBody = document.getElementById('markdown-body');
      const spacerEl = document.getElementById('p-spacer');
      const h2Init = h2El.getBoundingClientRect();
      const pInit = pEl.getBoundingClientRect();

      key('5'); // rect
      await wait(15);
      const rx1 = h2Init.left + 8;
      const ry1 = h2Init.top - 4;
      const rx2 = h2Init.left + 128;
      const ry2 = h2Init.bottom + 4;
      ptr('pointerdown', rx1, ry1);
      ptr('pointermove', rx2, ry2);
      ptr('pointerup', rx2, ry2);
      await wait(15);

      key('4'); // arrow
      await wait(15);
      const ax1 = pInit.left + 20;
      const ay1 = pInit.top + 8;
      const ax2 = pInit.left + 120;
      ptr('pointerdown', ax1, ay1);
      ptr('pointermove', ax2, ay1);
      ptr('pointerup', ax2, ay1);
      await wait(15);

      mdBody.style.margin = '0';
      mdBody.style.marginLeft = '180px';
      spacerEl.style.height = '180px';
      window.dispatchEvent(new Event('resize'));
      await wait(150);

      const h2Shifted = h2El.getBoundingClientRect();
      const pShifted = pEl.getBoundingClientRect();
      const dxH2 = h2Shifted.left - h2Init.left;
      const dyH2 = h2Shifted.top - h2Init.top;
      const dxP = pShifted.left - pInit.left;
      const dyP = pShifted.top - pInit.top;

      assert(
        'block anchoring moves rect and arrow with shifted blocks',
        countPixels(staticCtx, staticCanvas, (rx1 + rx2) / 2, ry1, 5) === 0 &&
          countPixels(staticCtx, staticCanvas, (rx1 + rx2) / 2 + dxH2, ry1 + dyH2, 6) > 0 &&
          countPixels(staticCtx, staticCanvas, (ax1 + ax2) / 2, ay1, 5) === 0 &&
          countPixels(staticCtx, staticCanvas, (ax1 + ax2) / 2 + dxP, ay1 + dyP, 6) > 0
      );

      document.getElementById('results').textContent = JSON.stringify(checks);
    })();
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.url === '/media/overlay.css') {
    res.writeHead(200, { 'Content-Type': 'text/css' });
    fs.createReadStream(path.join(repoRoot, 'media', 'overlay.css')).pipe(res);
    return;
  }
  if (req.url === '/media/overlay.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' });
    fs.createReadStream(path.join(repoRoot, 'media', 'overlay.js')).pipe(res);
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

server.listen(0, '127.0.0.1', () => {
  const port = server.address().port;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mdo-e2e-'));
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-component-update',
    '--disable-extensions',
    '--disable-background-networking',
    `--user-data-dir=${prof}`,
    '--window-size=1024,760',
    '--virtual-time-budget=4500',
    '--dump-dom'
  ];
  if (process.platform === 'linux') {
    args.push('--no-sandbox');
  }
  args.push(`http://127.0.0.1:${port}/`);

  const child = spawn(browserPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  let done = false;
  let postHtmlTimer = null;

  function finish() {
    if (done) return;
    done = true;
    clearTimeout(safetyTimer);
    if (postHtmlTimer) clearTimeout(postHtmlTimer);
    try {
      const match = stdout.match(/<pre id="results"[^>]*>([\s\S]*?)<\/pre>/);
      if (!match || !match[1]) {
        console.error('E2E test runner did not produce #results output.');
        if (stderr) console.error('Browser stderr:', stderr);
        process.exitCode = 1;
        return;
      }
      const checks = JSON.parse(match[1]);
      let passed = 0;
      let failed = 0;
      for (const c of checks) {
        if (c.ok) {
          passed++;
          console.log(`  PASS  ${c.name}`);
        } else {
          failed++;
          console.error(`  FAIL  ${c.name}${c.detail !== undefined ? ' -> ' + JSON.stringify(c.detail) : ''}`);
        }
      }
      console.log(`\nOverlay E2E summary: ${passed} passed, ${failed} failed.`);
      if (failed > 0 || passed === 0) {
        process.exitCode = 1;
      }
    } finally {
      server.close();
      try { child.kill(); } catch (_) {}
      try { fs.rmSync(prof, { recursive: true, force: true }); } catch (_) {}
    }
  }

  const safetyTimer = setTimeout(() => {
    console.error('E2E test runner timed out after 30s');
    process.exitCode = 1;
    finish();
  }, 30000);

  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString('utf8');
    if (stdout.includes('</html>') && !postHtmlTimer) {
      postHtmlTimer = setTimeout(finish, 400);
    }
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString('utf8');
  });
  child.on('close', (code) => {
    if (!done) {
      if (code !== 0 && !stdout.includes('</html>')) {
        console.error('Browser exited with code:', code);
        if (stderr) console.error('Browser stderr:', stderr);
        process.exitCode = 1;
      }
      finish();
    }
  });
});
