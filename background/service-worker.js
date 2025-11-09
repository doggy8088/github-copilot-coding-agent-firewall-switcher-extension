// 安裝時開啟選項頁面
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    // 首次安裝時開啟選項頁面
    chrome.runtime.openOptionsPage();
  } else if (details.reason === "update") {
    // 更新時重新註冊內容腳本
    const result = await chrome.storage.local.get(["githubUsername"]);
    if (result.githubUsername) {
      await registerContentScripts(result.githubUsername);
    }
  }
});

// 動態註冊內容腳本
async function registerContentScripts(githubUsername) {
  try {
    // 先移除所有已註冊的內容腳本
    const registeredScripts = await chrome.scripting.getRegisteredContentScripts();
    if (registeredScripts.length > 0) {
      const ids = registeredScripts.map(script => script.id);
      await chrome.scripting.unregisterContentScripts({ ids });
    }

    // 如果使用者名稱為空，不註冊任何腳本
    if (!githubUsername || githubUsername.trim() === "") {
      console.log("GitHub username is empty, content scripts not registered");
      return;
    }

    // 註冊新的內容腳本
    await chrome.scripting.registerContentScripts([
      {
        id: "github-firewall-switcher",
        matches: [`https://github.com/${githubUsername}/*`],
        js: ["content/content-script.js"],
        runAt: "document_idle"
      }
    ]);

    console.log(`Content script registered for https://github.com/${githubUsername}/*`);
  } catch (error) {
    console.error("Error registering content scripts:", error);
  }
}

// 監聽來自選項頁面的訊息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "updateContentScripts") {
    registerContentScripts(message.githubUsername);
  }
});

chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});
