# Building a Native App with an AI Coding Partner: What I Learned

**Project:** Pinned, a personal map journal. You save places you've been or want to go, rate them, and write a short reflection for each. Built with Expo (SDK 57) and React Native, running on Android, with a Figma file as the design source of truth.
**How:** I built it with Claude Code as my pair programmer. I set the direction, made the product and design calls, and checked the results on a device. Claude did most of the implementation, the debugging, and the research.

These notes cover what I learned about working with an AI coding tool, beyond the app itself.

---

## 1. "It compiles" is not "it works"

This was the biggest lesson, and it kept coming back.

- **The map crashed on web even though the code checked for web.** `PlaceMap` had a `Platform.OS === 'web'` guard, but `expo-maps` throws as soon as it's *imported* on web, before any `if` statement runs. The type-checker and linter were both clean. The real fix was splitting the component into separate `.tsx` and `.web.tsx` files so the web bundle never includes the native module. The bug went unnoticed because nothing rendered the component yet, so "no errors" really meant "nothing ran."
- **A passing check that was actually a bug.** After renaming the tab routes, we confirmed that `/` returned a 404 and logged it as a pass. On the first real native launch, the app opens at `/` every time, so users landed on an "Unmatched route" screen. The test had confirmed the behavior without asking whether that behavior was right.
- **Most of the real bugs appeared on the emulator.** These included a search that crashed the native map, an invisible status bar, buttons hidden behind the floating nav bar, and an off-center glyph in every map pin. Web previews and server-rendered HTML missed all of them.

**What I changed:** I stopped accepting "build succeeded" as done. Now I ask what was actually seen: a screenshot, a log line, a measured element. I also ask Claude to say clearly what it *couldn't* verify. Those caveats in the TODO file turned out to be accurate warnings.

## 2. Make the AI verify against evidence, not memory

- **Docs for the exact version.** Expo changes quickly, so the project's `AGENTS.md` tells Claude to read the SDK 57 docs before writing code. Several patterns, like routing modals alongside a custom tab bar, changed between versions.
- **Read the source when the docs aren't enough.** To find out why `expo-maps` crashed on web, Claude read `expo-modules-core`'s source rather than guessing. For the `npm audit` findings, it tested each "fixed" package version on its own. Two of them (`image-size`, `decode-uri-component`) would have broken the build because their export shape changed. npm said "upgrade." The evidence said "don't."
- **Measure, don't eyeball.** For overlapping UI, Claude used `uiautomator dump` to compare exact element bounds. For the Park icon looking smaller than the others, it rasterized all four category icons and compared their filled-pixel bounds. That showed padding baked into the SVG's `viewBox`, a cause I would never have spotted by eye.

## 3. A design file is a spec sheet, not a pixel-perfect blueprint

- Figma's design-system page draws components at reduced size, so the literal text sizes (6px, 8px) were unreadable on a phone. We hit this three times before treating it as a rule: **scale spec-sheet sizes up to real-device legibility.**
- Some designs only show the end state. The info card shows a photo, but nothing designs *how* a user adds one (camera or library? cropping? how many?). I learned to separate **"designed but not built"** from **"implied but never designed,"** and I started a "Design gaps" list so those items reach design instead of being improvised quietly.
- A design that always shows full data has no empty states. I added a few ("No places saved yet", "No places match your search") because the mockups never covered them.
- The close button was designed to float over a photo. Without a photo, it collided with the header. **Design assumptions have dependencies**, so I check what happens when a dependency is missing.

## 4. Environment problems look like code problems

- **OneDrive broke the Android build.** Gradle failed with `AccessDeniedException` because OneDrive's on-demand file placeholders conflict with Gradle's rapid file writes. Nothing was wrong with the code. Moving the project to `C:\Dev` fixed it.
- **8GB of RAM is tight** for running an emulator, Gradle, and an IDE at the same time. Frames took 10 seconds to render. That was resource starvation, not an app bug. Recognizing this kept us from chasing performance problems that didn't exist.
- **A routine `npm audit fix` left `node_modules` broken** on Windows (a dangling symlink crashed Metro). A clean reinstall fixed it. Lesson: re-run the app after dependency changes, not just the audit.

## 5. Security habits that cost little

- I moved the Google Maps API key out of `app.json` and into an environment variable loaded by `app.config.js`, with the real key kept only in a gitignored `.env.local`.
- I scanned the full git history to confirm the key had never been committed.
- I triaged audit warnings instead of force-fixing them. Each one was traced to dev-only tooling that doesn't ship in the app, and each risk I accepted is written down with a reason and a "re-check on next SDK bump" note.

## 6. How I worked with Claude effectively

- **Keep a running log in the repo** ([TODO.md](TODO.md)). Every phase records what was built, what was verified and how, and what wasn't. It's project memory for both me and the AI across sessions. It's also how a wrong conclusion recorded early (the `/` 404) got caught and corrected later.
- **Product decisions are mine.** Claude flagged scope questions (for example, "these List pills imply a whole custom-lists feature") instead of building them. I decided what was in scope: no accounts, no custom lists yet, and which handwriting font replaces an unavailable Figma font.
- **Ask for root causes, not patches.** Several fixes came from asking "why" one more time. The map search crash wasn't really about search: the camera position was being derived from filtered data. Fixing the cause also removed a jumpy camera.
- **Let it find issues I didn't ask about.** A stale-closure race condition in the data store was caught by code inspection before it ever caused a bug. So were fonts that were referenced everywhere but never actually loaded.
- **Know its limits.** Some things the AI can't confirm, like how a tap actually feels or whether a layout matches the design. Device testing and visual judgment stayed with me.

## 7. A day of actually using the app

On one day I mostly *used* Pinned, adding real places from Portland and New York, and reported whatever felt wrong. Almost every bug that day came from real use, not from a test.

- **"I saved it, but it's not there."** I added a Brooklyn cafe and it seemed to vanish. It had saved fine. The search had picked the Brooklyn branch, and the map was still looking at Portland. Worse, the map centred itself on the *average* of all my places, which with Portland plus Brooklyn is somewhere in Kansas. That logic had worked perfectly with two places in one city. **Lesson: code built on "the data looks like today's data" breaks as soon as real data spreads out.**
- **Data problem or code problem?** Search couldn't find a HEYTEA I knew existed. Before changing any code, Claude asked the search service directly. The free OpenStreetMap data simply didn't have that branch, so the app wasn't at fault. That made it a *product* decision: switch to Google's place search, which has better coverage but is a paid service. Rather than estimating the cost, we set a **ceiling**: only free-tier fields, a daily quota under the free allowance, and an automatic fall back to OpenStreetMap when the cap is hit. "It should be free" became something the setup guarantees.
- **Test data can mislead.** To test photo upload, Claude picked the only image on the emulator, which was a screenshot of the app. Later I saw a place card that seemed to have the search screen inside it and reported it as a bug. It was the photo. **Clean up test data, and make test data look obviously fake.**
- **That same photo exposed a real design flaw.** Figma floats a white ✕ and "Back" link over the photo. On a light photo they disappear. The design had only been tried with a dark example photo. A soft dark backdrop behind them fixed it. **Test designs with the content you didn't pick.**

## 8. When the tools themselves are the problem

- **A bug inside a library.** Interrupting a camera animation threw an error that our code couldn't catch. Claude read the map package's source and found it calls the native function but throws away the error. Patching someone else's package is fragile, so we hid *only that exact message*, left a comment explaining why, and added a reminder to check again on the next upgrade. A narrow, documented workaround is better than a broad silence.
- **"Works in my renderer" isn't "works on the device."** A new book icon looked perfect when rendered on my computer and broken on Android, which drew it with the page edges missing. Same file, different renderer. A screenshot from the real device was the only reliable check.
- **Which copy of the config is the app reading?** A new setting was definitely being served, yet the app couldn't see it. The development build was reading the config baked in when it was last *built*, not the live one. One rebuild fixed it. I now ask "where does this value actually come from at runtime?" before assuming the code is wrong.
- **Working around a blocked tool.** Halfway through, the Figma connection hit its free-plan request limit. Instead of guessing colours, Claude read them from the pixels of my screenshots (#934A78 for Bookstore), used clearly labelled stand-in icons, and noted exactly how to swap in the real ones later.
- **The emulator isn't a phone.** Mouse-wheel scrolling panned the map instead of zooming. That turned out to be the emulator turning the wheel into a finger drag. Sending real scroll events proved the app already handled zooming. Knowing that saved me from building something I didn't need.

## 9. Designing in the gaps, on purpose

A lot of what I built had no design behind it: the screens behind each filter row, the "+ Add a photo" empty state, the count bubbles when pins cluster, the "Showing N of M" banner. The rule I settled on: **build it in the design system's existing language** (same colours, type, dividers and corner radius), **say so in a code comment, and log it** in TODO.md as needing a designer's pass. Improvising is sometimes necessary. Improvising *quietly* is how a product drifts away from its design.

A smaller example of the same instinct: when I renamed the app to "Pinned", we changed only what people see (the home-screen name and in-app text) and left the internal Android package ID alone. Changing that would have installed it as a brand-new app with none of my saved places, and broken the API key that's locked to it. **Separate what a thing is called from what identifies it.**

## 10. Interaction details are mine to specify, and patterns carry over

- **The AI builds what's described, not what's implied.** Many of the interactions I take for granted as a designer weren't there until I asked for them. Tapping outside a pop-up should close it. The "+" button for adding a place shouldn't float on top of an open place card. Pins shouldn't jump between count bubbles as you zoom in. None of these were in a static Figma frame, so none of them got built by default. A static design shows what each screen looks like, not how things behave in between. **Lesson: write down the interaction rules (dismissal, layering, what stays put during a transition) as part of the spec, or expect to report them one at a time.**
- **An established pattern is a shortcut.** Once "Create new list" worked the way I wanted, with a dashed "+" pill that opens a floating sheet, a name field and one save button, adding "Create new tag" took one sentence: *do the same thing as custom lists, but with a name and a colour.* Claude turned the list sheet into a shared component and reused it, so both sheets open, look and dismiss the same way, and a future fix to one fixes both. **Lesson: get one instance of a pattern right, then name it when you ask for the next one.** It's the design-system idea applied to requests.

## 11. If I started over

1. Get a native build running on day one, before building features on web previews.
2. Keep the project out of cloud-synced folders from the start.
3. Agree on a "legibility floor" for scaling Figma spec sizes up front.
4. Write the design-gaps list in week one, not after building into the gaps.
5. Define "done" as "seen working on a device," with screenshots, from the beginning.
6. Use the app with realistic, spread-out data early: different cities, a dozen places. Several "works fine" features only broke at that scale.
7. Decide on paid services up front, with cost ceilings built in rather than estimates.
8. Write a short interaction checklist next to the designs: how sheets dismiss, what sits on top of what, what should stay put when the view changes.

---

*Stack: Expo SDK 57 · React Native 0.86 · expo-router · expo-maps (Google Maps on Android) · AsyncStorage · Google Places API (New) for place search, with OpenStreetMap Nominatim as fallback · expo-image-picker + expo-file-system for photos · Figma as design source. Built with Claude Code.*
