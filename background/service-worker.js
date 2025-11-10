/**
 * Service Worker for GitHub Copilot Coding Agent Firewall Switcher
 *
 * 此 Service Worker 負責處理擴充功能的生命週期事件和使用者互動。
 * 由於內容腳本已改為靜態宣告，不再需要動態註冊功能。
 */

// 安裝時開啟選項頁面
chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    if (details.reason === "install") {
      // 首次安裝時開啟選項頁面
      await chrome.runtime.openOptionsPage();
      console.log("擴充功能已安裝，選項頁面已開啟");
    } else if (details.reason === "update") {
      console.log(`擴充功能已更新至版本 ${chrome.runtime.getManifest().version}`);
    }
  } catch (error) {
    console.error("處理安裝事件時發生錯誤:", error);
  }
});

// 點擊擴充功能圖示時開啟選項頁面
chrome.action.onClicked.addListener(async () => {
  try {
    await chrome.runtime.openOptionsPage();
  } catch (error) {
    console.error("開啟選項頁面時發生錯誤:", error);
  }
});
