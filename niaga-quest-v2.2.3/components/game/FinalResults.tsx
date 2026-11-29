"use client";

import type { BusinessOwnership, InvestmentMarketEntry, Player } from "@/types/game";
import { calculateFinalScores, FINAL_SCORE_RM_PER_POINT } from "@/lib/finalScoring";

interface FinalResultsProps {
  players: Player[];
  investmentMarket: InvestmentMarketEntry[];
  businessOwnerships: BusinessOwnership[];
  onRestart: () => void;
}

const money = (amount: number) => `RM${amount.toLocaleString("en-MY")}`;

export default function FinalResults({
  players,
  investmentMarket,
  businessOwnerships,
  onRestart,
}: FinalResultsProps) {
  const rankedPlayers = calculateFinalScores(players, investmentMarket, businessOwnerships);
  const champion = rankedPlayers[0];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050B14]/90 p-4 backdrop-blur-md">
      <section role="dialog" aria-modal="true" aria-labelledby="final-results-title" className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-amber-300/40 bg-[#101B2D] p-6 shadow-2xl sm:p-8">
        <div className="text-center">
          <span className="inline-flex rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-[10px] font-black tracking-[0.2em] text-emerald-200">GAME COMPLETED</span>
          <h2 id="final-results-title" className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">Final Results</h2>
          <p className="mt-2 text-sm text-slate-400">The champion is determined by achievement points, final net worth and finish bonus.</p>
        </div>

        {champion && (
          <div className="mt-7 rounded-2xl border border-amber-300/50 bg-amber-300/10 p-5 text-center">
            <p className="text-3xl">🏆</p>
            <p className="mt-2 text-[10px] font-black uppercase tracking-[0.2em] text-amber-200">NiagaQuest Champion</p>
            <h3 className="mt-1 text-2xl font-black text-white">{champion.player.name}</h3>
            <p className="mt-1 text-lg font-black text-amber-200">{champion.totalScore} total points</p>
            <p className="mt-1 text-xs text-slate-300">Net worth: {money(champion.netWorth)}</p>
          </div>
        )}

        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-700">
          <div className="grid grid-cols-[34px_minmax(0,1fr)_65px_90px] gap-2 bg-[#172438] px-3 py-3 text-[9px] font-black uppercase tracking-[0.1em] text-slate-400 sm:grid-cols-[48px_minmax(0,1.5fr)_85px_100px_100px_90px] sm:px-4">
            <span>Rank</span><span>Player</span><span className="text-right">Points</span><span className="hidden text-right sm:block">Net worth</span><span className="hidden text-right sm:block">Finish bonus</span><span className="text-right">Cash</span>
          </div>
          {rankedPlayers.map((result, index) => (
            <div key={result.player.id} className="grid grid-cols-[34px_minmax(0,1fr)_65px_90px] items-center gap-2 border-t border-slate-700/70 bg-[#0D1422] px-3 py-3 text-xs sm:grid-cols-[48px_minmax(0,1.5fr)_85px_100px_100px_90px] sm:px-4 sm:text-sm">
              <span className="font-black text-amber-200">#{index + 1}</span>
              <span className="min-w-0"><span className="block truncate font-bold text-white">{result.player.name}</span><span className="text-[10px] text-slate-500">{result.player.type === "human" ? "Human player" : "NPC"} · Finished #{result.player.finishOrder ?? "—"}</span></span>
              <span className="text-right font-black text-amber-200">{result.totalScore}</span>
              <span className="hidden text-right font-bold text-emerald-200 sm:block">{money(result.netWorth)}</span>
              <span className="hidden text-right text-slate-300 sm:block">+{result.finishBonus}</span>
              <span className="text-right font-bold text-white">{money(result.cash)}</span>
              <div className="col-span-4 grid grid-cols-3 gap-2 rounded-lg bg-[#172438] p-2 text-[10px] text-slate-400 sm:hidden">
                <span>Achievement: <strong className="text-white">{result.achievementPoints}</strong></span>
                <span>Financial: <strong className="text-white">{result.financialPoints}</strong></span>
                <span>Finish: <strong className="text-white">+{result.finishBonus}</strong></span>
              </div>
              <div className="col-span-6 hidden grid-cols-3 gap-2 rounded-lg bg-[#172438] p-2 text-[10px] text-slate-400 sm:grid">
                <span>Achievement points: <strong className="text-white">{result.achievementPoints}</strong></span>
                <span>Financial points: <strong className="text-white">{result.financialPoints}</strong></span>
                <span>Assets: <strong className="text-white">{money(result.investmentValue + result.businessValue)}</strong></span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-slate-700 bg-[#172438] p-4 text-xs leading-relaxed text-slate-300">
          <p className="font-bold text-white">How final scores are calculated</p>
          <p className="mt-1">Total score = achievement points + financial points + finish bonus. Financial points are 1 point for every {money(FINAL_SCORE_RM_PER_POINT)} of final net worth.</p>
          <p className="mt-1">Final net worth = remaining cash + investment market value + owned business purchase value. Finish bonuses: 1st +10, 2nd +8, 3rd +6, 4th +4, 5th +2.</p>
          <p className="mt-1">Ties are broken by higher net worth, then earlier finish order.</p>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={onRestart} className="flex-1 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-amber-300">Restart Game</button>
          <a href="/lobby" className="flex-1 rounded-xl border border-slate-600 bg-[#202D40] px-5 py-3 text-center text-sm font-bold text-slate-100 transition hover:border-amber-300/60 hover:bg-[#26374B]">Return to Lobby</a>
        </div>
      </section>
    </div>
  );
}
