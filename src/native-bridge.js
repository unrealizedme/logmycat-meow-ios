// LogMyCat-meow! Native iOS Capacitor Bridge
// Connects web UI to real StoreKit 2 IAP, iOS Local Notifications, Native Share Sheet, and Haptics.
// Gracefully falls back to web behavior when opened outside iOS Capacitor.
(function () {
  function getCap() {
    return window.Capacitor || null;
  }

  function isNativeIos() {
    const cap = getCap();
    if (!cap) return false;
    try {
      return Boolean(cap.isNativePlatform && cap.isNativePlatform() && cap.getPlatform && cap.getPlatform() === 'ios');
    } catch {
      return false;
    }
  }

  function getPlugin(name) {
    const cap = getCap();
    return cap && cap.Plugins ? cap.Plugins[name] || null : null;
  }

  async function hapticTap(style = 'LIGHT') {
    const Haptics = getPlugin('Haptics');
    if (!Haptics || !isNativeIos()) return;
    try {
      await Haptics.impact({ style });
    } catch {}
  }

  // Real Apple StoreKit 2 Non-Consumable purchase (logmycat_extra_cat_slot_2..8)
  async function purchaseCatSlot(productId) {
    const Store = getPlugin('CatSlotStore');
    if (isNativeIos() && Store && typeof Store.purchaseSlot === 'function') {
      const res = await Store.purchaseSlot({ productId });
      // Expected shape from CatSlotStorePlugin.swift: { purchased: boolean, cancelled?: boolean, unlockedPaidSlots: number, productIds: string[] }
      await hapticTap('MEDIUM');
      return { mode: 'storekit2', ...res };
    }
    // Web / Simulator preview fallback
    return { mode: 'web_sim', purchased: true, productId };
  }

  // Real Apple StoreKit 2 Restore Purchases (Transaction.currentEntitlements + AppStore.sync)
  async function restoreCatSlots() {
    const Store = getPlugin('CatSlotStore');
    if (isNativeIos() && Store && typeof Store.restorePurchases === 'function') {
      const res = await Store.restorePurchases();
      await hapticTap('LIGHT');
      return { mode: 'storekit2', ...res };
    }
    return { mode: 'web_sim', restored: true };
  }

  // Sync entitled paid slots silently on app launch on iOS
  async function syncEntitledSlots() {
    const Store = getPlugin('CatSlotStore');
    if (isNativeIos() && Store && typeof Store.getEntitlements === 'function') {
      try {
        return await Store.getEntitlements();
      } catch {
        return null;
      }
    }
    return null;
  }

  // Real iOS Local Notification scheduling for meds & vaccines
  async function scheduleLocalReminder({ id, title, body, atDate, repeatsDaily = false }) {
    const LN = getPlugin('LocalNotifications');
    if (!isNativeIos() || !LN) return { scheduled: false, mode: 'web' };
    try {
      const perm = await LN.requestPermissions();
      if (perm.display !== 'granted') return { scheduled: false, denied: true, mode: 'ios' };
      const numericId = Math.abs(Number(id) || (Date.now() % 2147483000));
      const schedule = repeatsDaily
        ? { on: { hour: atDate.getHours(), minute: atDate.getMinutes() }, repeats: true }
        : { at: atDate };
      await LN.schedule({
        notifications: [{
          id: numericId,
          title: title || 'LogMyCat-meow! 提醒',
          body: body || '記得幫主子打卡！',
          schedule,
          sound: 'default'
        }]
      });
      await hapticTap('LIGHT');
      return { scheduled: true, id: numericId, mode: 'ios' };
    } catch (err) {
      return { scheduled: false, error: String(err), mode: 'ios' };
    }
  }

  // Native iOS Share Sheet for JSON backup / summaries
  async function shareTextOrFile({ title, text, filename, fileContent }) {
    const Share = getPlugin('Share');
    const Filesystem = getPlugin('Filesystem');
    if (!isNativeIos() || !Share) return { shared: false, mode: 'web' };
    try {
      let url;
      if (Filesystem && filename && fileContent) {
        const written = await Filesystem.writeFile({
          path: filename,
          data: fileContent,
          directory: 'CACHE',
          encoding: 'utf8'
        });
        url = written.uri;
      }
      await Share.share({
        title: title || 'LogMyCat-meow!',
        text: text || '',
        url
      });
      return { shared: true, mode: 'ios' };
    } catch {
      return { shared: false, mode: 'ios' };
    }
  }

  window.LogMyCatNative = {
    isNativeIos,
    hapticTap,
    purchaseCatSlot,
    restoreCatSlots,
    syncEntitledSlots,
    scheduleLocalReminder,
    shareTextOrFile
  };
})();
