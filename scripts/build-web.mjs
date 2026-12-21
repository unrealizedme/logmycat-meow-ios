import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const srcHtmlPath = path.join(root, 'src', 'app-source.html');
const bridgeSrcPath = path.join(root, 'src', 'native-bridge.js');
const wwwDir = path.join(root, 'www');
const assetsDir = path.join(wwwDir, 'assets');

fs.mkdirSync(assetsDir, { recursive: true });
fs.copyFileSync(bridgeSrcPath, path.join(assetsDir, 'native-bridge.js'));

let html = fs.readFileSync(srcHtmlPath, 'utf8');

// 1. Replace external Tailwind Play CDN with compiled offline CSS + viewport-fit=cover
html = html.replace(
  /<meta name="viewport" content="[^"]*"\s*\/>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />'
);

const tailwindCdnTag = '<script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>';
if (!html.includes(tailwindCdnTag)) {
  throw new Error('Expected Tailwind CDN tag in src/app-source.html');
}
html = html.replace(
  tailwindCdnTag,
  '<link rel="stylesheet" href="./assets/tailwind.css" />\n  <script src="./assets/native-bridge.js"></script>'
);

// 2. Add iOS notch / Home indicator safe-area padding & disable tap highlight cleanly
const safeAreaCss = `
    /* iOS Safe Area & Native Feel */
    body {
      padding-top: env(safe-area-inset-top, 0px);
      padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px));
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
    }
    header.sticky {
      top: env(safe-area-inset-top, 0px);
    }
    nav[aria-label="主導覽"] {
      padding-bottom: env(safe-area-inset-bottom, 0px);
    }
`;
html = html.replace('</style>', safeAreaCss + '\n  </style>');

// 3. Upgrade IAP Unlock button handler to call real Apple StoreKit 2 when running inside iOS app
const oldIapUnlockBlock = `        document.getElementById('btn-iap-unlock-slot')?.addEventListener('click', () => {
          if (getUnlockedActiveSlots() >= MAX_ACTIVE_CATS) return;
          state.billing = state.billing || { paidSlots: 0, purchaseHistory: [] };
          state.billing.paidSlots = getPaidCatSlots() + 1;
          state.billing.purchaseHistory.push({
            slot: nextSlotNum,
            productId: nextProductId,
            priceUsd: EXTRA_CAT_PRICE_USD,
            purchasedAt: todayISO(),
            note: \`一次性解鎖名額 #\${nextSlotNum}\`
          });
          saveState();
          renderCurrentTab();
          showToast(\`🎉 已解鎖第 \${nextSlotNum} 個貓咪名額（US$\${EXTRA_CAT_PRICE_USD} 一次性）！\`);
          if (onUnlockCallback) {
            onUnlockCallback();
          } else if (autoOpenAddAfter) {
            openAddPetFormModal();
          } else {
            openCatSlotStoreModal({ autoOpenAddAfter: false });
          }
        });`;

const newIapUnlockBlock = `        document.getElementById('btn-iap-unlock-slot')?.addEventListener('click', async () => {
          if (getUnlockedActiveSlots() >= MAX_ACTIVE_CATS) return;
          const btn = document.getElementById('btn-iap-unlock-slot');
          if (btn) { btn.disabled = true; btn.textContent = '連線 App Store 處理中...'; }
          try {
            const bridge = window.LogMyCatNative;
            const res = bridge ? await bridge.purchaseCatSlot(nextProductId) : { mode: 'web_sim', purchased: true };
            if (!res || !res.purchased) {
              if (res && res.cancelled) showToast('已取消購買');
              else showToast('未能完成 App Store 購買，請稍後再試');
              if (btn) { btn.disabled = false; btn.textContent = \`一次性解鎖名額 #\${nextSlotNum}（US$\${EXTRA_CAT_PRICE_USD}）\`; }
              return;
            }
            state.billing = state.billing || { paidSlots: 0, purchaseHistory: [] };
            if (typeof res.unlockedPaidSlots === 'number' && res.unlockedPaidSlots > getPaidCatSlots()) {
              state.billing.paidSlots = Math.min(MAX_ACTIVE_CATS - FREE_ACTIVE_CAT_SLOTS, res.unlockedPaidSlots);
            } else {
              state.billing.paidSlots = Math.min(MAX_ACTIVE_CATS - FREE_ACTIVE_CAT_SLOTS, getPaidCatSlots() + 1);
            }
            state.billing.purchaseHistory.push({
              slot: nextSlotNum,
              productId: nextProductId,
              priceUsd: EXTRA_CAT_PRICE_USD,
              purchasedAt: todayISO(),
              note: res.mode === 'storekit2' ? \`App Store 已解鎖名額 #\${nextSlotNum}\` : \`一次性解鎖名額 #\${nextSlotNum}\`
            });
            saveState();
            renderCurrentTab();
            showToast(\`🎉 已解鎖第 \${nextSlotNum} 個貓咪名額（US$\${EXTRA_CAT_PRICE_USD} 一次性）！\`);
            if (onUnlockCallback) {
              onUnlockCallback();
            } else if (autoOpenAddAfter) {
              openAddPetFormModal();
            } else {
              openCatSlotStoreModal({ autoOpenAddAfter: false });
            }
          } catch (err) {
            showToast('App Store 購買發生錯誤，請檢查網絡後再試');
            if (btn) { btn.disabled = false; btn.textContent = \`一次性解鎖名額 #\${nextSlotNum}（US$\${EXTRA_CAT_PRICE_USD}）\`; }
          }
        });`;

if (!html.includes(oldIapUnlockBlock)) {
  throw new Error('Could not locate IAP unlock block in src/app-source.html');
}
html = html.replace(oldIapUnlockBlock, newIapUnlockBlock);

// 4. Upgrade Restore Purchases button handler to call real Apple StoreKit 2 AppStore.sync() on iOS
const oldRestoreBlock = `        document.getElementById('btn-iap-restore')?.addEventListener('click', () => {
          showToast(\`✅ 已核對本機購買紀錄：目前共解鎖 \${getUnlockedActiveSlots()} / \${MAX_ACTIVE_CATS} 個名額（免費 1 ＋ 已購 \${getPaidCatSlots()}）。\`);
        });`;

const newRestoreBlock = `        document.getElementById('btn-iap-restore')?.addEventListener('click', async () => {
          const bridge = window.LogMyCatNative;
          if (bridge && bridge.isNativeIos()) {
            showToast('正在向 App Store 核對購買紀錄...');
            try {
              const res = await bridge.restoreCatSlots();
              if (res && typeof res.unlockedPaidSlots === 'number') {
                state.billing = state.billing || { paidSlots: 0, purchaseHistory: [] };
                state.billing.paidSlots = Math.max(getPaidCatSlots(), Math.min(MAX_ACTIVE_CATS - FREE_ACTIVE_CAT_SLOTS, res.unlockedPaidSlots));
                saveState();
                renderCurrentTab();
                openCatSlotStoreModal({ autoOpenAddAfter });
              }
              showToast(\`✅ 已完成 App Store 回復購買：共解鎖 \${getUnlockedActiveSlots()} / \${MAX_ACTIVE_CATS} 個名額。\`);
            } catch {
              showToast('回復購買時未能連線 App Store，請稍後再試');
            }
            return;
          }
          showToast(\`✅ 已核對本機購買紀錄：目前共解鎖 \${getUnlockedActiveSlots()} / \${MAX_ACTIVE_CATS} 個名額（免費 1 ＋ 已購 \${getPaidCatSlots()}）。\`);
        });`;

if (!html.includes(oldRestoreBlock)) {
  throw new Error('Could not locate Restore Purchases block in src/app-source.html');
}
html = html.replace(oldRestoreBlock, newRestoreBlock);

// 5. Make unlock button label clean for real App Store (hide "模擬" suffix when running natively on iOS)
html = html.replace(
  '一次性解鎖名額 #${nextSlotNum}（US$${EXTRA_CAT_PRICE_USD}・App Store 內購模擬）',
  '一次性解鎖名額 #${nextSlotNum}（US$${EXTRA_CAT_PRICE_USD}・${window.LogMyCatNative?.isNativeIos() ? "App Store 買斷" : "App Store 內購模擬"}）'
);

// 6. Option A (App Store Production Start): Fresh blank state + 1st FREE cat welcome onboarding
const oldEmptyData = `      function createEmptyData() {
        const defaultPet = {
          id: 'pet-jimmy', name: 'Jimmy', breed: '賓士貓 (Tuxedo Cat)', sex: '未填寫', dob: '', weight: null,
          dietTag: '普通成貓糧', isPrescriptionDiet: false, hydrationGoalMl: 220, defaultSticker: 'jimmy_portrait',
          hasAvatar: false, microchip: '', allergies: '未有紀錄', primaryClinic: '', primaryPhone: '', emergencyClinic: '', emergencyPhone: '', notes: ''
        };
        return {
          isDemo: false,
          updatedAt: Date.now(),`;

const newEmptyData = `      function createEmptyData() {
        const defaultPet = {
          id: 'pet-first', name: '我的主子', breed: '可愛貓咪', sex: '未填寫', dob: '', weight: null,
          dietTag: '普通成貓糧', isPrescriptionDiet: false, hydrationGoalMl: 220, defaultSticker: 'jimmy_portrait',
          hasAvatar: false, microchip: '', allergies: '未有紀錄', primaryClinic: '', primaryPhone: '', emergencyClinic: '', emergencyPhone: '', notes: ''
        };
        return {
          isDemo: false,
          onboardingDone: false,
          updatedAt: Date.now(),`;

if (!html.includes(oldEmptyData)) {
  throw new Error('Could not locate createEmptyData() in src/app-source.html');
}
html = html.replace(oldEmptyData, newEmptyData);

const oldLoadFallback = `        return normalizeState(createDemoData());
      }`;
const newLoadFallback = `        return normalizeState(createEmptyData());
      }`;
if (!html.includes(oldLoadFallback)) {
  throw new Error('Could not locate loadState() fallback in src/app-source.html');
}
html = html.replace(oldLoadFallback, newLoadFallback);

// 7. On iOS app startup: sync StoreKit 2 entitlements & show 1st-cat onboarding on fresh install
const initMarker = 'renderCurrentTab();';
const lastInitIdx = html.lastIndexOf(initMarker);
if (lastInitIdx !== -1) {
  const startupSnippet = `renderCurrentTab();

      function openFirstCatOnboardingModal() {
        openModal('🐾 歡迎來到 LogMyCat-meow!', \`
          <form id="form-first-cat-onboarding" class="space-y-3.5 text-sm">
            <div class="p-3.5 rounded-2xl bg-[#fff3b0] border-[2.5px] border-[#111827] shadow-[3px_3px_0_#111827] space-y-1.5">
              <span class="badge-aqua inline-block text-xs font-extrabold px-2.5 py-0.5 rounded-full">🎉 第 1 隻主子永久免費使用</span>
              <p class="text-xs font-bold text-[#111827] leading-relaxed">先幫家中第 1 位主子開個小檔案，只需 5 秒就即刻可以開始記開飯、砂盆、食藥同覆診紀錄！</p>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <label class="block col-span-2"><span class="text-xs font-extrabold text-[#111827]">貓貓名 *</span><input name="name" required placeholder="例如：波波 / 奶茶 / Mochi" class="input-field w-full mt-1 px-3 py-2 rounded-xl" /></label>
              <label class="block"><span class="text-xs font-bold text-slate-700">品種（選填）</span><input name="breed" placeholder="例如：唐貓 / 英短" class="input-field w-full mt-1 px-3 py-2 rounded-xl" /></label>
              <label class="block"><span class="text-xs font-bold text-slate-700">體重 kg（選填）</span><input name="weight" type="number" step="0.05" placeholder="4.2" class="input-field w-full mt-1 px-3 py-2 rounded-xl font-num" /></label>
              <label class="block col-span-2"><span class="text-xs font-bold text-slate-700">性別（選填）</span>
                <select name="sex" class="input-field w-full mt-1 px-3 py-2 rounded-xl">
                  <option value="未填寫">遲啲先填</option>
                  <option value="男仔（已絕育）">男仔（已絕育）</option>
                  <option value="女仔（已絕育）">女仔（已絕育）</option>
                  <option value="男仔">男仔</option>
                  <option value="女仔">女仔</option>
                </select>
              </label>
            </div>
            <button type="submit" class="jm-btn-coral w-full py-3 rounded-2xl text-sm font-extrabold cursor-pointer">開始照顧主子 🐾</button>
            <div class="pt-1 text-center">
              <button type="button" id="btn-onboarding-load-demo" class="text-xs font-extrabold text-slate-600 hover:text-[#111827] underline cursor-pointer">想先睇下效果？載入示範資料（Jimmy &amp; Mochi）</button>
            </div>
          </form>
        \`);
        document.getElementById('modal-close')?.addEventListener('click', () => {
          if (!state.onboardingDone) { state.onboardingDone = true; saveState(); }
        }, { once: true });
        document.getElementById('form-first-cat-onboarding')?.addEventListener('submit', e => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const p0 = state.pets[0];
          const w = fd.get('weight') ? Number(fd.get('weight')) : null;
          if (p0) {
            p0.name = String(fd.get('name') || '').trim() || '我的主子';
            p0.breed = String(fd.get('breed') || '').trim() || '可愛貓咪';
            p0.sex = String(fd.get('sex') || '未填寫');
            p0.weight = w;
            p0.hydrationGoalMl = w ? Math.round(w * 50) : 220;
            if (w) {
              state.weightLogs.unshift({ id: 'w-' + Date.now(), petId: p0.id, date: todayISO(), weight: w, note: '首次建檔體重', recordedById: state.activeMemberId });
            }
          }
          state.onboardingDone = true;
          saveState();
          closeModal();
          renderCurrentTab();
          showToast(\`🐾 歡迎「\${p0.name}」加入 LogMyCat-meow!！\`);
        });
        document.getElementById('btn-onboarding-load-demo')?.addEventListener('click', () => {
          state = normalizeState(createDemoData());
          state.onboardingDone = true;
          saveState();
          document.getElementById('demo-banner')?.classList.remove('hidden');
          closeModal();
          renderCurrentTab();
          showToast('已載入示範資料（Jimmy & Mochi）');
        });
      }

      if (!state.isDemo && state.onboardingDone === false) {
        openFirstCatOnboardingModal();
      }

      if (window.LogMyCatNative && window.LogMyCatNative.isNativeIos()) {
        window.LogMyCatNative.syncEntitledSlots().then(ent => {
          if (ent && typeof ent.unlockedPaidSlots === 'number' && ent.unlockedPaidSlots > getPaidCatSlots()) {
            state.billing = state.billing || { paidSlots: 0, purchaseHistory: [] };
            state.billing.paidSlots = Math.min(MAX_ACTIVE_CATS - FREE_ACTIVE_CAT_SLOTS, ent.unlockedPaidSlots);
            saveState();
            renderCurrentTab();
          }
        }).catch(() => {});
      }`;
  html = html.slice(0, lastInitIdx) + startupSnippet + html.slice(lastInitIdx + initMarker.length);
}

fs.writeFileSync(path.join(wwwDir, 'index.html'), html, 'utf8');
console.log('Built www/index.html cleanly (' + html.length + ' bytes)');
