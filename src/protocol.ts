/**
 * The WebSocket protocol shared by arcade-api and the SvelteKit app.
 *
 * Every message is `{ type, payload }`. Both unions are discriminated by
 * `type`, so a `switch (message.type)` narrows the payload, and the compiler
 * flags any service that sends or expects a shape the other doesn't know.
 */

import type { Bid, BidRecord, Reveal } from './liarsDice.js';

/* -------------------------------------------------------------------------- */
/* Shapes carried in messages                                                 */
/* -------------------------------------------------------------------------- */

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface RoomPlayerView {
  id: string;
  username: string;
  hasAvatar: boolean;
  /** Has at least one open socket in this room right now. */
  connected: boolean;
  /** How many dice they hold. Everyone may see the count, never the faces. */
  diceCount: number;
  /** Out of dice (or forfeited). */
  out: boolean;
}

/** One room, as one particular viewer is allowed to see it. */
export interface RoomView {
  id: string;
  status: RoomStatus;
  hostId: string;
  minPlayers: number;
  maxPlayers: number;
  players: RoomPlayerView[];
  /** The viewer's own seat and dice; `null` for spectators. */
  you: { id: string; dice: number[] } | null;
  round: number;
  turnId: string | null;
  /** This round's bids, oldest first; the last one is the bid to beat. */
  bids: BidRecord[];
  totalDice: number;
  /** The last challenge, with every die revealed (public once revealed). */
  lastReveal: Reveal | null;
  winnerId: string | null;
  /** Set while the game waits on a disconnected player: ISO time they forfeit at. */
  waitingFor: { playerId: string; deadline: string } | null;
}

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  hasAvatar: boolean;
  text: string;
  sentAt: string;
}

export type SocketRole = 'player' | 'spectator';

export type ErrorCode = 'unauthorized' | 'bad_message' | 'not_found' | 'conflict' | 'rule';

/* -------------------------------------------------------------------------- */
/* Client → server                                                            */
/* -------------------------------------------------------------------------- */

export type ClientMessage =
  /** Must be the first message on every socket. */
  | { type: 'auth'; payload: { ticket: string } }
  | { type: 'room:join'; payload: { roomId: string } }
  | { type: 'room:leave'; payload: { roomId: string } }
  | { type: 'game:start'; payload: { roomId: string } }
  | { type: 'game:bid'; payload: { roomId: string; bid: Bid } }
  | { type: 'game:challenge'; payload: { roomId: string } }
  | { type: 'chat:join'; payload: Record<string, never> }
  | { type: 'chat:send'; payload: { text: string } };

/* -------------------------------------------------------------------------- */
/* Server → client                                                            */
/* -------------------------------------------------------------------------- */

export type ServerMessage =
  | { type: 'auth:ok'; payload: { role: SocketRole; userId: string | null; username: string | null } }
  /** Sent to each viewer after every change, with only what they may see. */
  | { type: 'room:state'; payload: RoomView }
  | { type: 'chat:history'; payload: { messages: ChatMessage[] } }
  | { type: 'chat:message'; payload: ChatMessage }
  | { type: 'error'; payload: { code: ErrorCode; message: string } };

export type ClientMessageType = ClientMessage['type'];
export type ServerMessageType = ServerMessage['type'];

/** The payload type for one message type, e.g. `PayloadOf<ClientMessage, 'game:bid'>`. */
export type PayloadOf<M extends { type: string; payload: unknown }, T extends M['type']> = Extract<
  M,
  { type: T }
>['payload'];

export const CHAT_MAX_LENGTH = 300;
/** How long a socket ticket stays valid. */
export const TICKET_TTL_SECONDS = 30;
/** How long the game waits for a disconnected player before they forfeit. */
export const RECONNECT_GRACE_SECONDS = 30;
