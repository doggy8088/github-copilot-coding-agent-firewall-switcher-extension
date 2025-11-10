# 開發文件資料夾

此資料夾包含專案的開發相關文件，**不會**發布到 Chrome Web Store。

## 📁 資料夾用途

此資料夾用於存放：

- 程式碼審查報告
- 架構設計文件
- 開發筆記
- 技術規格文件
- 重構記錄
- 效能分析報告

## 🚫 發布排除

根據 `PUBLISH.md` 的打包規則，`docs/` 資料夾會被排除在發布套件之外。

只有以下內容會被包含在 Chrome Web Store 的發布套件中：

- `_locales/` - 多語系資料
- `content/` - 內容腳本
- `background/` - Service Worker
- `assets/` - 圖示與資源
- `options/` - 選項頁面
- `popup/` - 彈出視窗
- `manifest.json` - 擴充功能設定
- `README.md` - 說明文件
- `CHANGELOG.md` - 變更記錄

## 📄 現有文件

- `code-review-2025-11-10.md` - 2025年11月10日程式碼審查報告

## 📝 文件命名規範

建議使用以下命名格式：

- 程式碼審查：`code-review-YYYY-MM-DD.md`
- 架構設計：`architecture-YYYY-MM-DD.md`
- 效能分析：`performance-analysis-YYYY-MM-DD.md`
- 重構記錄：`refactoring-YYYY-MM-DD.md`
- 技術規格：`spec-feature-name.md`

## 🔒 安全性提醒

此資料夾可能包含敏感的開發資訊，請確保：

- 不要在文件中包含 API 金鑰、密碼等敏感資料
- 不要提交包含個人識別資訊的測試資料
- 審查報告中的截圖應移除敏感資訊

## 🤝 貢獻指南

新增開發文件時，請：

1. 使用清晰的文件標題
2. 包含日期或版本資訊
3. 使用 Markdown 格式
4. 保持文件結構一致
5. 適時更新此 README

---

**最後更新**: 2025年11月10日
