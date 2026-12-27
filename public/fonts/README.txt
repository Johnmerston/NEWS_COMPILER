Bundled Latin WOFF2 variable font subsets (SIL Open Font License 1.1), copied from the
@fontsource-variable packages so index.html can preload stable font URLs before the app CSS loads:

- Newsreader: newsreader-latin-wght-normal.woff2, newsreader-latin-wght-italic.woff2
- Space Grotesk: space-grotesk-latin-wght-normal.woff2
- JetBrains Mono: jetbrains-mono-latin-wght-normal.woff2

Their @font-face declarations live inline in index.html. Tamil copy falls back to the system
Tamil font stack defined in src/styles.css.
