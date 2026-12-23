import React, { useEffect, useRef, useState } from "react";
import {
  CaptureUpdateAction,
  Excalidraw,
  MainMenu,
  bumpVersion,
  getNonDeletedElements,
  hashElementsVersion,
  restoreElements,
} from "@excalidraw/excalidraw";
import type {
  ExcalidrawTextElement,
  OrderedExcalidrawElement,
} from "@excalidraw/excalidraw/element/types";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import { useCanvasInteraction } from "../../hooks/useCanvasInteraction";
import { StickyNotesButton } from "./StickyNotes";
import { migrateLegacy } from "../../services/legacyMigration";
import {
  loadScene,
  onSceneSavedElsewhere,
  saveScene,
  type SavedScene,
} from "../../services/storage";
import type { CanvasState, ResizeDir } from "../../types";

const SAVE_DELAY = 600;

// View + tool preferences worth restoring; everything else in AppState is transient UI state
const PERSISTED_APP_STATE = [
  "name",
  "viewBackgroundColor",
  "theme",
  "zoom",
  "scrollX",
  "scrollY",
  "gridModeEnabled",
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemFillStyle",
  "currentItemStrokeWidth",
  "currentItemStrokeStyle",
  "currentItemRoughness",
  "currentItemOpacity",
  "currentItemFontFamily",
  "currentItemFontSize",
  "currentItemTextAlign",
  "currentItemRoundness",
] as const satisfies readonly (keyof AppState)[];

function toSavedScene(
  allElements: readonly OrderedExcalidrawElement[],
  appState: AppState,
  files: BinaryFiles,
): SavedScene {
  const elements = getNonDeletedElements(allElements);
  const usedFiles = new Set<string>(
    elements.flatMap((el) => (el.type === "image" && el.fileId ? [el.fileId] : [])),
  );
  return {
    elements,
    appState: Object.fromEntries(PERSISTED_APP_STATE.map((k) => [k, appState[k]])),
    files: Object.fromEntries(Object.entries(files).filter(([id]) => usedFiles.has(id))),
  };
}

interface Props {
  open: boolean;
  initialState: CanvasState;
  onClose: () => void;
  onStateChange: (state: CanvasState) => void;
}

const TITLE_HEIGHT = 40;
const HANDLE_SIZE = 8;

const resizeHandles: { dir: ResizeDir; style: React.CSSProperties }[] = [
  {
    dir: "nw",
    style: {
      top: 0,
      left: 0,
      width: HANDLE_SIZE,
      height: HANDLE_SIZE,
      cursor: "nwse-resize",
    },
  },
  {
    dir: "n",
    style: {
      top: 0,
      left: HANDLE_SIZE,
      right: HANDLE_SIZE,
      height: HANDLE_SIZE,
      cursor: "ns-resize",
    },
  },
  {
    dir: "ne",
    style: {
      top: 0,
      right: 0,
      width: HANDLE_SIZE,
      height: HANDLE_SIZE,
      cursor: "nesw-resize",
    },
  },
  {
    dir: "e",
    style: {
      top: HANDLE_SIZE,
      right: 0,
      bottom: HANDLE_SIZE,
      width: HANDLE_SIZE,
      cursor: "ew-resize",
    },
  },
  {
    dir: "se",
    style: {
      bottom: 0,
      right: 0,
      width: HANDLE_SIZE,
      height: HANDLE_SIZE,
      cursor: "nwse-resize",
    },
  },
  {
    dir: "s",
    style: {
      bottom: 0,
      left: HANDLE_SIZE,
      right: HANDLE_SIZE,
      height: HANDLE_SIZE,
      cursor: "ns-resize",
    },
  },
  {
    dir: "sw",
    style: {
      bottom: 0,
      left: 0,
      width: HANDLE_SIZE,
      height: HANDLE_SIZE,
      cursor: "nesw-resize",
    },
  },
  {
    dir: "w",
    style: {
      top: HANDLE_SIZE,
      left: 0,
      bottom: HANDLE_SIZE,
      width: HANDLE_SIZE,
      cursor: "ew-resize",
    },
  },
];

export function FloatingCanvas({
  open,
  initialState,
  onClose,
  onStateChange,
}: Props) {
  const [filename, setFilename] = useState("floatdraw");

  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const handleCloseRef = useRef<() => void>(() => {});
  const openRef = useRef(open);

  // ── persistence ─────────────────────────────────────────────────────────
  // If loading fails we never save, so a read error can't wipe the stored scene
  const canSave = useRef(false);
  const lastSavedKey = useRef("");
  const pending = useRef<SavedScene | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const importedIds = useRef<Set<string>>(new Set());
  // The canvas stays mounted while hidden, so another tab may save a newer scene in the meantime
  const sceneFromElsewhere = useRef<SavedScene | null>(null);

  const [initialData] = useState(() =>
    loadScene().then(
      async (stored) => {
        canSave.current = true;
        const scene = await migrateLegacy(stored);
        if (scene?.appState.name) setFilename(scene.appState.name);
        if (!scene || scene === stored) return scene;
        const before = new Set(stored?.elements.map((el) => el.id));
        importedIds.current = new Set(
          scene.elements.filter((el) => !before.has(el.id)).map((el) => el.id),
        );
        return { ...scene, scrollToContent: true }; // bring the imported drawings into view
      },
      (err) => {
        console.error("[FloatDraw] failed to load scene, saving disabled:", err);
        return null;
      },
    ),
  );

  const flushSave = () => {
    clearTimeout(saveTimer.current);
    const scene = pending.current;
    pending.current = null;
    if (!scene) return;
    sceneFromElsewhere.current = null; // ours is newer now: last writer wins
    saveScene(scene).catch((err) => console.error("[FloatDraw] save failed:", err));
  };

  // shortcut: if two tabs edit with the canvas open at the same time, the last save wins; merge with
  // reconcileElements if that ever matters
  useEffect(
    () =>
      onSceneSavedElsewhere((scene) => {
        sceneFromElsewhere.current = scene;
      }),
    [],
  );

  // Imported text was measured before Excalidraw registered its fonts, and Excalidraw clips text to the
  // stored width. Once the scene is live, load the glyphs and measure again.
  const remeasureImportedText = async (ids: Set<string>) => {
    const api = apiRef.current;
    if (!api) return;
    const texts = api
      .getSceneElements()
      .filter((el) => el.type === "text" && ids.has(el.id)) as ExcalidrawTextElement[];
    // the importer only produces Excalidraw's default font
    await Promise.all(texts.map((t) => document.fonts.load(`${t.fontSize}px Excalifont`, t.text)));
    // refreshDimensions only runs together with repairBindings; it mutates without bumping the version,
    // so bump it ourselves to invalidate Excalidraw's render cache and trigger a save
    const fixed = new Map(
      restoreElements(texts, null, { refreshDimensions: true, repairBindings: true }).map((el) => [
        el.id,
        bumpVersion(el),
      ]),
    );
    api.updateScene({ elements: api.getSceneElements().map((el) => fixed.get(el.id) ?? el) });
  };

  const handleChange = (
    elements: readonly OrderedExcalidrawElement[],
    appState: AppState,
    files: BinaryFiles,
  ) => {
    if (appState.name) setFilename(appState.name); // renamed from Excalidraw's export dialog
    if (!canSave.current) return;
    if (importedIds.current.size > 0) {
      remeasureImportedText(importedIds.current);
      importedIds.current = new Set();
    }
    // onChange fires on every pointer move; only save when something persisted actually changed
    const key = `${hashElementsVersion(elements)}|${Object.keys(files).join()}|${PERSISTED_APP_STATE.map((k) => JSON.stringify(appState[k])).join()}`;
    if (key === lastSavedKey.current) return;
    lastSavedKey.current = key;
    pending.current = toSavedScene(elements, appState, files);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, SAVE_DELAY);
  };

  // don't drop the last edits when the canvas closes or the tab goes away (flushSave only touches refs)
  useEffect(() => {
    window.addEventListener("pagehide", flushSave);
    return () => {
      window.removeEventListener("pagehide", flushSave);
      flushSave();
    };
  }, []);

  // Excalidraw caches its on-screen offset; moving/resizing the window makes pointer coords stale
  const { pos, size, handleDragStart, handleResizeStart } =
    useCanvasInteraction(initialState, (state) => {
      onStateChange(state);
      apiRef.current?.refresh();
    });

  const handleClose = onClose;
  handleCloseRef.current = handleClose;

  // Show/hide. Closing can also come from the toolbar icon (App), so the side effects live here.
  useEffect(() => {
    openRef.current = open;
    const api = apiRef.current;
    if (!open) {
      flushSave();
      // keystrokes must go back to the page, not to a hidden canvas
      const root = containerRef.current?.getRootNode() as ShadowRoot | undefined;
      (root?.activeElement as HTMLElement | null)?.blur();
      return;
    }
    if (!api) return;
    const scene = sceneFromElsewhere.current;
    if (scene) {
      sceneFromElsewhere.current = null;
      api.addFiles(Object.values(scene.files));
      api.updateScene({
        elements: restoreElements(scene.elements, null),
        appState: scene.appState as AppState,
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      api.history.clear(); // undo must not resurrect this tab's older scene
      if (scene.appState.name) setFilename(scene.appState.name);
    }
    api.refresh();
  }, [open]);

  // ESC closes the canvas only when Excalidraw has nothing of its own to cancel.
  // Capture phase: read appState before Excalidraw's own ESC handler clears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!openRef.current || e.key !== "Escape") return;
      const target = e.composedPath()[0] as HTMLElement | undefined;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
      const s = apiRef.current?.getAppState();
      if (
        s &&
        (s.editingTextElement ||
          s.newElement ||
          s.multiElement ||
          s.openMenu ||
          s.openPopup ||
          s.openDialog ||
          Object.keys(s.selectedElementIds).length > 0)
      )
        return;
      handleCloseRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // click outside to close. Everything in our shadow host belongs to the canvas while it is open
  // (window + Excalidraw modals portaled next to it); composedPath because e.target is retargeted.
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (!openRef.current) return;
      const host = (containerRef.current?.getRootNode() as ShadowRoot | undefined)?.host;
      if (host && !e.composedPath().includes(host)) handleCloseRef.current();
    };
    window.addEventListener("mousedown", onMouseDown, true);
    return () => window.removeEventListener("mousedown", onMouseDown, true);
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: "fixed",
        left: pos.x,
        top: pos.y,
        width: size.width,
        height: size.height,
        display: "flex",
        flexDirection: "column",
        borderRadius: 10,
        boxShadow:
          "0 24px 64px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.08)",
        zIndex: 2147483646,
        overflow: "hidden",
        // hidden with visibility (not display:none) so Excalidraw keeps its size while closed;
        // opacity only: Excalidraw measures its container via getBoundingClientRect, a scale() transform skews that
        opacity: open ? 1 : 0,
        visibility: open ? "visible" : "hidden",
        transition: open ? "opacity 0.15s ease" : "opacity 0.15s ease, visibility 0s linear 0.15s",
        pointerEvents: open ? "all" : "none",
      }}
    >
      {/* Resize handles */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 10,
        }}
      >
        {resizeHandles.map(({ dir, style }) => (
          <div
            key={dir}
            style={{ position: "absolute", pointerEvents: "all", ...style }}
            onMouseDown={handleResizeStart(dir)}
          />
        ))}
      </div>

      {/* Title bar */}
      <div
        style={{
          height: TITLE_HEIGHT,
          minHeight: TITLE_HEIGHT,
          background: "#1e1e2e",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 12px",
          gap: 8,
          cursor: "grab",
          userSelect: "none",
        }}
        onMouseDown={handleDragStart}
      >
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#a78bfa"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
          </svg>
          <input
            value={filename}
            onChange={(e) => {
              setFilename(e.target.value);
              apiRef.current?.updateScene({ appState: { name: e.target.value } });
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape")
                e.currentTarget.blur();
              e.stopPropagation();
            }}
            spellCheck={false}
            style={{
              width: `${Math.max(40, filename.length * 8)}px`,
              minWidth: 40,
              maxWidth: 200,
              color: "#e2e8f0",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "system-ui, sans-serif",
              background: "transparent",
              border: "none",
              outline: "none",
              padding: "2px 4px",
              borderRadius: 4,
              cursor: "text",
            }}
            onFocusCapture={(e) => {
              e.currentTarget.style.background = "rgba(255,255,255,0.1)";
            }}
            onBlurCapture={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
          />
        </div>
        <CloseButton onClick={handleClose} />
      </div>

      <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
        <Excalidraw
          excalidrawAPI={(api) => {
            apiRef.current = api;
          }}
          initialData={initialData}
          onChange={handleChange}
          name={filename}
          renderTopRightUI={() => <StickyNotesButton getApi={() => apiRef.current} />}
        >
          <MainMenu>
            <MainMenu.DefaultItems.LoadScene />
            <MainMenu.DefaultItems.Export />
            <MainMenu.DefaultItems.SaveAsImage />
            <MainMenu.DefaultItems.SearchMenu />
            <MainMenu.DefaultItems.Help />
            <MainMenu.DefaultItems.ClearCanvas />
            <MainMenu.Separator />
            <MainMenu.DefaultItems.ToggleTheme />
            <MainMenu.DefaultItems.ChangeCanvasBackground />
          </MainMenu>
        </Excalidraw>
      </div>
    </div>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      title="Close (ESC)"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: 28,
        height: 28,
        borderRadius: 6,
        border: "none",
        background: hovered ? "#ef4444" : "transparent",
        color: hovered ? "#fff" : "#94a3b8",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 15,
        lineHeight: 1,
        transition: "background 0.15s, color 0.15s",
        flexShrink: 0,
      }}
    >
      ✕
    </button>
  );
}
