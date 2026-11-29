-- NiagaQuest v2.2.4 — per-player turn-authorized game-state persistence
-- Run once in Supabase SQL Editor. Replaces the earlier host-only function.

DROP FUNCTION IF EXISTS public.save_room_game_state(uuid, jsonb);

CREATE OR REPLACE FUNCTION public.save_room_game_state(
  p_room_id uuid,
  p_state jsonb,
  p_actor_player_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_host_id uuid;
  v_actor_user_id uuid;
  v_actor_type text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_state IS NULL OR jsonb_typeof(p_state) <> 'object' THEN
    RAISE EXCEPTION 'Game state must be a JSON object';
  END IF;

  -- Lock the room row while validating and saving to serialize writes.
  SELECT host_id
  INTO v_host_id
  FROM public.game_rooms
  WHERE id = p_room_id
    AND status = 'playing'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active game room not found';
  END IF;

  SELECT user_id, player_type
  INTO v_actor_user_id, v_actor_type
  FROM public.room_players
  WHERE id = p_actor_player_id
    AND room_id = p_room_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acting player does not belong to this room';
  END IF;

  -- A human may persist only their own turn. The host is responsible for NPC turns.
  IF v_actor_type = 'human' AND v_actor_user_id IS DISTINCT FROM v_user_id THEN
    RAISE EXCEPTION 'You can only submit your own human player'"s turn';
  END IF;

  IF v_actor_type = 'npc' AND v_host_id IS DISTINCT FROM v_user_id THEN
    RAISE EXCEPTION 'Only the host can submit NPC turns';
  END IF;

  INSERT INTO public.game_states (room_id, state, updated_by, updated_at)
  VALUES (p_room_id, p_state, v_user_id, now())
  ON CONFLICT (room_id)
  DO UPDATE SET
    state = EXCLUDED.state,
    updated_by = EXCLUDED.updated_by,
    updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.save_room_game_state(uuid, jsonb, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_room_game_state(uuid, jsonb, uuid) TO authenticated;

-- Ensure game-state changes are broadcast through Supabase Realtime.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'game_states'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_states;
  END IF;
END;
$$;
