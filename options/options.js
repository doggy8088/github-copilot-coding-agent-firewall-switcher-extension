document.addEventListener("DOMContentLoaded", async () => {
    const githubUsernameInput = document.getElementById("githubUsername");
    const saveButton = document.getElementById("saveButton");
    const resetButton = document.getElementById("resetButton");
    const toast = document.getElementById("toast");
    const toastMessage = document.getElementById("toastMessage");

    // 載入 i18n 訊息
    function loadI18n() {
        document.querySelectorAll("[data-i18n]").forEach(element => {
            const key = element.getAttribute("data-i18n");
            const message = chrome.i18n.getMessage(key);
            if (message) {
                if (element.tagName === "INPUT" && element.type === "text") {
                    element.placeholder = message;
                } else {
                    element.textContent = message;
                }
            }
        });
    }

    // 顯示 Toast 通知
    function showToast(message) {
        toastMessage.textContent = message;
        toast.style.transform = "translateY(0)";
        toast.style.opacity = "1";

        setTimeout(() => {
            toast.style.transform = "translateY(24px)";
            toast.style.opacity = "0";
        }, 2000);
    }

    // 載入儲存的設定
    async function loadSettings() {
        const result = await chrome.storage.local.get(["githubUsername"]);
        githubUsernameInput.value = result.githubUsername || "";
    }

    // 儲存設定
    async function saveSettings() {
        const githubUsername = githubUsernameInput.value.trim();
        
        await chrome.storage.local.set({ githubUsername });
        
        // 通知背景腳本更新內容腳本註冊
        chrome.runtime.sendMessage({ 
            action: "updateContentScripts", 
            githubUsername 
        });

        showToast(chrome.i18n.getMessage("options_saved") || "設定已儲存");
    }

    // 重設設定
    async function resetSettings() {
        githubUsernameInput.value = "";
        await chrome.storage.local.remove(["githubUsername"]);
        
        // 通知背景腳本移除內容腳本註冊
        chrome.runtime.sendMessage({ 
            action: "updateContentScripts", 
            githubUsername: "" 
        });

        showToast(chrome.i18n.getMessage("options_reset") || "設定已重設");
    }

    // 初始化
    loadI18n();
    await loadSettings();

    // 事件監聽器
    saveButton.addEventListener("click", saveSettings);
    resetButton.addEventListener("click", resetSettings);

    // 支援 Enter 鍵儲存
    githubUsernameInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            saveSettings();
        }
    });
});
