"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BOARD_FINISH_POSITION, BOARD_START_POSITION, TOTAL_BOARD_SPACES, boardPlots } from "@/lib/board";
import { createScenarioBoard } from "@/data/scenarioConfig";
import { createInvestmentMarket, INVESTMENT_PLOT_COUNT, INVESTMENT_SHARE_PRICE_MIN, INVESTMENT_SHARE_PRICE_MAX } from "@/data/investmentConfig";
import { BUSINESS_OPPORTUNITIES } from "@/data/businessConfig";
import { malaysianCompanies } from "@/data/malaysianCompanies";
import { scenarios } from "@/lib/scenarios";
import { ADMIN_CONTENT_KEY, getDefaultEditableContent, loadEditableContent, type EditableGameContent } from "@/data/adminContent";
import type { BoardPlot } from "@/lib/board";
import type { Player, Scenario } from "@/types/game";

type Snapshot = {
  players: Player[];
  currentPlayerIndex: number;
  round: number;
  gameStatus: string;
  isRolling: boolean;
  isMoving: boolean;
  microphoneEnabled: boolean;
  pendingRetry: { playerId: string; scenario: Scenario } | null;
};

type Tab = "overview" | "players" | "content" | "testing";
type VoteSimulation = "all-reject" | "majority-reject" | "split" | "majority-approve" | "all-approve";
type Diagnostic = { name: string; passed: boolean; detail: string };
const SNAPSHOT_KEY = "niagaquest-admin-snapshot";
const COMMAND_KEY = "niagaquest-admin-command";
const ACK_KEY = "niagaquest-admin-ack";

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [destination, setDestination] = useState(String(BOARD_FINISH_POSITION));
  const [scenarioId, setScenarioId] = useState(scenarios[0]?.id ?? "");
  const [lastAction, setLastAction] = useState("No actions sent yet");
  const [connected, setConnected] = useState(false);
  const [content, setContent] = useState<EditableGameContent>(() => getDefaultEditableContent());
  const [selectedPlotId, setSelectedPlotId] = useState(1);
  const [selectedScenarioId, setSelectedScenarioId] = useState(scenarios[0]?.id ?? "");
  const [contentStatus, setContentStatus] = useState("Changes are not saved yet.");
  const [voteSimulation, setVoteSimulation] = useState<VoteSimulation>("majority-reject");
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [diagnosticTime, setDiagnosticTime] = useState("");

  const refreshSnapshot = useCallback(() => {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) {
      setConnected(false);
      setSnapshot(null);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as Snapshot;
      if (!Array.isArray(parsed.players)) throw new Error("Invalid game snapshot");
      setSnapshot(parsed);
      setConnected(true);
      setSelectedPlayerId((current) =>
        parsed.players.some((player) => player.id === current)
          ? current
          : parsed.players[parsed.currentPlayerIndex]?.id ?? parsed.players[0]?.id ?? ""
      );
    } catch {
      setConnected(false);
      setSnapshot(null);
    }
  }, []);

  useEffect(() => {
    setContent(loadEditableContent());
    refreshSnapshot();
    const onStorage = (event: StorageEvent) => {
      if (event.key === SNAPSHOT_KEY) refreshSnapshot();
      if (event.key === ACK_KEY && event.newValue) {
        try {
          const ack = JSON.parse(event.newValue) as { id: string };
          setLastAction(`Command received by game tab · ${ack.id.slice(0, 8)}`);
        } catch { /* ignore malformed acknowledgement */ }
      }
    };
    window.addEventListener("storage", onStorage);
    const poll = window.setInterval(refreshSnapshot, 1500);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(poll);
    };
  }, [refreshSnapshot]);

  const selectedPlayer = useMemo(
    () => snapshot?.players.find((player) => player.id === selectedPlayerId),
    [snapshot, selectedPlayerId]
  );

  function sendCommand(command: Record<string, unknown>, label: string) {
    if (!connected) {
      setLastAction("Open the game in another tab first, then refresh this page.");
      return;
    }
    const payload = { ...command, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    window.localStorage.setItem(COMMAND_KEY, JSON.stringify(payload));
    setLastAction(`${label} · command sent`);
  }

  const currentPlayer = snapshot?.players[snapshot.currentPlayerIndex];
  const selectedPlot = content.plots.find((plot) => plot.id === selectedPlotId) ?? content.plots[0];
  const selectedScenario = content.scenarios.find((scenario) => scenario.id === selectedScenarioId) ?? content.scenarios[0];

  function updateSelectedPlot(patch: Partial<BoardPlot>) {
    setContent((current) => ({ ...current, plots: current.plots.map((plot) => plot.id === selectedPlotId ? { ...plot, ...patch } : plot) }));
    setContentStatus("Unsaved changes");
  }

  function updateSelectedScenario(patch: Partial<Scenario>) {
    setContent((current) => ({ ...current, scenarios: current.scenarios.map((scenario) => scenario.id === selectedScenarioId ? { ...scenario, ...patch } : scenario) }));
    setContentStatus("Unsaved changes");
  }

  function saveContent() {
    try {
      window.localStorage.setItem(ADMIN_CONTENT_KEY, JSON.stringify(content));
      setContentStatus("Saved. Start a new game or reload the game page to apply these changes.");
    } catch {
      setContentStatus("Could not save. Check available browser storage.");
    }
  }

  function resetContent() {
    const defaults = getDefaultEditableContent();
    setContent(defaults);
    window.localStorage.removeItem(ADMIN_CONTENT_KEY);
    setContentStatus("Restored default content.");
  }
  const finishedCount = snapshot?.players.filter((player) => player.status === "finished").length ?? 0;

  return (
    <main className="min-h-screen bg-[#0B1220] text-white">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="hidden w-64 shrink-0 border-r border-slate-700/70 bg-[#101B2D] p-6 md:flex md:flex-col">
          <div className="mb-10">
            <p className="text-[10px] font-black tracking-[0.28em] text-[#B67DDB]">NIAGAQUEST</p>
            <h1 className="mt-2 text-2xl font-black">Admin Console</h1>
            <p className="mt-1 text-xs text-slate-400">Game operations & testing</p>
          </div>
          <nav className="space-y-2">
            {([
              ["overview", "Overview", "▦"],
              ["players", "Players", "♙"],
              ["content", "Plot & content editor", "✎"],
              ["testing", "Game testing", "⚙"],
            ] as const).map(([id, label, glyph]) => (
              <button key={id} onClick={() => setTab(id)} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-bold transition ${tab === id ? "bg-[#B67DDB] text-[#292D62]" : "text-slate-300 hover:bg-slate-700/60"}`}>
                <span className="text-lg">{glyph}</span>{label}
              </button>
            ))}
          </nav>
          <div className="mt-auto space-y-3">
            <div className="rounded-xl border border-slate-700 bg-[#0B1422] p-3">
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-amber-400"}`} />
                {connected ? "Game connected" : "Waiting for game"}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">Keep the game open in another browser tab on the same device.</p>
            </div>
            <a href="/game" className="block rounded-xl border border-slate-600 px-4 py-3 text-center text-sm font-bold text-slate-200 hover:bg-slate-700/60">← Back to game</a>
          </div>
        </aside>

        <section className="min-w-0 flex-1 p-4 sm:p-7 lg:p-9">
          <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-black tracking-[0.25em] text-[#B67DDB]">CONTROL CENTER</p>
              <h2 className="mt-1 text-3xl font-black tracking-tight">{tab === "overview" ? "Overview" : tab === "players" ? "Player management" : tab === "content" ? "Plot & content editor" : "Game testing"}</h2>
              <p className="mt-1 text-sm text-slate-400">Monitor and test the current local game session.</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`rounded-full border px-3 py-1.5 text-xs font-bold ${connected ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" : "border-amber-400/40 bg-amber-400/10 text-amber-300"}`}>
                {connected ? "● Connected" : "● Not connected"}
              </span>
              <button onClick={refreshSnapshot} className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700/60">Refresh</button>
            </div>
          </header>

          <div className="mb-5 flex gap-2 overflow-x-auto md:hidden">
            {([ ["overview", "Overview"], ["players", "Players"], ["content", "Content"], ["testing", "Testing"] ] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-bold ${tab === id ? "bg-[#B67DDB] text-[#292D62]" : "bg-[#172438] text-slate-300"}`}>{label}</button>
            ))}
            <a href="/game" className="shrink-0 rounded-lg bg-[#172438] px-4 py-2 text-sm font-bold text-slate-300">Game ↗</a>
          </div>

          {!connected && (
            <div className="mb-6 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">
              <p className="font-bold">Game session not detected</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/80">Open <a className="underline" href="/game">the game page</a> in another tab using the same browser and device. This admin page communicates with that tab through local browser storage.</p>
            </div>
          )}

          {tab === "overview" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Players" value={snapshot?.players.length ?? "—"} detail="Players in current session" />
                <Metric label="Current round" value={snapshot?.round ?? "—"} detail="Round counter" />
                <Metric label="Finished players" value={snapshot ? `${finishedCount}/${snapshot.players.length}` : "—"} detail="Players reaching Finish" />
                <Metric label="Game status" value={snapshot?.gameStatus ?? "—"} detail={currentPlayer ? `Turn: ${currentPlayer.name}` : "Waiting for session"} />
              </div>
              <div className="mt-6 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
                <Panel title="Player overview" subtitle="Live player positions and status">
                  {snapshot?.players.length ? <PlayerTable players={snapshot.players} /> : <EmptyState />}
                </Panel>
                <Panel title="Session controls" subtitle="Quick checks for the connected game">
                  <div className="space-y-3">
                    <InfoRow label="Active player" value={currentPlayer?.name ?? "—"} />
                    <InfoRow label="Turn status" value={snapshot?.gameStatus ?? "—"} />
                    <InfoRow label="Movement" value={snapshot?.isMoving ? "In progress" : "Idle"} />
                    <InfoRow label="Microphone" value={snapshot ? (snapshot.microphoneEnabled ? "Enabled" : "Disabled") : "—"} />
                    <InfoRow label="Scenario retry" value={snapshot?.pendingRetry ? "Pending" : "None"} />
                  </div>
                  <button onClick={() => sendCommand({ type: "toggle-microphone" }, "Microphone setting")} disabled={!connected} className="mt-4 w-full rounded-xl bg-[#B67DDB] px-4 py-3 text-sm font-black text-[#292D62] disabled:opacity-40">Toggle microphone input</button>
                </Panel>
              </div>
            </>
          )}

          {tab === "players" && (
            <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
              <Panel title="All players" subtitle="Select a player to inspect their current game state">
                {snapshot?.players.length ? <PlayerTable players={snapshot.players} selectedId={selectedPlayerId} onSelect={setSelectedPlayerId} /> : <EmptyState />}
              </Panel>
              <Panel title="Player controls" subtitle="Apply test changes to the connected game">
                <label className="mb-1 block text-xs font-bold text-slate-300">Selected player</label>
                <select value={selectedPlayerId} onChange={(event) => setSelectedPlayerId(event.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white" disabled={!snapshot?.players.length}>
                  {snapshot?.players.map((player) => <option key={player.id} value={player.id}>{player.name} ({player.type.toUpperCase()})</option>)}
                </select>
                <div className="mt-4 rounded-xl border border-slate-700 bg-[#0B1422] p-4">
                  <p className="text-xs text-slate-400">Current position</p>
                  <p className="mt-1 text-2xl font-black">{selectedPlayer ? (selectedPlayer.position === BOARD_FINISH_POSITION ? "Finish" : selectedPlayer.position === BOARD_START_POSITION ? "Start" : `Space ${selectedPlayer.position}`) : "—"}</p>
                  <p className="mt-1 text-xs text-slate-400">Status: {selectedPlayer?.status ?? "—"}</p>
                </div>
                <label className="mb-1 mt-4 block text-xs font-bold text-slate-300">Move to position (0–36)</label>
                <input type="number" min={BOARD_START_POSITION} max={BOARD_FINISH_POSITION} value={destination} onChange={(event) => setDestination(event.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white" />
                <button disabled={!connected || !selectedPlayer || snapshot?.isMoving || snapshot?.isRolling || !Number.isInteger(Number(destination)) || Number(destination) < 0 || Number(destination) > BOARD_FINISH_POSITION} onClick={() => sendCommand({ type: "move-player", playerId: selectedPlayerId, destination: Number(destination) }, "Move player")} className="mt-3 w-full rounded-lg bg-[#B67DDB] px-4 py-3 text-sm font-black text-[#292D62] disabled:opacity-40">Move player</button>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button onClick={() => setDestination(String(BOARD_FINISH_POSITION))} className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200">Set Finish</button>
                  <button disabled={!connected || !selectedPlayer || snapshot?.isMoving || snapshot?.isRolling} onClick={() => sendCommand({ type: "reset-player", playerId: selectedPlayerId }, "Reset player")} className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-40">Reset to Start</button>
                </div>
              </Panel>
            </div>
          )}

          {tab === "content" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#B67DDB]/30 bg-[#B67DDB]/10 p-4 text-sm text-violet-100">
                Edit plot labels, descriptions, effects and scenario content. Changes are saved in this browser and loaded when a new game starts or the game page is refreshed. This prototype does not sync edits to other devices or players.
              </div>
              <div className="grid gap-5 xl:grid-cols-2">
                <Panel title="Board plot editor" subtitle={`${content.plots.length} board plots · edits plot display and effects`}>
                  <label className="mb-2 block text-xs font-bold text-slate-300">Select plot</label>
                  <select value={selectedPlotId} onChange={(event) => setSelectedPlotId(Number(event.target.value))} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white">
                    {content.plots.map((plot) => <option key={plot.id} value={plot.id}>Plot {plot.id} · {plot.type.toUpperCase()} · {plot.title}</option>)}
                  </select>
                  {selectedPlot && <div className="mt-4 space-y-3">
                    <InfoRow label="Plot number" value={String(selectedPlot.id)} />
                    <InfoRow label="Category" value={selectedPlot.type} />
                    <Field label="Plot title" value={selectedPlot.title} onChange={(value) => updateSelectedPlot({ title: value })} />
                    <TextField label="Plot description" value={selectedPlot.description} onChange={(value) => updateSelectedPlot({ description: value })} />
                    {(selectedPlot.type === "reward" || selectedPlot.type === "penalty") && <div className="grid grid-cols-3 gap-2">
                      <NumberField label="Money effect" value={selectedPlot.effect?.money ?? 0} onChange={(value) => updateSelectedPlot({ effect: { ...selectedPlot.effect, money: value } })} />
                      <NumberField label="Score effect" value={selectedPlot.effect?.score ?? 0} onChange={(value) => updateSelectedPlot({ effect: { ...selectedPlot.effect, score: value } })} />
                      <NumberField label="Move effect" value={selectedPlot.effect?.movement ?? 0} onChange={(value) => updateSelectedPlot({ effect: { ...selectedPlot.effect, movement: value } })} />
                    </div>}
                    {selectedPlot.type === "scenario" && <p className="rounded-lg bg-[#0B1422] p-3 text-xs text-slate-400">Linked scenario: {content.scenarios.find((scenario) => scenario.id === selectedPlot.scenarioId)?.title ?? selectedPlot.scenarioId ?? "Not assigned"}. Edit its question and response in Scenario Editor.</p>}
                  </div>}
                </Panel>
                <Panel title="Scenario editor" subtitle={`${content.scenarios.length} scenarios · edit prompts and NPC sample responses`}>
                  <label className="mb-2 block text-xs font-bold text-slate-300">Select scenario</label>
                  <select value={selectedScenarioId} onChange={(event) => setSelectedScenarioId(event.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white">
                    {content.scenarios.map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.title}</option>)}
                  </select>
                  {selectedScenario && <div className="mt-4 space-y-3">
                    <InfoRow label="Scenario ID" value={selectedScenario.id} />
                    <Field label="Scenario title" value={selectedScenario.title} onChange={(value) => updateSelectedScenario({ title: value })} />
                    <TextField label="Situation description" value={selectedScenario.description} onChange={(value) => updateSelectedScenario({ description: value })} />
                    <TextField label="Challenge question" value={selectedScenario.question} onChange={(value) => updateSelectedScenario({ question: value })} />
                    <TextField label="NPC sample answer" value={selectedScenario.npcAnswer} onChange={(value) => updateSelectedScenario({ npcAnswer: value })} />
                  </div>}
                </Panel>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-[#101B2D] p-4">
                <div><p className="text-sm font-bold">Content changes</p><p className="mt-1 text-xs text-slate-400">{contentStatus}</p></div>
                <div className="flex gap-2"><button onClick={resetContent} className="rounded-lg border border-slate-600 px-4 py-2.5 text-xs font-bold text-slate-200">Reset defaults</button><button onClick={saveContent} className="rounded-lg bg-[#B67DDB] px-5 py-2.5 text-xs font-black text-[#20234D]">Save content</button></div>
              </div>
            </div>
          )}

          {tab === "testing" && (
            <div className="space-y-5">
              <Panel title="Gameplay diagnostics" subtitle="Run local checks against the project configuration and current game snapshot">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-2xl text-sm leading-relaxed text-slate-300">These checks do not change the live game. They validate board setup, scenario assignment, investment data, business data and current player state.</p>
                  <button onClick={() => {
                    const scenarioBoard = createScenarioBoard(() => 0.42);
                    const scenarioIds = scenarioBoard.filter((plot) => plot.type === "scenario").map((plot) => plot.scenarioId);
                    const investmentPlots = boardPlots.filter((plot) => plot.type === "investment");
                    const companyIds = malaysianCompanies.map((company) => company.id);
                    const market = createInvestmentMarket();
                    const categoryCounts = (Object.keys({ scenario: 13, investment: 8, business: 6, reward: 4, penalty: 4 }) as Array<"scenario" | "investment" | "business" | "reward" | "penalty">).every((type) => boardPlots.filter((plot) => plot.type === type).length === ({ scenario: 13, investment: 8, business: 6, reward: 4, penalty: 4 }[type]));
                    const effectPlotsValid = boardPlots.filter((plot) => plot.type === "reward" || plot.type === "penalty").every((plot) => Boolean(plot.effect) && Object.values(plot.effect ?? {}).every((value) => typeof value === "number"));
                    const checks: Diagnostic[] = [
                      { name: "Board configuration", passed: boardPlots.length === TOTAL_BOARD_SPACES, detail: `${boardPlots.length} plots found; expected ${TOTAL_BOARD_SPACES}.` },
                      { name: "Plot category allocation", passed: categoryCounts, detail: "Checks the expected 13 scenarios, 8 investments, 6 businesses, 4 rewards and 4 penalties." },
                      { name: "Scenario assignment", passed: scenarioIds.length > 0 && scenarioIds.every(Boolean) && new Set(scenarioIds).size === scenarioIds.length, detail: `${scenarioIds.length} scenario plots have unique scenario assignments.` },
                      { name: "Investment market generation", passed: market.length === INVESTMENT_PLOT_COUNT && new Set(market.map((entry) => entry.companyId)).size === market.length && market.every((entry) => entry.sharePrice >= INVESTMENT_SHARE_PRICE_MIN && entry.sharePrice <= INVESTMENT_SHARE_PRICE_MAX), detail: `${market.length} unique companies assigned; all generated share prices checked against RM${INVESTMENT_SHARE_PRICE_MIN}–RM${INVESTMENT_SHARE_PRICE_MAX}.` },
                      { name: "Company database", passed: companyIds.length >= INVESTMENT_PLOT_COUNT && new Set(companyIds).size === companyIds.length, detail: `${companyIds.length} companies; IDs are ${new Set(companyIds).size === companyIds.length ? "unique" : "duplicated"}.` },
                      { name: "Business opportunities", passed: BUSINESS_OPPORTUNITIES.length > 0 && BUSINESS_OPPORTUNITIES.every((business) => business.purchasePrice > 0 && business.netIncomePerRound > 0 && boardPlots.some((plot) => plot.id === business.plotId && plot.type === "business")), detail: `${BUSINESS_OPPORTUNITIES.length} businesses checked for valid prices, income and plot links.` },
                      { name: "Reward and penalty effects", passed: effectPlotsValid, detail: "Checks that reward and penalty plots have numeric game effects." },
                      { name: "Player state", passed: !snapshot || snapshot.players.every((player) => Number.isInteger(player.position) && player.position >= BOARD_START_POSITION && player.position <= BOARD_FINISH_POSITION && Number.isFinite(player.money)), detail: snapshot ? `${snapshot.players.length} players checked for valid positions and cash values.` : "No live game connected; player-state check skipped." },
                    ];
                    setDiagnostics(checks);
                    setDiagnosticTime(new Date().toLocaleTimeString());
                  }} className="rounded-lg bg-[#B67DDB] px-5 py-3 text-sm font-black text-white shadow-sm hover:bg-[#C58BE8]">Run all tests</button>
                </div>
                {diagnostics.length > 0 && <div className="mt-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400"><span>{diagnostics.filter((item) => item.passed).length}/{diagnostics.length} checks passed</span><span>Last run: {diagnosticTime}</span></div>
                  {diagnostics.map((item) => <div key={item.name} className={`rounded-xl border p-3 ${item.passed ? "border-emerald-400/30 bg-emerald-400/5" : "border-rose-400/30 bg-rose-400/5"}`}><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-white">{item.name}</p><span className={`text-xs font-black ${item.passed ? "text-emerald-300" : "text-rose-300"}`}>{item.passed ? "PASS" : "FAIL"}</span></div><p className="mt-1 text-xs text-slate-300">{item.detail}</p></div>)}
                </div>}
              </Panel>

              <div className="grid gap-5 xl:grid-cols-2">
                <Panel title="Voting outcome simulation" subtitle="Preview different voting patterns in the connected game">
                  <label className="mb-2 block text-xs font-bold text-slate-300">Scenario</label>
                  <select value={scenarioId} onChange={(event) => setScenarioId(event.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white">
                    {scenarios.map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.title}</option>)}
                  </select>
                  <label className="mb-2 mt-4 block text-xs font-bold text-slate-300">Voting pattern</label>
                  <select value={voteSimulation} onChange={(event) => setVoteSimulation(event.target.value as VoteSimulation)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white">
                    <option value="all-reject">Unanimous rejection</option>
                    <option value="majority-reject">Majority rejection</option>
                    <option value="split">Even split (or closest possible)</option>
                    <option value="majority-approve">Majority approval</option>
                    <option value="all-approve">Unanimous approval</option>
                  </select>
                  <button disabled={!connected || !scenarioId || !snapshot?.players.length} onClick={() => sendCommand({ type: "simulate-vote-result", scenarioId, outcome: voteSimulation }, "Voting outcome simulation")} className="mt-4 w-full rounded-lg border-2 border-[#E8C9F8] bg-[#8E4DB8] px-4 py-3 text-sm font-black text-white hover:bg-[#A566CB] disabled:opacity-40">Show simulated voting result</button>
                  <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-relaxed text-amber-100/90">This opens a simulated result for the current player in the game tab. Selecting “Agree & Continue” will resolve the simulated outcome and advance the live game turn.</p>
                </Panel>

                <Panel title="Game controls" subtitle="Additional manual checks for a connected session">
                  <div className="rounded-xl border border-slate-700 bg-[#0B1422] p-4">
                    <div className="flex items-center justify-between gap-4"><div><p className="font-bold">Microphone input</p><p className="mt-1 text-xs text-slate-400">Allow speech-to-text during presentations.</p></div><button disabled={!connected} onClick={() => sendCommand({ type: "toggle-microphone" }, "Microphone setting")} className={`rounded-lg border px-4 py-2 text-xs font-black disabled:opacity-40 ${snapshot?.microphoneEnabled ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-200" : "border-slate-600 text-slate-300"}`}>{snapshot?.microphoneEnabled ? "ON" : "OFF"}</button></div>
                  </div>
                  <div className="mt-3 rounded-xl border border-slate-700 bg-[#0B1422] p-4"><p className="font-bold">Current session</p><p className="mt-1 text-xs text-slate-400">{snapshot ? `${snapshot.players.length} players · Round ${snapshot.round} · ${snapshot.gameStatus}` : "Connect a game tab to use live controls."}</p><p className="mt-2 text-xs text-slate-400">Position controls remain available under Player Management.</p></div>
                  <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-xs leading-relaxed text-amber-100/80">Testing controls affect the current local prototype. Keep the game and admin pages open in tabs on the same browser and device.</div>
                </Panel>
              </div>
            </div>
          )}

          <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/70 pt-4 text-xs text-slate-500">
            <span>{lastAction}</span>
            <span>NiagaQuest · Admin Console</span>
          </footer>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="rounded-2xl border border-slate-700 bg-[#101B2D] p-5"><p className="text-xs font-bold text-slate-400">{label}</p><p className="mt-2 text-3xl font-black">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>;
}

function Panel({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-slate-700 bg-[#101B2D] p-5"><div className="mb-4"><h3 className="text-lg font-black">{title}</h3><p className="mt-1 text-xs text-slate-400">{subtitle}</p></div>{children}</section>;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3 border-b border-slate-700/70 pb-2 text-sm last:border-0"><span className="text-slate-400">{label}</span><span className="font-bold text-slate-100">{value}</span></div>;
}

function PlayerTable({ players, selectedId, onSelect }: { players: Player[]; selectedId?: string; onSelect?: (id: string) => void }) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-700 text-[10px] uppercase tracking-wider text-slate-500"><th className="pb-3 pr-3">Player</th><th className="pb-3 pr-3">Type</th><th className="pb-3 pr-3">Position</th><th className="pb-3">Status</th></tr></thead><tbody>{players.map((player) => <tr key={player.id} onClick={() => onSelect?.(player.id)} className={`border-b border-slate-700/50 last:border-0 ${onSelect ? "cursor-pointer hover:bg-slate-700/30" : ""} ${selectedId === player.id ? "bg-[#B67DDB]/10" : ""}`}><td className="py-3 pr-3 font-bold">{player.name}</td><td className="py-3 pr-3 text-xs text-slate-400">{player.type.toUpperCase()}</td><td className="py-3 pr-3">{player.position === BOARD_FINISH_POSITION ? "Finish" : player.position === BOARD_START_POSITION ? "Start" : player.position}</td><td className="py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${player.status === "finished" ? "bg-emerald-400/10 text-emerald-300" : "bg-slate-700 text-slate-300"}`}>{player.status}</span></td></tr>)}</tbody></table></div>;
}

function EmptyState() {
  return <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">No game data available yet.</div>;
}


function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-xs font-bold text-slate-300">{label}<input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-2.5 text-sm font-normal text-white outline-none focus:border-[#B67DDB]" /></label>;
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-xs font-bold text-slate-300">{label}<textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} className="mt-1 w-full resize-y rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-2.5 text-sm font-normal leading-relaxed text-white outline-none focus:border-[#B67DDB]" /></label>;
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="block text-xs font-bold text-slate-300">{label}<input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-1 w-full min-w-0 rounded-lg border border-slate-600 bg-[#0B1422] px-2 py-2.5 text-sm font-normal text-white" /></label>;
}
