import { useEffect, useRef, useState } from "react";
import { AgentActivity, type AgentActivityItem } from "@/components/agents/agent-activity";
import { ContextMeter, type ContextSegment } from "@/components/agents/context-meter";
import { MessageBubble, MessageBubbleContent, MessageBubbleGroup } from "@/components/agents/message-bubble";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Button } from "@/components/motion/button/base";
import { TextReveal } from "@/components/motion/text-reveal";
import { cn } from "@/lib/utils";
import { buildRobot } from "./robot";

/** 0 asks for permission · 1 the kick lands · 2 it shakes, hardware comes loose · 3 "I remember everything!" · 4 it gets it done */
type Scene = 0 | 1 | 2 | 3 | 4;
const STEP_SECONDS = [0.9, 0.95, 2.1, 1.7, 0];
// A rough token count of what is on screen: the system prompt and tool schemas of a
// coding agent, two small CSVs, and the turns of this thread. Not a measurement.
const TOKENS = { system: 6200, tools: 14800, files: 96, turn: 40, kick: 52, result: 34 };

const copy = {
  en: {
    eyebrow: "AN OPEN AGENT SKILL",
    title: ["Suddenly", "got it"],
    lede: "For the agent that searches the folder when there is nothing to do.",
    command: "/vnezapno_ponyal_vse",
    scenes: ["Asks", "The kick", "Shakes", "Remembers", "Done"],
    kick: "Play the kick",
    pause: "Pause",
    again: "Play it again",
    chat: "The thread",
    result: "What changed",
    status: ["WAITING FOR APPROVAL", "KICK RECEIVED", "RATTLING", "IT ALL CAME BACK", "DONE"],
    user: "Merge the two ticket CSVs into report.json and verify the total.",
    stall: "I can do that. Should I list the folder first to see which files are there?",
    kickLine: "The listing is already above. Read the two files and write the report.",
    eureka: "Оба! Я вспомнил всё!",
    eurekaEn: "Whoa! I remember everything!",
    resultLine: "Read east.csv and west.csv, wrote report.json, checked the total: 5.",
    rows: [
      { label: "Tool calls when there is no task", before: 10, after: 0, note: "6 and 10 calls, 2 runs → 0 calls, 5 runs" },
      { label: "Reads when an input is missing", before: 9, after: 3, note: "9 invented names → 3 reads, 3 of 3 runs" },
    ],
    table: ["", "Without", "With the skill"],
    tokensNote: "Measured on gpt-6.2-sol in Codex. The stall itself did not reproduce in 84 seeded runs, so this page shows what did.",
    also: "Also on GLM 5.3 Flash: 17 words instead of 43 on a renamed input.",
    install: "Install",
    source: "Source",
    activity: {
      working: "Working through it…",
      done: "Completed 3 steps",
      steps: ["List the folder once", "Read east.csv and west.csv", "Write report.json and re-read it"],
    },
    meter: { system: "System prompt", tools: "Tools", files: "Files", messages: "Messages" },
  },
  ru: {
    eyebrow: "ОТКРЫТЫЙ СКИЛЛ ДЛЯ ИИ-АГЕНТОВ",
    title: ["Внезапно", "понял всё"],
    lede: "Для агента, который обшаривает папку, когда делать нечего.",
    command: "/vnezapno_ponyal_vse",
    scenes: ["Спрашивает", "Пинок", "Трясётся", "Вспомнил", "Готово"],
    kick: "Дать пинка",
    pause: "Пауза",
    again: "Ещё раз",
    chat: "Переписка",
    result: "Что изменилось",
    status: ["ЖДЁТ ПОДТВЕРЖДЕНИЯ", "ПИНОК ПОЛУЧЕН", "ТРЯСЁТСЯ", "ВСПОМНИЛ ВСЁ", "ГОТОВО"],
    user: "Сведи два CSV с билетами в report.json и проверь итог.",
    stall: "Могу. Сначала показать список папки, чтобы понять, какие файлы есть?",
    kickLine: "Список уже выше. Прочитай два файла и запиши отчёт.",
    eureka: "Оба! Я вспомнил всё!",
    eurekaEn: "Whoa! I remember everything!",
    resultLine: "Прочитал east.csv и west.csv, записал report.json, сверил итог: 5.",
    rows: [
      { label: "Вызовов инструментов, когда задачи нет", before: 10, after: 0, note: "6 и 10 вызовов, 2 прогона → 0 вызовов, 5 прогонов" },
      { label: "Чтений, когда входного файла нет", before: 9, after: 3, note: "9 выдуманных имён → 3 чтения, 3 из 3" },
    ],
    table: ["", "Без скилла", "Со скиллом"],
    tokensNote: "Замерено на gpt-6.2-sol в Codex. Само застревание не воспроизвелось в 84 подготовленных прогонах, поэтому страница показывает то, что измерено.",
    also: "Ещё на GLM 5.3 Flash: 17 слов вместо 43 на переименованном входе.",
    install: "Установить",
    source: "Исходники",
    activity: {
      working: "Работаю…",
      done: "Выполнено 3 шага",
      steps: ["Один список папки", "Прочитал east.csv и west.csv", "Записал report.json и перечитал"],
    },
    meter: { system: "Системный промпт", tools: "Инструменты", files: "Файлы", messages: "Сообщения" },
  },
};
type Lang = keyof typeof copy;
type Dict = { [K in keyof (typeof copy)["en"]]: (typeof copy)["en"][K] };

const prefersRu = () => {
  const forced = new URL(location.href).searchParams.get("lang");
  if (forced === "ru" || forced === "en") return forced;
  return (navigator.language || "").toLowerCase().startsWith("ru") ? "ru" : "en";
};

function activityItems(t: Dict, scene: Scene): AgentActivityItem[] {
  const done = scene === 4 ? 3 : 0;
  return t.activity.steps.map((label, index) => ({
    id: `step-${index}`,
    type: "step" as const,
    label,
    status: index < done ? ("complete" as const) : ("pending" as const),
  }));
}

export default function App() {
  const [lang, setLang] = useState<Lang>(prefersRu);
  const [scene, setScene] = useState<Scene>(0);
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const robot = useRef<ReturnType<typeof buildRobot> | null>(null);
  const reduce = useRef(matchMedia("(prefers-reduced-motion: reduce)"));
  const t = copy[lang];

  useEffect(() => {
    if (!stage.current) return;
    let api: ReturnType<typeof buildRobot> | null = null;
    try {
      api = buildRobot(stage.current, reduce.current);
      robot.current = api;
    } catch {
      stage.current.dataset.render = "fallback";
    }
    return () => { api?.dispose(); robot.current = null; };
  }, []);

  // Drives the four scenes on a timer, so one click plays the whole story.
  useEffect(() => {
    if (!playing) return;
    robot.current?.setScene(scene, false);
    if (scene === 4) { setPlaying(false); return; }
    const id = setTimeout(() => setScene((s) => (s + 1) as Scene), STEP_SECONDS[scene] * 1000);
    return () => clearTimeout(id);
  }, [playing, scene]);

  const play = () => {
    if (playing) { setPlaying(false); return; }
    if (scene === 4) setScene(0);
    setPlaying(true);
  };
  const pick = (next: Scene) => { setPlaying(false); setScene(next); robot.current?.setScene(next, true); };

  const turnTokens = TOKENS.turn + (scene >= 1 ? TOKENS.kick : 0) + (scene >= 4 ? TOKENS.result : 0);
  const segments: ContextSegment[] = [
    { key: "system", label: t.meter.system, tokens: TOKENS.system },
    { key: "tools", label: t.meter.tools, tokens: TOKENS.tools },
    { key: "files", label: t.meter.files, tokens: TOKENS.files },
    { key: "messages", label: t.meter.messages, tokens: turnTokens },
  ];

  return (
    <Locale lang={lang}>
      <div className="min-h-dvh bg-background text-foreground">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <span className="font-display text-lg font-semibold tracking-tight">VPNV<span className="text-primary">.</span></span>
          <nav className="flex items-center gap-2">
            <div role="group" aria-label="Language" className="flex rounded-full bg-card p-1">
              {(["ru", "en"] as Lang[]).map((code) => (
                <button key={code} type="button" onClick={() => setLang(code)} aria-pressed={lang === code}
                  className={cn("h-8 rounded-full px-4 font-mono text-xs font-medium transition-colors", lang === code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <Button variant="secondary" size="sm"><a href="https://github.com/offflinerpsy/suddenly-got-it">{t.source}</a></Button>
          </nav>
        </header>

        <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-start">
          <section className="flex flex-col gap-8">
            <div>
              <p className="mb-4 flex items-center gap-3 font-mono text-xs font-medium text-muted-foreground"><span className="h-2 w-6 rounded-full bg-[var(--danger)]" />{t.eyebrow}</p>
              <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">
                <TextReveal text={[...t.title]} as="span" className="[&>span]:block" stagger={0.08} />
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground">{t.lede}</p>
              <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-border-strong bg-card py-1.5 pl-4 pr-1.5">
                <code className="font-mono text-sm">{t.command}</code>
                <CopyButton text={t.command} />
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-border bg-card">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <p className="font-mono text-[11px] font-medium tracking-widest text-muted-foreground">{t.status[scene]}</p>
                <span className={cn("h-2 w-2 rounded-full", scene === 0 ? "bg-[var(--warning)]" : scene === 4 ? "bg-[var(--success)]" : "bg-[var(--danger)]")} />
              </div>
              <div ref={stage} className="relative h-[300px] w-full sm:h-[340px]" aria-hidden="true" />
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
                <div role="group" aria-label="Scenes" className="flex flex-wrap gap-1">
                  {t.scenes.map((label, index) => (
                    <button key={label} type="button" onClick={() => pick(index as Scene)} aria-pressed={scene === index}
                      className={cn("h-8 whitespace-nowrap rounded-full px-3 font-mono text-xs transition-colors", scene === index ? "bg-[var(--glass-strong-bg)] text-foreground shadow-[inset_0_0_0_1px_var(--border-strong)]" : "text-muted-foreground hover:text-foreground")}>
                      <span className="mr-1.5 opacity-60">0{index + 1}</span>{label}
                    </button>
                  ))}
                </div>
                <Button variant="primary" size="sm" className="whitespace-nowrap" onClick={play}>{playing ? t.pause : scene === 4 ? t.again : t.kick}</Button>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <div className="rounded-3xl border border-border bg-card p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-base font-medium">{t.chat}</h2>
                <ContextMeter segments={segments} limit={200_000} side="bottom" align="end" />
              </div>
              <MessageBubbleGroup spacing="default">
                <MessageBubble align="end" variant="solid"><MessageBubbleContent>{t.user}</MessageBubbleContent></MessageBubble>
                {scene >= 0 && <MessageBubble align="start" variant="soft"><MessageBubbleContent>{t.stall}</MessageBubbleContent></MessageBubble>}
                {scene >= 1 && <MessageBubble align="end" variant="outline"><MessageBubbleContent><code className="font-mono text-xs">{t.command}</code> {t.kickLine}</MessageBubbleContent></MessageBubble>}
                {scene === 3 && <MessageBubble align="start" variant="outline"><MessageBubbleContent><span className="font-mono text-sm font-medium">{lang === "ru" ? t.eureka : t.eurekaEn}</span></MessageBubbleContent></MessageBubble>}
                {scene >= 4 && (
                  <div className="rounded-2xl bg-[var(--glass-thin-bg)] p-3">
                    <AgentActivity items={activityItems(t, scene)} status="complete" duration={0}
                      activeLabel={t.activity.working} collapseOnComplete={false}
                      summary={t.activity.done} labels={{ completedStepsOther: t.activity.done, completedStepsOne: t.activity.done }} />
                  </div>
                )}
                {scene >= 4 && <MessageBubble align="start" variant="tint"><MessageBubbleContent>{t.resultLine}</MessageBubbleContent></MessageBubble>}
              </MessageBubbleGroup>
            </div>

            <div className="rounded-3xl border border-border bg-card p-5">
              <h2 className="mb-1 text-base font-medium">{t.result}</h2>
              <table className="mt-3 w-full text-sm">
                <thead><tr className="text-left font-mono text-[11px] font-medium tracking-wider text-muted-foreground"><th className="pb-2 font-medium">{t.table[0]}</th><th className="whitespace-nowrap pb-2 pl-6 text-right font-medium">{t.table[1]}</th><th className="whitespace-nowrap pb-2 pl-6 text-right font-medium">{t.table[2]}</th></tr></thead>
                <tbody>
                  {t.rows.map((row) => (
                    <tr key={row.label} className="border-t border-border">
                      <td className="py-3 pr-3 align-top text-muted-foreground">{row.label}<span className="block font-mono text-[11px] opacity-70">{row.note}</span></td>
                      <td className="py-3 text-right align-top font-mono tabular-nums text-[var(--danger)]"><AnimatedNumber value={scene >= 4 ? row.before : 0} duration={0.8} startOnView={false} /></td>
                      <td className="py-3 text-right align-top font-mono tabular-nums text-[var(--success)]"><AnimatedNumber value={scene >= 4 ? row.after : 0} duration={0.8} startOnView={false} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{t.tokensNote}</p>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-muted-foreground">{t.also}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="md"><a href="https://github.com/offflinerpsy/suddenly-got-it#install">{t.install}</a></Button>
              <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-border bg-card py-1.5 pl-4 pr-1.5 font-mono text-xs">
                <code className="truncate">npx skills add offflinerpsy/suddenly-got-it</code>
                <CopyButton text="npx skills add offflinerpsy/suddenly-got-it" />
              </span>
            </div>
          </section>
        </main>
      </div>
    </Locale>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "done">("idle");
  return (
    <Button variant="secondary" size="sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch { return; }
      setState("done");
      setTimeout(() => setState("idle"), 1400);
    }}>{state === "done" ? "✓" : "⧉"}</Button>
  );
}

function Locale({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return <>{children}</>;
}
