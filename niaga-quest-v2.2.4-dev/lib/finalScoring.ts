import { BUSINESS_OPPORTUNITIES } from "@/data/businessConfig";
import type { BusinessOwnership, InvestmentMarketEntry, Player } from "@/types/game";

/** RM100 of final net worth converts to one financial score point. */
export const FINAL_SCORE_RM_PER_POINT = 100;

/** Small race bonuses reward reaching the finish earlier without outweighing strategy. */
export const FINISH_ORDER_BONUS: Record<number, number> = {
  1: 10,
  2: 8,
  3: 6,
  4: 4,
  5: 2,
};

export interface PlayerFinalScore {
  player: Player;
  cash: number;
  investmentValue: number;
  businessValue: number;
  netWorth: number;
  achievementPoints: number;
  financialPoints: number;
  finishBonus: number;
  totalScore: number;
}

export function calculateFinalScores(
  players: Player[],
  investmentMarket: InvestmentMarketEntry[],
  businessOwnerships: BusinessOwnership[],
): PlayerFinalScore[] {
  const marketPriceByCompany = new Map(
    investmentMarket.map((entry) => [entry.companyId, entry.sharePrice]),
  );

  return players.map((player) => {
    const investmentValue = player.investments.reduce((total, holding) => {
      const currentPrice = marketPriceByCompany.get(holding.companyId) ?? 0;
      return total + holding.shares * currentPrice;
    }, 0);

    const ownedBusinesses = businessOwnerships.filter(
      (ownership) => ownership.ownerPlayerId === player.id,
    );
    const businessValue = ownedBusinesses.reduce((total, ownership) => {
      const definition = BUSINESS_OPPORTUNITIES.find(
        (business) => business.id === ownership.businessId,
      );
      return total + (definition?.purchasePrice ?? 0);
    }, 0);

    const netWorth = player.money + investmentValue + businessValue;
    const financialPoints = Math.floor(netWorth / FINAL_SCORE_RM_PER_POINT);
    const finishBonus = player.finishOrder
      ? FINISH_ORDER_BONUS[player.finishOrder] ?? 0
      : 0;

    return {
      player,
      cash: player.money,
      investmentValue,
      businessValue,
      netWorth,
      achievementPoints: player.score,
      financialPoints,
      finishBonus,
      totalScore: player.score + financialPoints + finishBonus,
    };
  }).sort((a, b) =>
    b.totalScore - a.totalScore ||
    b.netWorth - a.netWorth ||
    (a.player.finishOrder ?? Number.MAX_SAFE_INTEGER) -
      (b.player.finishOrder ?? Number.MAX_SAFE_INTEGER),
  );
}
