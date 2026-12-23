import { useEffect, useRef, useState } from "react";
import {
  CaptureUpdateAction,
  getCommonBounds,
  restoreElements,
  restoreLibraryItems,
} from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
// "Sticky Notes" by ferminrp, from libraries.excalidraw.com (excalidraw-libraries, MIT)
import library from "./stickyNotes.json";
import { randomId } from "../../services/storage";

// restore upgrades the 2021 element format (strokeSharpness, boundElementIds…) to the current one
const NOTES = restoreLibraryItems(
  library.library as unknown as Parameters<typeof restoreLibraryItems>[0],
  "published",
);

// Insert a copy (fresh ids and group ids) centred in the current view, selected, as one undo step.
function insertNote(api: ExcalidrawImperativeAPI, source: readonly ExcalidrawElement[]) {
  const { scrollX, scrollY, zoom, width, height } = api.getAppState();
  const [minX, minY, maxX, maxY] = getCommonBounds(source);
  const dx = width / 2 / zoom.value - scrollX - (minX + maxX) / 2;
  const dy = height / 2 / zoom.value - scrollY - (minY + maxY) / 2;

  const newIds = new Map<string, string>();
  const fresh = (id: string) => {
    if (!newIds.has(id)) newIds.set(id, randomId());
    return newIds.get(id)!;
  };
  const copies = restoreElements(
    source.map((el) => ({
      ...el,
      id: fresh(el.id),
      groupIds: el.groupIds.map(fresh),
      x: el.x + dx,
      y: el.y + dy,
      index: null,
    })),
    null,
  );

  const outerGroup = copies[0]?.groupIds.at(-1);
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...copies],
    appState: {
      selectedElementIds: Object.fromEntries(copies.map((el) => [el.id, true as const])),
      selectedGroupIds: outerGroup ? { [outerGroup]: true } : {},
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

export function StickyNotesButton({ getApi }: { getApi: () => ExcalidrawImperativeAPI | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !e.composedPath().includes(ref.current)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {/* sidebar-trigger: same look as Excalidraw's (hidden) Library button */}
      <button
        className="sidebar-trigger"
        title="Sticky notes"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
          <path d="M15 3v6h6" />
        </svg>
        <div className="sidebar-trigger__label">Sticky</div>
      </button>
      {open && (
        <div
          className="Island"
          role="menu"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 8px)",
            padding: 8,
            display: "grid",
            gridTemplateColumns: "repeat(5, 28px)",
            gap: 6,
            zIndex: 10,
          }}
        >
          {NOTES.map((note) => {
            const color = note.elements[0]?.backgroundColor;
            return (
              <button
                key={note.id}
                role="menuitem"
                title={`Sticky note ${color}`}
                aria-label={`Insert sticky note ${color}`}
                onClick={() => {
                  const api = getApi();
                  if (api) insertNote(api, note.elements);
                  setOpen(false);
                }}
                style={{
                  width: 28,
                  height: 28,
                  padding: 0,
                  borderRadius: 6,
                  border: "1px solid var(--default-border-color, #ddd)",
                  background: color,
                  cursor: "pointer",
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
