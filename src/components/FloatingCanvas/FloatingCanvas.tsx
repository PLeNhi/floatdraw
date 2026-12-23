import React, { useEffect, useRef, useState } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useCanvasInteraction } from "../../hooks/useCanvasInteraction";
import type { CanvasState, ResizeDir } from "../../types";

interface Props {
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
  initialState,
  onClose,
  onStateChange,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [filename, setFilename] = useState("floatdraw");

  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const handleCloseRef = useRef<() => void>(() => {});

  // Excalidraw caches its on-screen offset; moving/resizing the window makes pointer coords stale
  const { pos, size, handleDragStart, handleResizeStart } =
    useCanvasInteraction(initialState, (state) => {
      onStateChange(state);
      apiRef.current?.refresh();
    });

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

  // ESC closes the canvas only when Excalidraw has nothing of its own to cancel.
  // Capture phase: read appState before Excalidraw's own ESC handler clears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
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

  // click outside to close; composedPath because e.target is retargeted to the shadow host
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !e.composedPath().includes(containerRef.current)) {
        handleCloseRef.current();
      }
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
        opacity: visible ? 1 : 0,
        // opacity only: Excalidraw measures its container via getBoundingClientRect, a scale() transform skews that
        transition: "opacity 0.15s ease",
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
        <CloseButton onClick={handleClose} />
      </div>

      <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
        <Excalidraw
          excalidrawAPI={(api) => {
            apiRef.current = api;
          }}
        />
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
