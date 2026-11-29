"use client";

import { useState } from "react";
import { BUSINESS_OPPORTUNITIES } from "@/data/businessConfig";
import type { BusinessOwnership, Player } from "@/types/game";

interface BusinessOpportunityModalProps {
  mode: "purchase" | "portfolio";
  businessId?: string;
  players: Player[];
  ownerships: BusinessOwnership[];
  activePlayerId?: string;
  onBuy: (businessId: string) => void;
  onClose: () => void;
}

const money = (amount: number) => `RM${amount.toLocaleString("en-MY")}`;

export default function BusinessOpportunityModal({
  mode,
  businessId,
  players,
  ownerships,
  activePlayerId,
  onBuy,
  onClose,
}: BusinessOpportunityModalProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState(activePlayerId ?? players[0]?.id ?? "");
  const selectedPlayer = players.find((player) => player.id === selectedPlayerId);
  const business = BUSINESS_OPPORTUNITIES.find((item) => item.id === businessId);
  const ownership = ownerships.find((item) => item.businessId === businessId);
  const owner = ownership ? players.find((player) => player.id === ownership.ownerPlayerId) : undefined;
  const canBuy = Boolean(mode === "purchase" && business && selectedPlayer && selectedPlayer.type === "human" && !ownership && selectedPlayer.money >= business.purchasePrice && selectedPlayer.id === activePlayerId);
  const ownedBusinesses = ownerships.filter((item) => item.ownerPlayerId === selectedPlayerId);
  const selectedIncome = ownedBusinesses.reduce((total, item) => {
    const definition = BUSINESS_OPPORTUNITIES.find((entry) => entry.id === item.businessId);
    return total + (definition?.netIncomePerRound ?? 0);
  }, 0);

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="business-modal-title" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-violet-300/50 bg-[#202957] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[0.2em] text-violet-200">NIAGAQUEST BUSINESS SYSTEM</p>
            <h2 id="business-modal-title" className="mt-1 text-xl font-black text-white">{mode === "purchase" ? "Business Opportunity" : "Business Portfolio"}</h2>
            <p className="mt-1 text-sm text-slate-300">{mode === "purchase" ? "Review the business terms before deciding whether to purchase." : "Review ownership and recurring business income."}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close business window" className="rounded-lg border border-slate-500 px-3 py-1 text-xl text-white hover:bg-white/10">×</button>
        </div>

        {mode === "purchase" && business && (
          <div className="mt-5 rounded-xl border border-violet-300/40 bg-[#172344] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-violet-200">Plot {business.plotId} · {business.category}</p>
                <h3 className="mt-1 text-xl font-black text-white">{business.name}</h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">{business.description}</p>
              </div>
              <span className="rounded-lg bg-violet-300/10 px-3 py-2 text-xs font-bold text-violet-100">🏪 Business asset</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-[#242F58] p-3"><p className="text-[9px] uppercase text-slate-400">Purchase price</p><p className="mt-1 text-lg font-black text-white">{money(business.purchasePrice)}</p></div>
              <div className="rounded-lg bg-[#242F58] p-3"><p className="text-[9px] uppercase text-slate-400">Net income / round</p><p className="mt-1 text-lg font-black text-emerald-300">+{money(business.netIncomePerRound)}</p></div>
              <div className="col-span-2 rounded-lg bg-[#242F58] p-3 sm:col-span-1"><p className="text-[9px] uppercase text-slate-400">Payback period</p><p className="mt-1 text-lg font-black text-amber-200">{(business.purchasePrice / business.netIncomePerRound).toFixed(1)} rounds</p></div>
            </div>
            {ownership ? (
              <div className="mt-4 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">Already owned by <strong>{owner?.name ?? "another player"}</strong>. This business is not available for purchase.</div>
            ) : (
              <>
                <div className="mt-4 rounded-lg bg-[#242F58] p-3">
                  <div className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-300">{selectedPlayer?.name ?? "Player"} current cash</span><strong className="text-white">{money(selectedPlayer?.money ?? 0)}</strong></div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-sm"><span className="text-slate-300">Cash after purchase</span><strong className={(selectedPlayer?.money ?? 0) >= business.purchasePrice ? "text-emerald-300" : "text-rose-300"}>{money((selectedPlayer?.money ?? 0) - business.purchasePrice)}</strong></div>
                </div>
                {(selectedPlayer?.money ?? 0) < business.purchasePrice && <p className="mt-3 text-xs font-semibold text-rose-300">Insufficient funds. You need {money(business.purchasePrice - (selectedPlayer?.money ?? 0))} more to purchase this business.</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={!canBuy} onClick={() => onBuy(business.id)} className="flex-1 rounded-lg bg-emerald-400 px-4 py-3 text-sm font-black text-[#102B2B] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40">Purchase business · {money(business.purchasePrice)}</button>
                  <button type="button" onClick={onClose} className="rounded-lg border border-slate-500 px-5 py-3 text-sm font-bold text-white hover:bg-white/10">{ownership ? "Close" : "Decline"}</button>
                </div>
              </>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-slate-400">Income is net of routine operating costs and is paid automatically when a full game round is completed. Business ownership remains until the game is restarted.</p>
          </div>
        )}

        {mode === "portfolio" && (
          <div className="mt-5">
            <label htmlFor="business-player" className="mb-1 block text-xs font-bold text-slate-300">Select player</label>
            <select id="business-player" value={selectedPlayerId} onChange={(event) => setSelectedPlayerId(event.target.value)} className="w-full rounded-lg border border-slate-500 bg-[#172344] px-3 py-2 text-sm text-white">
              {players.map((player) => <option key={player.id} value={player.id}>{player.name} ({player.type.toUpperCase()})</option>)}
            </select>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#172344] p-3"><p className="text-[9px] uppercase text-slate-400">Owned businesses</p><p className="text-lg font-black text-white">{ownedBusinesses.length}</p></div>
              <div className="rounded-lg bg-[#172344] p-3"><p className="text-[9px] uppercase text-slate-400">Income per round</p><p className="text-lg font-black text-emerald-300">{money(selectedIncome)}</p></div>
            </div>
            <div className="mt-3 space-y-2">
              {ownedBusinesses.length === 0 ? <p className="rounded-xl border border-slate-600 bg-[#172344] px-3 py-8 text-center text-sm text-slate-400">{selectedPlayer?.name ?? "This player"} does not own any businesses yet.</p> : ownedBusinesses.map((item) => {
                const definition = BUSINESS_OPPORTUNITIES.find((entry) => entry.id === item.businessId);
                if (!definition) return null;
                return <div key={item.businessId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-600 bg-[#172344] p-3"><div><p className="font-bold text-white">{definition.name}</p><p className="text-[10px] text-slate-400">Plot {definition.plotId} · Purchased for {money(definition.purchasePrice)}</p><p className="mt-1 text-[10px] text-emerald-300">Total income earned: {money(item.totalIncomeEarned)}</p></div><div className="text-right"><p className="text-[9px] uppercase text-slate-400">Income / round</p><p className="font-black text-emerald-300">+{money(definition.netIncomePerRound)}</p></div></div>;
              })}
            </div>
          </div>
        )}

        <div className="mt-5 border-t border-slate-600 pt-3">
          <p className="text-[10px] leading-relaxed text-slate-400">All six businesses are unique assets. Each can have only one owner, and a player may own more than one business if they can afford each purchase.</p>
        </div>
      </section>
    </div>
  );
}
