
import { useReducer } from "react";
import { initialGameState } from "@/lib/initialGame";
import type { BusinessOwnership, Player } from "@/types/game";
import { BOARD_FINISH_POSITION } from "@/lib/board";
import { getNextTurn } from "@/lib/gameEngine";
import {
  INVESTMENT_DIVIDEND_PER_SHARE_PER_ROUND,
  INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER,
  INVESTMENT_SHARE_PRICE_MAX,
  INVESTMENT_SHARE_PRICE_MIN,
} from "@/data/investmentConfig";
import { BUSINESS_OPPORTUNITIES } from "@/data/businessConfig";

export interface GameRuntimeState {
  players: Player[];
  currentPlayerIndex: number;
  turnSequence: number;
  round: number;
  businessOwnerships: BusinessOwnership[];
}

export type GameRuntimeAction =
  | {
      type: "HYDRATE_STATE";
      state: GameRuntimeState;
    }
  | {
      type: "SET_PLAYERS";
      players: Player[];
    }
  | {
      type: "MOVE_PLAYER_STEP";
      playerIndex: number;
      position: number;
    }
  | {
      type: "APPLY_PLAYER_EFFECT";
      playerIndex: number;
      moneyChange: number;
      scoreChange: number;
    }
  | {
      type: "BUY_BUSINESS";
      playerId: string;
      businessId: string;
    }
  | {
      type: "BUY_INVESTMENT_SHARES";
      playerId: string;
      companyId: string;
      sharePrice: number;
      shares: number;
    }
  | {
      type: "FINISH_TURN";
    }
  | {
      type: "SET_TURN";
      playerIndex: number;
      incrementSequence: boolean;
    }
  | {
      type: "RESET_GAME";
      players: Player[];
      currentPlayerIndex: number;
    };

export function createInitialRuntimeState(): GameRuntimeState {
  const players = initialGameState.players.map((player) => ({
    ...player,
  }));

  const humanIndex = players.findIndex(
    (player) => player.type === "human"
  );

  return {
    players,
    currentPlayerIndex: humanIndex >= 0 ? humanIndex : 0,
    turnSequence: 0,
    round: 1,
    businessOwnerships: [],
  };
}

export function gameReducer(
  state: GameRuntimeState,
  action: GameRuntimeAction
): GameRuntimeState {
  switch (action.type) {
    case "HYDRATE_STATE":
      return action.state;

    case "SET_PLAYERS":
      return {
        ...state,
        players: action.players,
      };

    case "MOVE_PLAYER_STEP": {
      const nextFinishOrder =
        Math.max(
          0,
          ...state.players.map(
            (player) => player.finishOrder ?? 0
          )
        ) + 1;

      return {
        ...state,
        players: state.players.map((player, index) => {
          if (index !== action.playerIndex) return player;

          const reachedFinish =
            action.position === BOARD_FINISH_POSITION &&
            player.status !== "finished";

          return {
            ...player,
            position: action.position,
            status:
              action.position === BOARD_FINISH_POSITION
                ? "finished"
                : player.status,
            finishOrder: reachedFinish
              ? nextFinishOrder
              : player.finishOrder,
            completedPaths: reachedFinish
              ? player.completedPaths + 1
              : player.completedPaths,
          };
        }),
      };
    }

    case "APPLY_PLAYER_EFFECT":
      return {
        ...state,
        players: state.players.map((player, index) =>
          index === action.playerIndex
            ? {
                ...player,
                money: player.money + action.moneyChange,
                score: player.score + action.scoreChange,
              }
            : player
        ),
      };

    case "BUY_BUSINESS": {
      const business = BUSINESS_OPPORTUNITIES.find((item) => item.id === action.businessId);
      if (!business || state.businessOwnerships.some((item) => item.businessId === action.businessId)) return state;

      const buyer = state.players.find((player) => player.id === action.playerId);
      if (!buyer || buyer.money < business.purchasePrice) return state;

      return {
        ...state,
        players: state.players.map((player) => player.id === action.playerId
          ? { ...player, money: player.money - business.purchasePrice }
          : player),
        businessOwnerships: [
          ...state.businessOwnerships,
          {
            businessId: business.id,
            plotId: business.plotId,
            ownerPlayerId: action.playerId,
            totalIncomeEarned: 0,
          },
        ],
      };
    }

    case "BUY_INVESTMENT_SHARES": {
      const validQuantity = Number.isSafeInteger(action.shares) && action.shares > 0 && action.shares <= INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER;
      const validPrice = Number.isFinite(action.sharePrice) && action.sharePrice >= INVESTMENT_SHARE_PRICE_MIN && action.sharePrice <= INVESTMENT_SHARE_PRICE_MAX;
      if (!validQuantity || !validPrice) {
        return state;
      }

      return {
        ...state,
        players: state.players.map((player) => {
          if (player.id !== action.playerId) return player;

          const currentHolding = player.investments.find(
            (holding) => holding.companyId === action.companyId
          );
          const currentShares = currentHolding?.shares ?? 0;
          const purchaseCost = action.sharePrice * action.shares;

          if (
            player.money < purchaseCost ||
            currentShares + action.shares > INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER
          ) {
            return player;
          }

          const investments = currentHolding
            ? player.investments.map((holding) =>
                holding.companyId === action.companyId
                  ? { ...holding, shares: holding.shares + action.shares }
                  : holding
              )
            : [
                ...player.investments,
                { companyId: action.companyId, shares: action.shares, dividendsEarned: 0 },
              ];

          return {
            ...player,
            money: player.money - purchaseCost,
            investments,
          };
        }),
      };
    }

    case "FINISH_TURN": {
      // Resolve the next player from the reducer's latest state. This ensures
      // finish-position updates are included before round dividends are paid.
      const { nextPlayerIndex, shouldAdvanceRound } = getNextTurn(
        state.players,
        state.currentPlayerIndex
      );
      const businessIncomeByPlayer = new Map<string, number>();
      if (shouldAdvanceRound) {
        for (const ownership of state.businessOwnerships) {
          const business = BUSINESS_OPPORTUNITIES.find((item) => item.id === ownership.businessId);
          if (!business) continue;
          businessIncomeByPlayer.set(
            ownership.ownerPlayerId,
            (businessIncomeByPlayer.get(ownership.ownerPlayerId) ?? 0) + business.netIncomePerRound
          );
        }
      }

      const nextPlayers = shouldAdvanceRound
        ? state.players.map((player) => {
            const roundDividend = player.investments.reduce(
              (total, holding) =>
                total + holding.shares * INVESTMENT_DIVIDEND_PER_SHARE_PER_ROUND,
              0
            );

            const businessIncome = businessIncomeByPlayer.get(player.id) ?? 0;
            if (roundDividend === 0 && businessIncome === 0) return player;

            return {
              ...player,
              money: player.money + roundDividend + businessIncome,
              totalDividendsEarned: player.totalDividendsEarned + roundDividend,
              investments: player.investments.map((holding) => ({
                ...holding,
                dividendsEarned: holding.dividendsEarned + holding.shares * INVESTMENT_DIVIDEND_PER_SHARE_PER_ROUND,
              })),
            };
          })
        : state.players;

      return {
        ...state,
        players: nextPlayers,
        businessOwnerships: shouldAdvanceRound
          ? state.businessOwnerships.map((ownership) => {
              const business = BUSINESS_OPPORTUNITIES.find((item) => item.id === ownership.businessId);
              return business
                ? { ...ownership, totalIncomeEarned: ownership.totalIncomeEarned + business.netIncomePerRound }
                : ownership;
            })
          : state.businessOwnerships,
        currentPlayerIndex: nextPlayerIndex,
        turnSequence: state.turnSequence + 1,
        round: shouldAdvanceRound ? state.round + 1 : state.round,
      };
    }

    case "SET_TURN":
      return {
        ...state,
        currentPlayerIndex: action.playerIndex,
        turnSequence: action.incrementSequence
          ? state.turnSequence + 1
          : state.turnSequence,
      };

    case "RESET_GAME":
      return {
        players: action.players,
        currentPlayerIndex: action.currentPlayerIndex,
        turnSequence: 0,
        round: 1,
        businessOwnerships: [],
      };

    default:
      return state;
  }
}

export function useGameReducer() {
  return useReducer(
    gameReducer,
    undefined,
    createInitialRuntimeState
  );
}
