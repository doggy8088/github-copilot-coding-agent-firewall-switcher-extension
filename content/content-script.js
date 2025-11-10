/**
 * Content Script for GitHub Copilot Coding Agent Firewall Switcher
 *
 * 此內容腳本會在 GitHub 儲存庫頁面上加入防火牆切換按鈕。
 * 只有在使用者設定的 GitHub 使用者名稱的儲存庫頁面上才會運作。
 */

(function () {
    'use strict';

    // 設定常數
    const CONFIG = {
        VERBOSE_LOGGING: false,
        GITHUB_ORIGIN: "https://github.com",
        FIREWALL_SETTINGS_PATH: "/settings/copilot/coding_agent",
        FIREWALL_API_PATH: "/settings/copilot/coding_agent/firewall",
        FIREWALL_CACHE_KEY: "firewallStatusCache",
        FIREWALL_CACHE_TTL: 60 * 1000, // 1 分鐘
        APP_HEADER_NAV_SELECTOR: "header div.AppHeader-localBar nav ul",
        FIREWALL_EMOJI: "🔥",
        FIREWALL_TOOLTIP_TEXT: "切換防火牆",
        TOGGLE_BUTTON_ID: "sweagentd-firewall-toggle-button",
        GITHUB_USERNAME_KEY: "githubUsername"
    };

    // 初始化
    initialize();

    /**
     * 初始化流程
     */
    async function initialize() {
        try {
            // 檢查是否應該在此頁面運作
            if (!await shouldRunOnThisPage()) {
                verboseLog("不在設定的使用者儲存庫頁面，跳過初始化");
                return;
            }

            verboseLog("初始化流程開始，準備取得防火牆狀態");

            let currentFirewallEnabled = false;

            try {
                currentFirewallEnabled = await retrieveCurrentFirewallSetting();
                verboseLog("取得遠端防火牆狀態成功", { currentFirewallEnabled });
            } catch (error) {
                verboseLog("取得防火牆狀態時發生錯誤，將使用預設值 false", error);
            }

            addFirewallToggleButton(currentFirewallEnabled);
        } catch (error) {
            console.error("[GitHub Firewall Switch] 初始化失敗:", error);
        }
    }

    /**
     * 檢查是否應該在此頁面運作
     * @returns {Promise<boolean>} 是否應該運作
     */
    async function shouldRunOnThisPage() {
        try {
            // 取得儲存的 GitHub 使用者名稱
            const result = await chrome.storage.local.get([CONFIG.GITHUB_USERNAME_KEY]);
            const githubUsername = result[CONFIG.GITHUB_USERNAME_KEY];

            // 如果沒有設定使用者名稱，不運作
            if (!githubUsername || githubUsername.trim() === "") {
                return false;
            }

            // 檢查目前 URL 是否符合使用者的儲存庫
            const repo = getRepoSlug();
            if (!repo) {
                return false;
            }

            const repoOwner = repo.split("/")[0];
            return repoOwner === githubUsername;
        } catch (error) {
            console.error("[GitHub Firewall Switch] 檢查頁面時發生錯誤:", error);
            return false;
        }
    }

    /**
     * 詳細記錄（僅在 VERBOSE_LOGGING 為 true 時）
     */
    function verboseLog(...args) {
        if (!CONFIG.VERBOSE_LOGGING) {
            return;
        }
        console.log("[GitHub Firewall Switch]", ...args);
    }

    /**
     * 取得儲存庫 slug (owner/repo)
     * @returns {string} 儲存庫 slug
     */
    function getRepoSlug() {
        const pathParts = window.location.pathname.split("/").filter(part => part);
        if (pathParts.length < 2) {
            return "";
        }
        return pathParts.slice(0, 2).join("/");
    }

    /**
     * 建構儲存庫 URL
     * @param {string} repo - 儲存庫 slug
     * @param {string} path - 路徑
     * @returns {string} 完整 URL
     */
    function buildRepoUrl(repo, path = "") {
        return `${CONFIG.GITHUB_ORIGIN}/${repo}${path}`;
    }

    /**
     * 尋找最接近的具有指定類別前綴的元素
     * @param {Element} element - 起始元素
     * @param {string} prefix - 類別前綴
     * @returns {Element|null} 找到的元素或 null
     */
    function findClosestElementByClassPrefix(element, prefix) {
        let current = element;

        while (current && current !== document) {
            if (current.classList && Array.from(current.classList).some((cls) => cls.startsWith(prefix))) {
                return current;
            }
            current = current.parentElement;
        }

        return null;
    }

    /**
     * 根據類別前綴查詢元素
     * @param {Element} root - 根元素
     * @param {string} tagName - 標籤名稱
     * @param {string} classPrefix - 類別前綴
     * @returns {Element|null} 找到的元素或 null
     */
    function querySelectorByClassPrefix(root, tagName, classPrefix) {
        const elements = root.getElementsByTagName(tagName);

        for (const element of elements) {
            if (element.classList && Array.from(element.classList).some((cls) => cls.startsWith(classPrefix))) {
                return element;
            }
        }

        return null;
    }

    /**
     * 加入防火牆切換按鈕
     * @param {boolean} initialEnabled - 初始啟用狀態
     */
    function addFirewallToggleButton(initialEnabled = false) {
        verboseLog("嘗試尋找導覽列，插入切換按鈕", { initialEnabled });

        const navUl = document.querySelector(CONFIG.APP_HEADER_NAV_SELECTOR);

        if (!navUl) {
            verboseLog("找不到導覽列，取消建立切換按鈕");
            return;
        }

        if (navUl.querySelector(`#${CONFIG.TOGGLE_BUTTON_ID}`)) {
            verboseLog("切換按鈕已存在，略過建立流程");
            return;
        }

        const repoSlug = getRepoSlug();
        const firewallSettingsUrl = repoSlug
            ? buildRepoUrl(repoSlug, CONFIG.FIREWALL_SETTINGS_PATH)
            : `${CONFIG.GITHUB_ORIGIN}${CONFIG.FIREWALL_SETTINGS_PATH}`;

        const toggleMarkup = createToggleButtonMarkup();
        navUl.insertAdjacentHTML("beforeend", toggleMarkup);

        const toggleLi = navUl.lastElementChild;
        verboseLog("切換按鈕節點已插入，準備初始化事件與狀態");

        if (!toggleLi) {
            verboseLog("找不到新插入的 li 節點，無法初始化切換按鈕");
            return;
        }

        initializeToggleButton(toggleLi, initialEnabled, firewallSettingsUrl);
    }

    /**
     * 建立切換按鈕的 HTML 標記
     * @returns {string} HTML 標記
     */
    function createToggleButtonMarkup() {
        return `
<li>
  <div class="prc-ToggleSwitch-ToggleSwitch-E4lp0" data-status-label-position="start">
    <span class="prc-src-InternalVisuallyHidden-nlR9R">
      <div id="loadingLabel"></div>
    </span>
    <span class="prc-ToggleSwitch-StatusText-hWpj2" data-size="small" data-disabled="false" aria-hidden="true">
      <span class="prc-ToggleSwitch-StatusTextItem-fvvXa" data-hidden="true" data-hidden-text="On"></span>
      <span class="prc-ToggleSwitch-StatusTextItem-fvvXa" data-hidden="false" data-hidden-text="Off"></span>
    </span>
    <button type="button"
      class="prc-ToggleSwitch-SwitchButton-5LRHX"
      data-size="small"
      data-checked="false"
      data-disabled="false"
      aria-labelledby="sweagentd-firewall-ui-enable-label"
      aria-describedby="loadingLabel sweagentd-firewall-ui-enable-description"
      aria-pressed="false"
      aria-disabled="false">
      <div class="prc-ToggleSwitch-SwitchButtonContent-nv4lE" aria-hidden="true">
        <div class="prc-ToggleSwitch-IconContainer-zLC02 prc-ToggleSwitch-LineIconContainer-7sQm8"
             data-checked="false" data-disabled="false">
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" d="M8 2a.75.75 0 0 1 .75.75v11.5a.75.75 0 0 1-1.5 0V2.75A.75.75 0 0 1 8 2Z"></path>
          </svg>
        </div>
        <div class="prc-ToggleSwitch-IconContainer-zLC02 prc-ToggleSwitch-CircleIconContainer-gHYvi"
             data-checked="false" data-disabled="false">
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" d="M8 12.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Z"></path>
          </svg>
        </div>
      </div>
      <div class="prc-ToggleSwitch-ToggleKnob-2e7Rm" data-checked="false" data-disabled="false" aria-hidden="true"></div>
    </button>
  </div>
</li>`;
    }

    /**
     * 初始化切換按鈕
     * @param {Element} toggleLi - 切換按鈕的父元素
     * @param {boolean} initialEnabled - 初始啟用狀態
     * @param {string} firewallSettingsUrl - 防火牆設定頁面 URL
     */
    function initializeToggleButton(toggleLi, initialEnabled, firewallSettingsUrl) {
        const button = querySelectorByClassPrefix(toggleLi, "button", "prc-ToggleSwitch-SwitchButton-");

        if (!button) {
            verboseLog("切換按鈕節點不存在，初始化失敗");
            return;
        }

        button.id = CONFIG.TOGGLE_BUTTON_ID;
        button.title = CONFIG.FIREWALL_TOOLTIP_TEXT;
        verboseLog("已設定切換按鈕識別 ID");

        // 加入防火牆 Emoji 連結
        addFirewallEmoji(toggleLi, firewallSettingsUrl, button);

        // 取得狀態元素
        const elements = getToggleElements(toggleLi);

        // 建立狀態管理函式
        const setCheckedState = createSetCheckedState(button, elements);
        const setBusyState = createSetBusyState(button, elements);

        // 設定初始狀態
        setCheckedState(initialEnabled);
        setBusyState(false);

        if (elements.loadingLabel) {
            elements.loadingLabel.textContent = "";
        }

        verboseLog("切換按鈕初始化完成，掛載點擊事件");

        // 掛載點擊事件
        button.addEventListener("click", async () => {
            await handleToggleClick(button, elements, setCheckedState, setBusyState);
        });
    }

    /**
     * 加入防火牆 Emoji 連結
     * @param {Element} toggleLi - 切換按鈕的父元素
     * @param {string} firewallSettingsUrl - 防火牆設定頁面 URL
     * @param {Element} button - 切換按鈕元素
     */
    function addFirewallEmoji(toggleLi, firewallSettingsUrl, button) {
        const toggleSwitchContainer = querySelectorByClassPrefix(toggleLi, "div", "prc-ToggleSwitch-ToggleSwitch-");

        if (toggleSwitchContainer && !toggleSwitchContainer.querySelector(".swe-firewall-emoji")) {
            const emojiLink = document.createElement("a");
            emojiLink.className = "swe-firewall-emoji";
            emojiLink.href = firewallSettingsUrl;
            emojiLink.textContent = CONFIG.FIREWALL_EMOJI;
            emojiLink.style.display = "inline-flex";
            emojiLink.style.alignItems = "center";
            emojiLink.style.justifyContent = "center";
            emojiLink.style.marginRight = "4px";
            emojiLink.style.fontSize = "16px";
            emojiLink.style.textDecoration = "none";
            emojiLink.style.cursor = "pointer";
            emojiLink.setAttribute("aria-label", CONFIG.FIREWALL_TOOLTIP_TEXT);

            emojiLink.addEventListener("click", (event) => {
                event.stopPropagation();
            });

            toggleSwitchContainer.insertBefore(emojiLink, button);
            verboseLog("已在切換按鈕旁加入防火牆 Emoji", {
                emoji: CONFIG.FIREWALL_EMOJI,
                url: firewallSettingsUrl
            });
        }
    }

    /**
     * 取得切換按鈕相關元素
     * @param {Element} toggleLi - 切換按鈕的父元素
     * @returns {Object} 元素物件
     */
    function getToggleElements(toggleLi) {
        const statusItems = toggleLi.querySelectorAll(".prc-ToggleSwitch-StatusTextItem-fvvXa");

        return {
            statusOn: statusItems[0] || null,
            statusOff: statusItems[1] || null,
            statusText: toggleLi.querySelector(".prc-ToggleSwitch-StatusText-hWpj2"),
            lineIcon: toggleLi.querySelector(".prc-ToggleSwitch-LineIconContainer-7sQm8"),
            circleIcon: toggleLi.querySelector(".prc-ToggleSwitch-CircleIconContainer-gHYvi"),
            knob: toggleLi.querySelector(".prc-ToggleSwitch-ToggleKnob-2e7Rm"),
            loadingLabel: toggleLi.querySelector("#loadingLabel")
        };
    }

    /**
     * 建立設定勾選狀態的函式
     * @param {Element} button - 切換按鈕元素
     * @param {Object} elements - 元素物件
     * @returns {Function} 設定勾選狀態的函式
     */
    function createSetCheckedState(button, elements) {
        return (enabled) => {
            const checkedValue = enabled ? "true" : "false";
            const hiddenValueOn = enabled ? "false" : "true";
            const hiddenValueOff = enabled ? "true" : "false";

            button.dataset.checked = checkedValue;
            button.setAttribute("data-checked", checkedValue);
            button.setAttribute("aria-pressed", checkedValue);

            if (elements.statusOn) {
                elements.statusOn.dataset.hidden = hiddenValueOn;
                elements.statusOn.setAttribute("data-hidden", hiddenValueOn);
            }

            if (elements.statusOff) {
                elements.statusOff.dataset.hidden = hiddenValueOff;
                elements.statusOff.setAttribute("data-hidden", hiddenValueOff);
            }

            [elements.lineIcon, elements.circleIcon, elements.knob].forEach(el => {
                if (el) {
                    el.dataset.checked = checkedValue;
                    el.setAttribute("data-checked", checkedValue);
                }
            });
        };
    }

    /**
     * 建立設定忙碌狀態的函式
     * @param {Element} button - 切換按鈕元素
     * @param {Object} elements - 元素物件
     * @returns {Function} 設定忙碌狀態的函式
     */
    function createSetBusyState(button, elements) {
        return (isBusy) => {
            const disabledValue = isBusy ? "true" : "false";

            button.dataset.disabled = disabledValue;
            button.setAttribute("data-disabled", disabledValue);
            button.setAttribute("aria-disabled", disabledValue);
            button.disabled = isBusy;

            [elements.statusText, elements.lineIcon, elements.circleIcon, elements.knob].forEach(el => {
                if (el) {
                    el.dataset.disabled = disabledValue;
                    el.setAttribute("data-disabled", disabledValue);
                }
            });
        };
    }

    /**
     * 處理切換按鈕點擊事件
     * @param {Element} button - 切換按鈕元素
     * @param {Object} elements - 元素物件
     * @param {Function} setCheckedState - 設定勾選狀態的函式
     * @param {Function} setBusyState - 設定忙碌狀態的函式
     */
    async function handleToggleClick(button, elements, setCheckedState, setBusyState) {
        if (button.dataset.disabled === "true") {
            verboseLog("偵測到切換按鈕正在忙碌，忽略此次點擊");
            return;
        }

        const isCurrentlyEnabled = button.getAttribute("data-checked") === "true";
        const nextState = !isCurrentlyEnabled;

        verboseLog("使用者點擊切換按鈕，切換防火牆狀態", {
            current: isCurrentlyEnabled,
            next: nextState
        });

        setBusyState(true);

        if (elements.loadingLabel) {
            elements.loadingLabel.textContent = "切換中…";
        }

        try {
            await toggleFirewallSetting(nextState);
            setCheckedState(nextState);

            verboseLog("防火牆狀態切換完成", { enabled: nextState });

            setFirewallCache(nextState);

            if (elements.loadingLabel) {
                elements.loadingLabel.textContent = nextState ? "已開啟" : "已關閉";
            }

            // 如果在防火牆設定頁面，重新整理頁面
            const currentPath = window.location.pathname;
            const repo = getRepoSlug();
            const targetPath = `/${repo}${CONFIG.FIREWALL_SETTINGS_PATH}`;

            if (currentPath === targetPath) {
                verboseLog("目前位於防火牆設定頁面，將於切換後重新整理頁面", { currentPath });
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
                return;
            }
        } catch (error) {
            console.error("[GitHub Firewall Switch] 切換防火牆狀態時發生錯誤", error);
            verboseLog("切換防火牆狀態失敗，維持原狀", error);

            if (elements.loadingLabel) {
                elements.loadingLabel.textContent = "切換失敗";
            }
        } finally {
            setBusyState(false);

            verboseLog("解除切換按鈕忙碌狀態");

            if (elements.loadingLabel) {
                setTimeout(() => {
                    elements.loadingLabel.textContent = "";
                }, 1500);
            }
        }
    }

    /**
     * 切換防火牆設定
     * @param {boolean} state - 目標狀態
     */
    async function toggleFirewallSetting(state) {
        verboseLog("呼叫 toggleFirewallSetting", { state });

        if (state === undefined) {
            verboseLog("state 未提供，取消呼叫遠端 API");
            return;
        }

        const normalizedStateBoolean = !!state;
        const repo = getRepoSlug();

        verboseLog("解析目前儲存庫資訊", { repo });

        const payload = {
            enabled: normalizedStateBoolean,
            useDefaultRules: true,
            rules: [],
            error: null
        };

        verboseLog("準備送出防火牆狀態更新請求", payload);

        try {
            const response = await fetch(buildRepoUrl(repo, CONFIG.FIREWALL_API_PATH), {
                headers: {
                    "accept": "application/json",
                    "accept-language": "zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7",
                    "cache-control": "no-cache",
                    "content-type": "application/json",
                    "github-verified-fetch": "true",
                    "pragma": "no-cache",
                    "x-requested-with": "XMLHttpRequest"
                },
                referrer: buildRepoUrl(repo, CONFIG.FIREWALL_SETTINGS_PATH),
                body: JSON.stringify(payload),
                method: "PUT",
                mode: "cors",
                credentials: "include"
            });

            verboseLog("防火牆狀態更新請求已傳送，等待回應", {
                status: response.status,
                ok: response.ok
            });

            if (!response.ok) {
                const errorText = await response.text();
                verboseLog("防火牆狀態更新回應為失敗", {
                    status: response.status,
                    statusText: response.statusText,
                    body: errorText
                });
                throw new Error(`切換防火牆狀態失敗，HTTP 狀態碼：${response.status}`);
            }

            verboseLog("防火牆狀態更新成功");
        } catch (error) {
            verboseLog("呼叫防火牆狀態更新 API 時發生錯誤", error);
            throw error;
        }
    }

    /**
     * 設定防火牆快取
     * @param {boolean} enabled - 啟用狀態
     */
    function setFirewallCache(enabled) {
        if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) {
            return;
        }

        chrome.storage.local.set({
            [CONFIG.FIREWALL_CACHE_KEY]: {
                value: enabled,
                timestamp: Date.now()
            }
        }).catch(error => {
            console.error("[GitHub Firewall Switch] 設定快取時發生錯誤:", error);
        });
    }

    /**
     * 取得防火牆快取
     * @returns {Promise<Object|null>} 快取物件或 null
     */
    async function getFirewallCache() {
        if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) {
            return null;
        }

        try {
            const result = await chrome.storage.local.get([CONFIG.FIREWALL_CACHE_KEY]);
            return result[CONFIG.FIREWALL_CACHE_KEY] || null;
        } catch (error) {
            console.error("[GitHub Firewall Switch] 讀取快取時發生錯誤:", error);
            return null;
        }
    }

    /**
     * 取得目前防火牆設定
     * @returns {Promise<boolean>} 防火牆啟用狀態
     */
    async function retrieveCurrentFirewallSetting() {
        // 使用 chrome.storage.local 快取防火牆狀態
        const now = Date.now();

        // 讀取快取
        const cache = await getFirewallCache();

        if (cache && cache.value !== null && (now - cache.timestamp < CONFIG.FIREWALL_CACHE_TTL)) {
            verboseLog("使用快取的防火牆狀態 (chrome.storage)", { cached: cache.value });
            return cache.value;
        }

        verboseLog("呼叫 retrieveCurrentFirewallSetting (未命中快取)");

        const repo = getRepoSlug();
        verboseLog("解析目前儲存庫資訊", { repo });

        try {
            const response = await fetch(buildRepoUrl(repo, CONFIG.FIREWALL_SETTINGS_PATH), {
                headers: {
                    "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
                    "accept-language": "zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7",
                    "cache-control": "no-cache",
                    "pragma": "no-cache",
                    "x-requested-with": "XMLHttpRequest"
                },
                referrer: buildRepoUrl(repo, CONFIG.FIREWALL_SETTINGS_PATH),
                method: "GET",
                mode: "cors",
                credentials: "include"
            });

            verboseLog("取得防火牆狀態頁面回應", {
                status: response.status,
                ok: response.ok
            });

            if (!response.ok) {
                const errorText = await response.text();
                verboseLog("取得防火牆狀態頁面失敗", {
                    status: response.status,
                    statusText: response.statusText,
                    bodyPreview: errorText.slice(0, 200)
                });
                throw new Error(`取得防火牆設定頁面失敗，HTTP 狀態碼：${response.status}`);
            }

            const htmlText = await response.text();
            verboseLog("解析防火牆設定頁面 HTML");

            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlText, "text/html");

            const layoutMain = doc.querySelector("div.Layout-main");
            if (!layoutMain) {
                verboseLog("在回應中找不到 Layout-main 容器");
                throw new Error("無法在防火牆設定頁面中找到 Layout-main 容器");
            }

            const enableHeading = layoutMain.querySelector("#sweagentd-firewall-ui-enable-label");
            if (!enableHeading) {
                verboseLog("在 Layout-main 中找不到 Enable firewall 標題元素");
                throw new Error("無法在防火牆設定頁面中找到 Enable firewall 標題");
            }

            const enableContainer = findClosestElementByClassPrefix(enableHeading, "Item-module__contents--");
            if (!enableContainer) {
                verboseLog("找不到 Enable firewall 對應的容器元素");
                throw new Error("無法找到 Enable firewall 對應容器");
            }

            const toggleButton = querySelectorByClassPrefix(enableContainer, "button", "prc-ToggleSwitch-SwitchButton-");
            if (!toggleButton) {
                verboseLog("找不到 Enable firewall 對應的切換按鈕元素");
                throw new Error("無法找到 Enable firewall 的切換按鈕");
            }

            const isEnabled = toggleButton.getAttribute("data-checked") === "true";
            verboseLog("已解析 Enable firewall 當前狀態", { isEnabled });

            setFirewallCache(isEnabled);
            return isEnabled;
        } catch (error) {
            verboseLog("呼叫取得防火牆狀態 API 時發生錯誤", error);
            throw error;
        }
    }

})();
