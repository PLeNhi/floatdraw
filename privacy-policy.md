Privacy Policy for FloatDraw

Last updated: December 2026

FloatDraw is a browser extension that provides a floating drawing canvas. This policy explains how the extension handles data.

Data Collection
FloatDraw does not collect, transmit, or share any personal data. Your drawings and the pages you visit are never sent to any external server (see Fonts below for the only network request the extension may make).

Local Storage
Drawing data is saved locally in your browser using the extension's local storage (chrome.storage.local). This data never leaves your device and is only used to restore your drawing. Older versions stored drawings in the browser's IndexedDB; that data is moved into the extension's local storage the first time the canvas is opened, and the old copy is kept locally.

Permissions

- storage — used solely to save your drawing locally in the browser.
- unlimitedStorage — lets drawings with pasted images grow beyond the default local storage quota. Data still stays on your device.
- activeTab, scripting — when you click the toolbar icon on a tab that was already open before FloatDraw was installed or updated, these let the extension add its canvas to that tab without reloading it. Only used on the tab you clicked.
- content_scripts on all URLs — used only to render the floating canvas overlay when activated by the user. The extension does not read, modify, or transmit any content from the pages you visit.

Third Parties
FloatDraw does not integrate with any third-party services, analytics, or advertising platforms.

Fonts: the fonts for Latin, Cyrillic and Greek text are bundled with the extension. If you type characters they do not cover (for example Chinese, Japanese or Korean), the matching font file is downloaded from the public CDN esm.sh. That request contains only the font file name, never your drawing.

Links you choose to open from the menu or library (for example the Excalidraw library website) open in a new tab and are subject to that website's own policy.

Changes
If this policy changes, the updated version will be published at this URL.

Contact
For questions, contact: ilenhi2710@gmail.com
