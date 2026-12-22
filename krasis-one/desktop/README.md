# Krasis One desktop (Mac and Windows)

A small, locked-down Electron window onto the hosted app (https://krasis-one-agent.vercel.app).
Nothing is stored in the app itself; sign-in, data and updates come from the server, so the app
never needs updating when the web app changes.

- Download: the repository's **Releases** page (latest "Krasis One desktop"): the `.dmg` (Mac, Apple
  silicon and Intel) and the `Setup.exe` (Windows).
- New release: push a tag `desktop-v<version>` (e.g. `git tag desktop-v1.0.1 && git push origin desktop-v1.0.1`);
  the **Desktop apps** workflow builds both and publishes the release. Or: Actions → **Desktop apps** →
  Run workflow, with a version filled in.
- Local: `cd desktop && npm install && npm start` (set `K1_URL` to point at another server).

Mac: with the Apple secrets set (see **SIGNING.md**), the app is signed with the Developer ID and
notarised, so it opens with no warning. Without them it is ad-hoc signed (a fully unsigned app shows
"is damaged" on Apple-chip Macs) and macOS blocks the first open (System Settings → Privacy &
Security → Open Anyway).
Windows: unsigned for now, so SmartScreen warns once (More info → Run anyway). Removing that needs a
Windows code-signing certificate (roughly US$200–400/year, or Azure Trusted Signing at about
US$10/month).
