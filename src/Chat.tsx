import { useEffect, useState, useRef } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  FileStack,
  Plus,
  Square,
  Sparkles,
  LoaderCircle,
  ChevronRight,
  ListFilter,
  ReceiptText,
} from "lucide-react";
import { Model } from "./Model";
import { FileIcon } from "./Graph";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { contextFor, replyPlan, type Turn } from "./lib/chat";
import { sizeLabel, type Source } from "./lib/data";
import "./chat.css";
type Props = {
  revision: string;
  files: Source[];
  open: (f: Source, at?: string) => void;
  sample: boolean;
  visible: boolean;
};
const labels = {
  model: "Qwen · verify this draft",
  help: "Tsar",
  ledger: "Payment check",
  workspace: "Workspace",
  pending: "Thinking on this device…",
  error: "Tsar",
};
export function TsarChat({ revision, files, open, sample, visible }: Props) {
  const [input, set] = useState(""),
    [turns, update] = useState<Turn[]>([]);
  const box = useRef<HTMLTextAreaElement>(null),
    area = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const pending = turns.at(-1)?.kind === "pending";
  const [installed, ready] = useState<boolean>();
  useEffect(() => {
    if (!visible) return;
    box.current?.focus();
    const refresh = () =>
      window.tsar.model("status").then((s) => ready(s.installed));
    void refresh();
    const timer = setInterval(refresh, 2500);
    return () => clearInterval(timer);
  }, [visible]);
  const active = useRef(false);
  const previous = useRef(revision);
  const [refreshed, markRefreshed] = useState(false);
  useEffect(() => {
    if (previous.current !== revision) {
      previous.current = revision;
      markRefreshed(turns.length > 0);
      update([]);
    }
    return () => {
      generation.current++;
      if (active.current) void window.tsar.stop();
      active.current = false;
    };
  }, [revision]);
  useEffect(() => {
    const el = area.current;
    if (el && visible) el.scrollTop = el.scrollHeight;
  }, [turns, visible]);
  async function send(raw: string) {
    const question = raw.trim();
    if (!question || pending) return;
    set("");
    box.current?.focus();
    markRefreshed(false);
    const started = performance.now();
    const turn = replyPlan(files, question, turns);
    if (turn.kind !== "pending")
      turn.stats = {
        tokens: 0,
        speed: null,
        elapsed: performance.now() - started,
      };
    const past = turns.slice(-39);
    update([...past, turn]);
    if (turn.kind !== "pending") return;
    const token = ++generation.current;
    const finish = (
      answer: string,
      kind: Turn["kind"],
      tokens: number | null = null,
      speed: number | null = null,
    ) => {
      if (generation.current === token)
        update([
          ...past,
          {
            ...turn,
            answer,
            kind,
            stats: { tokens, speed, elapsed: performance.now() - started },
          },
        ]);
    };
    try {
      const status = await window.tsar.model("status");
      if (generation.current !== token) return;
      if (!status.installed) {
        finish(
          "Download Qwen below to chat about this. File counts and payment checks already work offline.",
          "error",
        );
        return;
      }
      const { evidence, recent } = contextFor(turn, turns);
      active.current = true;
      const text = await window.tsar.ask(question, evidence, recent);
      finish(text.text, "model", text.tokens, text.speed);
    } catch {
      finish(
        "I couldn’t finish that reply. Check the model in Settings and try again.",
        "error",
      );
    } finally {
      if (generation.current === token) active.current = false;
    }
  }
  function stop() {
    active.current = false;
    generation.current++;
    void window.tsar.stop();
    update((t) => [
      ...t.slice(0, -1),
      { ...t.at(-1)!, kind: "error", answer: "Reply stopped." },
    ]);
  }
  const suggestions = [
    { icon: FileStack, q: "How many files do we have?" },
    { icon: ListFilter, q: "List my files" },
    {
      icon: ReceiptText,
      q: sample ? "Did we pay INV-104 twice?" : "How many records are there?",
    },
  ];
  return (
    <section className="conversation" hidden={!visible}>
      <div className="chat-line">
        <div>
          <span className="dot" />{" "}
          {sample ? "Example workspace" : "My workspace"} <span>·</span>{" "}
          {files.length} {files.length === 1 ? "file" : "files"}
        </div>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending || (!turns.length && !input)}
          onClick={() => {
            update([]);
            set("");
            box.current?.focus();
          }}
        >
          <Plus />
          New chat
        </Button>
      </div>
      <div
        className="chat-scroll"
        ref={area}
        role="log"
        aria-label="Conversation"
        aria-live="polite"
      >
        {!turns.length && (
          <div className="intro">
            <div className="spark">
              <Sparkles size={25} />
            </div>
            <h2>What would you like to know?</h2>
            <p>
              {refreshed
                ? "Your files changed. I cleared the previous chat to keep answers current."
                : "Ask about your files or start a conversation with Tsar."}
            </p>
            <div className="suggest">
              {suggestions.map(({ icon: Icon, q }) => (
                <Button key={q} variant="outline" onClick={() => send(q)}>
                  <Icon />
                  {q}
                  <ArrowUpRight />
                </Button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn, i) => (
          <article key={i} className="exchange">
            <div className="question">{turn.question}</div>
            <div className="response">
              <img src="./mark.svg" alt="" />
              <div className="min-w-0 flex-1">
                <div className="attribution">
                  {turn.kind === "pending" && (
                    <LoaderCircle size={15} className="animate-spin" />
                  )}
                  {labels[turn.kind]}
                </div>
                <div className="chat-answer">
                  {turn.answer.split("\n").map((line, j) => (
                    <p key={j}>{line}</p>
                  ))}
                </div>
                {turn.stats && (
                  <p
                    className="metrics"
                    title="Generated tokens · generation rate · total time including loading and reading the prompt"
                  >
                    {turn.stats.tokens === null
                      ? "Token count unavailable"
                      : turn.stats.tokens === 0
                        ? "0 model tokens"
                        : turn.stats.tokens + " output tokens"}
                    {turn.stats.speed !== null &&
                      " · " + turn.stats.speed.toFixed(1) + " tok/s"}
                    {" · " +
                      (turn.stats.elapsed < 1
                        ? "<1 ms"
                        : turn.stats.elapsed < 1000
                          ? Math.round(turn.stats.elapsed) + " ms"
                          : (turn.stats.elapsed / 1000).toFixed(2) + " s") +
                      " total"}
                  </p>
                )}
                {turn.links.length > 0 && (
                  <div className="citations">
                    {turn.links.map(({ f, r }, j) => (
                      <Button
                        className="evidence-link"
                        variant="outline"
                        key={j}
                        onClick={() => open(f, r?.at)}
                      >
                        <FileIcon file={f} />
                        <span className="truncate">
                          {turn.kind === "model" ? "[" + (j + 1) + "] " : ""}
                          {f.locations?.[0]?.path ?? f.name}
                        </span>
                        <span>{r?.at ?? sizeLabel(f.size)}</span>
                        <ChevronRight />
                      </Button>
                    ))}
                  </div>
                )}
                {turn.kind === "workspace" &&
                  turn.scope &&
                  turn.scope.length > turn.links.length && (
                    <p className="hint">
                      First 30 shown. Open Data sources for all files.
                    </p>
                  )}
                {turn.kind === "error" && i === turns.length - 1 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => send(turn.question)}
                  >
                    Try again
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {installed === false && (
        <div className="model-setup">
          <Model>
            <span>Ready</span>
          </Model>
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) void send(input);
        }}
      >
        <Textarea
          aria-label="Message Tsar"
          placeholder={turns.length ? "Ask a follow-up…" : "Message Tsar…"}
          ref={box}
          value={input}
          onChange={(e) => set(e.target.value)}
          maxLength={600}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        <div className="composer-actions">
          <span>
            <Sparkles size={14} />
            {installed ? "Qwen2.5 · On device" : "Local workspace"}{" "}
          </span>
          <span className="chat-hint">Shift + Enter for a new line</span>
          {pending ? (
            <Button
              key="stop"
              aria-label="Stop reply"
              type="button"
              onClick={stop}
              size="icon"
            >
              <Square />
            </Button>
          ) : (
            <Button
              key="send"
              type="submit"
              aria-label="Send message"
              size="icon"
              disabled={!input.trim()}
            >
              <ArrowUp />
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
