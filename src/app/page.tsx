"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/toaster";
import { toast } from "@/hooks/use-toast";
import {
  Activity,
  AlertTriangle,
  Banknote,
  Bomb,
  CheckCircle2,
  ChevronLeft,
  Crown,
  Flag,
  Gauge,
  Globe2,
  Handshake,
  Landmark,
  Newspaper,
  PartyPopper,
  Radio,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  TrendingDown,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import {
  NATION_FLAGS,
  NATION_NAMES_FA,
} from "@/lib/game/nations";
import type {
  ActionOption,
  Difficulty,
  GameState,
  NationId,
  NationState,
  TurnEvent,
  TurnResult,
} from "@/lib/game/types";

// ============================================================
// API helpers
// ============================================================

async function api<T>(
  path: string,
  init?: RequestInit & { params?: Record<string, string> },
): Promise<T> {
  const url = init?.params
    ? `${path}?${new URLSearchParams(init.params).toString()}`
    : path;
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      msg = j.error ?? msg;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

// ============================================================
// Main page
// ============================================================

export default function Home() {
  const [view, setView] = useState<"setup" | "game">("setup");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [actions, setActions] = useState<ActionOption[]>([]);
  const [lastResult, setLastResult] = useState<TurnResult | null>(null);
  const [loading, setLoading] = useState(false);

  const startGame = useCallback(
    async (nation: NationId, difficulty: Difficulty) => {
      setLoading(true);
      try {
        const res = await api<{
          sessionId: string;
          state: GameState;
        }>("/api/game/init", {
          method: "POST",
          body: JSON.stringify({ playerNation: nation, difficulty }),
        });
        setSessionId(res.sessionId);
        setState(res.state);
        setLastResult(null);
        // Fetch initial actions
        const cur = await api<{ state: GameState; actions: ActionOption[] }>(
          "/api/game/turn/current",
          { params: { sessionId: res.sessionId } },
        );
        setState(cur.state);
        setActions(cur.actions);
        setView("game");
      } catch (e) {
        toast({
          title: "خطا در راه‌اندازی بازی",
          description: (e as Error).message,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const submitAction = useCallback(
    async (action: ActionOption) => {
      if (!sessionId) return;
      setLoading(true);
      try {
        const res = await api<{
          state: GameState;
          result: TurnResult | null;
          nextActions: ActionOption[];
          gameOver: GameState["gameOver"];
        }>("/api/game/turn/process", {
          method: "POST",
          body: JSON.stringify({ sessionId, actionId: action.id }),
        });
        setState(res.state);
        setActions(res.nextActions);
        setLastResult(res.result);
        if (res.gameOver) {
          toast({
            title:
              res.gameOver.outcome === "win"
                ? "پیروزی!"
                : "پایان بازی",
            description: res.gameOver.reason,
            variant: res.gameOver.outcome === "win" ? "default" : "destructive",
          });
        }
      } catch (e) {
        toast({
          title: "خطا در پردازش نوبت",
          description: (e as Error).message,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [sessionId],
  );

  const resetGame = useCallback(() => {
    setSessionId(null);
    setState(null);
    setActions([]);
    setLastResult(null);
    setView("setup");
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-war-room">
      <Header state={state} />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6">
        {view === "setup" ? (
          <SetupScreen onStart={startGame} loading={loading} />
        ) : (
          state && (
            <GameScreen
              state={state}
              actions={actions}
              lastResult={lastResult}
              onSubmit={submitAction}
              loading={loading}
              onReset={resetGame}
            />
          )
        )}
      </main>
      <Footer />
      <Toaster />
    </div>
  );
}

// ============================================================
// Header
// ============================================================

function Header({ state }: { state: GameState | null }) {
  return (
    <header className="border-b border-border/60 bg-card/40 backdrop-blur sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-primary/15 border border-primary/30 flex items-center justify-center">
            <Globe2 className="w-5 h-5 text-primary" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold leading-tight">
              استراتژیک
            </span>
            <span className="text-[11px] text-muted-foreground leading-tight">
              شبیه‌ساز ژئوپلیتیک نوبتی
            </span>
          </div>
        </div>

        {state && (
          <div className="flex items-center gap-2 sm:gap-4 text-sm">
            <Badge variant="outline" className="gap-1.5">
              <Flag className="w-3.5 h-3.5" />
              {NATION_FLAGS[state.playerNation]}{" "}
              {NATION_NAMES_FA[state.playerNation]}
            </Badge>
            <Badge variant="outline" className="gap-1.5">
              <span className="text-muted-foreground">نوبت:</span>{" "}
              {state.turn}
            </Badge>
            <Badge variant="outline" className="gap-1.5">
              <Gauge className="w-3.5 h-3.5" />
              تنش جهانی: {Math.round(state.globalTension)}٪
            </Badge>
            {state.gameOver && (
              <Badge
                variant={
                  state.gameOver.outcome === "win" ? "default" : "destructive"
                }
                className="gap-1.5"
              >
                {state.gameOver.outcome === "win" ? (
                  <PartyPopper className="w-3.5 h-3.5" />
                ) : (
                  <Skull className="w-3.5 h-3.5" />
                )}
                {state.gameOver.outcome === "win" ? "پیروزی" : "شکست"}
              </Badge>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-auto border-t border-border/60 bg-card/30 py-3">
      <div className="max-w-7xl mx-auto px-4 text-center text-[11px] text-muted-foreground">
        شبیه‌سازی مبتنی بر مدل‌های اقتصادی-سیاسی. خروجی‌ها بدون سوگیری ایدئولوژیک
        محاسبه می‌شوند.
      </div>
    </footer>
  );
}

// ============================================================
// Setup screen
// ============================================================

const SETUP_NATIONS: Array<{ id: NationId; tagline: string }> = [
  { id: "iran", tagline: "تحریم‌شده، قدرت منطقه‌ای، انرژی" },
  { id: "usa", tagline: "هژمون جهانی، صادرکننده ارز" },
  { id: "china", tagline: "غول تولید، دارنده ذخایر ارزی" },
  { id: "russia", tagline: "تحریم‌شده، نیروی نظامی، انرژی" },
  { id: "israel", tagline: "فناوری پیشرفته، آمادگی بالا" },
  { id: "saudi", tagline: "صادرکننده نفت، پادشاهی" },
  { id: "turkey", tagline: "عضو ناتو، بحران تورم" },
];

function SetupScreen({
  onStart,
  loading,
}: {
  onStart: (n: NationId, d: Difficulty) => void;
  loading: boolean;
}) {
  const [nation, setNation] = useState<NationId>("iran");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");

  return (
    <div className="space-y-8">
      <section className="text-center space-y-3 max-w-2xl mx-auto pt-4">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          استراتژیک — شبیه‌سازی ژئوپلیتیک چندملیتی
        </h1>
        <p className="text-muted-foreground leading-relaxed">
          بازی نوبتی استراتژیک با ۷ کشور بازی‌پذیر. هر تصمیم شما بر اساس مدل‌های
          واقع‌گرایانه اقتصادی، سیاسی، نظامی و دیپلماتیک ارزیابی می‌شود. هفتاد
          و هشت متغیر حالت، ۶ گزینه متقابل در هر نوبت، و نویز اطلاعاتی ۲۰ تا ۳۰
          درصدی مشاوران شما.
        </p>
      </section>

      <section>
        <div className="flex items-center gap-2 mb-3">
          <Flag className="w-4 h-4 text-primary" />
          <h2 className="text-lg font-bold">انتخاب کشور</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {SETUP_NATIONS.map((n) => {
            const selected = nation === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setNation(n.id)}
                className={`text-right p-4 rounded-lg border transition-all ${
                  selected
                    ? "border-primary bg-primary/10 glow-amber"
                    : "border-border bg-card/50 hover:border-primary/40 hover:bg-card"
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-2xl leading-none">
                    {NATION_FLAGS[n.id]}
                  </span>
                  <span className="font-bold">{NATION_NAMES_FA[n.id]}</span>
                  {selected && (
                    <CheckCircle2 className="w-4 h-4 text-primary mr-auto" />
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  {n.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex items-center gap-2 mb-3">
          <Gauge className="w-4 h-4 text-primary" />
          <h2 className="text-lg font-bold">سطح دشواری</h2>
        </div>
        <div className="grid grid-cols-3 gap-3 max-w-xl">
          {(
            [
              {
                id: "easy" as Difficulty,
                title: "آسان",
                desc: "نویز کمتر، AI محتاط‌تر",
              },
              {
                id: "normal" as Difficulty,
                title: "متوسط",
                desc: "تعادل استاندارد",
              },
              {
                id: "hard" as Difficulty,
                title: "سخت",
                desc: "نویز بالا، AI تهاجمی",
              },
            ]
          ).map((d) => {
            const selected = difficulty === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDifficulty(d.id)}
                className={`text-right p-3 rounded-lg border transition-all ${
                  selected
                    ? "border-primary bg-primary/10 glow-amber"
                    : "border-border bg-card/50 hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{d.title}</span>
                  {selected && (
                    <CheckCircle2 className="w-4 h-4 text-primary" />
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {d.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex justify-center pt-2">
        <Button
          size="lg"
          onClick={() => onStart(nation, difficulty)}
          disabled={loading}
          className="min-w-56 text-base font-bold gap-2"
        >
          {loading ? "در حال راه‌اندازی..." : "شروع شبیه‌سازی"}
          {!loading && <ChevronLeft className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  );
}

// ============================================================
// Game screen
// ============================================================

function GameScreen({
  state,
  actions,
  lastResult,
  onSubmit,
  loading,
  onReset,
}: {
  state: GameState;
  actions: ActionOption[];
  lastResult: TurnResult | null;
  onSubmit: (a: ActionOption) => void;
  loading: boolean;
  onReset: () => void;
}) {
  const player = state.nations[state.playerNation];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: dashboard */}
      <div className="lg:col-span-8 space-y-4">
        <PlayerDashboard player={player} state={state} />

        {lastResult && (
          <ResultBanner result={lastResult} />
        )}

        {/* Action choices */}
        <Card className="border-primary/20">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" />
                <CardTitle className="text-base">
                  انتخاب اقدام نوبت {state.turn}
                </CardTitle>
              </div>
              <Badge variant="outline" className="text-[11px]">
                ۶ گزینه متقابل
              </Badge>
            </div>
            <CardDescription className="text-[12px]">
              تنها یک اقدام در هر نوبت مجاز است. برآورد مشاوران ممکن است به دلیل
              نویز اطلاعاتی نادرست باشد.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {actions.length === 0 ? (
              <div className="col-span-full text-center py-8 text-muted-foreground text-sm">
                {state.gameOver
                  ? "بازی به پایان رسیده است."
                  : "در حال آماده‌سازی گزینه‌ها..."}
              </div>
            ) : (
              actions.map((a) => (
                <ActionCard
                  key={a.id}
                  action={a}
                  onSubmit={() => onSubmit(a)}
                  disabled={loading || !!state.gameOver}
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right: events + relations + log */}
      <div className="lg:col-span-4 space-y-4">
        <RelationsPanel state={state} />
        <EventsPanel
          events={lastResult?.events ?? []}
          turn={state.turn}
        />
        <HistoryPanel history={state.history.slice(-6).reverse()} />
        <Button
          variant="outline"
          className="w-full"
          onClick={onReset}
        >
          شروع بازی جدید
        </Button>
      </div>
    </div>
  );
}

// ============================================================
// Player dashboard
// ============================================================

function PlayerDashboard({
  player,
  state,
}: {
  player: NationState;
  state: GameState;
}) {
  return (
    <Card className="glow-amber">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="text-3xl">{player.flag}</div>
            <div>
              <CardTitle className="text-xl">
                {player.name}
              </CardTitle>
              <CardDescription className="text-[12px]">
                قدرت ملی: {Math.round(nationalPowerDisplay(player))} از ۱۰۰
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            بازیکن
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="economy" className="w-full">
          <TabsList className="grid grid-cols-4 w-full mb-3">
            <TabsTrigger value="economy" className="text-xs gap-1">
              <Banknote className="w-3.5 h-3.5" />
              اقتصاد
            </TabsTrigger>
            <TabsTrigger value="politics" className="text-xs gap-1">
              <Landmark className="w-3.5 h-3.5" />
              سیاست
            </TabsTrigger>
            <TabsTrigger value="military" className="text-xs gap-1">
              <Shield className="w-3.5 h-3.5" />
              نظامی
            </TabsTrigger>
            <TabsTrigger value="tension" className="text-xs gap-1">
              <Activity className="w-3.5 h-3.5" />
              تنش
            </TabsTrigger>
          </TabsList>

          <TabsContent value="economy" className="space-y-2.5 mt-0">
            <StatRow
              label="تورم"
              value={player.economy.inflation}
              unit="٪"
              invert
              threshold={[20, 40, 60]}
              icon={<TrendingUp className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="رشد GDP"
              value={player.economy.gdpGrowth + 5}
              displayValue={`${player.economy.gdpGrowth.toFixed(1)}٪`}
              unit=""
              threshold={[3, 5, 7]}
              icon={<TrendingUp className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="بیکاری"
              value={player.economy.unemployment}
              unit="٪"
              invert
              threshold={[5, 10, 15]}
              icon={<TrendingDown className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="ذخایر ارزی"
              value={Math.min(player.economy.fxReserves, 100)}
              displayValue={`${Math.round(player.economy.fxReserves)} میلیارد $`}
              unit=""
              threshold={[30, 60, 100]}
              icon={<Banknote className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="شاخص تحریم"
              value={player.economy.sanctionIndex}
              unit="٪"
              invert
              threshold={[20, 50, 75]}
              icon={<AlertTriangle className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="ثبات ارز"
              value={player.economy.currencyStability}
              unit="٪"
              threshold={[30, 60, 85]}
              icon={<Gauge className="w-3.5 h-3.5" />}
            />
          </TabsContent>

          <TabsContent value="politics" className="space-y-2.5 mt-0">
            <StatRow
              label="انسجام رژیم"
              value={player.politics.regimeCohesion}
              unit="٪"
              threshold={[30, 60, 85]}
              icon={<Landmark className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="تأیید عمومی"
              value={player.politics.publicApproval}
              unit="٪"
              threshold={[30, 55, 75]}
              icon={<Crown className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="شاخص نارضایتی"
              value={player.politics.unrestIndex}
              unit="٪"
              invert
              threshold={[30, 55, 75]}
              icon={<AlertTriangle className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="فساد"
              value={player.politics.corruptionIndex}
              unit="٪"
              invert
              threshold={[30, 55, 75]}
              icon={<Skull className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="کنترل رسانه‌ای"
              value={player.politics.mediaControl}
              unit="٪"
              threshold={[30, 60, 85]}
              icon={<Radio className="w-3.5 h-3.5" />}
            />
          </TabsContent>

          <TabsContent value="military" className="space-y-2.5 mt-0">
            <StatRow
              label="بودجه دفاعی"
              value={Math.min(player.military.defenseBudget, 100)}
              displayValue={`${Math.round(player.military.defenseBudget)} میلیارد $`}
              unit=""
              threshold={[20, 50, 100]}
              icon={<Banknote className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="امتیاز قدرت"
              value={player.military.powerScore}
              unit=""
              threshold={[30, 60, 85]}
              icon={<Shield className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="آمادگی رزمی"
              value={player.military.readiness}
              unit="٪"
              threshold={[40, 65, 85]}
              icon={<Activity className="w-3.5 h-3.5" />}
            />
            <StatRow
              label="سطح تشدید"
              value={(player.military.escalationLevel / 5) * 100}
              displayValue={`${player.military.escalationLevel} از ۵`}
              unit=""
              invert
              threshold={[20, 40, 60]}
              icon={<Bomb className="w-3.5 h-3.5" />}
            />
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-muted-foreground">وضعیت هسته‌ای</span>
              <Badge variant="outline">
                {player.military.nuclearStatus === "armed"
                  ? "مسلح"
                  : player.military.nuclearStatus === "latent"
                    ? "نهفته"
                    : "ندارد"}
              </Badge>
            </div>
          </TabsContent>

          <TabsContent value="tension" className="space-y-3 mt-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">تنش جهانی</span>
                <span className="font-bold">
                  {Math.round(state.globalTension)}٪
                </span>
              </div>
              <Progress value={state.globalTension} className="h-2" />
              <p className="text-[11px] text-muted-foreground">
                میانگین تشدید نظامی و دشمنی دیپلماتیک در میان همه بازیگران.
              </p>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md bg-muted/40 p-2">
                <div className="text-muted-foreground">نوبت فعلی</div>
                <div className="font-bold text-base">{state.turn}</div>
              </div>
              <div className="rounded-md bg-muted/40 p-2">
                <div className="text-muted-foreground">دشواری</div>
                <div className="font-bold text-base">
                  {state.difficulty === "easy"
                    ? "آسان"
                    : state.difficulty === "normal"
                      ? "متوسط"
                      : "سخت"}
                </div>
              </div>
              <div className="rounded-md bg-muted/40 p-2 col-span-2">
                <div className="text-muted-foreground mb-1">ویژگی‌های ملی</div>
                <div className="flex flex-wrap gap-1.5">
                  {player.traits.map((t) => (
                    <Badge key={t} variant="secondary" className="text-[10px]">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function nationalPowerDisplay(p: NationState): number {
  const econ =
    (p.economy.gdp / 27000) * 25 + (p.economy.currencyStability / 100) * 5;
  const mil = (p.military.powerScore / 100) * 35;
  const pol =
    (p.politics.regimeCohesion / 100) * 12 +
    ((100 - p.politics.unrestIndex) / 100) * 8;
  const diplo =
    (p.relations.reduce((s, r) => s + r.score, 0) / p.relations.length / 100) *
    15;
  return Math.max(0, Math.min(100, econ + mil + pol + diplo));
}

function StatRow({
  label,
  value,
  unit,
  displayValue,
  invert = false,
  threshold,
  icon,
}: {
  label: string;
  value: number;
  unit: string;
  displayValue?: string;
  invert?: boolean;
  threshold: [number, number, number];
  icon?: React.ReactNode;
}) {
  // Color logic
  let color = "text-foreground";
  let barColor = "bg-primary";
  if (invert) {
    if (value >= threshold[2]) {
      color = "text-red-400";
      barColor = "bg-red-500";
    } else if (value >= threshold[1]) {
      color = "text-amber-400";
      barColor = "bg-amber-500";
    } else if (value >= threshold[0]) {
      color = "text-yellow-200";
      barColor = "bg-yellow-400";
    } else {
      color = "text-emerald-300";
      barColor = "bg-emerald-500";
    }
  } else {
    if (value >= threshold[2]) {
      color = "text-emerald-300";
      barColor = "bg-emerald-500";
    } else if (value >= threshold[1]) {
      color = "text-yellow-200";
      barColor = "bg-yellow-400";
    } else if (value >= threshold[0]) {
      color = "text-amber-400";
      barColor = "bg-amber-500";
    } else {
      color = "text-red-400";
      barColor = "bg-red-500";
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className={`font-bold ${color}`}>
          {displayValue ?? `${Math.round(value)}${unit}`}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all`}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

// ============================================================
// Action card
// ============================================================

const DOMAIN_META: Record<
  ActionOption["domain"],
  { label: string; icon: React.ReactNode; color: string }
> = {
  economic: {
    label: "اقتصادی",
    icon: <Banknote className="w-3.5 h-3.5" />,
    color: "text-emerald-300 border-emerald-500/40",
  },
  military: {
    label: "نظامی",
    icon: <Shield className="w-3.5 h-3.5" />,
    color: "text-red-300 border-red-500/40",
  },
  diplomatic: {
    label: "دیپلماتیک",
    icon: <Handshake className="w-3.5 h-3.5" />,
    color: "text-sky-300 border-sky-500/40",
  },
  domestic: {
    label: "داخلی",
    icon: <Landmark className="w-3.5 h-3.5" />,
    color: "text-amber-300 border-amber-500/40",
  },
  intelligence: {
    label: "اطلاعاتی",
    icon: <Radio className="w-3.5 h-3.5" />,
    color: "text-violet-300 border-violet-500/40",
  },
};

function ActionCard({
  action,
  onSubmit,
  disabled,
}: {
  action: ActionOption;
  onSubmit: () => void;
  disabled: boolean;
}) {
  const meta = DOMAIN_META[action.domain];
  return (
    <div
      className={`rounded-lg border ${meta.color} bg-card/50 p-3 flex flex-col gap-2 transition-all hover:bg-card`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className={`gap-1 ${meta.color} text-[10px]`}
          >
            {meta.icon}
            {meta.label}
          </Badge>
          {action.targetNation && (
            <Badge variant="outline" className="text-[10px]">
              هدف: {NATION_NAMES_FA[action.targetNation]}
            </Badge>
          )}
        </div>
      </div>
      <div className="font-bold text-sm leading-snug">{action.title}</div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {action.description}
      </p>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] mt-1">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">برآورد مشاور</span>
          <span className="font-semibold">{action.advisorEstimateLabel}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">ریسک واژگونی</span>
          <span className="font-semibold">{action.backfireRisk}٪</span>
        </div>
        {(action.cost.treasury ?? 0) > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">هزینه خزانه</span>
            <span className="font-semibold text-amber-300">
              {action.cost.treasury} میلیارد $
            </span>
          </div>
        )}
        {(action.cost.readiness ?? 0) > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">هزینه آمادگی</span>
            <span className="font-semibold text-red-300">
              -{action.cost.readiness}
            </span>
          </div>
        )}
        {(action.cost.politicalCapital ?? 0) > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">سرمایه سیاسی</span>
            <span className="font-semibold text-violet-300">
              -{action.cost.politicalCapital}
            </span>
          </div>
        )}
        {(action.cost.publicApproval ?? 0) > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">تأیید عمومی</span>
            <span className="font-semibold text-red-300">
              -{action.cost.publicApproval}
            </span>
          </div>
        )}
      </div>

      <Button
        size="sm"
        className="w-full mt-1"
        onClick={onSubmit}
        disabled={disabled}
      >
        اجرای اقدام
      </Button>
    </div>
  );
}

// ============================================================
// Result banner
// ============================================================

function ResultBanner({ result }: { result: TurnResult }) {
  return (
    <Card
      className={`border-l-4 ${
        result.success
          ? result.backfired
            ? "border-l-amber-500"
            : "border-l-emerald-500"
          : "border-l-red-500"
      }`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {result.success ? (
              result.backfired ? (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              )
            ) : (
              <XCircle className="w-4 h-4 text-red-400" />
            )}
            <CardTitle className="text-base">
              نتیجه نوبت {result.turn} — {result.actionTitle}
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className={
              result.success
                ? result.backfired
                  ? "text-amber-300 border-amber-500/40"
                  : "text-emerald-300 border-emerald-500/40"
                : "text-red-300 border-red-500/40"
            }
          >
            {result.success
              ? result.backfired
                ? "موفق با واژگونی"
                : "موفق"
              : "ناموفق"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm leading-relaxed">{result.narrative}</p>

        {result.intelligenceNoiseApplied && (
          <div className="rounded-md bg-amber-500/10 border border-amber-500/30 p-2 text-[11px] text-amber-200 flex items-start gap-2">
            <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              نویز اطلاعاتی فعال بود. برخی از برآوردهای مشاوران در این نوبت ممکن
              است نادرست باشد.
            </span>
          </div>
        )}

        {result.changes.length > 0 && (
          <div>
            <div className="text-[11px] text-muted-foreground mb-1.5">
              تغییرات حالت کشور شما:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.changes.slice(0, 12).map((c, i) => (
                <Badge
                  key={i}
                  variant="outline"
                  className={`text-[10px] ${
                    c.delta > 0
                      ? "text-emerald-300 border-emerald-500/40"
                      : c.delta < 0
                        ? "text-red-300 border-red-500/40"
                        : ""
                  }`}
                >
                  {translatePath(c.path)}: {c.delta > 0 ? "+" : ""}
                  {c.delta.toFixed(1)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {result.aiActions.length > 0 && (
          <div>
            <div className="text-[11px] text-muted-foreground mb-1.5">
              اقدامات سایر کشورها:
            </div>
            <ul className="space-y-1">
              {result.aiActions.map((a, i) => (
                <li
                  key={i}
                  className="text-[12px] flex items-start gap-1.5"
                >
                  <span className="text-base leading-none">
                    {NATION_FLAGS[a.nation]}
                  </span>
                  <span className="text-muted-foreground">{a.summary}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function translatePath(path: string): string {
  // e.g. "iran.economy.inflation" -> "تورم"
  const parts = path.split(".");
  const last = parts[parts.length - 1];
  const map: Record<string, string> = {
    inflation: "تورم",
    gdpGrowth: "رشد GDP",
    unemployment: "بیکاری",
    fxReserves: "ذخایر ارزی",
    tradeBalance: "تراز تجاری",
    sanctionIndex: "شاخص تحریم",
    currencyStability: "ثبات ارز",
    gdp: "GDP",
    regimeCohesion: "انسجام رژیم",
    publicApproval: "تأیید عمومی",
    unrestIndex: "نارضایتی",
    corruptionIndex: "فساد",
    mediaControl: "کنترل رسانه",
    defenseBudget: "بودجه دفاعی",
    powerScore: "قدرت نظامی",
    readiness: "آمادگی",
    escalationLevel: "سطح تشدید",
    globalTension: "تنش جهانی",
    iran: "ایران",
    usa: "آمریکا",
    china: "چین",
    russia: "روسیه",
    israel: "اسرائیل",
    saudi: "عربستان",
    turkey: "ترکیه",
  };
  if (parts.length === 3 && parts[1] === "relations") {
    return `روابط با ${map[parts[2]] ?? parts[2]}`;
  }
  return map[last] ?? last;
}

// ============================================================
// Relations panel
// ============================================================

function RelationsPanel({ state }: { state: GameState }) {
  const player = state.nations[state.playerNation];
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Handshake className="w-4 h-4 text-primary" />
          <CardTitle className="text-base">روابط دیپلماتیک</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {player.relations.map((r) => {
          const v = r.score;
          const color =
            v >= 70
              ? "text-emerald-300"
              : v >= 45
                ? "text-amber-300"
                : v >= 25
                  ? "text-orange-300"
                  : "text-red-300";
          const barColor =
            v >= 70
              ? "bg-emerald-500"
              : v >= 45
                ? "bg-amber-500"
                : v >= 25
                  ? "bg-orange-500"
                  : "bg-red-500";
          return (
            <div key={r.nation} className="flex items-center gap-2 text-xs">
              <span className="text-base w-5 text-center">
                {NATION_FLAGS[r.nation]}
              </span>
              <span className="w-16 shrink-0">
                {NATION_NAMES_FA[r.nation]}
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-muted/60 overflow-hidden">
                <div
                  className={`h-full ${barColor}`}
                  style={{ width: `${v}%` }}
                />
              </div>
              <span className={`w-10 text-left font-bold ${color}`}>
                {Math.round(v)}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

// ============================================================
// Events panel
// ============================================================

const EVENT_META: Record<
  TurnEvent["category"],
  { icon: React.ReactNode; color: string }
> = {
  economic: {
    icon: <Banknote className="w-3.5 h-3.5" />,
    color: "text-emerald-300",
  },
  political: {
    icon: <Landmark className="w-3.5 h-3.5" />,
    color: "text-amber-300",
  },
  military: {
    icon: <Shield className="w-3.5 h-3.5" />,
    color: "text-red-300",
  },
  diplomatic: {
    icon: <Handshake className="w-3.5 h-3.5" />,
    color: "text-sky-300",
  },
  intelligence: {
    icon: <Radio className="w-3.5 h-3.5" />,
    color: "text-violet-300",
  },
  media: {
    icon: <Newspaper className="w-3.5 h-3.5" />,
    color: "text-yellow-200",
  },
};

function EventsPanel({
  events,
  turn,
}: {
  events: TurnEvent[];
  turn: number;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-primary" />
            <CardTitle className="text-base">رویدادهای نوبت</CardTitle>
          </div>
          <Badge variant="outline" className="text-[10px]">
            نوبت {turn - 1}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2 text-center">
            رویداد پویایی برای این نوبت ثبت نشد.
          </p>
        ) : (
          <ScrollArea className="max-h-72 overflow-y-auto pr-1">
            <div className="space-y-2">
              {events.map((e) => {
                const meta = EVENT_META[e.category];
                return (
                  <div
                    key={e.id}
                    className="rounded-md border border-border/60 bg-muted/30 p-2"
                  >
                    <div className="flex items-start gap-2">
                      <span className={meta.color}>{meta.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[12px] font-semibold leading-snug">
                          {e.headline}
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                          {e.body}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px]">
                          <span className="text-muted-foreground">
                            {e.source}
                          </span>
                          <span className="text-muted-foreground">·</span>
                          <span
                            className={
                              e.reliability >= 70
                                ? "text-emerald-300"
                                : e.reliability >= 40
                                  ? "text-amber-300"
                                  : "text-red-300"
                            }
                          >
                            اعتبار: {e.reliability}٪
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================================
// History panel
// ============================================================

function HistoryPanel({ history }: { history: TurnResult[] }) {
  if (history.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-primary" />
          <CardTitle className="text-base">تاریخچه نوبت‌ها</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-56 overflow-y-auto pr-1">
          <ul className="space-y-1.5">
            {history.map((h, i) => (
              <li
                key={i}
                className="text-[11px] flex items-start gap-1.5 border-b border-border/40 pb-1.5 last:border-0"
              >
                <Badge
                  variant="outline"
                  className={`text-[10px] shrink-0 ${
                    h.success
                      ? h.backfired
                        ? "text-amber-300 border-amber-500/40"
                        : "text-emerald-300 border-emerald-500/40"
                      : "text-red-300 border-red-500/40"
                  }`}
                >
                  نوبت {h.turn}
                </Badge>
                <span className="text-muted-foreground leading-snug">
                  {h.actionTitle} —{" "}
                  {h.success
                    ? h.backfired
                      ? "موفق با واژگونی"
                      : "موفق"
                    : "ناموفق"}
                </span>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
