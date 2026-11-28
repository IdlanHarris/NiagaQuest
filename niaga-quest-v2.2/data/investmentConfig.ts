import { boardPlots } from "@/lib/board";
import { getRandomMalaysianCompanies } from "@/data/malaysianCompanies";
import type { InvestmentMarketEntry } from "@/types/game";

/**
 * Investment System rules agreed for NiagaQuest.
 *
 * This file centralizes the rules and per-game market initialization.
 */
export const INVESTMENT_PLOT_COUNT = 8;

export const INVESTMENT_SHARE_PRICE_MIN = 50;
export const INVESTMENT_SHARE_PRICE_MAX = 100;

export const INVESTMENT_PURCHASE_OPTIONS = [10, 100] as const;
export const INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER = 1_000;

export const INVESTMENT_DIVIDEND_PER_SHARE_PER_ROUND = 1;
export const INVESTMENT_NPC_AUTO_PURCHASE_SHARES = 10;


/** Create a fresh market: one unique company and a fictional price per investment plot. */
export function createInvestmentMarket(): InvestmentMarketEntry[] {
  const investmentPlotIds = boardPlots
    .filter((plot) => plot.type === "investment")
    .map((plot) => plot.id);
  const selectedCompanies = getRandomMalaysianCompanies(INVESTMENT_PLOT_COUNT);

  return investmentPlotIds.map((plotId, index) => ({
    plotId,
    companyId: selectedCompanies[index].id,
    sharePrice:
      Math.floor(
        Math.random() *
          (INVESTMENT_SHARE_PRICE_MAX - INVESTMENT_SHARE_PRICE_MIN + 1)
      ) + INVESTMENT_SHARE_PRICE_MIN,
  }));
}
