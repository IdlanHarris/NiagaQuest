"use client";

import { useMemo, useState } from "react";
import CompanyVisual from "@/components/company/CompanyVisual";
import { malaysianCompanies } from "@/data/malaysianCompanies";
import type { InvestmentMarketEntry, Player } from "@/types/game";

interface InvestmentModalProps {
  mode: "market" | "portfolio";
  marketEntries: InvestmentMarketEntry[];
  market: InvestmentMarketEntry[];
  players: Player[];
  activePlayerId?: string;
  onBuy: (companyId: string, sharePrice: number, shares: number) => void;
  onClose: () => void;
}

const money = (amount: number) => `RM${amount.toLocaleString("en-MY")}`;

export default function InvestmentModal({
  mode,
  marketEntries,
  market,
  players,
  activePlayerId,
  onBuy,
  onClose,
}: InvestmentModalProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState(activePlayerId ?? players[0]?.id ?? "");
  const [selectedCompanyId, setSelectedCompanyId] = useState(marketEntries[0]?.companyId ?? "");
  const [shareQuantity, setShareQuantity] = useState("10");
  const selectedPlayer = players.find((player) => player.id === selectedPlayerId);
  const selectedMarketEntry = marketEntries.find((entry) => entry.companyId === selectedCompanyId) ?? marketEntries[0];
  const company = selectedMarketEntry
    ? malaysianCompanies.find((item) => item.id === selectedMarketEntry.companyId)
    : null;
  const holding = selectedPlayer?.investments.find((item) => item.companyId === selectedMarketEntry?.companyId);
  const ownedShares = holding?.shares ?? 0;
  const remainingShareCapacity = Math.max(0, 1_000 - ownedShares);
  const affordableShares = selectedMarketEntry && selectedPlayer
    ? Math.floor(selectedPlayer.money / selectedMarketEntry.sharePrice)
    : 0;
  const maxPurchasableShares = Math.min(remainingShareCapacity, affordableShares);
  const parsedShareQuantity = Number(shareQuantity);
  const isValidShareQuantity = Number.isSafeInteger(parsedShareQuantity) && parsedShareQuantity > 0;
  const purchaseCost = selectedMarketEntry && isValidShareQuantity
    ? selectedMarketEntry.sharePrice * parsedShareQuantity
    : 0;
  const remainingCash = (selectedPlayer?.money ?? 0) - purchaseCost;
  const canConfirmPurchase = Boolean(
    mode === "market" && selectedMarketEntry && selectedPlayer && isValidShareQuantity &&
    parsedShareQuantity <= maxPurchasableShares && Number.isSafeInteger(purchaseCost)
  );

  const portfolioRows = useMemo(() => {
    if (!selectedPlayer) return [];
    return selectedPlayer.investments.map((item) => {
      const companyInfo = malaysianCompanies.find((entry) => entry.id === item.companyId);
      const marketInfo = market.find((entry) => entry.companyId === item.companyId);
      return { ...item, company: companyInfo, sharePrice: marketInfo?.sharePrice ?? 0 };
    });
  }, [market, selectedPlayer]);

  const portfolioValue = portfolioRows.reduce((total, item) => total + item.shares * item.sharePrice, 0);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="investment-modal-title" className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#91B9E5]/50 bg-[#202957] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black tracking-[0.2em] text-[#B8D7F4]">NIAGAQUEST INVESTMENT SYSTEM</p>
            <h2 id="investment-modal-title" className="mt-1 text-xl font-black text-white">{mode === "market" ? "Investment Market" : "Player Portfolio"}</h2>
            <p className="mt-1 text-sm text-slate-300">{mode === "market" ? "Choose one of the local companies available at this investment plot." : "Review shareholdings and dividends earned by each player."}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close investment window" className="rounded-lg border border-slate-500 px-3 py-1 text-xl text-white hover:bg-white/10">×</button>
        </div>

        {mode === "market" && selectedMarketEntry && company && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-black uppercase tracking-wider text-[#B8D7F4]">Choose a company</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {marketEntries.map((entry) => {
                const item = malaysianCompanies.find((candidate) => candidate.id === entry.companyId);
                if (!item) return null;
                const selected = item.id === selectedMarketEntry.companyId;
                return (
                  <button key={entry.companyId} type="button" onClick={() => { setSelectedCompanyId(entry.companyId); setShareQuantity("10"); }} aria-pressed={selected}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${selected ? "border-[#E9C7FF] bg-[#65438D] ring-2 ring-[#D9B2F2]/50" : "border-[#91B9E5]/40 bg-[#172344] hover:border-[#D9B2F2] hover:bg-[#2B3767]"}`}>
                    <CompanyVisual company={item} size="medium" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-black text-white">{item.shortName}</span><span className="block truncate text-[10px] text-slate-200">{item.industry}</span><span className="mt-1 block text-xs font-bold text-emerald-200">{money(entry.sharePrice)} / share</span></span>
                    {selected && <span className="text-xs font-black text-white">✓</span>}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-[#91B9E5]/40 bg-[#172344] p-4">
              <div className="flex items-center gap-3">
                <CompanyVisual company={company} size="large" />
                <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wide text-[#B8D7F4]">{company.industry}</p><h3 className="text-lg font-black text-white">{company.shortName}</h3><p className="text-xs text-slate-300">{company.name}</p></div>
                <div className="text-right"><p className="text-[10px] font-bold uppercase text-slate-300">Share price</p><p className="text-xl font-black text-emerald-200">{money(selectedMarketEntry.sharePrice)}</p></div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">{company.description}</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#242F58] p-3"><p className="text-[10px] uppercase text-slate-300">Your shares</p><p className="text-lg font-black text-white">{ownedShares.toLocaleString("en-MY")} / 1,000</p></div>
                <div className="rounded-lg bg-[#242F58] p-3"><p className="text-[10px] uppercase text-slate-300">Available cash</p><p className="text-lg font-black text-white">{money(selectedPlayer?.money ?? 0)}</p></div>
              </div>
              <div className="mt-4 rounded-xl border border-slate-500 bg-[#172344] p-3">
                <label htmlFor="share-quantity" className="block text-xs font-bold text-slate-100">Shares to purchase</label>
                <input id="share-quantity" type="number" inputMode="numeric" min="1" max={maxPurchasableShares} step="1" value={shareQuantity} onChange={(event) => setShareQuantity(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-400 bg-[#202957] px-3 py-2 text-lg font-bold text-white outline-none focus:border-emerald-300" aria-describedby="share-quantity-help" />
                <p id="share-quantity-help" className="mt-1 text-[10px] text-slate-300">Enter a whole number from 1 to {maxPurchasableShares.toLocaleString("en-MY")} shares.</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-[#242F58] p-3"><p className="text-[10px] uppercase text-slate-300">Purchase total</p><p className="mt-1 font-black text-emerald-200">{money(purchaseCost)}</p></div>
                  <div className="rounded-lg bg-[#242F58] p-3"><p className="text-[10px] uppercase text-slate-300">Cash after purchase</p><p className={`mt-1 font-black ${remainingCash >= 0 ? "text-white" : "text-rose-200"}`}>{money(remainingCash)}</p></div>
                </div>
                {!isValidShareQuantity && <p className="mt-2 text-xs text-rose-200">Enter a positive whole number of shares.</p>}
                {isValidShareQuantity && parsedShareQuantity > maxPurchasableShares && <p className="mt-2 text-xs text-rose-200">This quantity exceeds your available cash or the 1,000-share company limit.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!canConfirmPurchase} onClick={() => { onBuy(selectedMarketEntry.companyId, selectedMarketEntry.sharePrice, parsedShareQuantity); onClose(); }} className="flex-1 rounded-lg bg-emerald-300 px-4 py-2.5 text-sm font-black text-[#102B2B] transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-40">Confirm purchase</button>
                  <button type="button" onClick={onClose} className="rounded-lg border border-slate-400 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10">Cancel</button>
                </div>
              </div>
              <p className="mt-3 text-[11px] text-slate-300">Maximum 1,000 shares per company per player. Each share earns RM1 after every completed game round. All share prices and returns are fictional game values, not real market data.</p>
            </div>
          </div>
        )}

        {mode === "portfolio" && (
          <div className="mt-5">
            <label htmlFor="portfolio-player" className="mb-1 block text-xs font-bold text-slate-200">Select player</label>
            <select id="portfolio-player" value={selectedPlayerId} onChange={(event) => setSelectedPlayerId(event.target.value)} className="w-full rounded-lg border border-slate-500 bg-[#172344] px-3 py-2 text-sm text-white">{players.map((player) => <option key={player.id} value={player.id}>{player.name} ({player.type.toUpperCase()})</option>)}</select>
            <div className="mt-3 grid grid-cols-3 gap-2"><div className="rounded-lg bg-[#172344] p-3"><p className="text-[9px] uppercase text-slate-300">Companies</p><p className="text-lg font-black text-white">{portfolioRows.length}</p></div><div className="rounded-lg bg-[#172344] p-3"><p className="text-[9px] uppercase text-slate-300">Shares</p><p className="text-lg font-black text-white">{portfolioRows.reduce((sum, item) => sum + item.shares, 0).toLocaleString("en-MY")}</p></div><div className="rounded-lg bg-[#172344] p-3"><p className="text-[9px] uppercase text-slate-300">Dividends earned</p><p className="text-lg font-black text-emerald-200">{money(selectedPlayer?.totalDividendsEarned ?? 0)}</p></div></div>
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-600"><div className="grid grid-cols-[1fr_70px_90px_100px] gap-2 bg-[#172344] px-3 py-2 text-[9px] font-black uppercase tracking-wide text-slate-300"><span>Company</span><span className="text-right">Shares</span><span className="text-right">Price</span><span className="text-right">Value</span></div>
              {portfolioRows.length === 0 ? <p className="px-3 py-8 text-center text-sm text-slate-300">No shares purchased yet.</p> : portfolioRows.map((item) => <div key={item.companyId} className="grid grid-cols-[1fr_70px_90px_100px] items-center gap-2 border-t border-slate-700 px-3 py-3 text-xs text-white"><div className="flex min-w-0 items-center gap-2">{item.company && <CompanyVisual company={item.company} size="small" />}<span className="truncate font-bold">{item.company?.shortName ?? item.companyId}</span></div><span className="text-right tabular-nums">{item.shares.toLocaleString("en-MY")}</span><span className="text-right tabular-nums">{money(item.sharePrice)}</span><span className="text-right font-bold tabular-nums">{money(item.shares * item.sharePrice)}</span><span className="col-span-4 text-right text-[10px] text-emerald-200">Dividends earned: {money(item.dividendsEarned)}</span></div>)}
            </div>
            <p className="mt-3 text-right text-xs text-slate-200">Estimated portfolio value: <strong className="text-white">{money(portfolioValue)}</strong></p>
          </div>
        )}
        <div className="mt-5 flex justify-end"><button type="button" onClick={onClose} className="rounded-lg border border-[#E9C7FF] bg-[#B67DDB] px-5 py-2.5 text-sm font-black text-white hover:bg-[#C894E7]">{mode === "market" ? "Finish investment" : "Close portfolio"}</button></div>
      </section>
    </div>
  );
}
