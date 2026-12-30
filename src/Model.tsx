import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Download, Sparkles } from "lucide-react";
export function Model({ children }: { children?: React.ReactNode }) {
  const [state, set] =
    useState<Awaited<ReturnType<typeof window.tsar.model>>>();
  const [confirm, remove] = useState(false);
  useEffect(() => {
    let alive = true;
    const refresh = () =>
      window.tsar.model("status").then((d) => {
        if (alive) set(d);
      });
    void refresh();
    const timer = setInterval(refresh, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  const send = async (action: string) => {
    remove(false);
    set(await window.tsar.model(action));
  };
  if (!state) return <p className="hint">Checking local model…</p>;
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="flex items-center gap-2">
            <Sparkles size={16} />
            Qwen2.5 0.5B Instruct
          </h2>
          <p className="hint">
            {state.installed
              ? "On device · Q2_K · CPU"
              : "415 MB · Q2_K · Hugging Face · Apache 2.0"}
          </p>
        </div>
        {state.installed ? (
          (children ?? (
            <Button
              variant="outline"
              disabled={state.busy}
              onClick={() => (confirm ? send("remove") : remove(true))}
            >
              {confirm ? "Confirm removal" : "Remove model"}
            </Button>
          ))
        ) : state.progress === null ? (
          <Button variant="outline" onClick={() => send("download")}>
            <Download />
            Download Qwen
          </Button>
        ) : (
          <Button variant="outline" onClick={() => send("pause")}>
            Pause · {state.progress}%
          </Button>
        )}
      </div>
      {state.progress !== null && <Progress value={state.progress} />}
      {state.problem && (
        <p role="status" className="warn">
          {state.problem}
        </p>
      )}
      {children && (
        <p className="hint">
          Explain uses up to six matches on this device. Small models can make
          mistakes. Check each cited record.
        </p>
      )}
    </section>
  );
}
