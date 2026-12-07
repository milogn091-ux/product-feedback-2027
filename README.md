# Intenza 2027 新品體驗回饋

這是一個手機問卷：掃 QR code 就能填，不用登入。回覆會即時統計，顯示在儀表板上。

- **前端**：`index.html`，放在 GitHub Pages
- **後端**：`apps-script/Code.gs`，資料存在 Google 試算表

## 網址

| 用途 | 網址 |
|---|---|
| 填寫頁（給團隊掃 QR） | `https://<帳號>.github.io/<repo>/?p=STx` |
| 即時儀表板（主持人） | `https://<帳號>.github.io/<repo>/?page=dash&key=<ADMIN_KEY>` |
| QR 立牌列印頁 | `https://<帳號>.github.io/<repo>/?page=qr&key=<ADMIN_KEY>` |

產品代碼：

- 樣機：`Ti2S` `ETi2S` `UBi2S` `RBi2S` `Ti3` `DD02` `DD03` `DD04` `MH` `STx`
- 概念設計：`E3` `DAP` `SBR`

## 設定步驟

1. **後端**：新增一份 Google 試算表，點「擴充功能 → Apps Script」。
2. 刪掉預設內容，貼上 `apps-script/Code.gs`。
3. 修改 `ADMIN_KEY`，然後執行 `setup()` 並授權。
4. 點「部署 → 新增部署作業 → 網頁應用程式」：執行身分選「我」，存取權選「所有人」。部署完成後，複製 `…/exec` 網址。
5. **前端**：把 `index.html` 裡的 `const API_URL = '';` 改成上一步複製的網址，然後 commit。
6. 到 GitHub 的 Settings → Pages，Source 選 `main` 分支、資料夾選 `/ (root)`。

`API_URL` 留空時是預覽模式，資料只存在自己的手機裡，不會送出。

## 注意

- 儀表板密碼只存在 Apps Script 後端。前端程式碼裡沒有這組密碼。
- 頁面上會看到產品名稱與概念設計的重點。如果 repo 是公開的，任何人都能看到這些內容。
