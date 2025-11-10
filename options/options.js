/**
 * Options Script for GitHub Copilot Coding Agent Firewall Switcher
 *
 * 此腳本負責處理選項頁面的互動和設定管理。
 */

document.addEventListener("DOMContentLoaded", async () => {
    const githubUsernameInput = document.getElementById("githubUsername");
    const saveButton = document.getElementById("saveButton");
    const resetButton = document.getElementById("resetButton");
    const toast = document.getElementById("toast");
    const toastMessage = document.getElementById("toastMessage");

    // 載入 i18n 訊息
    loadI18n();

    // 載入儲存的設定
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

    /**
     * 載入 i18n 訊息
     */
    function loadI18n() {
        try {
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

            // 處理自定義 placeholder
            document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
                const key = element.getAttribute("data-i18n-placeholder");
                const message = chrome.i18n.getMessage(key);

                if (message && element.tagName === "INPUT") {
                    element.placeholder = message;
                }
            });
        } catch (error) {
            console.error("載入 i18n 訊息時發生錯誤:", error);
        }
    }

    /**
     * 顯示 Toast 通知
     * @param {string} message - 要顯示的訊息
     */
    function showToast(message) {
        try {
            toastMessage.textContent = message;
            toast.classList.add("show");

            setTimeout(() => {
                toast.classList.remove("show");
            }, 2000);
        } catch (error) {
            console.error("顯示 Toast 通知時發生錯誤:", error);
        }
    }

    /**
     * 載入儲存的設定
     */
    async function loadSettings() {
        try {
            const result = await chrome.storage.local.get(["githubUsername"]);
            githubUsernameInput.value = result.githubUsername || "";
        } catch (error) {
            console.error("載入設定時發生錯誤:", error);
            showToast("載入設定失敗");
        }
    }

    /**
     * 儲存設定
     */
    async function saveSettings() {
        try {
            const githubUsername = githubUsernameInput.value.trim();

            await chrome.storage.local.set({ githubUsername });

            showToast(chrome.i18n.getMessage("options_saved") || "設定已儲存");
        } catch (error) {
            console.error("儲存設定時發生錯誤:", error);
            showToast("儲存設定失敗");
        }
    }

    /**
     * 重設設定
     */
    async function resetSettings() {
        try {
            githubUsernameInput.value = "";
            await chrome.storage.local.remove(["githubUsername"]);

            showToast(chrome.i18n.getMessage("options_reset") || "設定已重設");
        } catch (error) {
            console.error("重設設定時發生錯誤:", error);
            showToast("重設設定失敗");
        }
    }
});
