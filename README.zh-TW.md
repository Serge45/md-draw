# Markdown Draw Overlay

[![VS Code Marketplace](https://vsmarketplacebadges.dev/version-short/serge45-md-draw.markdown-draw-overlay.svg?color=007ACC)](https://marketplace.visualstudio.com/items?itemName=serge45-md-draw.markdown-draw-overlay)
[![VS Code Marketplace Installs](https://vsmarketplacebadges.dev/installs-short/serge45-md-draw.markdown-draw-overlay.svg?color=007ACC)](https://marketplace.visualstudio.com/items?itemName=serge45-md-draw.markdown-draw-overlay)
[![Open VSX Version](https://img.shields.io/open-vsx/v/serge45-md-draw/markdown-draw-overlay?label=Open%20VSX&logo=eclipseide&color=A60EE5)](https://open-vsx.org/extension/serge45-md-draw/markdown-draw-overlay)
[![Open VSX Downloads](https://img.shields.io/open-vsx/dt/serge45-md-draw/markdown-draw-overlay?label=Open%20VSX%20Downloads&color=A60EE5)](https://open-vsx.org/extension/serge45-md-draw/markdown-draw-overlay)

**語言：** [English](README.md) | 繁體中文

在 VS Code 原生的 **Markdown Preview**（並支援選配整合 **Markdown Preview Enhanced**）畫面上直接手繪標註、螢光筆劃重點、與使用 1.5 秒自動漸隱雷射筆解說，完全不影響原本閱讀、選取複製文字與點擊超連結的體驗。

![Markdown Draw Overlay 實際操作動圖](media/demo.gif)

### 淺色主題自適應（Light Mode）

浮動工具列與自適應墨水色票會自動偵測 Dark / Light 主題與預覽底色亮度切換對比：

![Markdown Draw Overlay 淺色模式示意](media/demo-light.png)

## 核心特色

- **零依賴原生注入**：透過 VS Code 官方 `contributes.markdown.previewScripts` 與 `contributes.markdown.previewStyles` 注入原生預覽，不建立自訂 Webview，並於 `.md` 編輯器右上角提供一鍵開啟畫筆預覽按鈕。
- **支援與 Markdown Preview Enhanced (MPE) 共存**：
  - 可隨時透過編輯器右上角按鈕開啟原生預覽進行標註，與 MPE 預覽並存互不干擾。
  - 若想直接在 **MPE 預覽視窗** 內手繪，也提供一鍵命令自動將資源同步寫入 MPE 全域 `head.html`（含實際預覽底色亮度偵測、MPE Sidebar TOC 自動避讓與列印/匯出防護）。
- **捲動同步、區塊錨定與高 DPI 支援**：自動將標註錨定至對應的 Markdown 區塊（`h1`–`h6`、`p`、`pre`、`table`、`blockquote`、`li`、`img` 等），視窗縮放或版面重排時自動跟著位移；並依 `window.devicePixelRatio` 縮放畫布，高解析螢幕筆跡依然銳利。
- **二次貝茲曲線平滑插值**：結合 Pointer Coalesced Events 與 Quadratic Bezier 平滑演算法，快速畫線也不會出現折角鋸齒。
- **防誤觸雙模式**：預設為 **瀏覽模式**（`pointer-events: none`），可自由捲動、選取複製文字、點擊連結；切換至 **繪圖模式** 後才攔截指標事件。
- **完整繪圖工具與即時光點游標**：
  1. **選取、移動、縮放與旋轉 (`V`)**：點擊或拖曳框選單一／多筆標註（`Shift` 加選、`Ctrl/Cmd + A` 全選），拖曳移動、`Ctrl/Cmd + D`／`Ctrl/Cmd + C/V`／`Alt + 拖曳` 快速複製、拖曳四角控點縮放（按住 `Shift` 等比例）、拖曳上方旋轉拉柄旋轉（按住 `Shift` 15° 吸附）、單選箭頭／直線可拖曳頭尾端點改指向；選取中可直接點調色盤／粗細改樣式、用方向鍵微調（`Shift` 每次 `10px`），或按 `Delete` / `Backspace` 刪除。
  2. **畫筆 (Pen)**：一般實線繪圖（按住 `Shift` 可拉直線並磁吸水平/垂直）。
  3. **螢光筆 (Highlighter)**：半透明粗線條（預設黃色），整筆路徑一致不疊加色塊（按住 `Shift` 可拉直畫重點）。
  4. **箭頭 (Arrow)**：拖曳拉出重點指標箭頭（按住 `Shift` 鎖定 15° 角度）。
  5. **矩形框 (Rectangle)**：拖曳拉出圓角框線圈選區塊（按住 `Shift` 鎖定正方形）。
  6. **文字標籤 (`T`)**：點擊畫布直接打字輸入註解（`Enter` 送出、`Shift + Enter` 換行，在選取模式下雙擊可原地重編）。
  7. **步驟編號圈圈 (Step Badge)**：點擊蓋出自動遞增的實心編號 `① ② ③`；按住 `Shift` 游標即時預覽 `①`，`Shift + 點擊` 重設回 `1` 開新序列。
  8. **雷射筆 (Laser Pointer)**：支援切換顏色的發光筆跡，放開後 **1.5 秒內平滑漸隱消失**，不進入 Undo/Redo 歷史紀錄。
  9. **橡皮擦 (Eraser)**：點擊可直接刪除整條筆跡、幾何圖形、文字或編號；按住拖曳可局部精準擦除線段。
  - 所有繪圖工具皆會在畫布上顯示對應顏色與粗細的即時游標（中心色點、半透明圓圈、十字準心、下一個編號預覽、發光雷射光點或橡皮擦範圍圈）。
- **簡報暫時隱藏／顯示標註 (`Alt + H`)**：點擊工具列眼睛按鈕或按 `Alt + H` 可暫時隱藏所有靜態標註以檢視乾淨原文（隱藏期間仍可直接使用雷射筆講解）。
- **依文件自動記憶 & `.mdo.json` 匯出/匯入**：依 Markdown 檔案自動記憶筆跡（可於 `⋯` 選單開關），並支援匯出／匯入獨立的 `.mdo.json` 標註檔，不修改 `.md` 原文。
- **一鍵匯出標註截圖 PNG**：點擊工具列相機圖示，即可下載目前可視畫面含標註的 PNG 並嘗試複製進剪貼簿（若遇嚴格 Webview CSP 限制會自動降級為標註圖層 PNG）。
- **雙語 UI 與 VS Code 主題自適應**：工具列支援 **English / 繁體中文** 自動偵測與一鍵即時切換（`EN` / `中`），並依實際預覽背景亮度自動切換黑/白自適應墨水色票。

---

## 快捷鍵一覽

| 快捷鍵 | 功能 |
| --- | --- |
| `Alt + D` | 切換 **瀏覽模式** / **繪圖模式** |
| `Alt + H` | 暫時 **隱藏** / **顯示** 標註 |
| `1` – `9` | 依序快速切換工具（選取 → 橡皮擦，繪圖模式下） |
| `V` / `T` | 切換至 **選取** (`V`) 或 **文字標籤** (`T`) 工具 |
| `Esc` | 關閉選單、取消文字輸入、取消選取，或退回 **瀏覽模式** |
| `Shift + 拖曳` | 拉直線（畫筆／螢光筆）、15° 鎖定（箭頭／旋轉）、正方形（矩形）、等比例縮放 |
| `Shift + 點擊`（步驟編號） | 重設編號回 `1` 並開始新序列 |
| `Alt + 拖曳` / `Ctrl + D` | 快速複製選取標註（亦支援 `Ctrl/Cmd + C/V`） |
| `方向鍵` / `Shift + 方向鍵` | 微調已選取標註位置（`1px` / `10px`） |
| `Delete` / `Backspace` | 刪除已選取標註 |
| `Ctrl + A` / `Cmd + A` | 全選所有標註（選取工具下） |
| `Ctrl + Z` / `Cmd + Z` | 復原 (Undo) |
| `Ctrl + Y` / `Ctrl + Shift + Z` / `Cmd + Shift + Z` | 重做 (Redo) |

---

## 與 Markdown Preview Enhanced (MPE) 共存說明

### 方式一：雙預覽並存（預設，零設定）
在開啟 `.md` 檔案時，點擊編輯器右上角的 **畫筆圖示按鈕**（`Markdown Draw Overlay: Open Markdown Preview`），即可直接於側邊開啟 VS Code 原生預覽並載入 `md-draw`，與 MPE 各自獨立使用。

### 方式二：在 MPE 預覽中直接使用（透過 `head.html` 一鍵整合）
1. 按 `Ctrl + Shift + P` 開啟命令選擇區，執行：
   **`Markdown Draw Overlay: Enable MPE Preview Integration (head.html)`**（繁中介面為 **`Markdown Draw Overlay：啟用 MPE 預覽整合 (head.html)`**）
2. 套件會自動將 `markdown-draw-overlay.js` 與樣式管理區塊寫入 MPE 全域設定目錄（Windows 預設為 `%USERPROFILE%\.crossnote\`，或依照 `markdown-preview-enhanced.configPath`）。
3. 確認兩項 MPE 安全條件（執行上述命令時也會自動提示一鍵開啟）：
   - VS Code 使用者設定 `"markdown-preview-enhanced.enablePreviewScripts": true`
   - 目前開啟的資料夾處於 **Trusted Workspace（信任的工作區）** 狀態
4. 重新開啟或重新整理 MPE 預覽分頁，即可在 MPE 畫面右上角看到 `md-draw` 工具列。
5. 若未來想移除 MPE 整合，可執行 **`Markdown Draw Overlay: Remove MPE Preview Integration`** 乾淨移除管理區塊與腳本檔。

---

## 安裝、編譯與按 F5 測試步驟

### 1. 安裝依賴與編譯
在專案根目錄執行：

```bash
npm install
npm run compile
```

### 2. 啟動 Extension Development Host 測試
1. 使用 VS Code 開啟此專案資料夾。
2. 在 Run and Debug 面板選擇並按 **`F5`**：
   - **`Run Markdown Draw Overlay`**：載入本機已安裝套件（可同時測試原生預覽與 MPE 整合）。
   - **`Run Markdown Draw Overlay (Isolated / No Other Extensions)`**：停用其他已裝套件，純淨測試原生預覽。
3. 在新開啟的 **Extension Development Host** 視窗打開任意 `.md` 檔案（例如本專案的 `README.zh-TW.md` 或 `README.md`）。
4. 點擊編輯器右上角畫筆圖示（或按 `Ctrl+Shift+V` / `Ctrl+K V` 開啟原生預覽），即可看到右上角浮動工具列：
   - **瀏覽模式**：反白複製文字、點擊連結皆不受阻擋。
   - 按 **`Alt + D`** 進入 **繪圖模式**：測試畫筆、螢光筆、雷射筆（1.5 秒自動消失）、橡皮擦（點擊刪除與拖曳局部擦除）、調色盤、3 段粗細、Undo/Redo、清空、`EN` / `中` 語言切換與工具列收合/展開。
   - 按 **`Esc`** 退回瀏覽模式。

---

## 專案結構

```text
md-draw/
├── .vscode/
│   ├── launch.json             # F5 Extension Development Host 設定（含一般與隔離模式）
│   └── tasks.json              # 預設 npm compile 建置任務
├── l10n/
│   ├── bundle.l10n.json        # Extension Host 英文語系資源
│   └── bundle.l10n.zh-tw.json  # Extension Host 繁體中文語系資源
├── media/
│   ├── overlay.css             # 畫布層與毛玻璃浮動工具列樣式（VS Code 主題變數 & MPE 相容）
│   └── overlay.js              # 注入 Markdown Preview 的繪圖、互動與多語系核心
├── src/
│   └── extension.ts            # Extension 進入點、原生預覽快捷指令與 MPE head.html 整合管理
├── package.json                # Extension manifest、標題列按鈕與 previewScripts/Styles 設定
├── package.nls.json            # Manifest 英文語系
├── package.nls.zh-tw.json      # Manifest 繁體中文語系
├── tsconfig.json               # TypeScript 編譯設定
├── README.md                   # 英文說明文件
└── README.zh-TW.md             # 繁體中文說明文件
```
