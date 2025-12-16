/**
 * Content Script for GitHub Copilot Coding Agent Firewall Switcher
 *
 * 此內容腳本會在 GitHub 儲存庫頁面的導覽列上加入 CCA 頁籤連結。
 * 只有在使用者設定的 GitHub 使用者名稱的儲存庫頁面上才會運作。
 */

(function () {
    'use strict';

    // 設定常數
    const CONFIG = {
        VERBOSE_LOGGING: false,
        GITHUB_ORIGIN: "https://github.com",
        FIREWALL_SETTINGS_PATH: "/settings/copilot/coding_agent",
        REPO_NAV_SELECTOR: "nav.js-repo-nav ul.UnderlineNav-body",
        CCA_TAB_ID: "cca-firewall-tab",
        GITHUB_USERNAME_KEY: "githubUsername"
    };

    // 初始化
    initialize();

    /**
     * 初始化流程
     */
    async function initialize() {
        try {
            // 從 localStorage 檢查是否啟用詳細記錄（若存在 'cca_verbose_log' key，則啟用）
            updateVerboseLoggingFromLocalStorage();

            // 檢查是否應該在此頁面運作
            if (!await shouldRunOnThisPage()) {
                verboseLog("不在設定的使用者儲存庫頁面，跳過初始化");
                return;
            }

            verboseLog("初始化流程開始，準備新增 CCA 頁籤");

            addCCATab();

            // 監聽 SPA 頁面導航
            observePageNavigation();
        } catch (error) {
            console.error("[GitHub Firewall Switch] 初始化失敗:", error);
        }
    }

    /**
     * 監聽 SPA 頁面導航變化
     */
    function observePageNavigation() {
        // 監聽 URL 變化
        let lastUrl = location.href;

        const urlObserver = new MutationObserver(() => {
            const currentUrl = location.href;
            if (currentUrl !== lastUrl) {
                lastUrl = currentUrl;
                verboseLog("偵測到 URL 變化,重新檢查並新增 CCA 頁籤", { url: currentUrl });

                // 延遲執行以等待 DOM 更新
                setTimeout(async () => {
                    if (await shouldRunOnThisPage()) {
                        addCCATab();
                    }
                }, 100);
            }
        });

        // 監聽整個文件的變化
        urlObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        verboseLog("已啟動 SPA 頁面導航監聽");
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
     * 從 localStorage 讀取 cca_verbose_log key，若存在則啟用詳細記錄（presence 即啟用）
     */
    function updateVerboseLoggingFromLocalStorage() {
        try {
            if (typeof localStorage !== 'undefined' && localStorage.getItem('cca_verbose_log') !== null) {
                CONFIG.VERBOSE_LOGGING = true;
                verboseLog("從 localStorage 發現 cca_verbose_log，已啟用詳細記錄");
            }
        } catch (error) {
            console.error("[GitHub Firewall Switch] 讀取 localStorage 時發生錯誤:", error);
        }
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
     * 新增 CCA 頁籤到儲存庫導覽列
     */
    function addCCATab() {
        verboseLog("嘗試尋找儲存庫導覽列，插入 CCA 頁籤");

        const navUl = document.querySelector(CONFIG.REPO_NAV_SELECTOR);

        if (!navUl) {
            verboseLog("找不到儲存庫導覽列，取消建立 CCA 頁籤");
            return;
        }

        if (navUl.querySelector(`#${CONFIG.CCA_TAB_ID}`)) {
            verboseLog("CCA 頁籤已存在，略過建立流程");
            return;
        }

        const repoSlug = getRepoSlug();
        const firewallSettingsUrl = repoSlug
            ? buildRepoUrl(repoSlug, CONFIG.FIREWALL_SETTINGS_PATH)
            : `${CONFIG.GITHUB_ORIGIN}${CONFIG.FIREWALL_SETTINGS_PATH}`;

        const tabMarkup = createCCATabMarkup(firewallSettingsUrl);
        navUl.insertAdjacentHTML("beforeend", tabMarkup);

        verboseLog("CCA 頁籤已成功插入", { url: firewallSettingsUrl });
    }

    /**
     * 建立 CCA 頁籤的 HTML 標記
     * @param {string} url - 連結目標 URL
     * @returns {string} HTML 標記
     */
    function createCCATabMarkup(url) {
        return `
<li data-view-component="true" class="d-inline-flex">
  <a id="${CONFIG.CCA_TAB_ID}" href="${url}" data-tab-item="cca-tab" data-analytics-event='{"category":"Underline navbar","action":"Click tab","label":"CCA","target":"UNDERLINE_NAV.TAB"}' data-view-component="true" class="UnderlineNav-item no-wrap js-responsive-underlinenav-item js-selected-navigation-item">
    <svg aria-hidden="true" height="16" width="16" viewBox="0 0 512 416" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" stroke-linejoin="round" stroke-miterlimit="2" data-view-component="true" class="octicon UnderlineNav-octicon d-none d-sm-inline">
      <path d="M181.33 266.143c0-11.497 9.32-20.818 20.818-20.818 11.498 0 20.819 9.321 20.819 20.818v38.373c0 11.497-9.321 20.818-20.819 20.818-11.497 0-20.818-9.32-20.818-20.818v-38.373zM308.807 245.325c-11.477 0-20.798 9.321-20.798 20.818v38.373c0 11.497 9.32 20.818 20.798 20.818 11.497 0 20.818-9.32 20.818-20.818v-38.373c0-11.497-9.32-20.818-20.818-20.818z" fill-rule="nonzero"/>
      <path d="M512.002 246.393v57.384c-.02 7.411-3.696 14.638-9.67 19.011C431.767 374.444 344.695 416 256 416c-98.138 0-196.379-56.542-246.33-93.21-5.975-4.374-9.65-11.6-9.671-19.012v-57.384a35.347 35.347 0 016.857-20.922l15.583-21.085c8.336-11.312 20.757-14.31 33.98-14.31 4.988-56.953 16.794-97.604 45.024-127.354C155.194 5.77 226.56 0 256 0c29.441 0 100.807 5.77 154.557 62.722 28.19 29.75 40.036 70.401 45.025 127.354 13.263 0 25.602 2.936 33.958 14.31l15.583 21.127c4.476 6.077 6.878 13.345 6.878 20.88zm-97.666-26.075c-.677-13.058-11.292-18.19-22.338-21.824-11.64 7.309-25.848 10.183-39.46 10.183-14.454 0-41.432-3.47-63.872-25.869-5.667-5.625-9.527-14.454-12.155-24.247a212.902 212.902 0 00-20.469-1.088c-6.098 0-13.099.349-20.551 1.088-2.628 9.793-6.509 18.622-12.155 24.247-22.4 22.4-49.418 25.87-63.872 25.87-13.612 0-27.86-2.855-39.501-10.184-11.005 3.613-21.558 8.828-22.277 21.824-1.17 24.555-1.272 49.11-1.375 73.645-.041 12.318-.082 24.658-.288 36.976.062 7.166 4.374 13.818 10.882 16.774 52.97 24.124 103.045 36.278 149.137 36.278 46.01 0 96.085-12.154 149.014-36.278 6.508-2.956 10.84-9.608 10.881-16.774.637-36.832.124-73.809-1.642-110.62h.041zM107.521 168.97c8.643 8.623 24.966 14.392 42.56 14.392 13.448 0 39.03-2.874 60.156-24.329 9.28-8.951 15.05-31.35 14.413-54.079-.657-18.231-5.769-33.28-13.448-39.665-8.315-7.371-27.203-10.574-48.33-8.644-22.399 2.238-41.267 9.588-50.875 19.833-20.798 22.728-16.323 80.317-4.476 92.492zm130.556-56.008c.637 3.51.965 7.35 1.273 11.517 0 2.875 0 5.77-.308 8.952 6.406-.636 11.847-.636 16.959-.636s10.553 0 16.959.636c-.329-3.182-.329-6.077-.329-8.952.329-4.167.657-8.007 1.294-11.517-6.735-.637-12.812-.965-17.924-.965s-11.21.328-17.924.965zm49.275-8.008c-.637 22.728 5.133 45.128 14.413 54.08 21.105 21.454 46.708 24.328 60.155 24.328 17.596 0 33.918-5.769 42.561-14.392 11.847-12.175 16.322-69.764-4.476-92.492-9.608-10.245-28.476-17.595-50.875-19.833-21.127-1.93-40.015 1.273-48.33 8.644-7.679 6.385-12.791 21.434-13.448 39.665z"/>
    </svg>
    <span data-content="CCA">CCA</span>
  </a>
</li>`;
    }

})();
