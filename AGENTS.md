# Repository notes

- Plain HTML/CSS/JS with no build step or dependencies. Scripts are classic (not ES modules) so that
  `index.html` works from `file://`; each attaches to `globalThis.Game`.
- A new script must be added to both `index.html` and `tests/load.js`.
- `js/core` and `js/data` stay DOM-free so they can be tested in Node. Run tests with `node --test`.
- Intents must match what executes. An enemy that applies Exposed must be listed last in its encounter.
- All names, text and art must be original; nothing from existing games. No monetization or gacha.
