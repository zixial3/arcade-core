/**
 * Pure game logic for Liar's Dice.
 *
 * Variant (enforced everywhere):
 * - Every player starts with five dice; everyone re-rolls at the start of each round.
 * - Ones are wild: they count as every face. Because of that, bids name a face
 *   from 2 to 6 (you can't bid on ones).
 * - A bid raises the previous one by naming more dice, or the same number of a
 *   higher face.
 * - A challenge reveals every die. If there are at least as many matching dice
 *   as bid, the challenger loses a die; otherwise the bidder does. The loser
 *   starts the next round (or the next player still in, if the loser is out).
 * - A player with no dice is out; the last player holding dice wins.
 */

import type { Rng } from './rng.js';

export const STARTING_DICE = 5;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
export const LOWEST_BID_FACE = 2;

export interface Bid {
  quantity: number;
  face: number;
}

export interface ChallengeResult {
  /** Dice matching the bid's face, ones included. */
  actual: number;
  /** True when the bid was right, so the challenger loses. */
  bidHolds: boolean;
}

/** Rolls `count` six-sided dice. */
export function rollDice(count: number, random: Rng = Math.random): number[] {
  return Array.from({ length: count }, () => Math.floor(random() * 6) + 1);
}

/** True for a well-formed bid: a positive whole quantity and a face from 2 to 6. */
export function isValidBid(bid: Bid, totalDice = Infinity): boolean {
  return (
    Number.isInteger(bid.quantity) &&
    Number.isInteger(bid.face) &&
    bid.quantity >= 1 &&
    bid.quantity <= totalDice &&
    bid.face >= LOWEST_BID_FACE &&
    bid.face <= 6
  );
}

/** True if `bid` raises `previousBid`: more dice, or the same number of a higher face. */
export function isHigherBid(bid: Bid, previousBid: Bid | null): boolean {
  if (!isValidBid(bid)) return false;
  if (!previousBid) return true;
  return (
    bid.quantity > previousBid.quantity ||
    (bid.quantity === previousBid.quantity && bid.face > previousBid.face)
  );
}

/** How many dice show `face`, counting ones as wild. */
export function countMatching(allDice: number[], face: number): number {
  return allDice.filter((die) => die === face || die === 1).length;
}

/** Settles a challenge against `bid` once every die is on the table. */
export function resolveChallenge(bid: Bid, allDice: number[]): ChallengeResult {
  const actual = countMatching(allDice, bid.face);
  return { actual, bidHolds: actual >= bid.quantity };
}

/* -------------------------------------------------------------------------- */
/* Game state                                                                 */
/* -------------------------------------------------------------------------- */

export interface DicePlayer {
  id: string;
  /** Faces rolled this round. Secret: only the player may see them. */
  dice: number[];
}

export interface BidRecord {
  playerId: string;
  bid: Bid;
}

export interface Reveal {
  round: number;
  bid: Bid;
  bidderId: string;
  challengerId: string;
  actual: number;
  loserId: string;
  /** Every player's dice at the moment of the challenge. */
  dice: Record<string, number[]>;
}

export interface LiarsDiceState {
  /** Seating order. Players who are out keep their seat with no dice. */
  players: DicePlayer[];
  round: number;
  /** Whose turn it is. */
  turnId: string | null;
  /** Bids made this round, oldest first; the last one is the bid to beat. */
  bids: BidRecord[];
  lastReveal: Reveal | null;
  winnerId: string | null;
}

/** Thrown when a move breaks the rules. The message is safe to show the player. */
export class RuleError extends Error {}

const inGame = (player: DicePlayer) => player.dice.length > 0;

export const playersStillIn = (state: LiarsDiceState) => state.players.filter(inGame);

export const totalDice = (state: LiarsDiceState) =>
  state.players.reduce((sum, player) => sum + player.dice.length, 0);

export const currentBid = (state: LiarsDiceState): BidRecord | null => state.bids.at(-1) ?? null;

/** The next player clockwise from `fromId` who still has dice. */
function nextPlayerId(state: LiarsDiceState, fromId: string): string {
  const start = state.players.findIndex((player) => player.id === fromId);
  for (let step = 1; step <= state.players.length; step++) {
    const player = state.players[(start + step) % state.players.length];
    if (inGame(player)) return player.id;
  }
  return fromId;
}

/** Everyone still in re-rolls; `starterId` (or the next player in) opens the round. */
function startRound(state: LiarsDiceState, starterId: string, random: Rng): LiarsDiceState {
  const players = state.players.map((player) => ({
    ...player,
    dice: rollDice(player.dice.length, random),
  }));
  const stillIn = players.filter(inGame);
  if (stillIn.length <= 1) {
    return { ...state, players, turnId: null, bids: [], winnerId: stillIn[0]?.id ?? null };
  }
  const starter = players.find((player) => player.id === starterId);
  const next = { ...state, players };
  return {
    ...next,
    round: state.round + 1,
    turnId: starter && inGame(starter) ? starter.id : nextPlayerId(next, starterId),
    bids: [],
  };
}

/** A new game: everyone gets five dice and the first player opens. */
export function newGame(playerIds: string[], random: Rng = Math.random): LiarsDiceState {
  if (playerIds.length < MIN_PLAYERS) throw new RuleError(`Liar's Dice needs at least ${MIN_PLAYERS} players.`);
  if (playerIds.length > MAX_PLAYERS) throw new RuleError(`Liar's Dice allows at most ${MAX_PLAYERS} players.`);
  const empty: LiarsDiceState = {
    players: playerIds.map((id) => ({ id, dice: Array<number>(STARTING_DICE).fill(0) })),
    round: 0,
    turnId: null,
    bids: [],
    lastReveal: null,
    winnerId: null,
  };
  return startRound(empty, playerIds[0], random);
}

function assertTurn(state: LiarsDiceState, playerId: string) {
  if (state.winnerId) throw new RuleError('The game is over.');
  if (state.turnId !== playerId) throw new RuleError("It's not your turn.");
}

/** The player whose turn it is raises the bid. */
export function placeBid(state: LiarsDiceState, playerId: string, bid: Bid): LiarsDiceState {
  assertTurn(state, playerId);
  if (!isValidBid(bid, totalDice(state))) {
    throw new RuleError(`Bid between 1 and ${totalDice(state)} dice, on a face from 2 to 6.`);
  }
  const previous = currentBid(state);
  if (!isHigherBid(bid, previous?.bid ?? null)) {
    throw new RuleError('Your bid must raise the last one: more dice, or the same number of a higher face.');
  }
  return {
    ...state,
    bids: [...state.bids, { playerId, bid }],
    turnId: nextPlayerId(state, playerId),
  };
}

/** The player whose turn it is calls the last bid a lie. Reveals, removes a die, starts the next round. */
export function challenge(state: LiarsDiceState, playerId: string, random: Rng = Math.random): LiarsDiceState {
  assertTurn(state, playerId);
  const last = currentBid(state);
  if (!last) throw new RuleError('There is no bid to challenge yet.');

  const result = resolveChallenge(last.bid, state.players.flatMap((player) => player.dice));
  const loserId = result.bidHolds ? playerId : last.playerId;
  const reveal: Reveal = {
    round: state.round,
    bid: last.bid,
    bidderId: last.playerId,
    challengerId: playerId,
    actual: result.actual,
    loserId,
    dice: Object.fromEntries(state.players.map((player) => [player.id, player.dice])),
  };

  const players = state.players.map((player) =>
    player.id === loserId ? { ...player, dice: player.dice.slice(1) } : player,
  );
  return startRound({ ...state, players, lastReveal: reveal }, loserId, random);
}

/**
 * Removes a player who left or timed out: they lose all their dice. If it was
 * their turn, or their bid was the one to beat, the round restarts so nobody
 * waits on them.
 */
export function forfeit(state: LiarsDiceState, playerId: string, random: Rng = Math.random): LiarsDiceState {
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player || !inGame(player) || state.winnerId) return state;

  const players = state.players.map((candidate) =>
    candidate.id === playerId ? { ...candidate, dice: [] } : candidate,
  );
  const next = { ...state, players };
  const involved = state.turnId === playerId || currentBid(state)?.playerId === playerId;
  if (involved || playersStillIn(next).length <= 1) {
    return startRound(next, nextPlayerId(state, playerId), random);
  }
  return next;
}

/** True once a single player has dice left. */
export function isGameOver(state: LiarsDiceState): boolean {
  return state.winnerId !== null;
}
