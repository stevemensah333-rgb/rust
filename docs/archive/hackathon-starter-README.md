> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# Your team's cKit Hackathon repository

This is your team's private workspace for the AMPP cKit Hackathon. Only your team and the AMPP judges can see it. Everything you build goes here, and whatever is on the `main` branch at the deadline is your submission.

## Get started

You don't need to install anything. Each teammate works in their own GitHub Codespace, a full coding environment that runs in your browser.

1. At the top of this repository's page, select **Code**, then the **Codespaces** tab, then **Create codespace on main**.
2. The first time, setup takes a minute or two. This README opens when it's ready.
3. In the terminal at the bottom of the screen, run:

   ```
   npm run dev
   ```

   A preview of the app opens next to your code and updates every time you save.

Node.js 24, npm and this project's packages are already installed.

## What's in here

| Path | What it's for |
| --- | --- |
| `index.html` | The page your app starts from |
| `src/` | Your JavaScript and CSS |
| `public/` | Files copied into the app as they are, like images. Replace the icons in `public/icons/` with your own. |
| `vite.config.js` | Build settings, including offline support and your app's name |
| `docs/` | Your written deliverables (see [Submitting](#submitting)) |

## Language and libraries

Your app must be written in JavaScript. TypeScript is also fine, since it compiles to JavaScript.

You can use any library or framework from npm. Install it with `npm install <package-name>`, then commit the updated `package.json` and `package-lock.json` so your teammates and the judges get it too. This starter uses [Vite](https://vite.dev) to run the preview and build the finished app, and most frameworks have a guide for setting up with Vite.

## Working offline

Your app has to work without an internet connection, and this starter already does. When the app is built, a service worker saves its files in the browser, so it keeps working after the connection drops.

Offline support only runs in the built app, not in `npm run dev`. To test it:

1. Run `npm run build`, then `npm run preview`. The built app opens in a new browser tab.
2. Load the page while you're online. The starter page shows "Ready to work offline."
3. Open your browser's developer tools, go to the **Network** tab, and change **No throttling** to **Offline**.
4. Reload the page. It should still load.

Your code, styles, images, fonts and data files are all saved for offline use automatically. Files larger than 2 MB aren't saved, so keep images and other files small. That also helps schools with slow connections.

## The build rules

Judges build every submission the same way, from a fresh copy of your repository:

```
npm ci
npm run build
```

Both commands must finish without errors.

- **If your app has no server** (the starter doesn't, and most apps won't need one), the finished app must end up in `dist/`, with an `index.html`. Don't add a `start` script to `package.json`.
- **If your app has a server**, add a `start` script to `package.json` that runs it, and have the server listen on the port in `process.env.PORT`. The app still has to work offline.

The starter already follows these rules. If you change how the project builds, run both commands yourself before the deadline to check.

## Working as a team

Each teammate opens their own codespace, and you share work through Git:

- Before you start working, get your teammates' latest changes with `git pull`.
- To share your work, run `git add .`, then `git commit -m "what you changed"`, then `git push`.

Push often. Work that's only in your codespace isn't part of your submission. Splitting work by file or feature keeps teammates from editing the same lines at the same time.

## Your Codespaces hours

Codespaces is free up to a monthly allowance on your personal GitHub account: about 60 hours a month on the standard 2-core machine. Students verified through GitHub Education get more. The allowance resets on January 1, partway through the build.

- Stick with the 2-core machine. Bigger machines use up the allowance faster.
- Your codespace stops on its own after 30 minutes without activity, but it's best to stop it yourself when you're done. Go to [github.com/codespaces](https://github.com/codespaces), select **⋯** next to your codespace, and choose **Stop codespace**.
- If you reach the limit, your codespaces stop working until the allowance resets. If you haven't added a payment method to your GitHub account, you can't be charged.

## Submitting

Your submission is everything on the `main` branch at **January 4, 2027, 11:59 PM UTC** (5:59 PM in Houston). At the deadline your repository becomes read-only, and the judges review that final version.

It must include:

- Your app's code, building as described in [The build rules](#the-build-rules).
- Your written deliverables and your demo video link in `docs/`. See [`docs/README.md`](../README.md) for what goes where.

Finalist teams are notified privately in February 2027.

## Questions

Email [info@talentforce.org](mailto:info@talentforce.org). That includes science questions during the build, which AMPP's subject matter experts answer.
