<p align="center">
  <img src="public/og.png" alt="globechan: a daily geography game on a 3D globe" width="720" />
</p>

<p align="center">
  <b>A little geography game on a soft, pastel 3D globe.</b><br />
  Five countries a day. Same puzzle for everyone. 🌍<br />
  Or race the clock in Name It and Find It. ⏱
</p>

<p align="center">
  <img src="https://img.shields.io/badge/daily-puzzle-3fbfae?style=flat-square" alt="daily puzzle" />
  <img src="https://img.shields.io/badge/made%20with-three.js-7f93ff?style=flat-square" alt="made with three.js" />
  <img src="https://img.shields.io/badge/built%20with-astro-ff9a3d?style=flat-square" alt="built with astro" />
  <img src="https://img.shields.io/badge/runs%20on-cloudflare-8fd3b6?style=flat-square" alt="runs on Cloudflare" />
</p>

---

## 🧭 How to play

### 📖 Learn

Learn every country's name and place at your own pace. Pick the world or a region, then name them, find them, or both.
New countries come with their flag and a hint to help them stick, and the ones you miss come back sooner. Collect
flags in your **Passport**: unlocked, stamped, then gold.

### 📅 Daily

| | Round | What you do |
|:-:|---|---|
| 🔍 | **1 – 3** | A country lights up. Type its name and press Enter. |
| 📍 | **4 – 5** | We name a country. Tap it on the globe. |

- 🎯 **Three tries** to name each country. Typing a name the game doesn't know never costs one.
- ✨ **Be quick:** fast answers earn up to +500 bonus points.
- 🏆 **Share** your score as 🟩🟨🟥 squares, with no spoilers, and keep your daily streak going.

### ⏱ Name It and Find It

Pick the world or a region and race the clock. In **Name It**, type countries in any order.
In **Find It**, tap each country on the globe as it comes up. Skip a tricky one and it comes back later.
Each game has its own leaderboard for each region. Sign in to save a score.

## 🌱 What makes it nice

- A soft pastel globe you can spin, zoom and tap. It's smooth on phones too.
- Tiny countries are easy to tap, even without zooming in.
- Soft sound effects, made in the browser.
- No trackers. Play without an account and your progress lives in your browser; sign in to keep it across devices, show your passport on your profile and put timed runs on the leaderboard.

## 🛠️ Run it locally

Needs Node 22.12+ and [Bun 1.5.0](https://bun.sh/docs/installation).

```sh
bun install
bun run db:migrate:local   # once: local database for the API
bun run dev:api            # the API (Cloudflare Worker) on :8787
bun run dev                # → http://localhost:4321, /api proxied to the Worker
bun run test
bun run build              # static site in dist/
```

Want to work on the code? Everything about how globechan works is in **[CLAUDE.md](CLAUDE.md)**, including the few things that must never change.

## 💌 Credits

- Country borders from [Natural Earth](https://www.naturalearthdata.com/) (public domain)
- Globe drawn with [three.js](https://threejs.org), site built with [Astro](https://astro.build)
- Fonts: [Fredoka](https://fonts.google.com/specimen/Fredoka) and [Nunito](https://fonts.google.com/specimen/Nunito)

<p align="center">
  <sub>Made with ♥ by <a href="https://github.com/d1rshan">d1rshan</a></sub>
</p>
