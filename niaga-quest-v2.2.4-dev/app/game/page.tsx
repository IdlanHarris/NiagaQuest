
"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getPlayerSession } from "@/lib/supabaseAuth";

import GameBoard from "@/components/game/GameBoard";
import ScenarioPopup from "@/components/game/ScenarioPopup";
import PresentationPanel from "@/components/game/PresentationPanel";
import TurnIndicator from "@/components/game/TurnIndicator";
import PlotNotification from "@/components/game/PlotNotification";
import FinalResults from "@/components/game/FinalResults";
import InvestmentModal from "@/components/game/InvestmentModal";
import BusinessOpportunityModal from "@/components/game/BusinessOpportunityModal";
import { useGameReducer } from "@/hooks/useGameReducer";

import { initialGameState } from "@/lib/initialGame";
import {
  createInvestmentMarket,
  INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER,
  INVESTMENT_NPC_AUTO_PURCHASE_SHARES,
} from "@/data/investmentConfig";
import { malaysianCompanies } from "@/data/malaysianCompanies";
import {
  BOARD_FINISH_POSITION,
  BOARD_START_POSITION,
  type BoardPlot,
} from "@/lib/board";
import { scenarios } from "@/lib/scenarios";
import { createScenarioBoard } from "@/data/scenarioConfig";
import { loadEditableContent } from "@/data/adminContent";
import { BUSINESS_OPPORTUNITIES, BUSINESS_NPC_MINIMUM_CASH_RESERVE } from "@/data/businessConfig";
import {
  clampBoardPosition,
  calculateDiceDestination,
  getMovementPath,
} from "@/lib/gameMovement";

import type { InvestmentMarketEntry, Scenario, Vote, VoteChoice } from "@/types/game";

type PlotNotice = {
  title: string;
  description: string;
  moneyChange: number;
  scoreChange: number;
  movementChange: number;
  kind: "reward" | "penalty" | "movement" | "investment" | "business";
};

type VoteResult = {
  votes: Vote[];
  approved: boolean;
};

export default function GamePage() {
  const [gameState, dispatch] = useGameReducer();
  const [multiplayerRoomId, setMultiplayerRoomId] = useState<string | null>(null);
  const [isRoomHost, setIsRoomHost] = useState(true);
  const [multiplayerReady, setMultiplayerReady] = useState(false);
  const multiplayerRef = useRef<{
    roomId: string;
    userId: string;
    isHost: boolean;
    ready: boolean;
    ownPlayerIds: string[];
  } | null>(null);
  const lastActionActorRef = useRef<string | null>(null);
  const ignoreNextPersistenceRef = useRef(false);

  const {
    players,
    currentPlayerIndex,
    turnSequence,
    round,
    businessOwnerships,
  } = gameState;

  // Multiplayer: each human controls their own turn; the host runs NPC turns.
  // Realtime snapshots keep all connected clients on the same runtime state.
  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function connectMultiplayer() {
      const roomId = new URLSearchParams(window.location.search).get("room");
      if (!roomId) {
        if (active) setMultiplayerReady(true);
        return;
      }

      try {
        const user = await getPlayerSession();
        const { data: room, error: roomError } = await supabase
          .from("game_rooms")
          .select("id,host_id,status")
          .eq("id", roomId)
          .single();
        if (roomError) throw roomError;
        if (room.status !== "playing") throw new Error("This room has not started.");

        const host = room.host_id === user.id;
        const { data: roomPlayers, error: playersError } = await supabase
          .from("room_players")
          .select("id,user_id,display_name,player_type")
          .eq("room_id", roomId)
          .order("joined_at", { ascending: true });
        if (playersError) throw playersError;

        const { data: saved, error: stateError } = await supabase
          .from("game_states")
          .select("state,updated_by")
          .eq("room_id", roomId)
          .maybeSingle();
        if (stateError) throw stateError;

        if (!active) return;

        setMultiplayerRoomId(roomId);
        setIsRoomHost(host);
        multiplayerRef.current = {
          roomId,
          userId: user.id,
          isHost: host,
          ready: false,
          ownPlayerIds: (roomPlayers ?? [])
            .filter((entry) => entry.user_id === user.id)
            .map((entry) => entry.id),
        };

        if (saved?.state && typeof saved.state === "object") {
          dispatch({
            type: "HYDRATE_STATE",
            state: saved.state as typeof gameState,
          });
        } else if (host) {
          const template = initialGameState.players[0];
          const mappedPlayers = (roomPlayers ?? []).map((entry, index) => ({
            ...template,
            id: entry.id,
            name: entry.display_name,
            type: entry.player_type as "human" | "npc",
            isHost: entry.user_id === user.id,
          }));
          const initialSnapshot = {
            players: mappedPlayers,
            currentPlayerIndex: 0,
            turnSequence: 0,
            round: 1,
            businessOwnerships: [],
          };
          dispatch({ type: "HYDRATE_STATE", state: initialSnapshot });
          const hostPlayerId = mappedPlayers.find((player) => player.isHost)?.id;
          if (!hostPlayerId) throw new Error("Host player record was not found.");

          const { error: saveError } = await supabase.rpc("save_room_game_state", {
            p_room_id: roomId,
            p_state: initialSnapshot,
            p_actor_player_id: hostPlayerId,
          });
          if (saveError) throw saveError;
        }

        channel = supabase
          .channel(`game-state-${roomId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "game_states",
              filter: `room_id=eq.${roomId}`,
            },
            (payload) => {
              const row = payload.new as { state?: typeof gameState; updated_by?: string };
              if (row.state && row.updated_by !== user.id) {
                ignoreNextPersistenceRef.current = true;
                dispatch({ type: "HYDRATE_STATE", state: row.state });
              }
            }
          )
          .subscribe();

        multiplayerRef.current.ready = true;
        setMultiplayerReady(true);
      } catch (error) {
        if (active) {
          setMultiplayerReady(true);
          console.error("Multiplayer connection failed:", error);
        }
      }
    }

    void connectMultiplayer();

    return () => {
      active = false;
      if (channel) void supabase.removeChannel(channel);
    };
  // Connect once per page load; the runtime snapshot is validated by the database.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const connection = multiplayerRef.current;
    if (!connection?.ready) return;

    // A state received from Realtime is already persisted by the acting client.
    // Do not echo it back from this browser.
    if (ignoreNextPersistenceRef.current) {
      ignoreNextPersistenceRef.current = false;
      return;
    }

    const actorId = lastActionActorRef.current ?? activePlayer?.id ?? null;
    if (!actorId) return;

    const actor = players.find((player) => player.id === actorId);
    if (!actor) return;

    // Human turns are persisted by that human's browser. NPC turns are run and
    // persisted only by the host browser.
    const mayPersist = actor.type === "npc"
      ? connection.isHost
      : connection.ownPlayerIds.includes(actorId);

    if (!mayPersist) return;

    const timer = window.setTimeout(() => {
      void supabase.rpc("save_room_game_state", {
        p_room_id: connection.roomId,
        p_state: gameState,
        p_actor_player_id: actorId,
      }).then(({ error }) => {
        if (error) {
          console.error("Could not sync game state:", error.message);
        } else if (lastActionActorRef.current === actorId) {
          lastActionActorRef.current = null;
        }
      });
    }, 180);

    return () => window.clearTimeout(timer);
  }, [gameState, gameState.players[gameState.currentPlayerIndex]?.id, players]);
  const npcTurnStartedRef = useRef<string | null>(null);
  const rollDiceRef = useRef<(isAutomatic?: boolean) => Promise<void>>(
    async () => {}
  );

  const [diceResult, setDiceResult] = useState<number | null>(null);
  const [nextPosition, setNextPosition] = useState<number | null>(null);

  const [isRolling, setIsRolling] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  const [currentScenario, setCurrentScenario] =
    useState<Scenario | null>(null);

  const [showScenarioPopup, setShowScenarioPopup] = useState(true);
  const [showPresentation, setShowPresentation] = useState(false);
  const [plotNotice, setPlotNotice] = useState<PlotNotice | null>(null);
  const [editableContent] = useState(() => loadEditableContent());
  const [gameBoardPlots, setGameBoardPlots] = useState<BoardPlot[]>(editableContent.plots);
  const [investmentMarket, setInvestmentMarket] = useState<InvestmentMarketEntry[]>([]);
  const [investmentModal, setInvestmentModal] = useState<{
    mode: "market" | "portfolio";
    marketEntries?: InvestmentMarketEntry[];
  } | null>(null);
  const [businessModal, setBusinessModal] = useState<{
    mode: "purchase" | "portfolio";
    businessId?: string;
  } | null>(null);

  // Scenario evaluation state. 
  const [isVoting, setIsVoting] = useState(false);
  const [voteResult, setVoteResult] = useState<VoteResult | null>(null);

  // Stores a rejected scenario for the player's next turn.
  const [pendingRetry, setPendingRetry] = useState<{
    playerId: string;
    scenario: Scenario;
  } | null>(null);

  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);

  const activePlayer = players[currentPlayerIndex];
  const multiplayerConnection = multiplayerRef.current;
  const canControlActiveTurn = !multiplayerRoomId
    ? activePlayer?.type === "human"
    : activePlayer?.type === "npc"
      ? !!multiplayerConnection?.ready && !!multiplayerConnection.isHost
      : !!activePlayer &&
        !!multiplayerConnection?.ready &&
        (multiplayerConnection?.ownPlayerIds.includes(activePlayer.id) ?? false);
  const canRollDice = canControlActiveTurn && activePlayer?.type === "human";

  // Randomise scenario assignments in the browser after mount. This avoids
  // calling Math.random() during Next.js static prerendering.
  useEffect(() => {
    setGameBoardPlots(
      createScenarioBoard(
        Math.random,
        editableContent.plots,
        editableContent.scenarios
      )
    );
  }, [editableContent]);

  useEffect(() => {
    setInvestmentMarket(createInvestmentMarket());
  }, []);

  const humanPlayer = players.find(
    (player) => player.type === "human"
  );

  const allPlayersFinished =
    players.length > 0 &&
    players.every((player) => player.status === "finished");

  const gameStatus =
    allPlayersFinished ? "Completed" :
    isRolling ? "Rolling dice" :
    isMoving ? "Player moving" :
    isVoting
      ? activePlayer?.type === "npc"
        ? "Your vote needed"
        : "NPC voting"
      :
    voteResult
      ? voteResult.approved
        ? "Scenario approved"
        : "Scenario rejected"
      :
    showPresentation ? "Presentation" :
    currentScenario ? "Scenario encounter" :
    investmentModal ? (investmentModal.mode === "market" ? "Investment market" : "Portfolio") :
    businessModal ? (businessModal.mode === "purchase" ? "Business opportunity" : "Business portfolio") :
    plotNotice ? "Plot effect" :
    activePlayer?.type === "npc" ? "NPC turn" : "Your turn";

  // Publish the current game state to the separate /admin tab. This bridge
  // intentionally works only between tabs in the same browser and device.
  useEffect(() => {
    window.localStorage.setItem(
      "niagaquest-admin-snapshot",
      JSON.stringify({
        players,
        currentPlayerIndex,
        round,
        gameStatus,
        isRolling,
        isMoving,
        microphoneEnabled,
        pendingRetry: pendingRetry
          ? { playerId: pendingRetry.playerId, scenario: pendingRetry.scenario }
          : null,
      })
    );
  }, [
    players,
    currentPlayerIndex,
    round,
    gameStatus,
    isRolling,
    isMoving,
    microphoneEnabled,
    pendingRetry,
  ]);

  // Receive commands from the admin tab and apply them to this game session.
  useEffect(() => {
    function handleAdminCommand(event: StorageEvent) {
      if (event.key !== "niagaquest-admin-command" || !event.newValue) return;

      let command: {
        id?: string;
        type?: string;
        playerId?: string;
        destination?: number;
        scenarioId?: string;
        outcome?: "all-reject" | "majority-reject" | "split" | "majority-approve" | "all-approve";
      };

      try {
        command = JSON.parse(event.newValue);
      } catch {
        return;
      }

      if (!command.id) return;

      switch (command.type) {
        case "move-player":
          if (command.playerId && typeof command.destination === "number") {
            applyAdminPosition(command.playerId, command.destination);
          }
          break;
        case "reset-player":
          if (command.playerId) resetAdminPlayer(command.playerId);
          break;
        case "simulate-vote-result":
          if (command.scenarioId && command.outcome) {
            simulateVotingOutcome(command.scenarioId, command.outcome);
          }
          break;
        case "toggle-microphone":
          setMicrophoneEnabled((enabled) => !enabled);
          break;
      }

      window.localStorage.setItem(
        "niagaquest-admin-ack",
        JSON.stringify({ id: command.id, at: Date.now() })
      );
      window.localStorage.removeItem("niagaquest-admin-command");
    }

    window.addEventListener("storage", handleAdminCommand);
    return () => window.removeEventListener("storage", handleAdminCommand);
  });

  // Reopen a rejected scenario when its original player gets another turn.
  // The player retries from the same plot without rolling the dice again.
  useEffect(() => {
    if (!pendingRetry || activePlayer?.id !== pendingRetry.playerId) return;

    const timer = window.setTimeout(() => {
      setCurrentScenario(pendingRetry.scenario);
      setShowScenarioPopup(true);
      setShowPresentation(false);
      setIsVoting(false);
      setVoteResult(null);
      setPendingRetry(null);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [activePlayer?.id, pendingRetry]);

  // Automatically run NPC turns. The human player still rolls manually.
  useEffect(() => {
    if (
      (multiplayerRoomId && !isRoomHost) ||
      activePlayer?.type !== "npc" ||
      activePlayer?.status === "finished" ||
      currentScenario ||
      plotNotice ||
      investmentModal ||
      businessModal ||
      isRolling ||
      isMoving ||
      diceResult !== null ||
      isVoting ||
      voteResult ||
      pendingRetry?.playerId === activePlayer?.id
    ) {
      return;
    }

    const turnKey = `${turnSequence}:${activePlayer.id}`;

    if (npcTurnStartedRef.current === turnKey) return;

    const timer = window.setTimeout(() => {
      if (npcTurnStartedRef.current === turnKey) return;

      npcTurnStartedRef.current = turnKey;
      void rollDiceRef.current(true);
    }, 900);

    return () => window.clearTimeout(timer);
  }, [
    multiplayerRoomId,
    isRoomHost,
    activePlayer?.id,
    activePlayer?.type,
    activePlayer?.status,
    turnSequence,
    currentScenario,
    plotNotice,
    investmentModal,
    businessModal,
    isRolling,
    isMoving,
    diceResult,
    isVoting,
    voteResult,
    pendingRetry,
  ]);

  function wait(milliseconds: number) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }


  function finishTurn() {
    lastActionActorRef.current = activePlayer?.id ?? null;
    setCurrentScenario(null);
    setShowScenarioPopup(false);
    setShowPresentation(false);
    setIsVoting(false);
    setVoteResult(null);
    setDiceResult(null);
    setNextPosition(null);
    setIsRolling(false);
    setIsMoving(false);

    dispatch({ type: "FINISH_TURN" });
  }

  async function movePlayerTo(
    destination: number,
    fromPosition: number
  ) {
    const boundedDestination = clampBoardPosition(destination);

    setNextPosition(boundedDestination);
    setIsMoving(true);

    const movementPath = getMovementPath(
      fromPosition,
      boundedDestination
    );

    for (const position of movementPath) {
      await wait(400);

      dispatch({
        type: "MOVE_PLAYER_STEP",
        playerIndex: currentPlayerIndex,
        position,
      });
    }

    setIsMoving(false);

    return boundedDestination;
  }

  async function showPlotResult(notice: PlotNotice) {
    setPlotNotice(notice);
    await wait(2400);
    setPlotNotice(null);
  }

  async function resolveInvestmentPlot(plotId: number): Promise<boolean> {
    const marketEntries = investmentMarket.filter((entry) => entry.plotId === plotId);
    const marketEntry = marketEntries[0];

    if (!marketEntries.length || !marketEntry) {
      await showPlotResult({
        title: "Investment market unavailable",
        description: "The company market could not be loaded. Please restart the game.",
        moneyChange: 0,
        scoreChange: 0,
        movementChange: 0,
        kind: "investment",
      });
      return true;
    }

    if (activePlayer?.type === "human") {
      setInvestmentModal({ mode: "market", marketEntries });
      return false;
    }

    if (activePlayer?.type === "npc") {
      // NPCs choose the cheapest available company they can still afford and hold.
      const rankedMarketEntries = [...marketEntries].sort((a, b) => a.sharePrice - b.sharePrice);
      const npcMarketEntry = rankedMarketEntries.find((entry) => {
        const existingHolding = activePlayer.investments.find((item) => item.companyId === entry.companyId);
        return activePlayer.money >= entry.sharePrice * INVESTMENT_NPC_AUTO_PURCHASE_SHARES &&
          (existingHolding?.shares ?? 0) + INVESTMENT_NPC_AUTO_PURCHASE_SHARES <= INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER;
      }) ?? rankedMarketEntries[0];
      const holding = activePlayer.investments.find(
        (item) => item.companyId === npcMarketEntry.companyId
      );
      const ownedShares = holding?.shares ?? 0;
      const cashReserve = Math.max(
        BUSINESS_NPC_MINIMUM_CASH_RESERVE,
        Math.round(activePlayer.money * 0.2)
      );
      const availableInvestmentCash = Math.max(0, activePlayer.money - cashReserve);
      const preferredShares = activePlayer.money >= 1800 && ownedShares < 250
        ? INVESTMENT_NPC_AUTO_PURCHASE_SHARES * 2
        : INVESTMENT_NPC_AUTO_PURCHASE_SHARES;
      const affordableShares = Math.floor(availableInvestmentCash / npcMarketEntry.sharePrice);
      const sharesToBuy = Math.min(
        preferredShares,
        affordableShares,
        INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER - ownedShares
      );
      const canPurchase = sharesToBuy >= INVESTMENT_NPC_AUTO_PURCHASE_SHARES;
      const companyName = malaysianCompanies.find((company) => company.id === npcMarketEntry.companyId)?.shortName ?? npcMarketEntry.companyId;

      if (canPurchase) {
        const purchaseCost = npcMarketEntry.sharePrice * sharesToBuy;
        dispatch({
          type: "BUY_INVESTMENT_SHARES",
          playerId: activePlayer.id,
          companyId: npcMarketEntry.companyId,
          sharePrice: npcMarketEntry.sharePrice,
          shares: sharesToBuy,
        });
        await showPlotResult({
          title: "NPC investment completed",
          description: `${activePlayer.name} selected the lowest-priced available company and purchased ${sharesToBuy} shares in ${companyName} for RM${purchaseCost.toLocaleString("en-MY")}, keeping RM${(activePlayer.money - purchaseCost).toLocaleString("en-MY")} in cash.`,
          moneyChange: -purchaseCost,
          scoreChange: 0,
          movementChange: 0,
          kind: "investment",
        });
      } else {
        const reason = ownedShares >= INVESTMENT_MAX_SHARES_PER_COMPANY_PER_PLAYER
          ? "the maximum holding of 1,000 shares has been reached"
          : `buying at least ${INVESTMENT_NPC_AUTO_PURCHASE_SHARES} shares would reduce its cash reserve too far`;
        await showPlotResult({
          title: "NPC did not invest",
          description: `${activePlayer.name} could not purchase shares because ${reason}.`,
          moneyChange: 0,
          scoreChange: 0,
          movementChange: 0,
          kind: "investment",
        });
      }
    }

    return true;
  }

  async function resolveBusinessPlot(plotId: number): Promise<boolean> {
    const business = BUSINESS_OPPORTUNITIES.find((item) => item.plotId === plotId);
    if (!business || !activePlayer) return true;

    const existingOwnership = businessOwnerships.find((item) => item.businessId === business.id);
    if (existingOwnership) {
      const ownerName = players.find((player) => player.id === existingOwnership.ownerPlayerId)?.name ?? "another player";
      await showPlotResult({
        title: `${business.name} is already owned`,
        description: `${ownerName} owns this business and receives RM${business.netIncomePerRound.toLocaleString("en-MY")} in net income at the end of each completed round. No purchase is available on this visit.`,
        moneyChange: 0,
        scoreChange: 0,
        movementChange: 0,
        kind: "business",
      });
      return true;
    }

    if (activePlayer.type === "human") {
      setBusinessModal({ mode: "purchase", businessId: business.id });
      return false;
    }

    const projectedCash = activePlayer.money - business.purchasePrice;
    const cashReserve = Math.max(
      BUSINESS_NPC_MINIMUM_CASH_RESERVE,
      Math.round(activePlayer.money * 0.2)
    );
    const paybackRounds = business.netIncomePerRound > 0
      ? business.purchasePrice / business.netIncomePerRound
      : Number.POSITIVE_INFINITY;
    const alreadyOwnsBusiness = businessOwnerships.some(
      (ownership) => ownership.ownerPlayerId === activePlayer.id
    );
    const canNpcPurchase =
      projectedCash >= cashReserve &&
      paybackRounds <= 6 &&
      (!alreadyOwnsBusiness || activePlayer.money >= business.purchasePrice * 2.5);
    if (canNpcPurchase) {
      dispatch({ type: "BUY_BUSINESS", playerId: activePlayer.id, businessId: business.id });
      await showPlotResult({
        title: `${activePlayer.name} purchased ${business.name}`,
        description: `${activePlayer.name} paid RM${business.purchasePrice.toLocaleString("en-MY")} for an estimated ${paybackRounds.toFixed(1)}-round payback and will receive RM${business.netIncomePerRound.toLocaleString("en-MY")} net income after each completed round.`,
        moneyChange: -business.purchasePrice,
        scoreChange: 0,
        movementChange: 0,
        kind: "business",
      });
    } else {
      await showPlotResult({
        title: `${activePlayer.name} passed on the business`,
        description: `The purchase costs RM${business.purchasePrice.toLocaleString("en-MY")}. ${activePlayer.name} kept a cash reserve of RM${cashReserve.toLocaleString("en-MY")} and only purchases businesses with a payback period of six rounds or less.`,
        moneyChange: 0,
        scoreChange: 0,
        movementChange: 0,
        kind: "business",
      });
    }
    return true;
  }

  function buyBusiness(businessId: string) {
    if (!activePlayer || activePlayer.type !== "human") return;
    const business = BUSINESS_OPPORTUNITIES.find((item) => item.id === businessId);
    const alreadyOwned = businessOwnerships.some((item) => item.businessId === businessId);
    if (!business || alreadyOwned || activePlayer.money < business.purchasePrice) return;

    dispatch({ type: "BUY_BUSINESS", playerId: activePlayer.id, businessId });
    setBusinessModal(null);
    finishTurn();
  }

  function closeBusinessModal() {
    const shouldFinishTurn = businessModal?.mode === "purchase";
    setBusinessModal(null);
    if (shouldFinishTurn) finishTurn();
  }

  function buySelectedInvestmentShares(companyId: string, sharePrice: number, shares: number) {
    if (!activePlayer) return;
    dispatch({
      type: "BUY_INVESTMENT_SHARES",
      playerId: activePlayer.id,
      companyId,
      sharePrice,
      shares,
    });
  }

  function closeInvestmentModal() {
    const shouldFinishTurn = investmentModal?.mode === "market";
    setInvestmentModal(null);
    if (shouldFinishTurn) finishTurn();
  }

  async function resolveLanding(position: number) {
    const landedPlot = gameBoardPlots[position - 1];

    if (!landedPlot) {
      finishTurn();
      return;
    }

    // Scenario plots pause the turn and open the scenario popup.
    if (landedPlot.type === "scenario") {
      const existingScenario = editableContent.scenarios.find(
        (scenario) => scenario.id === landedPlot.scenarioId
      );

      const fallbackScenario: Scenario = {
        id: landedPlot.scenarioId ?? `plot-${landedPlot.id}`,
        title: landedPlot.title,
        description: landedPlot.description,
        question: `How would you handle this situation as an entrepreneur: ${landedPlot.description}`,
        npcAnswer:
          "I would assess the situation, identify the main risks, consider practical alternatives and implement a solution that supports the business.",
      };

      setCurrentScenario(existingScenario ?? fallbackScenario);
      setShowScenarioPopup(true);
      return;
    }

    if (landedPlot.type === "investment") {
      const shouldContinue = await resolveInvestmentPlot(landedPlot.id);
      if (shouldContinue) finishTurn();
      return;
    }

    if (landedPlot.type === "business") {
      const shouldContinue = await resolveBusinessPlot(landedPlot.id);
      if (shouldContinue) finishTurn();
      return;
    }

    const effect = landedPlot.effect;
    const moneyChange = effect?.money ?? 0;
    const scoreChange = effect?.score ?? 0;
    const movementChange = effect?.movement ?? 0;

    // Apply money and score effects to the active player.
    if (moneyChange !== 0 || scoreChange !== 0) {
      
      dispatch({
        type: "APPLY_PLAYER_EFFECT",
        playerIndex: currentPlayerIndex,
        moneyChange,
        scoreChange,
      });

      await showPlotResult({
        title: landedPlot.title,
        description: landedPlot.description,
        moneyChange,
        scoreChange,
        movementChange: 0,
        kind: landedPlot.type === "reward" ? "reward" : "penalty",
      });
    }

    // Apply a normal plot's movement modifier once.
    if (movementChange !== 0) {
      const adjustedPosition = Math.max(
        BOARD_START_POSITION,
        Math.min(position + movementChange, BOARD_FINISH_POSITION)
      );

      await showPlotResult({
        title: landedPlot.title,
        description: landedPlot.description,
        moneyChange: 0,
        scoreChange: 0,
        movementChange,
        kind: "movement",
      });

      if (adjustedPosition !== position) {
        const finalPosition = await movePlayerTo(
          adjustedPosition,
          position
        );

        // Do not chain another movement modifier from the plot reached by
        // this bonus movement. Resolve a scenario there if one is reached.
        const finalPlot = gameBoardPlots[finalPosition - 1];

        if (finalPlot?.type === "scenario") {
          const matchedScenario = editableContent.scenarios.find(
            (scenario) => scenario.id === finalPlot.scenarioId
          );

          setCurrentScenario(
            matchedScenario ?? {
              id: finalPlot.scenarioId ?? `plot-${finalPlot.id}`,
              title: finalPlot.title,
              description: finalPlot.description,
              question: `How would you handle this situation as an entrepreneur: ${finalPlot.description}`,
              npcAnswer:
                "I would assess the situation, identify the main risks, consider practical alternatives and implement a solution that supports the business.",
            }
          );

          setShowScenarioPopup(true);
          return;
        }

        // Resolve money and score on the space reached by bonus movement.
        // Movement modifiers are deliberately not chained.
        if (finalPlot?.type === "investment") {
          const shouldContinue = await resolveInvestmentPlot(finalPlot.id);
          if (!shouldContinue) return;
        }

        if (finalPlot?.type === "business") {
          const shouldContinue = await resolveBusinessPlot(finalPlot.id);
          if (!shouldContinue) return;
        }

        if (
          finalPlot &&
          (finalPlot.type === "reward" || finalPlot.type === "penalty")
        ) {
          const finalMoneyChange = finalPlot.effect?.money ?? 0;
          const finalScoreChange = finalPlot.effect?.score ?? 0;

          if (finalMoneyChange !== 0 || finalScoreChange !== 0) {
            
            dispatch({
              type: "APPLY_PLAYER_EFFECT",
              playerIndex: currentPlayerIndex,
              moneyChange: finalMoneyChange,
              scoreChange: finalScoreChange,
            });

            await showPlotResult({
              title: finalPlot.title,
              description: finalPlot.description,
              moneyChange: finalMoneyChange,
              scoreChange: finalScoreChange,
              movementChange: 0,
              kind: finalPlot.type,
            });
          }
        }
      }
    }

    finishTurn();
  }

  async function rollDice(isAutomatic = false) {
    if (
      !canControlActiveTurn ||
      (activePlayer?.type === "npc" && !isAutomatic) ||
      (activePlayer?.type === "human" && isAutomatic) ||
      isRolling ||
      isMoving ||
      diceResult !== null ||
      currentScenario ||
      plotNotice ||
      investmentModal ||
      businessModal ||
      !activePlayer ||
      pendingRetry?.playerId === activePlayer.id
    ) {
      return;
    }

    const result = Math.floor(Math.random() * 6) + 1;
    const startingPosition = activePlayer.position;

    const destination = calculateDiceDestination(
      startingPosition,
      result
    );

    // Roll first. Do not reveal the destination until the dice stops.
    setNextPosition(null);
    setIsRolling(true);

    await wait(3000);

    setDiceResult(result);
    setIsRolling(false);

    await wait(250);

    setNextPosition(destination);

    await wait(450);

    await movePlayerTo(destination, startingPosition);
    await resolveLanding(destination);
  }

  // Keep the latest roll handler available to the automatic NPC-turn effect.
  useEffect(() => {
    rollDiceRef.current = rollDice;
  });

  function createNpcVotes(answer: string, npcVoters: typeof players): Vote[] {
    const normalized = answer.toLowerCase();
    const words = normalized.match(/[a-z]+/g) ?? [];
    const wordSet = new Set(words);

    // Each NPC evaluates the proposal from a distinct business perspective.
    // Scores are deterministic so the same proposal and game state produce
    // consistent votes, while different NPC roles can reasonably disagree.
    const profiles = [
      {
        role: "Finance",
        focus: ["cost", "budget", "profit", "cash", "price", "expense", "margin", "revenue", "afford", "saving", "fund"],
        threshold: 5,
      },
      {
        role: "Customer and Marketing",
        focus: ["customer", "quality", "satisfaction", "market", "feedback", "brand", "sales", "loyalty", "service", "demand", "communicate"],
        threshold: 4,
      },
      {
        role: "Operations",
        focus: ["supplier", "inventory", "process", "staff", "resource", "operation", "delivery", "schedule", "capacity", "manage", "workflow"],
        threshold: 4,
      },
      {
        role: "Innovation",
        focus: ["innovation", "technology", "creative", "digital", "automate", "develop", "improve", "alternative", "online", "design", "adapt"],
        threshold: 4,
      },
      {
        role: "Sustainability and Risk",
        focus: ["sustainability", "environment", "waste", "ethical", "responsible", "community", "risk", "backup", "long-term", "resilient", "contingency"],
        threshold: 4,
      },
    ];

    const actionPattern = /\b(negotiate|compare|research|review|reduce|increase|plan|monitor|communicate|invest|switch|develop|implement|improve|manage|prioritise|prioritize|source|forecast|train|coordinate|diversify|test|track|prepare|identify|contact|reassess|allocate)\b/;
    const sequencePattern = /\b(first|next|then|after|before|if|when|once|until)\b/;
    const reasoningPattern = /\b(because|therefore|so that|in order to|this means|as a result|to ensure)\b/;
    const evidencePattern = /\b(data|survey|feedback|research|estimate|record|report|measure|compare|track|review)\b/;
    const measurablePattern = /\b(percent|percentage|weekly|daily|monthly|per day|per week|within|target|budget|timeline|deadline|at least|maximum|minimum|rm\s?\d+)\b/;
    const contingencyPattern = /\b(backup|alternative|contingency|risk|unless|in case|emergency|supplier|fallback|monitor)\b/;
    const customerPattern = /\b(customer|client|buyer|consumer|service|satisfaction|feedback|communicate|inform)\b/;
    const financePattern = /\b(cost|budget|cash|price|profit|revenue|expense|fund|afford|saving|margin)\b/;
    const vagueOrRiskyPattern = /\b(guaranteed profit|ignore customers|ignore feedback|do nothing|spend everything|no risk|without checking)\b/;

    return npcVoters.map((voter) => {
      const npcIndex = players
        .filter((player) => player.type === "npc")
        .findIndex((player) => player.id === voter.id);
      const profile = profiles[npcIndex % profiles.length];

      const relevantTerms = profile.focus.filter((term) => wordSet.has(term)).length;
      const hasAction = actionPattern.test(normalized);
      const hasSequence = sequencePattern.test(normalized);
      const hasReasoning = reasoningPattern.test(normalized);
      const hasEvidence = evidencePattern.test(normalized);
      const hasMeasurableTarget = measurablePattern.test(normalized);
      const hasContingency = contingencyPattern.test(normalized);
      const hasCustomerConsideration = customerPattern.test(normalized);
      const hasFinancialConsideration = financePattern.test(normalized);
      const isTooBrief = words.length < 12;
      const isDetailed = words.length >= 28;
      const containsRiskyClaim = vagueOrRiskyPattern.test(normalized);

      // Core quality: relevance, actionability, explanation and practical detail.
      let score =
        Math.min(relevantTerms, 3) +
        Number(hasAction) * 2 +
        Number(hasSequence) +
        Number(hasReasoning) +
        Number(hasEvidence) +
        Number(hasMeasurableTarget) +
        Number(hasContingency) +
        Number(isDetailed);

      // Business perspectives apply different weights to the same proposal.
      if (profile.role === "Finance") {
        score += Number(hasFinancialConsideration) * 2;
        score += Number(hasMeasurableTarget);
      } else if (profile.role === "Customer and Marketing") {
        score += Number(hasCustomerConsideration) * 2;
        score += Number(hasEvidence);
      } else if (profile.role === "Operations") {
        score += Number(hasSequence) + Number(hasContingency);
      } else if (profile.role === "Innovation") {
        score += Number(/\b(technology|digital|automate|innovate|adapt|alternative|improve)\b/.test(normalized));
      } else if (profile.role === "Sustainability and Risk") {
        score += Number(hasContingency) * 2;
        score += Number(/\b(ethical|environment|community|long-term|sustainable)\b/.test(normalized));
      }

      if (isTooBrief) score -= 3;
      if (containsRiskyClaim) score -= 3;

      // A proposal that mentions no practical action is unlikely to pass.
      const hasPracticalPlan = hasAction && (hasSequence || hasReasoning || hasContingency);
      const approved = score >= profile.threshold && hasPracticalPlan;

      return { voterId: voter.id, choice: approved ? "approve" : "reject" };
    });
  }

  function submitPresentation(answer: string) {
    if (!currentScenario || !activePlayer || !answer.trim()) return;

    setIsVoting(true);
    setVoteResult(null);

    const npcVoters = players.filter(
      (player) => player.id !== activePlayer.id && player.type === "npc"
    );

    const generatedVotes = createNpcVotes(answer.trim(), npcVoters);

    window.setTimeout(() => {
      const approveCount = generatedVotes.filter(
        (vote) => vote.choice === "approve"
      ).length;

      setVoteResult({
        votes: generatedVotes,
        approved: approveCount > generatedVotes.length / 2,
      });

      setIsVoting(false);
    }, 1400);
  }

  function submitHumanVote(choice: VoteChoice) {
    if (
      !currentScenario ||
      activePlayer?.type !== "npc" ||
      !humanPlayer ||
      isVoting ||
      voteResult
    ) {
      return;
    }

    setIsVoting(true);

    const npcVoters = players.filter(
      (player) => player.type === "npc" && player.id !== activePlayer.id
    );

    const npcVotes = createNpcVotes(
      currentScenario.npcAnswer,
      npcVoters
    );

    const allVotes: Vote[] = [
      ...npcVotes,
      { voterId: humanPlayer.id, choice },
    ];

    window.setTimeout(() => {
      const approveCount = allVotes.filter(
        (vote) => vote.choice === "approve"
      ).length;

      setVoteResult({
        votes: allVotes,
        approved: approveCount > allVotes.length / 2,
      });

      setIsVoting(false);
    }, 1400);
  }

  function continueAfterVoting() {
    if (!voteResult || !currentScenario || !activePlayer) return;

    if (!voteResult.approved) {
      // Save the rejected scenario for the player's next turn.
      setPendingRetry({
        playerId: activePlayer.id,
        scenario: currentScenario,
      });
    } else {
      // Clear any previous retry after the player passes.
      setPendingRetry((previous) =>
        previous?.playerId === activePlayer.id ? null : previous
      );
    }

    // Move to the next player without changing the rejected player's position.
    finishTurn();
  }

  // Admin testing function: open a controlled voting result for UI and turn-flow checks.
  function simulateVotingOutcome(
    scenarioId: string,
    outcome: "all-reject" | "majority-reject" | "split" | "majority-approve" | "all-approve",
  ) {
    const selectedScenario = editableContent.scenarios.find((scenario) => scenario.id === scenarioId);
    if (!selectedScenario || !activePlayer) return;

    const voters = players.filter((player) => player.id !== activePlayer.id);
    const total = voters.length;
    let approveCount = 0;

    if (outcome === "all-approve") approveCount = total;
    else if (outcome === "all-reject") approveCount = 0;
    else if (outcome === "majority-approve") approveCount = Math.floor(total / 2) + 1;
    else if (outcome === "majority-reject") approveCount = Math.max(0, Math.floor(total / 2));
    else approveCount = Math.floor(total / 2);

    const votes: Vote[] = voters.map((voter, index) => ({
      voterId: voter.id,
      choice: index < approveCount ? "approve" : "reject",
    }));

    setCurrentScenario(selectedScenario);
    setShowScenarioPopup(false);
    setShowPresentation(true);
    setIsVoting(false);
    setVoteResult({ votes, approved: approveCount > total / 2 });
    setPendingRetry(null);
  }

  function applyAdminPosition(playerId: string, destination: number) {
    const selectedPlayer = players.find(
      (player) => player.id === playerId
    );

    if (
      !selectedPlayer ||
      !Number.isInteger(destination) ||
      destination < BOARD_START_POSITION ||
      destination > BOARD_FINISH_POSITION ||
      isRolling ||
      isMoving
    ) {
      return;
    }

    const isNewFinish =
      destination === BOARD_FINISH_POSITION &&
      selectedPlayer.status !== "finished";

    const isLeavingFinish =
      destination !== BOARD_FINISH_POSITION &&
      selectedPlayer.status === "finished";

    const nextFinishOrder =
      Math.max(
        0,
        ...players.map((player) => player.finishOrder ?? 0)
      ) + 1;

    const updatedPlayers = players.map((player) => {
      if (player.id !== playerId) return player;

      return {
        ...player,
        position: destination,
        status:
          destination === BOARD_FINISH_POSITION
            ? "finished" as const
            : "playing" as const,
        finishOrder: isNewFinish
          ? nextFinishOrder
          : isLeavingFinish
            ? null
            : player.finishOrder,
        completedPaths: isNewFinish
          ? player.completedPaths + 1
          : isLeavingFinish
            ? Math.max(0, player.completedPaths - 1)
            : player.completedPaths,
      };
    });

    dispatch({
      type: "SET_PLAYERS",
      players: updatedPlayers,
    });

    // If the active player is forced to finish, hand control to the next
    // unfinished player. The final-results overlay appears when everyone is done.
    if (
      selectedPlayer.id === activePlayer?.id &&
      destination === BOARD_FINISH_POSITION
    ) {
      const nextIndex = updatedPlayers.findIndex(
        (player) => player.status !== "finished"
      );

      setCurrentScenario(null);
      setShowScenarioPopup(false);
      setShowPresentation(false);
      setIsVoting(false);
      setVoteResult(null);
      setDiceResult(null);
      setNextPosition(null);
      setPendingRetry(null);

      dispatch({
        type: "SET_TURN",
        playerIndex: nextIndex,
        incrementSequence: true,
      });
    }
  }

  function resetAdminPlayer(playerId: string) {
    const resetIndex = players.findIndex(
      (player) => player.id === playerId
    );

    dispatch({
      type: "SET_PLAYERS",
      players: players.map((player) =>
        player.id === playerId
          ? {
              ...player,
              position: BOARD_START_POSITION,
              status: "playing",
              finishOrder: null,
              completedPaths: 0,
            }
          : player
      ),
    });

    if (resetIndex >= 0) {
      dispatch({
        type: "SET_TURN",
        playerIndex: resetIndex,
        incrementSequence: true,
      });
      setCurrentScenario(null);
      setShowScenarioPopup(false);
      setShowPresentation(false);
      setIsVoting(false);
      setVoteResult(null);
      setDiceResult(null);
      setNextPosition(null);
      setPendingRetry(null);
    }
  }

  function restartGame() {
    const freshPlayers = initialGameState.players.map(
      (player) => ({ ...player })
    );

    const firstHuman = freshPlayers.findIndex(
      (player) => player.type === "human"
    );

    dispatch({
      type: "RESET_GAME",
      players: freshPlayers,
      currentPlayerIndex: firstHuman >= 0 ? firstHuman : 0,
    });

    npcTurnStartedRef.current = null;
    setGameBoardPlots(createScenarioBoard(Math.random, editableContent.plots, editableContent.scenarios));
    setInvestmentMarket(createInvestmentMarket());
    setInvestmentModal(null);
    setBusinessModal(null);

    setDiceResult(null);
    setNextPosition(null);
    setIsRolling(false);
    setIsMoving(false);

    setCurrentScenario(null);
    setShowScenarioPopup(false);
    setShowPresentation(false);
    setPlotNotice(null);

    setIsVoting(false);
    setVoteResult(null);
    setPendingRetry(null);

  }

  function continueToPresentation() {
    setShowScenarioPopup(true);
    setShowPresentation(true);
  }

  function reopenScenario() {
    setShowScenarioPopup(true);
  }

  function backToScenario() {
    setShowPresentation(false);
    setShowScenarioPopup(true);
  }

  function closePresentation() {
    setShowPresentation(false);
    setShowScenarioPopup(false);
  }

  return (
    <main
      className="nq-game-shell h-screen w-screen overflow-hidden bg-[#0B1220] p-2 sm:p-3"
    >
      {/* GAME HEADER */}
      <header className="mb-2 flex h-[65px] items-center justify-between gap-4 px-2">
        <div>
          <p className="text-[10px] font-black tracking-[0.25em] text-amber-400">
            NIAGAQUEST
          </p>

          <h1 className="text-2xl font-black tracking-tight text-white">
            Business Adventure
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBusinessModal({ mode: "portfolio" })}
            className="rounded-lg border border-violet-300/50 bg-violet-400/15 px-3 py-2 text-xs font-bold text-violet-100 transition hover:bg-violet-400/25"
          >
            Businesses
          </button>
          <button
            type="button"
            onClick={() => setInvestmentModal({ mode: "portfolio" })}
            className="rounded-lg border border-emerald-300/50 bg-emerald-400/15 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-400/25"
          >
            Portfolio
          </button>
          <a
            href="/admin"
            className="rounded-lg border border-[#B67DDB] bg-[#B67DDB] px-3 py-2 text-xs font-bold text-[#292D62] transition hover:bg-[#A66ACD]"
          >
            Admin Dashboard ↗
          </a>

          <TurnIndicator
            player={allPlayersFinished ? undefined : activePlayer}
            round={round}
            gameStatus={gameStatus}
          />
        </div>
      </header>

      {/* MAIN GAME BOARD */}
      <div className="h-[calc(100%-77px)] min-h-0">
        <GameBoard
          plots={gameBoardPlots}
          players={players}
          businessOwnerships={businessOwnerships}
          currentPlayerIndex={currentPlayerIndex}
          diceResult={diceResult}
          nextPosition={nextPosition}
          isRolling={isRolling}
          isMoving={isMoving}
          round={round}
          gameStatus={gameStatus}
          canRollDice={!!canRollDice}
          onRollDice={() => rollDice(false)}
        />
      </div>

      {/* PLOT EFFECT FEEDBACK */}
      {plotNotice && <PlotNotification notice={plotNotice} />}

      {investmentModal && (
        <InvestmentModal
          mode={investmentModal.mode}
          marketEntries={investmentModal.marketEntries ?? []}
          market={investmentMarket}
          players={players}
          activePlayerId={activePlayer?.id}
          onBuy={buySelectedInvestmentShares}
          onClose={closeInvestmentModal}
        />
      )}

      {businessModal && (
        <BusinessOpportunityModal
          mode={businessModal.mode}
          businessId={businessModal.businessId}
          players={players}
          ownerships={businessOwnerships}
          activePlayerId={activePlayer?.id}
          onBuy={buyBusiness}
          onClose={closeBusinessModal}
        />
      )}

      {/* SCENARIO POPUP */}
      {currentScenario && showScenarioPopup && (
        <ScenarioPopup
          scenario={currentScenario}
          isBackground={showPresentation}
          onContinue={continueToPresentation}
          onHide={() => setShowScenarioPopup(false)}
        />
      )}

      {/* REOPEN TAB */}
      {currentScenario &&
        !showPresentation &&
        !showScenarioPopup && (
          <button
            type="button"
            onClick={reopenScenario}
            className="fixed bottom-5 left-5 z-50 flex max-w-[min(340px,calc(100vw-2.5rem))] items-center gap-3 rounded-xl border border-slate-500/80 bg-[#172438] px-4 py-3 text-left shadow-2xl transition hover:border-amber-300/80 hover:bg-[#202D40] focus:outline-none focus:ring-2 focus:ring-amber-300"
            aria-label="Reopen current business scenario"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-400/10 text-lg text-amber-300">
              ▤
            </span>

            <span className="min-w-0">
              <span className="block text-[9px] font-black tracking-[0.15em] text-amber-300">
                SCENARIO MINIMISED
              </span>

              <span className="block truncate text-sm font-bold text-white">
                {currentScenario.title}
              </span>
            </span>

            <span className="ml-1 text-xs font-bold text-slate-300">
              Open ↗
            </span>
          </button>
        )}

      {/* PRESENTATION PANEL */}
      {currentScenario && showPresentation && (
        <PresentationPanel
          scenario={currentScenario}
          playerName={activePlayer.name}
          onSubmit={submitPresentation}
          isVoting={isVoting}
          voteResult={voteResult}
          voterNames={Object.fromEntries(
            players.map((player) => [player.id, player.name])
          )}
          isNpcPresenter={activePlayer.type === "npc"}
          npcAnswer={currentScenario.npcAnswer}
          onHumanVote={submitHumanVote}
          onContinue={continueAfterVoting}
          onBack={backToScenario}
          onClose={closePresentation}
          microphoneEnabled={microphoneEnabled}
        />
      )}

      {/* FINAL RESULTS */}
      {allPlayersFinished && (
        <FinalResults
          players={players}
          investmentMarket={investmentMarket}
          businessOwnerships={businessOwnerships}
          onRestart={restartGame}
        />
      )}

      {multiplayerRoomId && (
        <div className="fixed inset-x-0 top-3 z-[100] flex justify-center pointer-events-none">
          <div className="rounded-full border border-emerald-300/40 bg-[#182044]/95 px-5 py-2 text-xs font-bold text-emerald-100 shadow-xl">
            Multiplayer · {activePlayer?.type === "npc" ? "NPC turn · Host controls" : canControlActiveTurn ? "Your turn" : `${activePlayer?.name ?? "Player"}'s turn`} · Live sync {multiplayerReady ? "connected" : "connecting"}
          </div>
        </div>
      )}
    </main>
  );
}
