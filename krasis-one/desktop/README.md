# Krasis One desktop (Mac and Windows)

A small, locked-down Electron window onto the hosted app (https://krasis-one-agent.vercel.app).
Nothing is stored in the app itself; sign-in, data and updates come from the server, so the app
never needs updating when the web app changes.

- Builds: GitHub → Actions → **Desktop apps** → Run workflow. Download the `.dmg` (Mac, Apple
  silicon and Intel) and the `Setup.exe` (Windows) from the run's artifacts.
- Local: `cd desktop && npm install && npm start` (set `K1_URL` to point at another server).

Unsigned builds work but show a warning the first time: Mac (right-click → Open, or System
Settings → Privacy & Security → Open Anyway) and Windows SmartScreen (More info → Run anyway).
Removing the warnings needs an Apple Developer account (US$99/year, for signing and
notarisation) and a Windows code-signing certificate (roughly US$200–400/year, or Azure
Trusted Signing at about US$10/month).
