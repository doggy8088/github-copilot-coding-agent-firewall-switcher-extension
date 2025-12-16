# Changelog

- 0.2.0 (2025/12/17)

  - Refactor firewall toggle button to CCA tab link on repository navigation bar
    - Replace firewall toggle button with a new "CCA" tab on repository navigation that links directly to firewall settings page
    - Remove toggle button functionality and all related API calls
    - Properly insert CCA tab during SPA navigation
    - Change content script `run_at` from `document_idle` to `document_end` to ensure full navigation bar rendering
  - Add localStorage-based verbose logging control (cca_verbose_log key)

- 0.1.0 (2025/11/10)

  - Initial release
