
<img width="128" height="128" alt="icon128" src="https://github.com/user-attachments/assets/30559ffc-6533-4504-af5e-5cd024c97bb1" />

# FloatDraw

FloatDraw is a lightweight Chrome Extension that provides an Excalidraw-like floating canvas on top of any webpage.

Unlike Excalidraw, FloatDraw never opens a new tab.

The user can summon the canvas from a floating button (similar to iPhone AssistiveTouch), draw diagrams, then collapse it back into a small floating button.

The goal is to support teaching, Bible study, presentations, note-taking, and quick diagram creation without leaving the current webpage.

---

# Screenshort
<img width="1280" height="800" alt="floatscreen (1)" src="https://github.com/user-attachments/assets/92066101-4f4e-499b-937e-b80793463504" />


---

## Core Philosophy

- Never interrupt the user's workflow.
- Never require switching tabs.
- Canvas appears instantly.
- Canvas disappears instantly.
- Everything is auto-saved.

---

## Target Users

- Bible teachers
- Online instructors
- Students
- Business analysts
- Software architects
- Anyone who frequently explains ideas visually.

---

## MVP Features

### Floating Button

Nothing runs on a page until you click the FloatDraw toolbar icon on that tab. The first click opens the canvas; after closing it, the floating button stays on that tab until the page is reloaded. Clicking the icon again toggles the canvas.

Draggable.

Can snap to screen edges.

Click to open canvas.

Click outside or press ESC to collapse.

---

### Floating Canvas

Resizable.

Movable.

Overlay on top of webpage.

Does NOT create a new browser tab.

Supports (powered by [Excalidraw](https://github.com/excalidraw/excalidraw)):

- Infinite canvas
- Pan & Zoom
- Grid
- Dark mode

---

### Drawing Tools

- Selection
- Hand
- Rectangle
- Diamond
- Ellipse
- Arrow (binds to shapes)
- Line
- Free draw
- Text
- Image
- Eraser
- Flowchart: select a shape and press Cmd/Ctrl + Arrow key
- Sticky notes: 13 colors from the **Sticky** button (top right)

---

### Editing

Undo / Redo

Delete / Duplicate

Bring to front / Send to back

Group, align, lock

---

### Export

PNG

SVG

Copy to clipboard

.excalidraw file (open it again from the menu)

---

### Auto Save

Saved automatically shortly after every change and when the canvas closes.

No manual Save required.

---

### Storage

`chrome.storage.local`: one drawing, shared across every website.

No cloud required.

Drawings made with FloatDraw 0.1 (stored per website) are imported automatically the first time the canvas is opened on the website where they were drawn.

---

### Performance Goal

Canvas should open in less than 150ms.

The drawing engine is loaded only when the canvas is opened for the first time, so pages that never open it pay only for the floating button.

---

## Tech Stack

React

TypeScript

Excalidraw (`@excalidraw/excalidraw`)

Chrome Extension Manifest V3

chrome.storage

Vite + CRXJS

---

## Credits

Sticky notes: [Sticky Notes](https://libraries.excalidraw.com/) library by [ferminrp](https://github.com/ferminrp), published in [excalidraw-libraries](https://github.com/excalidraw/excalidraw-libraries) (MIT).

---

## Future Features

AI Diagram Generation

Mind Map

OCR

Markdown Notes

Cloud Sync

Desktop App (Tauri)
