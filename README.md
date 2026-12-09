# WeWrapped — Your 2026 WeChat Annual Report

[简体中文](./README.zh-CN.md) | English

![Your 2026 WeChat Wrapped Is Here](./docs/cover-en.jpg)

**Spotify Wrapped & NetEase Cloud Music have annual reports — why doesn't WeChat, the app you talk in every single day?**

**WeWrapped** turns your year of WeChat conversations into a gorgeous, music-backed interactive story deck in **10 seconds** — right on your own PC, with **zero cloud uploads** and **zero raw chat text ever leaving your machine**. View it on your phone via QR code, or export a single **560 KB offline HTML** to send directly to your partner, best friend, or group chat so **anyone without a PC can swipe through and claim their cards on mobile!**

> **Try the Interactive Online Demo (No Download Needed):** https://sereneoned.github.io/WeWrapped/

![Three Modes Showcase](./docs/three-modes.jpg)

---

## One App, Three Irresistible Ways to Play

### 1. Personal 2026 Wrapped (Your Year in Messages)
- Total messages & total characters typed (converted into how many college theses or copies of *The Three-Body Problem* you wrote!)
- **Month-by-Month Champions (Jan–Dec)**: Who did you talk to most each month — both 1-on-1 and in groups?
- **Top Besties & Hidden Lurker Groups**: Plus your **24-hour night-owl clock**, top catchphrases & stickers, Moments like/comment MVPs, and your **2026 Social Persona Card**.

### 2. Duo Wrapped — *"Us in 2026"* (Send to Your Partner or Best Friend)
- Pick any friend to generate a dedicated two-person storybook: days spent chatting, longest unbroken streak, monthly warmth curve, who initiates more, median reply speed, late-night companionship, and shared catchphrases.
- **Export as a single 560 KB offline HTML and drop it straight into WeChat** — even if they don't own a computer, they can open it right on their phone with built-in music and animations!

### 3. Group Wrapped — *"Hall of Fame"* (1 PC Generates Fun for the Whole Group)
- Crown your **Top Chatter**, **Midnight Night-Owl**, **Sticker Boss**, **Voice-Note DJ**, and **Essay Writer**.
- **Interactive "Tap Your Name to Claim Your Card" Page**: One person runs it on PC, sends the single offline HTML into the group chat, and dozens of friends on phones tap their own names to claim and share their personalized 9:16 award posters!

---

## Built for Real-Life Sharing & Total Peace of Mind

- **Built-in Ambient Soundtrack & Particle Celebration**: Flip between **Obsidian Starlight** and **Warm Paper Almanac** themes with smooth 3D page turns and celebration confetti — even completely offline!
- **One-Click Privacy Blur & 9:16 Poster Export**: Tap the eye icon to instantly mask nicknames before saving crisp 9:16 PNG cards for Moments / Instagram / social feeds.
- **100% Local & Read-Only**: Runs strictly on your own computer. Never modifies WeChat, never uploads a single message to any server, and exported HTML files contain **only aggregated stats and rankings — zero raw chat quotes**.

---

## Quick Start (Windows — Zero Coding Required)

1. Download or clone this repository (prebuilt web bundle included — **no Node.js required**):
   ```powershell
   git clone https://github.com/Sereneoned/WeWrapped.git
   ```
   *(Gitee mirror: `git clone https://gitee.com/Sereneoned/WeWrapped.git`)*
2. **Double-click `一键启动微信年度报告.cmd`**:
   - Automatically prepares lightweight Python packages, reads your local WeChat 4.x history read-only, and opens your 2026 Wrapped in the browser.
   - Click **"手机扫码看" (Scan on Phone)** in the top-right corner to swipe through on your phone over Wi-Fi!
3. **Double-click `一键导出离线HTML.cmd`**:
   - Instantly exports a self-contained ~560 KB offline HTML (with built-in music, animations & anonymized stats) and highlights it in Explorer so you can drag it right into WeChat!

<details>
<summary>CLI Commands (Optional for Power Users / Batch Duo & Group Export)</summary>

```bash
pip install -r packages/extractor/requirements.txt
python packages/extractor/run.py serve --year 2026 --port 8787
python packages/extractor/run.py extract --year 2026 --html
python packages/extractor/run.py duo "FriendName" --year 2026 --html
python packages/extractor/run.py group "GroupName" --year 2026 --html
```

</details>

## License

MIT — see [LICENSE](./LICENSE).
