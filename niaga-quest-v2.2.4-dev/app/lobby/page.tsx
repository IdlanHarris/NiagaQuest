
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getPlayerSession } from "@/lib/supabaseAuth";

type Player = {
  id: string;
  user_id: string | null;
  display_name: string;
  player_type: "human" | "npc";
};

type Room = {
  id: string;
  room_code: string;
  host_id: string;
  max_players: number;
  status: string;
};

const MIN_PLAYERS = 4;
const MAX_PLAYERS = 6;

const NPC_NAMES = ["Alex", "Sarah", "Daniel", "Emma", "Ryan", "Sofia"];

export default function LobbyPage() {
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const isHost = !!room && room.host_id === userId;
  const canStart =
    players.length >= MIN_PLAYERS &&
    players.length <= MAX_PLAYERS;

  useEffect(() => {
    let active = true;

    async function initialise() {
      try {
        const user = await getPlayerSession();
        if (active) setUserId(user.id);
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error ? error.message : "Authentication failed."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initialise();

    return () => {
      active = false;
    };
  }, []);

  const refreshPlayers = useCallback(async (roomId: string) => {
    const { data, error } = await supabase
      .from("room_players")
      .select("id,user_id,display_name,player_type")
      .eq("room_id", roomId)
      .order("joined_at", { ascending: true });

    if (error) throw error;
    setPlayers((data ?? []) as Player[]);
  }, []);

  const enterRoom = useCallback(async (roomId: string, code: string) => {
    const { data, error } = await supabase
      .from("game_rooms")
      .select("id,room_code,host_id,max_players,status")
      .eq("id", roomId)
      .single();

    if (error) throw error;

    setRoom(data as Room);
    setRoomCode(code);
    await refreshPlayers(roomId);
  }, [refreshPlayers]);

  useEffect(() => {
    if (!room?.id) return;

    const channel = supabase
      .channel(`lobby-${room.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "room_players",
        },
        () => {
          refreshPlayers(room.id).catch((error) =>
            setMessage(error.message)
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_rooms",
          filter: `id=eq.${room.id}`,
        },
        (payload) => {
          const updated = payload.new as Room;
          setRoom(updated);
          if (updated.status === "playing") {
            setMessage("The host has started the game. Opening the board...");
            router.push(`/game?room=${updated.id}`);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id, refreshPlayers, router]);

  async function createRoom() {
    if (!playerName.trim()) {
      setMessage("Please enter your name first.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const { data, error } = await supabase.rpc("create_game_room", {
        p_display_name: playerName.trim(),
        p_max_players: MAX_PLAYERS,
      });

      if (error) throw error;

      await enterRoom(data.room_id, data.room_code);
      setMessage("Your game room has been created!");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create room.");
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom() {
    if (!playerName.trim() || !roomCode.trim()) {
      setMessage("Enter your name and room code.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const { data, error } = await supabase.rpc("join_game_room", {
        p_room_code: roomCode.trim().toUpperCase(),
        p_display_name: playerName.trim(),
      });

      if (error) throw error;

      await enterRoom(data.room_id, data.room_code);
      setMessage("You joined the room!");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not join room.");
    } finally {
      setBusy(false);
    }
  }

  async function addNPC() {
    if (!room || !isHost) return;

    const usedNames = players.map((player) => player.display_name);
    const name = NPC_NAMES.find((item) => !usedNames.includes(item));

    if (!name) {
      setMessage("No more NPC names available.");
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase.rpc("add_room_npc", {
        p_room_id: room.id,
        p_display_name: name,
      });

      if (error) throw error;

      await refreshPlayers(room.id);
      setMessage(`${name} has joined the lobby!`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add NPC.");
    } finally {
      setBusy(false);
    }
  }

  async function removeNPC(playerId: string) {
    if (!room || !isHost) return;

    setBusy(true);

    try {
      const { error } = await supabase.rpc("remove_room_npc", {
        p_room_id: room.id,
        p_player_id: playerId,
      });

      if (error) throw error;

      await refreshPlayers(room.id);
      setMessage("NPC removed from the lobby.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove NPC.");
    } finally {
      setBusy(false);
    }
  }

  async function startGame() {
    if (!room || !isHost || !canStart) return;

    setBusy(true);

    try {
      const { error } = await supabase.rpc("start_game_room", {
        p_room_id: room.id,
      });

      if (error) throw error;

      setMessage("Room started. Opening the game board...");
      router.push(`/game?room=${room.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start game.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="nq-lobby-shell min-h-screen flex items-center justify-center text-white">
        Loading player session...
      </main>
    );
  }

  return (
    <main className="nq-lobby-shell min-h-screen px-6 py-10 text-white">
      <div className="max-w-5xl mx-auto">
        <header className="text-center mb-10">
          <p className="text-sm tracking-[0.3em] text-amber-400">
            BUSINESS BOARD GAME
          </p>
          <h1 className="text-5xl font-black mt-3">
            NIAGA<span className="text-amber-400">QUEST</span>
          </h1>
          <p className="text-slate-400 mt-3">
            Build your strategy. Make your move. Win the business race.
          </p>
        </header>

        {!room ? (
          <div className="grid md:grid-cols-2 gap-6">
            <section className="bg-[#1C2342] rounded-2xl p-8 border border-slate-700">
              <h2 className="text-2xl font-bold mb-2">Create a Game</h2>
              <p className="text-slate-400 mb-6">
                Start a new session and invite your friends.
              </p>

              <label className="block text-sm mb-2">Your Name</label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-lg bg-[#10152D] border border-slate-600 p-3 mb-5 outline-none focus:border-amber-400"
              />

              <button
                onClick={createRoom}
                disabled={busy}
                className="w-full bg-amber-400 text-slate-950 font-bold py-3 rounded-lg hover:bg-amber-300 disabled:opacity-50"
              >
                {busy ? "Please wait..." : "Create Room"}
              </button>
            </section>

            <section className="bg-[#1C2342] rounded-2xl p-8 border border-slate-700">
              <h2 className="text-2xl font-bold mb-2">Join a Game</h2>
              <p className="text-slate-400 mb-6">
                Enter a room code to join an existing session.
              </p>

              <label className="block text-sm mb-2">Your Name</label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-lg bg-[#10152D] border border-slate-600 p-3 mb-4 outline-none focus:border-amber-400"
              />

              <label className="block text-sm mb-2">Room Code</label>
              <input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="e.g. ABC123"
                className="w-full rounded-lg bg-[#10152D] border border-slate-600 p-3 mb-5 outline-none focus:border-amber-400"
              />

              <button
                onClick={joinRoom}
                disabled={busy}
                className="w-full bg-indigo-500 text-white font-bold py-3 rounded-lg hover:bg-indigo-400 disabled:opacity-50"
              >
                {busy ? "Please wait..." : "Join Room"}
              </button>
            </section>
          </div>
        ) : (
          <section className="bg-[#1C2342] rounded-2xl p-8 border border-slate-700">
            <div className="text-center mb-8">
              <p className="text-slate-400 text-sm">YOUR ROOM CODE</p>
              <h2 className="text-4xl font-black text-amber-400 tracking-widest mt-2">
                {room.room_code}
              </h2>
              <p className="text-slate-400 mt-2">
                Share this code with your friends.
              </p>
              <p className="text-sm text-slate-400 mt-2">
                Room status: {room.status}
              </p>
            </div>

            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold">Players</h3>
              <span className="text-sm text-slate-400">
                {players.length} / {room.max_players}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 mb-6">
              {players.map((player) => {
                const host = player.user_id === room.host_id;
                const npc = player.player_type === "npc";

                return (
                  <div
                    key={player.id}
                    className="bg-[#10152D] border border-slate-700 rounded-xl p-4 flex justify-between items-center"
                  >
                    <div>
                      <p className="font-semibold">{player.display_name}</p>
                      <span className={`text-xs ${npc ? "text-indigo-300" : "text-emerald-400"}`}>
                        {host ? "HOST · HUMAN" : npc ? "NPC" : "HUMAN PLAYER"}
                      </span>
                    </div>

                    {npc && isHost && room.status === "waiting" && (
                      <button
                        onClick={() => removeNPC(player.id)}
                        disabled={busy}
                        className="text-red-400 text-sm hover:text-red-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}

              {Array.from(
                { length: Math.max(0, room.max_players - players.length) },
                (_, index) => (
                  <div
                    key={`empty-${index}`}
                    className="border border-dashed border-slate-600 rounded-xl p-4 text-slate-500 flex items-center"
                  >
                    ＋ Empty slot
                  </div>
                )
              )}
            </div>

            {isHost && room.status === "waiting" && (
              <button
                onClick={addNPC}
                disabled={busy || players.length >= room.max_players}
                className="w-full border border-indigo-400 text-indigo-300 font-bold py-3 rounded-xl mb-6 hover:bg-indigo-500/10 disabled:opacity-40"
              >
                + Add NPC Player
              </button>
            )}

            <div className="text-center mb-6">
              <p className="text-slate-400 text-sm">
                Minimum 4 participants · Maximum 6 participants
              </p>
              <p className="text-2xl font-bold mt-2">
                {canStart
                  ? "Your game is ready!"
                  : `${MIN_PLAYERS - players.length} more participants needed`}
              </p>
            </div>

            {isHost && room.status === "waiting" && (
              <button
                onClick={startGame}
                disabled={busy || !canStart}
                className="w-full bg-amber-400 text-slate-950 font-bold py-4 rounded-xl disabled:opacity-40 hover:bg-amber-300"
              >
                Start Game
              </button>
            )}

            {!isHost && (
              <p className="text-center text-slate-400 text-sm">
                Waiting for the host to start the game.
              </p>
            )}
          </section>
        )}

        {message && (
          <p className="text-center text-amber-300 mt-6">{message}</p>
        )}

        <p className="text-center text-slate-500 text-sm mt-10">
          NIAGAQUEST © 2026
        </p>
      </div>
    </main>
  );
}
