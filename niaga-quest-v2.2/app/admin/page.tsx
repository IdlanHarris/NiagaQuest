"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BOARD_FINISH_POSITION, BOARD_START_POSITION } from "@/lib/board";
import { scenarios } from "@/lib/scenarios";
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

type Tab = "overview" | "players" | "testing";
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
              <h2 className="mt-1 text-3xl font-black tracking-tight">{tab === "overview" ? "Overview" : tab === "players" ? "Player management" : "Game testing"}</h2>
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
            {([ ["overview", "Overview"], ["players", "Players"], ["testing", "Testing"] ] as const).map(([id, label]) => (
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

          {tab === "testing" && (
            <div className="grid gap-5 xl:grid-cols-2">
              <Panel title="Scenario retry test" subtitle="Simulate a rejected scenario and verify the retry flow">
                <label className="mb-1 block text-xs font-bold text-slate-300">Player</label>
                <select value={selectedPlayerId} onChange={(event) => setSelectedPlayerId(event.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white">
                  {snapshot?.players.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
                </select>
                <label className="mb-1 mt-4 block text-xs font-bold text-slate-300">Scenario</label>
                <select value={scenarioId} onChange={(event) => setScenarioId(event.target.value)} className="w-full rounded-lg border border-slate-600 bg-[#0B1422] px-3 py-3 text-sm text-white">
                  {scenarios.map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.title}</option>)}
                </select>
                <button disabled={!connected || !selectedPlayerId || !scenarioId} onClick={() => sendCommand({ type: "simulate-retry", playerId: selectedPlayerId, scenarioId }, "Simulate rejected scenario")} className="mt-4 w-full rounded-lg bg-[#B67DDB] px-4 py-3 text-sm font-black text-[#292D62] disabled:opacity-40">Simulate rejected scenario</button>
                <div className="mt-4 rounded-xl border border-slate-700 bg-[#0B1422] p-4">
                  <p className="text-[10px] font-black tracking-widest text-[#B67DDB]">PENDING RETRY</p>
                  {snapshot?.pendingRetry ? <><p className="mt-2 font-bold">{snapshot.players.find((player) => player.id === snapshot.pendingRetry?.playerId)?.name ?? "Unknown player"}</p><p className="mt-1 text-sm text-slate-400">{snapshot.pendingRetry.scenario.title}</p><button onClick={() => sendCommand({ type: "clear-retry" }, "Clear pending retry")} className="mt-3 rounded-lg border border-red-400/40 px-3 py-2 text-xs font-bold text-red-200">Clear pending retry</button></> : <p className="mt-2 text-sm text-slate-400">No pending retry.</p>}
                </div>
              </Panel>
              <Panel title="Game settings" subtitle="Prototype-level controls">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-700 bg-[#0B1422] p-4">
                  <div><p className="font-bold">Microphone input</p><p className="mt-1 text-xs text-slate-400">Allow speech-to-text during presentations.</p></div>
                  <button disabled={!connected} onClick={() => sendCommand({ type: "toggle-microphone" }, "Microphone setting")} className={`rounded-lg border px-4 py-2 text-xs font-black disabled:opacity-40 ${snapshot?.microphoneEnabled ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-200" : "border-slate-600 text-slate-300"}`}>{snapshot?.microphoneEnabled ? "ON" : "OFF"}</button>
                </div>
                <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-xs leading-relaxed text-amber-100/80">These controls are intended for testing the current local prototype. The admin page and game must remain open in tabs on the same browser and device. This is not a multi-user server control panel.</div>
              </Panel>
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
