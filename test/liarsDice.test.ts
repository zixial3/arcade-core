import { describe, expect, it } from 'vitest';
import {
  RuleError,
  challenge,
  countMatching,
  createRng,
  forfeit,
  isGameOver,
  isHigherBid,
  newGame,
  placeBid,
  resolveChallenge,
  rollDice,
  type LiarsDiceState,
} from '../src/index.js';

/** A three-player game with known dice. */
function fixed(dice: Record<string, number[]>, turnId = 'a'): LiarsDiceState {
  return {
    players: Object.entries(dice).map(([id, faces]) => ({ id, dice: faces })),
    round: 1,
    turnId,
    bids: [],
    lastReveal: null,
    winnerId: null,
  };
}

describe('rollDice', () => {
  it('rolls the right number of dice from 1 to 6, repeatably with a seed', () => {
    const dice = rollDice(5, createRng(3));
    expect(dice).toHaveLength(5);
    dice.forEach((die) => expect(die >= 1 && die <= 6).toBe(true));
    expect(rollDice(5, createRng(3))).toEqual(dice);
  });
});

describe('isHigherBid', () => {
  it('accepts any valid opening bid', () => {
    expect(isHigherBid({ quantity: 1, face: 2 }, null)).toBe(true);
  });

  it('requires more dice, or the same number of a higher face', () => {
    const previous = { quantity: 3, face: 4 };
    expect(isHigherBid({ quantity: 4, face: 2 }, previous)).toBe(true);
    expect(isHigherBid({ quantity: 3, face: 5 }, previous)).toBe(true);
    expect(isHigherBid({ quantity: 3, face: 4 }, previous)).toBe(false);
    expect(isHigherBid({ quantity: 2, face: 6 }, previous)).toBe(false);
  });

  it('rejects bids on ones and malformed bids', () => {
    expect(isHigherBid({ quantity: 2, face: 1 }, null)).toBe(false);
    expect(isHigherBid({ quantity: 0, face: 3 }, null)).toBe(false);
    expect(isHigherBid({ quantity: 1.5, face: 3 }, null)).toBe(false);
  });
});

describe('countMatching and resolveChallenge', () => {
  it('counts ones as wild', () => {
    expect(countMatching([1, 4, 4, 2, 6, 1], 4)).toBe(4);
  });

  it('decides whether the bid holds', () => {
    expect(resolveChallenge({ quantity: 4, face: 4 }, [1, 4, 4, 2, 1])).toEqual({ actual: 4, bidHolds: true });
    expect(resolveChallenge({ quantity: 5, face: 4 }, [1, 4, 4, 2, 1])).toEqual({ actual: 4, bidHolds: false });
  });
});

describe('game state', () => {
  it('needs three players to start', () => {
    expect(() => newGame(['a', 'b'])).toThrow(RuleError);
    const game = newGame(['a', 'b', 'c'], createRng(1));
    expect(game.players.every((player) => player.dice.length === 5)).toBe(true);
    expect(game.turnId).toBe('a');
    expect(game.round).toBe(1);
  });

  it('enforces turns and raising bids', () => {
    let game = fixed({ a: [2, 2], b: [3, 3], c: [4, 4] });
    expect(() => placeBid(game, 'b', { quantity: 1, face: 2 })).toThrow("It's not your turn.");
    game = placeBid(game, 'a', { quantity: 2, face: 3 });
    expect(game.turnId).toBe('b');
    expect(() => placeBid(game, 'b', { quantity: 2, face: 2 })).toThrow(RuleError);
    expect(() => placeBid(game, 'b', { quantity: 7, face: 6 })).toThrow(RuleError);
  });

  it('takes a die from the bidder when the bid was a lie, and they open the next round', () => {
    let game = fixed({ a: [2, 2], b: [3, 3], c: [4, 4] });
    game = placeBid(game, 'a', { quantity: 3, face: 4 });
    game = challenge(game, 'b', createRng(1));
    expect(game.lastReveal).toMatchObject({ bidderId: 'a', challengerId: 'b', actual: 2, loserId: 'a' });
    expect(game.players.map((player) => player.dice.length)).toEqual([1, 2, 2]);
    expect(game.turnId).toBe('a');
    expect(game.round).toBe(2);
  });

  it('takes a die from the challenger when the bid was true', () => {
    let game = fixed({ a: [4, 1], b: [3, 3], c: [4, 4] });
    game = placeBid(game, 'a', { quantity: 4, face: 4 });
    game = challenge(game, 'b', createRng(1));
    expect(game.lastReveal?.loserId).toBe('b');
  });

  it('ends when one player has dice left', () => {
    let game = fixed({ a: [6], b: [], c: [2] }, 'a');
    game = placeBid(game, 'a', { quantity: 2, face: 6 });
    game = challenge(game, 'c', createRng(1));
    expect(isGameOver(game)).toBe(true);
    expect(game.winnerId).toBe('c');
  });

  it('lets a missing player forfeit without blocking the game', () => {
    let game = fixed({ a: [2, 2], b: [3, 3], c: [4, 4] }, 'b');
    game = forfeit(game, 'b', createRng(1));
    expect(game.players.find((player) => player.id === 'b')?.dice).toEqual([]);
    expect(game.turnId).toBe('c');
    game = forfeit(game, 'c', createRng(1));
    expect(game.winnerId).toBe('a');
  });

  it('never mutates its input', () => {
    const game = fixed({ a: [2, 2], b: [3, 3], c: [4, 4] });
    const copy = structuredClone(game);
    placeBid(game, 'a', { quantity: 1, face: 3 });
    expect(game).toEqual(copy);
  });
});
