# A message to invite playtesters (draft)

A draft for you to send to a few friends yourself, by email or a chat message. Change anything you like; the parts in [square brackets] are for you to fill in. Nothing here is sent by any coding session.

**Before you send it:** your friends can only reach the public site, which shows the last public snapshot of the game. If you want them to play the newest build, ask a coding session first to "push a public snapshot of the dev branch to homewater" (see `docs/playtesting.md`).

---

**Subject: Would you play my salmon game for half an hour?**

Hi [name],

I've been making a small, free game in my spare time called **Homewater**. You play one sockeye salmon's whole life, from an egg in the gravel to swimming home years later to spawn, and then carry on as one of its young. I'd love to know how it plays for someone who has never seen it.

**The game:** https://ajacobscoldcall-boop.github.io/homewater/

It runs in the browser, nothing to install. It works best on a laptop or desktop in a recent Chrome, Edge, Firefox or Safari, with a keyboard and mouse. If the screen stays dark or it says it can't run, try another browser.

**What to try (about 20-30 minutes)**

1. **Before you start, switch on the play log.** On the title screen, click **Settings**, then the **Play log** tab, and click **On**. It only records how the game goes (how long each part took, how your fish died, a few settings). It stays in your browser and is never sent anywhere unless you send it.
2. Click **New lineage** and keep the difficulty on **Field guide**. It walks you through your first life step by step.
3. Play one whole life if you can, from the egg to spawning. If your fish dies, a brother or sister carries on, so keep going. Please don't look anything up; being confused is useful to me.

**If you have more time (all optional):**
- Start another lineage on **Wild**, the harder setting, with no step-by-step help.
- Try it on a phone (held sideways) or a tablet. It shows a stick and buttons on the screen.
- Turn on **Read captions aloud** (Settings, then the **Audio** tab), and the game will read its lines and directions to you.

**When you've finished**

Go back to **Settings**, then **Play log**, and click **Export play log**. A small file downloads (something like `homewater-playlog-2026-12-14-1930.json`; on a phone it goes to your Downloads or the Files app). Please send it back to me, with your first name or a nickname added to the file name.

And if you can, a few lines answering these three questions:

1. Where did you get stuck or confused?
2. Was anything too hard or too easy? Which part?
3. How long did your first life take, and did it feel too long anywhere?

Anything else that felt off, or that you liked, is welcome too. Say which computer or phone you played on.

Thank you so much!

[your name]

---

When the files come back, put them in one folder and ask a coding session to summarise them with `npm run playlog` (see "Reading the files" in `docs/playtesting.md`).
