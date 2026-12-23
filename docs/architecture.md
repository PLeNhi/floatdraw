# Architecture

## Overview

```
Toolbar icon click  (src/background/index.ts)
   │  first click on a tab: chrome.scripting injects the app (activeTab), nothing runs before that
   ▼
Content script  (src/content/index.tsx, ~150 KB, not declared in the manifest)
   │  mounts a Shadow DOM host: page CSS can't reach our UI, ours can't reach the page
   ▼
Floating Button  ──click──▶  Floating Canvas  (lazy-loaded chunk, first open only)
                                  │
                                  ▼
                             Excalidraw  (@excalidraw/excalidraw)
                                  │  onChange (debounced)
                                  ▼
                             chrome.storage.local  (one scene, shared by all sites)
```

---

## Folder Structure

```
src/
    background/                 service worker (empty for now)
    content/index.tsx           mounts the Shadow DOM host + React root
    App.tsx                     button ⇄ canvas, lazy-loads the canvas
    components/
        FloatingButton/         draggable, snaps to edges, remembers position
        FloatingCanvas/
            FloatingCanvas.tsx  window chrome (move/resize/close) + Excalidraw + persistence
            excalidrawSetup.ts  makes Excalidraw work inside Shadow DOM (see below)
    hooks/
        useDraggable.ts         floating button drag
        useCanvasInteraction.ts window move/resize
    services/
        storage.ts              chrome.storage: button position, window rect, scene
        legacyMigration.ts      one-time import of v0.1 (Konva) drawings
    types/
```

---

## Excalidraw inside Shadow DOM

Excalidraw assumes it lives in the main document. `excalidrawSetup.ts` adapts it, and it only runs in
the content script's isolated world, so the host page never sees any of these changes:

- **CSS**: the stylesheet is injected into the shadow root with `:root` rewritten to `:host`. Its
  `@font-face` rules go to the document instead, because they are ignored inside a shadow tree.
- **Fonts**: copied into `dist/fonts` at build time (`vite.config.ts`) and served as web accessible
  resources, so a page's CSP can't block them. The CJK font (Xiaolai, ~12 MB) is not bundled;
  Excalidraw falls back to its CDN for it.
- **Portals**: Excalidraw appends modals and tooltips to `document.body`. In the isolated world
  `document.body` is redefined to a full-viewport, click-through div inside the shadow root.
- **Event retargeting**: listeners on `document`/`window` see `event.target` as the shadow host,
  which made Excalidraw's "click outside" logic close every menu instantly. Pointer/mouse listeners
  added there get a proxied event whose `target` is the real element (`composedPath()[0]`).

Re-test menus, popovers and modals after every Excalidraw upgrade.

---

## Persistence

- `onChange` fires on every pointer move. A save is scheduled (600 ms debounce) only when element
  versions, file ids or the persisted part of `appState` change.
- Saved: non-deleted elements, image files still referenced, and a whitelist of `appState`
  (name, background, theme, zoom/scroll, grid, current tool styles).
- Pending saves are flushed when the canvas closes and on `pagehide`.
- If loading fails, saving stays disabled so a read error can't overwrite the stored scene.

---

## Legacy migration (v0.1 → Excalidraw)

v0.1 kept elements in IndexedDB, which in a content script is per site. When the canvas opens:

1. Read `floatdraw/drawings/current` from this site's IndexedDB (without creating the DB if missing).
2. Convert with `convertToExcalidrawElements` (ids kept so arrow bindings survive).
3. Append to the shared scene, to the right of existing content; ids already present are skipped.
4. Save the merged scene, then move the old data to the `migrated-to-excalidraw` key.
5. Scroll the imported content into view and remeasure its text once Excalidraw's fonts load.

---

## Flows

**Open**: floating button → first time: lazy-load the canvas chunk, load scene
(+ migrate), mount Excalidraw. After that the canvas and the button stay mounted and are only
shown/hidden (`visibility`), so reopening is instant and the button keeps its dragged position.
If another tab saved meanwhile (`chrome.storage.onChanged`, own saves told apart by `rev`), that
scene is applied on open and undo history is cleared.

**Close**: ESC (only when Excalidraw has nothing to cancel), click outside, ✕, or hiding FloatDraw with the toolbar icon →
flush save → blur so keys go back to the page → button.

**Toolbar icon** (`src/background/index.ts`): shows/hides the floating button on the tab (hiding also
closes the canvas); only the button opens the canvas. The content script is not in the
manifest; it is built via CRXJS `?script` and injected on the first click (`activeTab` + `scripting`),
then the toggle is retried until the app answers. A root left by a previous extension version (dead
after reload/update) is replaced on injection.

**Export**: Excalidraw's menu (PNG, SVG, clipboard, `.excalidraw` file); the file name is the
title-bar name (`appState.name`).
