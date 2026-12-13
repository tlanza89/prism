# Kitchen calendar project: review brief

Updated Sunday, December 13, 2026, about 1:40 PM Eastern. Written by Claude for Tony to have other AI agents check.

## What to review

Please check the plan and the facts below, and say:

1. Is starting from Prism a sound way to meet the requirements, or is there a better option?
2. Which claims under "Claims to verify" are wrong or outdated? Cite sources.
3. What risks or missing requirements do you see for a screen that stays on all day in a family kitchen?
4. Is there a better way to sync a shared iOS Reminders list?

## Goal

Vibe code an always-on kitchen calendar screen that replicates the concept of the Skylight Calendar (https://myskylight.com/calendar).

## About Tony and the setup

- Uses a Mac, iPhone, VS Code and GitHub. New to Docker as of December 12.
- Comfortable with T-SQL, Python, PySpark and Spark SQL. Prism is written in TypeScript.

## Requirements (from Tony)

| Requirement | Status |
|---|---|
| Tap an event to see its location and open it in the default iOS map app, falling back to Apple Maps | Done. Asks Apple or Google once per device, since the default cannot be read. Tony confirmed it works. |
| Tap the weather to see the next 24 hours | Done. Tony confirmed it works. |
| Add events from the kitchen screen | In Prism already; a test event was added. Reaching Google is not set up yet. |
| Sync with a shared iOS Reminders grocery list, ideally both ways | Not started. Personal reminder lists must stay private. |
| Blast something important to everyone (no full messaging system) | Not started |
| Notifications for reminders, synced with iOS Reminders, potentially both ways | Not started |
| Keep using Siri, for example "remind me at 4pm to ..." | Works on the iPhone today with no changes |

Ideas Claude suggested that Tony has not asked for: chores, dinner plan, night dimming, photo screensaver.

## Agreed order

1. Maps link and 24-hour weather (done)
2. Google Calendar (next; suggestion is to start with a separate test calendar)
3. Blasts
4. Decide on Reminders sync

## Repository

- Original: https://github.com/sandydargoport/prism (open-source family dashboard; PolyForm Noncommercial 1.0.0, free for personal use)
- Tony's fork (public): https://github.com/tlanza89/prism
- Work branch: kitchen-calendar, based on master at commit 9ea3cb9154eeffb09f3ff6b9a786a3d2d5fb2e60
- Feature commit: 185f481, "Add map links and 24-hour weather", 11 files
- Local folder: ~/Repos/prism. An old copy is at ~/Repos/prism-old and a failed first attempt at ~/prism-demo.
- Stack: TypeScript, Next.js, PostgreSQL, Redis, Docker

## Working commands (run in ~/Repos/prism)

- Rebuild after a code change: docker compose up -d --build app
- Start: docker compose up -d app
- Stop: docker compose down
- Open: http://localhost:3000 (demo PIN 1234)
- Save to GitHub: commit and Sync Changes in VS Code

Demo data is turned on. Secrets are in .env, which git ignores. Events live in Docker's database, not on GitHub, so GitHub is not a backup of them.

## Testing

- Claude ran type and code checks and tests in the related areas before delivering the changes. One test in the full suite (safeFetchPinned) failed both with and without them.
- The weather card fix was tested on the component only, then confirmed working by Tony.
- Not yet confirmed: the iPhone test, and whether the household finds the screen clunky.

## Still to decide or do

- What screen and computer will run it in the kitchen. A Raspberry Pi with a touchscreen was suggested.
- Where it will run all the time, and whether it is needed away from home. It currently runs on the Mac.
- Reminders: a Python sync script on an always-on Mac, or moving the grocery list to Microsoft To Do. Tony values Reminders for Siri.
- Backups. The backup service was stopped during troubleshooting; "docker compose down" followed by "up -d app" leaves it off.

## Claims to verify

1. A web page cannot detect the iPhone's default map app, and the default navigation app setting is not offered to US users.
2. Outside apps can sync current iOS Reminders lists only through Apple's frameworks on an Apple device, or in limited ways through Shortcuts. A Raspberry Pi cannot do it.
3. Prism syncs Google Calendar both ways with Google sign-in, while iCal links are read-only. Not tested.
4. Prism syncs shopping lists both ways with Microsoft To Do. Not tested.
5. A Google sign-in app left in "Testing" status requires signing in again every 7 days.
6. Prism's event reminder setting does not reach Google Calendar. Based on a code search only.
