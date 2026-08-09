# FloatDraw

FloatDraw is a lightweight Chrome Extension that provides an Excalidraw-like floating canvas on top of any webpage.

Unlike Excalidraw, FloatDraw never opens a new tab.

The user can summon the canvas from a floating button (similar to iPhone AssistiveTouch), draw diagrams, then collapse it back into a small floating button.

The goal is to support teaching, Bible study, presentations, note-taking, and quick diagram creation without leaving the current webpage.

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

Always visible.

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

Supports:

- Dot Grid background
- Infinite canvas
- Pan
- Zoom

---

### Drawing Tools

- Select
- Hand
- Pen
- Rectangle
- Rounded Rectangle
- Circle
- Diamond
- Line
- Arrow
- Double Arrow
- Curve
- Text

---

### Editing

Undo

Redo

Delete

Duplicate

Bring to front

Send to back

---

### Export

PNG

SVG

JSON

---

### Auto Save

Automatically save every few seconds.

No manual Save required.

---

### Storage

IndexedDB

No cloud required.

---

### Performance Goal

Canvas should open in less than 150ms.

---

## Tech Stack

React

TypeScript

Konva.js

Chrome Extension Manifest V3

IndexedDB

Vite

---

## Future Features

AI Diagram Generation

Mind Map

OCR

Markdown Notes

Cloud Sync

Desktop App (Tauri)
