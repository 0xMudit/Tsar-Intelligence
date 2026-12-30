import { useState, useRef } from "react";
import {
  ImageIcon,
  FileText,
  FileSpreadsheet,
  Braces,
  Files,
  Minus,
  Plus,
  Focus,
  Hash,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { ext, type Source } from "./lib/data";
import type { references } from "./lib/search";
export function appearance(f: Source) {
  const kind = ext(f.name);
  if (/^(png|jpe?g|webp|gif|bmp|avif)$/.test(kind))
    return { Icon: ImageIcon, color: "var(--highlight)" };
  if (["csv", "tsv", "xlsx"].includes(kind))
    return { Icon: FileSpreadsheet, color: "var(--success)" };
  if (["json", "jsonl", "ndjson"].includes(kind))
    return { Icon: Braces, color: "var(--gold)" };
  if (kind === "pdf") return { Icon: FileText, color: "var(--danger-ink)" };
  return { Icon: FileText, color: "var(--highlight)" };
}
export function FileIcon({ file }: { file: Source }) {
  const { Icon, color } = appearance(file);
  return (
    <span
      className="fileicon"
      style={{ "--tint": color } as React.CSSProperties}
    >
      <Icon size={16} />
    </span>
  );
}
export function Tool({
  title,
  children,
  onClick,
}: {
  title: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-label={title}
          variant="ghost"
          size="icon"
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{title}</TooltipContent>
    </Tooltip>
  );
}
type Props = {
  files: Source[];
  refs: ReturnType<typeof references>;
  expand: () => void;
  open: (f: Source) => void;
  lookup: (s: string) => void;
  full: boolean;
  focus: string;
  setFocus: (s: string) => void;
};
export function Graph({
  files,
  refs,
  expand,
  open,
  lookup,
  full,
  focus,
  setFocus,
}: Props) {
  const [zoom, setZoom] = useState(1),
    [pan, move] = useState([0, 0]);
  const drag = useRef<number[]>([]);
  const id = refs.find((r) => r[0] === focus) ?? refs[0];
  const matches = id ? [...id[1]] : files;
  const selected = matches.slice(0, 6);
  const neighbors = refs
    .filter((r) => r !== id && selected.some((f) => r[1].has(f)))
    .slice(0, 4);
  const nodes: {
    x: number;
    y: number;
    label: string;
    color: string;
    Icon: typeof Files;
    action: () => void;
    role: string;
  }[] = [];
  const links: number[][] = [];
  nodes.push({
    x: 50,
    y: 46,
    label: id?.[0] || "Sources",
    color: "var(--highlight)",
    Icon: id ? Hash : Files,
    action: () => (id ? lookup(id[0]) : expand()),
    role: "root",
  });
  const coords =
    selected.length <= 4
      ? [
          [30, 21],
          [28, 68],
          [69, 22],
          [71, 67],
        ]
      : [
          [33, 19],
          [23, 57],
          [49, 78],
          [67, 18],
          [79, 56],
          [65, 76],
        ];
  selected.forEach((f, i) => {
    const [x, y] =
      selected.length === 1
        ? [23, 48]
        : selected.length === 2
          ? [
              [22, 49],
              [78, 49],
            ][i]
          : coords[i];
    links.push([0, nodes.length]);
    nodes.push({
      x,
      y,
      label: f.name,
      ...appearance(f),
      action: () => open(f),
      role: "file",
    });
  });
  neighbors.forEach(([label, set], i) => {
    const [x, y] = [
      [11, 33],
      [88, 27],
      [90, 64],
      [10, 63],
    ][i];
    selected.forEach((f, j) => {
      if (set.has(f)) links.push([j + 1, nodes.length]);
    });
    nodes.push({
      x,
      y,
      label,
      color: "var(--gold)",
      Icon: Hash,
      action: () => {
        setFocus(label);
        move([0, 0]);
        setZoom(1);
      },
      role: "ref",
    });
  });
  return (
    <section className={"graph panel " + (full ? "expanded" : "")}>
      <div className="panelhead">
        <div className="flex items-center gap-2">
          <h2>{full ? "Connections" : "Knowledge graph"}</h2>
          <span className="counter">{nodes.length} nodes</span>
        </div>
        {!full && (
          <Button variant="ghost" size="sm" onClick={expand}>
            Explore graph <ArrowUpRight />
          </Button>
        )}
        {full && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => (id ? lookup(id[0]) : expand())}
          >
            View records
          </Button>
        )}
      </div>
      <div
        className="canvas"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX - pan[0], e.clientY - pan[1]];
        }}
        onPointerMove={(e) => {
          if (drag.current.length && e.buttons)
            move([e.clientX - drag.current[0], e.clientY - drag.current[1]]);
        }}
        onPointerUp={() => (drag.current = [])}
      >
        <div
          className="world"
          style={{
            transform:
              "translate(" +
              pan[0] +
              "px," +
              pan[1] +
              "px) scale(" +
              zoom +
              ")",
          }}
        >
          <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden>
            {links.map(([i, j]) => {
              const a = nodes[i],
                b = nodes[j],
                dx = (b.x - a.x) * 10,
                dy = (b.y - a.y) * 3;
              const x = a.x * 10,
                y = a.y * 3;
              return (
                <g key={i + "-" + j}>
                  <path
                    d={`M${x},${y} C${x + dx * 0.48},${y} ${x + dx * 0.52},${y + dy} ${x + dx},${y + dy}`}
                    stroke={i ? "var(--gold)" : "var(--chart-1)"}
                    strokeOpacity={i ? ".55" : ".74"}
                    strokeWidth="1.3"
                    vectorEffect="non-scaling-stroke"
                    fill="none"
                    strokeDasharray={i ? "4 4" : undefined}
                  />
                  <circle
                    cx={x + dx / 2}
                    cy={y + dy / 2}
                    r="2.6"
                    fill={i ? "var(--gold)" : "var(--highlight)"}
                  />
                </g>
              );
            })}
          </svg>
          {nodes.map(({ x, y, label, color, Icon, action, role }, i) => (
            <button
              key={i}
              type="button"
              className={"node " + role}
              style={
                {
                  left: x + "%",
                  top: y + "%",
                  "--tint": color,
                } as React.CSSProperties
              }
              onClick={action}
              title={label}
            >
              <i>
                <Icon />
              </i>
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="controls">
          <Tool
            title="Zoom out"
            onClick={() => setZoom((x) => Math.max(0.55, x - 0.15))}
          >
            <Minus />
          </Tool>
          <Tool
            title="Zoom in"
            onClick={() => setZoom((x) => Math.min(2.5, x + 0.15))}
          >
            <Plus />
          </Tool>
          <Tool
            title="Fit graph"
            onClick={() => {
              setZoom(1);
              move([0, 0]);
            }}
          >
            <Focus />
          </Tool>
        </div>
        <div className="legend">
          <span /> {id ? "Shared ID" : "Workspace"}
          <span />
          Source{" "}
          {neighbors.length > 0 && (
            <>
              <span />
              Related ID
            </>
          )}
        </div>
      </div>
    </section>
  );
}
