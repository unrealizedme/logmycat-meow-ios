# LogMyCat-meow! 上架 Apple App Store 完整教學（方案 B：Apple Xcode Cloud）

呢份指南專為你部 **MacBook Pro 15" (2017, macOS Ventura 13.6.7)** 度身訂造：
你**唔需要買新 Mac**——只需喺舊機裝一次免費 **Xcode 15.2** 用嚟連接 **Apple Xcode Cloud**，之後所有編譯、簽名同打包都會由 **Apple 自己嘅雲端伺服器（自動用最新 Xcode 26 / 27 + iOS 26 / 27 SDK）** 幫你完成，每月免費包 **25 小時**（已包含喺 US$99 Apple Developer Program 年費入面）！

---

## 你手頭上已經幫你準備好晒嘅檔案
整個專案已經喺 `logmycat-meow-ios/` 整好：
- `www/index.html` ＋ `www/assets/tailwind.css`：**100% 離線版** LogMyCat-meow!（無需網絡亦能正常啟動）
- `plugins/cat-slot-store/ios/Sources/CatSlotStorePlugin/CatSlotStorePlugin.swift`：純原生 **Apple StoreKit 2** 內購外掛（支援第 2–8 隻貓咪名額 US$4.99 一次性買斷＋回復購買，無需任何第三方收費 SDK）
- `ios/App/App/Info.plist`：已填妥廣東話相機／相簿／定位權限說明同 `ITSAppUsesNonExemptEncryption = false`
- `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`：已放好 **1024×1024 RGB 無透明底 App Icon**
- `ios/App/ci_scripts/ci_post_clone.sh`：已設定執行權限嘅 **Xcode Cloud 自動建置腳本**（Apple 雲端拉完 code 會自動行 `npm ci` → `npm run build` → `npx cap sync ios`）
- `docs/privacy.html` ＋ `docs/support.html`：雙語私隱政策同支援頁（直接開 GitHub Pages 即可用）

---

## 第 1 步：申請 Apple Developer Program 並上載專案到 GitHub
1. 前往 [developer.apple.com](https://developer.apple.com) 登記個人 **Apple Developer Program**（US$99／年，一般 1–2 日批核）。
   - 批核後順手申請 **App Store Small Business Program**（抽成由 30% 減至 **15%**）。
2. 建立一個 **GitHub 私有或公開 Repo**（例如 `logmycat-meow-ios`），將成個 `logmycat-meow-ios/` 資料夾 push 上去：
   ```bash
   cd logmycat-meow-ios
   git init
   git add .
   git commit -m "Initial LogMyCat-meow! iOS Capacitor + Xcode Cloud release"
   git branch -M main
   git remote add origin https://github.com/<你嘅GitHub帳號>/logmycat-meow-ios.git
   git push -u origin main
   ```
3. **開啟免費 GitHub Pages 作為私隱政策同支援網址**：
   - 先修改 `docs/support.html` 入面嘅聯絡電郵為你真實電郵並 push。
   - 喺 GitHub Repo → **Settings → Pages** → Source 揀 `Deploy from a branch`，Branch 揀 `main`、資料夾揀 `/docs` → Save。
   - 約 1 分鐘後你就有免費正式網址：
     - Privacy Policy：`https://<你嘅GitHub帳號>.github.io/logmycat-meow-ios/privacy.html`
     - Support URL：`https://<你嘅GitHub帳號>.github.io/logmycat-meow-ios/support.html`

---

## 第 2 步：喺 App Store Connect 建立 App 同 7 個 US$4.99 內購商品
1. 登入 [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps** → 撳 **＋（New App）**：
   - Platforms：勾 **iOS**
   - Name：`LogMyCat-meow!`
   - Primary Language：`Traditional Chinese (Hong Kong)`（繁體中文（香港））
   - Bundle ID：先去 `developer.apple.com/account/resources/identifiers` 建立一個 Explicit App ID，例如 `com.logmycat.meow`（記低並確保同 `capacitor.config.json` 入面一致）
   - SKU：`logmycat-meow-hk-001`
2. 進入 App → 左側 **Monetization → In-App Purchases** → 逐一建立 **7 個 Non-Consumable（非消耗型）** 商品：
   - ⚠️ **切記揀 Non-Consumable（非消耗型）**，千萬唔好揀 Consumable！
   - 全部定價揀 **US$4.99（香港區約 HK$38）**：
     - `logmycat_extra_cat_slot_2` — 解鎖第 2 隻貓咪名額
     - `logmycat_extra_cat_slot_3` — 解鎖第 3 隻貓咪名額
     - `logmycat_extra_cat_slot_4` — 解鎖第 4 隻貓咪名額
     - `logmycat_extra_cat_slot_5` — 解鎖第 5 隻貓咪名額
     - `logmycat_extra_cat_slot_6` — 解鎖第 6 隻貓咪名額
     - `logmycat_extra_cat_slot_7` — 解鎖第 7 隻貓咪名額
     - `logmycat_extra_cat_slot_8` — 解鎖第 8 隻貓咪名額
   - 每個商品加上繁中＋英文顯示名稱、簡介，同上傳一張 App 內「多貓名額管理」畫面截圖作為審核截圖（Review Screenshot）。

---

## 第 3 步：喺你部 2017 MacBook Pro 裝 Xcode 15.2（只用來開通一次 Xcode Cloud）
> 因為 Mac App Store 只提供新版 Xcode（要求新 macOS），請用瀏覽器喺 Apple 官方舊版下載頁裝 **Xcode 15.2**（支援你部 macOS Ventura 13.6.7）：
1. 打開瀏覽器前往 [developer.apple.com/download/all/](https://developer.apple.com/download/all/) 並以 Apple ID 登入。
2. 搜尋並下載 **`Xcode 15.2`**（`.xip` 檔），雙擊解壓並拖入 `Applications` 資料夾。
3. 打開 Xcode 15.2 → 頂部選單 **Xcode → Settings → Accounts** → 撳 **＋** 登入你嘅 Apple Developer 帳號。
4. 用 Xcode 打開專案入面嘅 `ios/App/App.xcodeproj`：
   - 點左側藍色 `App` 專案 → Targets `App` → **Signing & Capabilities**：
     - 勾選 **Automatically manage signing**
     - Team 揀你嘅個人開發者帳號
     - Bundle Identifier 確認係 `com.logmycat.meow`（與第 2 步完全一致）
     - 點左上 **＋ Capability** → 加入 **In-App Purchase**！
   - 將改好 Signing 設定嘅改動 `git commit` 並 `git push` 上 GitHub。

---

## 第 4 步：設定 Apple Xcode Cloud 工作流（關鍵步驟！全程雲端用最新 Xcode 26 / 27）
1. 留喺 Xcode 15.2，點頂部選單 **Product → Xcode Cloud → Create Workflow...**（你亦可以之後隨時喺 App Store Connect 網頁嘅 **Xcode Cloud** 分頁管理同修改）。
2. 選取產品 **App (`com.logmycat.meow`)** → 撳 **Next**。
3. 喺 **Edit Workflow** 畫面檢查 4 個關鍵設定：
   - **Environment（最重要！）**：
     - Xcode Version：揀 **Latest Release**（Apple 雲端會自動用最新 **Xcode 26 / 27** 及最新 **iOS 26 / 27 SDK** 編譯，100% 符合 2026–2027 App Store 上架規定！）
     - macOS Version：揀 **Latest Release**
   - **Start Conditions**：`Branch Changes` → `main`（每次 push 上 `main` 自動打包，或者改為手動觸發）
   - **Actions**：確認有 **Archive – iOS**，Deployment Preparation 揀 **TestFlight and App Store**
   - **Post-Actions**：加入 **TestFlight Internal Testing**（選你自己嘅測試群組）
4. 按 **Save** → 按 **Grant Access** 授權 Xcode Cloud 讀取你嘅 GitHub Repo。
5. 按 **Start Build**！
   - 你會見到 Apple 雲端自動執行我哋寫好嘅 `ios/App/ci_scripts/ci_post_clone.sh`（約 6–10 分鐘完成）。
   - 完成後會自動將正式簽名好嘅 Build 送入 **App Store Connect → TestFlight**！

---

## 第 5 步：喺你部 iPhone 用 TestFlight 真機實測
1. 喺你部 iPhone 裝免費官方 **TestFlight** App，登入同一個 Apple ID，就會收到 **LogMyCat-meow!** 測試通知，按 **Install** 安裝落真機！
2. 喺 App Store Connect → **Users and Access → Sandbox → Testers** 建立一個 Sandbox 測試帳號（測試內購**唔會真扣錢**）。
3. 喺 iPhone 真機逐項試一次：
   - 開飛行模式離線打開 App → 確認畫面、CSS、圖示全部正常
   - 第 1 隻貓免費建立、打卡、出覆診 PDF
   - 撳「＋」→ 撳解鎖第 2 隻貓名額（US$4.99）→ 彈出真 Apple Sandbox 確認框 → 付款成功即解鎖
   - 試撳「回復購買（Restore Purchases）」確認正常核對名額
   - 試食藥／打針本地提醒同 24h 急症獸醫定位

---

## 第 6 步：填好商店資料並提交 Apple 審核！
1. 返到 [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → 你嘅 App：
   - **Screenshots**：用你部 iPhone 喺 TestFlight 截 4–6 張靚圖上傳（主頁提醒、日常報告、醫療微型日曆／覆診 PDF、學堂「貓貓唔食得」）。
   - **Description / Keywords**：介紹香港多貓家庭健康與日常簿，清楚寫明「第 1 隻貓免費，其後每隻 US$4.99 一次性買斷（最多 8 隻），無月費訂閱」及非醫療診斷免責聲明。
   - **Support URL / Privacy Policy URL**：貼上第 1 步嘅 GitHub Pages 網址。
   - **App Privacy**：揀 **Data Not Collected**（因為核心資料存於本機）。
   - **Age Rating**：完成問卷（一般為 `4+`）。
   - **Build**：揀第 4 步由 Xcode Cloud 自動上傳好嘅 Build。
   - **In-App Purchases and Subscriptions**：記得勾選第 2 步建立嘅 7 個 `logmycat_extra_cat_slot_2`–`8` 一併送審！
   - **App Review Notes**：簡短寫明測試步驟（如何體驗第 1 隻免費貓及點擊「＋」觸發 US$4.99 Non-Consumable 內購）。
2. 按 **Add for Review → Submit to App Review**！
3. 一般 **24–48 小時**完成審核，批核後 **LogMyCat-meow!** 就會正式登陸 Apple App Store 🎉
