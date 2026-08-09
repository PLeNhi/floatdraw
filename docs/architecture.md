# Architecture

## Overview

```
Chrome Page

        │

        ▼

Content Script

        │

        ▼

Floating Button

        │

        ▼

Floating Canvas

        │

        ▼

Canvas Engine

        │

        ▼

IndexedDB
```

---

## Folder Structure

```
src/

    background/

    content/

    components/

        FloatingButton/

        FloatingCanvas/

        Toolbar/

        Canvas/

    hooks/

    services/

        storage/

        export/

    types/

    assets/
```

---

## Main Components

### Floating Button

Responsibilities

- Always visible
- Draggable
- Remember position
- Toggle canvas

---

### Floating Canvas

Responsibilities

- Open
- Close
- Resize
- Move
- Handle focus

---

### Toolbar

Responsibilities

- Drawing tools
- Undo
- Redo
- Export

---

### Canvas Engine

Responsibilities

- Shapes
- Selection
- Zoom
- Pan
- Snap
- History

---

### Storage Service

Responsibilities

- Save

- Load

- Auto Save

Uses IndexedDB.

---

## Data Model

```
Project

    id

    name

    createdAt

    updatedAt

    elements[]
```

---

Each Element

```
type

position

rotation

style

text

points
```

---

## Export Flow

Canvas

↓

Serialize

↓

PNG

↓

Download

---

## Auto Save Flow

User Draws

↓

Debounce 2 seconds

↓

Serialize

↓

IndexedDB

---

## Open Flow

Floating Button

↓

Canvas Opens

↓

Load Latest Project

↓

Render

---

## Close Flow

Canvas

↓

Auto Save

↓

Collapse

↓

Floating Button

floatdraw/
│
├── README.md # Giới thiệu dự án
├── PRODUCT.md # Tầm nhìn & UX
├── ARCHITECTURE.md # Kiến trúc kỹ thuật
├── ROADMAP.md # MVP → V1 → V2
├── CONTRIBUTING.md
├── package.json
│
├── src/
├── public/
├── docs/
│ ├── ui/
│ ├── decisions/
│ └── assets/
│
└── screenshots/
