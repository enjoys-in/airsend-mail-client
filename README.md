# AirSend Mail

The AirSend web client: mail, calendar, contacts, files, Workspace chat and meetings.

## Desktop app

AirSend Desktop 2.12.1 for 64-bit Windows 10 or 11:

- **[Installer (setup.exe)](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.12.1/airsend-mail-windows-x64-setup.exe)**
- [Zip](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.12.1/airsend-mail-windows-x64.zip), which runs without installing: extract the whole folder and open `airsend-mail.exe`
- [Release notes](https://github.com/enjoys-in/airsend-mail-client/releases/tag/desktop-v2.12.1)

It isn't code-signed yet, so if Windows shows "Windows protected your PC", choose **More info**, then **Run anyway**.

## Android app

AirSend Mail 2.12.1 for Android 8 or later, on 64-bit (arm64) phones:

- **[APK](https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.12.1/airsend-mail-android-arm64.apk)**: download it on the phone and open it

It isn't on Google Play yet, so Android asks you to allow your browser to install apps the first time. To update, install the newer APK over the old one; your accounts and mail are kept.

## Releases

Releases are tagged `desktop-v<version>`, and the Windows app tells you when a new one is out. Both apps are a modified version of [Flectar Mail](https://github.com/flectar/mail), licensed under AGPL-3.0; open an issue here to get its source code.

## Web client

This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
