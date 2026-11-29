import { boardPlots } from "@/lib/board";
import { getRandomMalaysianCompanies, malaysianCompanies } from "@/data/malaysianCompanies";
import type { InvestmentMarketEntry } from "@/types/game";

/**
 * Investment System rules agreed for NiagaQuest.
 *
 * This file centralizes the rules and per-game market initialization.
 */
export const INVESTMENT_PLOT_COUNT = 8;
export const INVESTMENT_COMPANY_CHOICES_PER_PLOT = 3;

export const INVESTMENT_SHARE_PRICE_MIN = 50;
export const INVESTMENT_SHARE_PRICE_MAX = 100;

export const INVESTMENT_PURCHASE_OPTIONS = [10, 100] as const;
export const INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER = 1_000;

export const INVESTMENT_DIVIDEND_PER_SHARE_PER_ROUND = 1;
export const INVESTMENT_NPC_AUTO_PURCHASE_SHARES = 10;


/**
 * Create a fresh market. Each investment plot offers three different local
 * companies, allowing players to choose where to invest instead of being
 * restricted to one company per plot.
 */
export function createInvestmentMarket(): InvestmentMarketEntry[] {
  const investmentPlotIds = boardPlots
    .filter((plot) => plot.type === "investment")
    .map((plot) => plot.id);

  const companyPrices = new Map<string, number>(
    getRandomMalaysianCompanies(malaysianCompanies.length).map((company) => [
      company.id,
      Math.floor(
        Math.random() *
          (INVESTMENT_SHARE_PRICE_MAX - INVESTMENT_SHARE_PRICE_MIN + 1)
      ) + INVESTMENT_SHARE_PRICE_MIN,
    ]),
  );

  return investmentPlotIds.flatMap((plotId) => {
    const selectedCompanies = getRandomMalaysianCompanies(
      INVESTMENT_COMPANY_CHOICES_PER_PLOT,
    );

    return selectedCompanies.map((company) => ({
      plotId,
      companyId: company.id,
      sharePrice: companyPrices.get(company.id) ?? INVESTMENT_SHARE_PRICE_MIN,
    }));
  });
}
