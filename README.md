# <img src="public/logo.svg" width="36" align="center" alt=""> Bob's Calta

這裏收錄了九個適用於 **Casio fx-50FH II** 的計數機程式。每個程式都有繁體中文說明，方便你一邊操作計數機，一邊了解程式的運作方式。

## 第一次使用

1. 在首頁選擇程式，查看所需的計算模式和記憶容量。按「程式」頁內的次序，將程式碼輸入計數機。
2. 遇到不熟悉的符號，可到「符號」頁按類別查閱按鍵組合。
3. 開啟「如何使用」，跟着第一個例子操作，核對計數機顯示的結果。
4. 想知道程式怎樣算出答案，可到「運作原理」查看演算過程和相關程式碼。

## 在瀏覽器試用

九個程式各有「模擬器」頁。用畫面上的按鍵或鍵盤輸入數值，按 `EXE` 或 Enter 確認。若要沿用提示中的數值，直接按 `EXE`。遇到分段顯示的結果，再按一次就能繼續。切換到「如何使用」查閱例子時，模擬器會保留進度。

例如在「日期差距」的模擬器，依次輸入 `20240415` 和 `20250609`，每次輸入後按 `EXE`，結果應為 420 日。展開執行資料，還可以對照目前的程式碼和變數值。

模擬器在瀏覽器內解讀本站程式用到的指令。計時期間會顯示剩餘或已過的時間，毋須校準空循環次數。數值精度、亂數結果和錯誤提示可能與實機有別。

按「重新執行」會保留變數，按「清除記憶並執行」則會從零開始。離開程式頁或重新整理網頁後，進度會清除。

## 程式一覽

| 想做甚麼 | 程式 |
| --- | --- |
| 抽角色、選領袖或統計任務票 | 阿瓦隆 |
| 算出兩個日期相隔多少天 | 日期差距 |
| 一次擲多顆骰子，保留部分點數再擲 | 骰盅 |
| 根據每次猜測的提示推斷答案 | 數字推理 |
| 洗牌後逐張抽牌 | 啤牌機 |
| 判定招式命中、計算傷害和記錄生命值 | 寵物小精靈對戰模擬器 |
| 倒數或量度經過的時間 | 計時器及秒錶 |
| 計時並記錄次數 | 記數計時器 |
| 求三角形的未知邊長、角度和面積 | 三角形全解 |

## 在本機執行

使用 Node.js 24 和 Bun 1.5.0，在專案目錄執行以下指令。

```sh
bun install --frozen-lockfile
bun run dev
```

執行 `bun run test` 可檢查模擬器運算及各程式的操作流程。執行 `bun run build` 即可產生用於部署的 `dist/` 目錄。

## 部署至 Cloudflare Workers

`bob-calta` 使用 Workers Static Assets 發佈 Vite 產生的 `dist/`，正式網址為 [bob-calta.jkclee123.workers.dev](https://bob-calta.jkclee123.workers.dev)。`public/_redirects` 將 `/symbols` 和 `/program/:id` 直接重寫至首頁 HTML，保留原網址、查詢參數及頁籤片段。不存在的靜態檔案會回傳 HTTP 404，Vite 產生的 `/assets/*` 則使用一年不可變快取。

在 Cloudflare 控制台的 **Workers & Pages → bob-calta → Settings → Builds** 連接 GitHub 儲存庫 `jkclee123/bob-calta`，並設定下列項目。只有推送至 `main` 才會觸發正式部署。

| 設定 | 值 |
| --- | --- |
| 正式分支 | `main` |
| 根目錄及監察路徑 | `/` 和 `*` |
| 預覽建置 | 停用 |
| 建置指令 | `bun install --frozen-lockfile && bun run check && bun run deploy:dry-run` |
| 部署指令 | `bun run deploy` |
| 建置環境變數 | `NODE_VERSION=24`、`BUN_VERSION=1.5.0`、`SKIP_DEPENDENCY_INSTALL=1` |

`bun run check` 會執行 Node.js 測試、建置網站，再用本機 Wrangler 驗證路由、靜態資源及快取標頭。`bun run deploy:dry-run` 會驗證部署設定。手動發佈時，先在預定發佈的版本執行同一組建置指令，再以已登入正式帳戶的 Wrangler 執行 `bun run deploy`，發佈通過檢查的 `dist/`。

發佈後，在 Cloudflare 的建置紀錄核對提交版本，並對正式網址執行主機測試。

```sh
SMOKE_TEST_ORIGIN=https://bob-calta.jkclee123.workers.dev bun run test:hosting
```

建置失敗時，上一個部署會繼續提供服務，可在建置紀錄查看失敗的步驟。若已發佈的版本有問題，先暫停自動建置，再到 **Deployments** 回復至上一個正常版本，並用上述指令驗證。修正或還原 `main` 上有問題的提交後，再恢復自動建置並重新發佈。

設定及回復操作可參閱 [Workers Builds 設定](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)及 [Workers 版本回復](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)。

過渡期間，舊網址 `bob-calta.vercel.app` 會以 HTTP 307 將訪客轉往新網址。刪除 Vercel 專案後，舊網址便會失效，請更新書籤。

## 更新內容

每個程式的資料存放在 `src/data/programs/` 下的 JSON 檔案。`code` 記錄程式碼、字節數和註解，`usage` 和 `principles` 分別對應「如何使用」和「運作原理」。每節都有標題 `title` 和按閱讀順序排列的 `blocks`，可按需要加入段落、操作步驟、顯示結果、表格、提示、圖片或程式碼解說。

模擬器直接執行 `code` 裏的程式碼。每行可用 `prompts` 按變數名稱提供輸入提示，或用 `outputs` 按 `◢` 前的指令標示分段結果。程式的 `resultLabel` 用來標示最後的答案。

符號的分類、用途和輸入方法存放在 `src/data/symbols.json`。

[Casio fx-50FH II 產品資料](https://www.casio.com/intl/scientific-calculators/product.Fx-50FHII)
