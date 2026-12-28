# VN 183-Day Tax & TRC Check (`vn-trc-183day`)

**Live App**: https://peterkuo.github.io/vn-trc-183day/ · **Public Directory**: https://peterkuo.github.io/webApps/

A 100% client-side, offline-capable calculator for foreign residents and workers in Vietnam (`VN` region only). Tracks physical stay days against Vietnam's **183-day tax residency rule**, compares **Tax Resident progressive PIT (5–35%)** vs **Non-Resident flat 20%**, and monitors **Work Permit & TRC expiry countdowns**.

> **Disclaimer**: For local estimation reference only — not official tax, immigration, or legal advice. Models Vietnam Law No. 109/2025/QH15 & Resolution No. 110/2025/UBTVQH15 (2026 5-bracket PIT & 15.5M personal deduction), classic 2025 7-bracket baseline (11M deduction), [Decree 253/2026, Article 4](https://chinhsachonline.chinhphu.vn/luong-nuoc-ngoai-chuyen-ve-tai-khoan-viet-nam-co-phai-nop-thue-92780.htm) day counting, and Decree 219/2025/ND-CP (45–10 day Work Permit renewal window).

## Features

- **183-Day Residency Counter**: Add multiple entry/exit stays (automatically deduplicates overlapping intervals), switch between **Calendar Year** and **Rolling 12 Months**, and use inclusive days (same-day entry and departure count once) or the optional legacy comparison in Help (`?`). The rolling window is a planning aid. For the statutory 12-month test, align the period to first arrival. Check residence and treaty exceptions separately.
- **Resident (5–35%) vs Non-Resident (Flat 20%) PIT Comparison**: Enter monthly gross VND and dependents to compare monthly tax, effective tax rate, and take-home pay, plus an inline SVG curve showing the 20% break-even point. Toggle between **2026 Law 109/2025** and **2025 Classic** inside Help (`?`).
- **Work Permit & TRC Countdown**: Tracks remaining days until Work Permit and TRC expiry, with exact Decree 219/2025 renewal window dates (45–10 days before Work Permit expiry).
- **100% Local & Offline**: All dates, stays, and inputs stay in browser `localStorage` on your device. Zero tracking of inputs, zero runtime CDN dependencies.
- **Languages**: Supports Vietnamese (`vi`) and English (`en`) UI per `(A)`-class region-specific rules (`VN`).

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/vn-trc-183day/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone single-file copy (`offline.html`) that works offline without a server.

For iPhone and iPad, use Safari's Share menu and **Add to Home Screen**. For Android phones and tablets, open Chrome's menu and choose **Install** or **Add to Home screen**.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they'll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
