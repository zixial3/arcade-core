/**
 * Pure game logic for Battleship.
 *
 * A board holds one player's fleet and every shot fired at it. `x` is the
 * column and `y` the row, both counted from 0. Like the 2048 functions, nothing
 * here mutates its input, touches the DOM, or knows about Svelte, Node or Hono,
 * so the same code runs in the browser and on the server.
 */

import type { Rng } from './rng.js';

export const BOARD_SIZE = 10;

export type ShipName = 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer';

/** The five ships every fleet starts with. */
export const FLEET: readonly { readonly name: ShipName; readonly size: number }[] = [
  { name: 'carrier', size: 5 },
  { name: 'battleship', size: 4 },
  { name: 'cruiser', size: 3 },
  { name: 'submarine', size: 3 },
  { name: 'destroyer', size: 2 },
];

export type Orientation = 'horizontal' | 'vertical';

export interface Coord {
  x: number;
  y: number;
}

export interface Ship {
  name: ShipName;
  size: number;
  /** Every square the ship covers. Empty when the ship is hidden from the viewer. */
  cells: Coord[];
}

export interface Shot extends Coord {
  hit: boolean;
}

export interface BattleshipBoard {
  size: number;
  ships: Ship[];
  shots: Shot[];
}

/** A board with no ships and no shots. */
export function createEmptyBoard(size = BOARD_SIZE): BattleshipBoard {
  return { size, ships: [], shots: [] };
}

/** True if (x, y) is a whole-number square on the board. */
export function isOnBoard(board: BattleshipBoard, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < board.size && y < board.size;
}

const sameSquare = (a: Coord, x: number, y: number) => a.x === x && a.y === y;

/** The shot already fired at (x, y), if any. */
export function shotAt(board: BattleshipBoard, x: number, y: number): Shot | undefined {
  return board.shots.find((shot) => sameSquare(shot, x, y));
}

/** The ship covering (x, y), if it is visible on this board. */
export function shipAt(board: BattleshipBoard, x: number, y: number): Ship | undefined {
  return board.ships.find((ship) => ship.cells.some((cell) => sameSquare(cell, x, y)));
}

/** True if (x, y) is on the board and hasn't been fired at yet. */
export function isValidShot(board: BattleshipBoard, x: number, y: number): boolean {
  return isOnBoard(board, x, y) && !shotAt(board, x, y);
}

/**
 * Returns a NEW board with a shot at (x, y) recorded as a hit or a miss.
 * Throws if the shot is off the board or a repeat; check `isValidShot` first.
 */
export function updateBoard(board: BattleshipBoard, x: number, y: number): BattleshipBoard {
  if (!isValidShot(board, x, y)) {
    throw new RangeError(`Invalid shot at (${x}, ${y})`);
  }
  const hit = shipAt(board, x, y) !== undefined;
  return { ...board, shots: [...board.shots, { x, y, hit }] };
}

/** True once every square of the ship has been hit. Hidden ships are never sunk. */
export function isSunk(board: BattleshipBoard, ship: Ship): boolean {
  return (
    ship.cells.length > 0 &&
    ship.cells.every((cell) => board.shots.some((shot) => shot.hit && sameSquare(shot, cell.x, cell.y)))
  );
}

/** Every ship on the board that has been sunk. */
export function sunkShips(board: BattleshipBoard): Ship[] {
  return board.ships.filter((ship) => isSunk(board, ship));
}

/** True when no ships remain afloat. */
export function isGameComplete(board: BattleshipBoard): boolean {
  return board.ships.length > 0 && board.ships.every((ship) => isSunk(board, ship));
}

/** The squares a ship of `size` would cover starting at (x, y). */
export function shipCells(x: number, y: number, size: number, orientation: Orientation): Coord[] {
  return Array.from({ length: size }, (_, i) =>
    orientation === 'horizontal' ? { x: x + i, y } : { x, y: y + i },
  );
}

/** True if the cells are all on the board and don't overlap a ship already placed. */
export function canPlaceShip(board: BattleshipBoard, cells: Coord[]): boolean {
  return cells.every((cell) => isOnBoard(board, cell.x, cell.y) && !shipAt(board, cell.x, cell.y));
}

/**
 * Returns a board with all five ships placed at random, horizontally or
 * vertically, never overlapping or running off the edge. Pass a seeded
 * `random` (see `createRng`) to get the same layout every time.
 */
export function createRandomBoard(random: Rng = Math.random, size = BOARD_SIZE): BattleshipBoard {
  let board = createEmptyBoard(size);

  for (const { name, size: length } of FLEET) {
    for (let attempt = 0; ; attempt++) {
      if (attempt > 1000) throw new Error('Could not place the fleet; is the board too small?');
      const orientation: Orientation = random() < 0.5 ? 'horizontal' : 'vertical';
      const maxX = orientation === 'horizontal' ? size - length : size - 1;
      const maxY = orientation === 'vertical' ? size - length : size - 1;
      const x = Math.floor(random() * (maxX + 1));
      const y = Math.floor(random() * (maxY + 1));
      const cells = shipCells(x, y, length, orientation);
      if (canPlaceShip(board, cells)) {
        board = { ...board, ships: [...board.ships, { name, size: length, cells }] };
        break;
      }
    }
  }
  return board;
}

/**
 * The board as an opponent may see it: every shot, but only the positions of
 * ships that have been sunk. Ships still afloat keep their name and size with
 * no cells, so `isGameComplete` still works on the concealed board.
 */
export function concealBoard(board: BattleshipBoard): BattleshipBoard {
  return {
    ...board,
    ships: board.ships.map((ship) =>
      isSunk(board, ship) ? ship : { name: ship.name, size: ship.size, cells: [] },
    ),
  };
}

/** Human-readable name for a square: rows A–J, columns 1–10 (e.g. x 6, y 1 → "B7"). */
export function squareName(x: number, y: number): string {
  return `${String.fromCharCode(65 + y)}${x + 1}`;
}
