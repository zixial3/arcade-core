import { describe, expect, it } from 'vitest';
import {
  FLEET,
  concealBoard,
  createEmptyBoard,
  createRandomBoard,
  createRng,
  isGameComplete,
  isSunk,
  isValidShot,
  squareName,
  sunkShips,
  updateBoard,
  type BattleshipBoard,
} from '../src/index.js';

/** A destroyer at A1–A2 and a submarine at C1–C3 (rows are y, columns are x). */
const smallFleet = (): BattleshipBoard => ({
  size: 10,
  ships: [
    { name: 'destroyer', size: 2, cells: [{ x: 0, y: 0 }, { x: 1, y: 0 }] },
    { name: 'submarine', size: 3, cells: [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }] },
  ],
  shots: [],
});

describe('isValidShot', () => {
  it('accepts squares that have not been fired at', () => {
    expect(isValidShot(createEmptyBoard(), 0, 0)).toBe(true);
    expect(isValidShot(createEmptyBoard(), 9, 9)).toBe(true);
  });

  it('rejects repeats and squares off the board', () => {
    const board = updateBoard(smallFleet(), 4, 4);
    expect(isValidShot(board, 4, 4)).toBe(false);
    expect(isValidShot(board, -1, 0)).toBe(false);
    expect(isValidShot(board, 10, 0)).toBe(false);
    expect(isValidShot(board, 1.5, 0)).toBe(false);
  });
});

describe('updateBoard', () => {
  it('records hits and misses on a new board', () => {
    const board = smallFleet();
    const afterHit = updateBoard(board, 1, 0);
    const afterMiss = updateBoard(afterHit, 5, 5);
    expect(afterMiss.shots).toEqual([
      { x: 1, y: 0, hit: true },
      { x: 5, y: 5, hit: false },
    ]);
    expect(board.shots).toEqual([]);
  });

  it('throws on an invalid shot', () => {
    const board = updateBoard(smallFleet(), 0, 0);
    expect(() => updateBoard(board, 0, 0)).toThrow(RangeError);
  });
});

describe('isSunk and isGameComplete', () => {
  it('sinks a ship once every square is hit, and ends the game when the fleet is gone', () => {
    let board = updateBoard(updateBoard(smallFleet(), 0, 0), 1, 0);
    expect(isSunk(board, board.ships[0])).toBe(true);
    expect(sunkShips(board).map((ship) => ship.name)).toEqual(['destroyer']);
    expect(isGameComplete(board)).toBe(false);

    for (const x of [0, 1, 2]) board = updateBoard(board, x, 2);
    expect(isGameComplete(board)).toBe(true);
  });

  it('is never complete for a board with no ships', () => {
    expect(isGameComplete(createEmptyBoard())).toBe(false);
  });
});

describe('createRandomBoard', () => {
  it('places the five ships without overlaps or running off the board', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const board = createRandomBoard(createRng(seed));
      expect(board.ships.map((ship) => [ship.name, ship.cells.length])).toEqual(
        FLEET.map((ship) => [ship.name, ship.size]),
      );
      const squares = board.ships.flatMap((ship) => ship.cells.map((c) => `${c.x},${c.y}`));
      expect(new Set(squares).size).toBe(17);
      for (const ship of board.ships) {
        const xs = new Set(ship.cells.map((c) => c.x));
        const ys = new Set(ship.cells.map((c) => c.y));
        expect(xs.size === 1 || ys.size === 1).toBe(true);
        ship.cells.forEach((c) => expect(isValidShot(board, c.x, c.y)).toBe(true));
      }
    }
  });

  it('is repeatable with a seeded random function', () => {
    expect(createRandomBoard(createRng(7))).toEqual(createRandomBoard(createRng(7)));
  });
});

describe('concealBoard', () => {
  it('hides ships still afloat but shows sunk ones and every shot', () => {
    const board = updateBoard(updateBoard(updateBoard(smallFleet(), 0, 0), 1, 0), 0, 2);
    const view = concealBoard(board);
    expect(view.shots).toEqual(board.shots);
    expect(view.ships[0].cells).toHaveLength(2);
    expect(view.ships[1]).toEqual({ name: 'submarine', size: 3, cells: [] });
    expect(isGameComplete(view)).toBe(false);
  });
});

describe('squareName', () => {
  it('names squares with a row letter and column number', () => {
    expect(squareName(0, 0)).toBe('A1');
    expect(squareName(6, 1)).toBe('B7');
    expect(squareName(9, 9)).toBe('J10');
  });
});
