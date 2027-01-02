# AirSend Mail

The AirSend web client: mail, calendar, contacts, files, Workspace chat and meetings.

## Desktop app

AirSend Desktop 2.13.1 for 64-bit Windows 10 or 11:

- **[Installer (setup.exe)](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.13.1/airsend-mail-windows-x64-setup.exe)**
- [Zip](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.13.1/airsend-mail-windows-x64.zip), which runs without installing: extract the whole folder and open `airsend-mail.exe`
- [Release notes](https://github.com/enjoys-in/airsend-mail-client/releases/tag/desktop-v2.13.1)

It isn't code-signed yet, so if Windows shows "Windows protected your PC", choose **More info**, then **Run anyway**.

### Linux

AirSend Desktop 2.13.1 for 64-bit (x86_64) Linux: Ubuntu 22.04 or later, Debian 12 or later, Linux Mint 21 or later, Fedora and other distributions from 2022 on.

- **[AppImage](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.13.1/airsend-mail-linux-x64.AppImage)**, which runs on any of them without installing: `chmod +x airsend-mail-linux-x64.AppImage`, then open it. It tells you when a new version is out and can update itself.
- [Debian package (.deb)](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.13.1/airsend-mail-linux-x64.deb) for Ubuntu, Debian and Mint: `sudo apt install ./airsend-mail-linux-x64.deb`. To update, install the newer one the same way.

## Android app

AirSend Mail 2.13.1 for Android 8 or later, on 64-bit (arm64) phones:

- **[APK](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.13.1/airsend-mail-android-arm64.apk)**: download it on the phone and open it

It isn't on Google Play yet, so Android asks you to allow your browser to install apps the first time. To update, install the newer APK over the old one; your accounts and mail are kept.

## Releases

Releases are tagged `desktop-v<version>`, and the Windows and Linux apps tell you when a new one is out. Both apps are a modified version of [Flectar Mail](https://github.com/flectar/mail), licensed under AGPL-3.0; open an issue here to get its source code.

## IMAP web client

A separate browser client for any IMAP mailbox, with mail and calendar in an Outlook-style layout. There is nothing to install:

- **[Try it: imap-web-bice.vercel.app](https://imap-web-bice.vercel.app/)**
- [Source code](https://github.com/enjoys-in/imap-web)

Choose **Get Started** and enter your email address: it looks up your IMAP and SMTP servers, and you can fill them in yourself if it can't find them. This is a test deployment, so the first sign-in can take up to a minute while its server wakes up.

## Run the AirSend web client

You need [Bun](https://bun.sh/).

```bash
bun install
cp .env.example .env
bun run dev
```

Set the service URLs and keys in `.env`; the comments in `.env.example` explain them. If you already have a `.env`, skip the copy, which would overwrite it. The app runs on [http://localhost:9500](http://localhost:9500).

For production, run `bun run build`, then `bun run start`, or build the image from the `Dockerfile`, which listens on port 3000.
