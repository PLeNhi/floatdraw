import React, { useEffect, useRef, useState } from "react";
import { DrawingCanvas } from "../Canvas/DrawingCanvas";
import { Toolbar } from "../Toolbar/Toolbar";
import { TextStyleBar } from "../Toolbar/TextStyleBar";
import { ShapeStyleBar } from "../Toolbar/ShapeStyleBar";
import { useCanvasInteraction } from "../../hooks/useCanvasInteraction";
import { useHistory } from "../../hooks/useHistory";
import { loadElements, saveElements } from "../../services/db";
import { exportJSON, exportSVG } from "../../utils/export";
import { syncConnectors } from "../../utils/connectors";
import type { CanvasState, ResizeDir } from "../../types";
import type { DrawElement, TextElement, ToolType } from "../../types/elements";
import type { DrawingCanvasHandle } from "../Canvas/DrawingCanvas";

interface Props {
  initialState: CanvasState;
  onClose: () => void;
  onStateChange: (state: CanvasState) => void;
}

const TITLE_HEIGHT = 40;
const HANDLE_SIZE = 8;

const TOOL_KEYS: Record<string, ToolType> = {
  v: "select",
  h: "hand",
  c: "curve",
  r: "rectangle",
  o: "circle",
  d: "diamond",
  l: "line",
  a: "arrow",
  t: "text",
};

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
  initialState,
  onClose,
  onStateChange,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>("rectangle");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filename, setFilename] = useState("floatdraw");
  const {
    elements,
    set: setElements,
    reset: resetElements,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistory<DrawElement[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<DrawingCanvasHandle>(null);
  const handleCloseRef = useRef<() => void>(() => {});

  // Refs so keyboard handler (registered once) always sees latest values
  const elementsRef = useRef(elements);
  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);
  const selectedIdsRef = useRef(selectedIds);
  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  // Load last session from IndexedDB on mount
  useEffect(() => {
    loadElements()
      .then((els) => {
        if (els.length > 0) resetElements(els);
      })
      .catch(() => {});
  }, [resetElements]);

  // Auto-save 600ms after last change
  useEffect(() => {
    const tid = setTimeout(() => saveElements(elements).catch(() => {}), 600);
    return () => clearTimeout(tid);
  }, [elements]);

  const { pos, size, handleDragStart, handleResizeStart } =
    useCanvasInteraction(initialState, onStateChange);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 150);
  };
  handleCloseRef.current = handleClose;

  // mount animation
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // keyboard: ESC → close, letter keys → switch tool, Ctrl+Z/Y → undo/redo, Del → delete, Ctrl+D → duplicate
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // use activeElement (not e.target) — more reliable when events bubble from textarea
      const active = document.activeElement;
      const isTyping =
        active?.tagName === "INPUT" || active?.tagName === "TEXTAREA";

      if (e.key === "Escape") {
        if (isTyping) return; // let TextInput cancel itself, don't close canvas
        if (canvasRef.current?.cancelPolyline()) return;
        if (selectedIdsRef.current.length > 0) {
          setSelectedIds([]);
          return;
        }
        handleCloseRef.current();
        return;
      }

      if (isTyping) return; // don't switch tools while user is typing text

      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (elementsRef.current.length > 0) {
          setSelectedIds(elementsRef.current.map((el) => el.id));
          setActiveTool("select");
        }
        return;
      }

      if (ctrl && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (ctrl && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedIdsRef.current.length > 0
      ) {
        const sel = selectedIdsRef.current;
        setElements(elementsRef.current.filter((el) => !sel.includes(el.id)));
        setSelectedIds([]);
        return;
      }
      if (
        ctrl &&
        e.key.toLowerCase() === "d" &&
        selectedIdsRef.current.length > 0
      ) {
        e.preventDefault();
        const sel = selectedIdsRef.current;
        const dupes = elementsRef.current
          .filter((el) => sel.includes(el.id))
          .map((el) => duplicateElement(el));
        setElements([...elementsRef.current, ...dupes]);
        setSelectedIds(dupes.map((el) => el.id));
        return;
      }

      const tool = TOOL_KEYS[e.key.toLowerCase()];
      if (tool) {
        setActiveTool(tool);
        if (tool !== "select") setSelectedIds([]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, setElements]); // all stable — effect registers once

  // click outside to close
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Element;
      if (target.closest?.("[data-floatdraw-menu]")) return; // quick-connect popup
      if (containerRef.current && !containerRef.current.contains(target)) {
        handleCloseRef.current();
      }
    };
    window.addEventListener("mousedown", onMouseDown, true);
    return () => window.removeEventListener("mousedown", onMouseDown, true);
  }, []);

  const selectedEls = elements.filter((el) => selectedIds.includes(el.id));
  const isSingleText =
    selectedEls.length === 1 && selectedEls[0].type === "text";
  const selectedTextEl = isSingleText
    ? (selectedEls[0] as TextElement)
    : undefined;
  const showShapeBar = selectedEls.length > 0 && !isSingleText;
  const shapeBarStyle = showShapeBar
    ? (selectedEls.find((el) => el.type !== "text") ?? selectedEls[0]).style
    : null;

  const BAR_HEIGHT = 38;
  const canvasHeight =
    size.height -
    TITLE_HEIGHT -
    (selectedTextEl ? BAR_HEIGHT : 0) -
    (showShapeBar ? BAR_HEIGHT : 0);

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
        opacity: visible ? 1 : 0,
        transform: visible ? "scale(1)" : "scale(0.96)",
        transition: "opacity 0.15s ease, transform 0.15s ease",
        userSelect: "none",
        pointerEvents: "all",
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
            onChange={(e) => setFilename(e.target.value)}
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

        <div style={{ display: "flex", gap: 8 }}>
          <ExportMenu
            onPNG={() => canvasRef.current?.exportPNG(filename)}
            onSVG={() => exportSVG(elements, filename)}
            onJSON={() => exportJSON(elements, filename)}
          />
          <CloseButton onClick={handleClose} />
        </div>
      </div>

      {/* Body: optional text style bar + toolbar + canvas */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {selectedTextEl && (
          <TextStyleBar
            el={selectedTextEl}
            onUpdate={(updated) =>
              setElements(
                syncConnectors(
                  elements.map((el) => (el.id === updated.id ? updated : el)),
                ),
              )
            }
          />
        )}
        {showShapeBar && shapeBarStyle && (
          <ShapeStyleBar
            style={shapeBarStyle}
            onUpdate={(patch) =>
              setElements(
                syncConnectors(
                  elements.map((el) =>
                    selectedIds.includes(el.id)
                      ? { ...el, style: { ...el.style, ...patch } }
                      : el,
                  ),
                ),
              )
            }
          />
        )}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          <Toolbar
            activeTool={activeTool}
            onChange={(tool) => {
              setActiveTool(tool);
              if (tool !== "select") setSelectedIds([]);
            }}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
          />
          <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>
            <DrawingCanvas
              ref={canvasRef}
              width={size.width - 44}
              height={canvasHeight}
              activeTool={activeTool}
              elements={elements}
              onAddElement={(el) =>
                setElements(syncConnectors([...elements, el]))
              }
              onUpdateElement={(updated) =>
                setElements(
                  syncConnectors(
                    elements.map((el) => (el.id === updated.id ? updated : el)),
                  ),
                )
              }
              onReplaceElements={(els) => setElements(syncConnectors(els))}
              selectedIds={selectedIds}
              onSelect={setSelectedIds}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function ExportMenu({
  onPNG,
  onSVG,
  onJSON,
}: {
  onPNG: () => void;
  onSVG: () => void;
  onJSON: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", handler, true);
    return () => window.removeEventListener("mousedown", handler, true);
  }, [open]);

  const choose = (fn: () => void) => {
    fn();
    setOpen(false);
  };

  const menuItems: { label: string; ext: string; fn: () => void }[] = [
    { label: "PNG image", ext: ".png", fn: onPNG },
    { label: "SVG vector", ext: ".svg", fn: onSVG },
    { label: "JSON data", ext: ".json", fn: onJSON },
  ];

  return (
    <div ref={menuRef} style={{ position: "relative" }}>
      <button
        title="Export"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setOpen((o) => !o)}
        style={{
          width: 28,
          height: 28,
          borderRadius: 6,
          border: "none",
          background: open ? "rgba(255,255,255,0.12)" : "transparent",
          color: "#94a3b8",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "background 0.15s, color 0.15s",
          flexShrink: 0,
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.color = "#e2e8f0";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.color = "#94a3b8";
        }}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: 34,
            right: 0,
            zIndex: 10,
            background: "#1e1e2e",
            borderRadius: 8,
            boxShadow:
              "0 8px 24px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.08)",
            overflow: "hidden",
            minWidth: 148,
          }}
        >
          {menuItems.map(({ label, ext, fn }) => (
            <ExportMenuItem
              key={ext}
              label={label}
              ext={ext}
              onClick={() => choose(fn)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ExportMenuItem({
  label,
  ext,
  onClick,
}: {
  label: string;
  ext: string;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: "100%",
        border: "none",
        background: hovered ? "rgba(99,102,241,0.2)" : "transparent",
        color: "#e2e8f0",
        cursor: "pointer",
        padding: "9px 14px",
        display: "flex",
        alignItems: "center",
        gap: 10,
        textAlign: "left",
        fontFamily: "system-ui, sans-serif",
        fontSize: 13,
        transition: "background 0.1s",
      }}
    >
      <span style={{ flex: 1 }}>{label}</span>
      <span style={{ fontSize: 11, color: "#64748b", fontFamily: "monospace" }}>
        {ext}
      </span>
    </button>
  );
}

function duplicateElement(el: DrawElement): DrawElement {
  const id = crypto.randomUUID();
  const D = 20;
  switch (el.type) {
    case "line":
    case "arrow":
      return {
        ...el,
        id,
        x1: el.x1 + D,
        y1: el.y1 + D,
        x2: el.x2 + D,
        y2: el.y2 + D,
      };
    case "curve":
      return { ...el, id, points: el.points.map((v) => v + D) };
    default:
      return {
        ...el,
        id,
        x: (el as { x: number }).x + D,
        y: (el as { y: number }).y + D,
      };
  }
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
