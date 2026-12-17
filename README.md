# @zixial3/arcade-core

Pure game logic for **2048**, **Battleship** and **Liar's Dice**, plus the **WebSocket protocol** shared by the API and the app: no framework, no DOM, no globals. The same code runs in the browser and on a Node server, and the TypeScript types (`.d.ts`) ship with the package.

## Install

```bash
npm install @zixial3/arcade-core
```

## 2048

A board is a square array of numbers where `0` means empty.

```js
import {
  move,
  spawn,
  hasMoves,
  canMove,
  startBoard,
} from "@zixial3/arcade-core";

let board = startBoard(); // empty 4×4 board with two starting tiles

if (canMove(board, "left")) {
  board = move(board, "left"); // slide and merge
  board = spawn(board); // add a 2 or 4 in a random empty cell
}

if (!hasMoves(board)) console.log("game over");
```

Every function returns a **new** board and never mutates its input.

### API

| Function                              | Returns                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `move(board, direction)`              | New board after sliding every tile towards `direction` and merging equal neighbours once.       |
| `spawn(board, rng?)`                  | New board with a 2 (90%) or 4 (10%) in a random empty cell. `rng` defaults to `Math.random`.    |
| `hasMoves(board)`                     | `true` if any direction would change the board; `false` means game over.                        |
| `canMove(board, direction)`           | `true` if moving in `direction` would change the board.                                         |
| `moveWithDetails(board, direction)`   | `{ board, moves, merges, points, changed }`: where every tile went, for animations and scoring. |
| `startBoard(rng?, size?)`             | Empty board (default 4×4) with two starting tiles.                                              |
| `createBoard(size?)`                  | Empty board.                                                                                    |
| `createRng(seed)`                     | Seeded random number generator to pass as `rng`. Its `state` resumes the same sequence.         |
| `emptyCells(board)`, `maxTile(board)` | Helpers.                                                                                        |

`direction` is `'up' | 'down' | 'left' | 'right'`.

#### Merging rules

Each tile merges at most once per move:

```js
move([[2, 2, 2, 2], ...], 'left'); // → [[4, 4, 0, 0], ...]
move([[4, 4, 8, 0], ...], 'left'); // → [[8, 8, 0, 0], ...]
```

#### Scoring

`moveWithDetails` reports `points`, the sum of every tile created by a merge:

```js
const { board, points } = moveWithDetails([[2, 2, 4, 4], ...], 'left');
// board[0] → [4, 8, 0, 0], points → 12
```

#### Seeded games

```js
import { createRng, startBoard, spawn } from "@zixial3/arcade-core";

const rng = createRng(1234);
let board = startBoard(rng); // same starting tiles for seed 1234, every time
board = spawn(move(board, "up"), rng); // same spawn for the same move

const saved = rng.state; // save this…
const resumed = createRng(saved); // …and pick up exactly where you left off
```

## Battleship

A board holds one player's fleet and every shot fired at it. `x` is the column and `y` the row, both from `0` to `9`.

```js
import {
  createRandomBoard,
  isValidShot,
  updateBoard,
  isGameComplete,
  concealBoard,
} from "@zixial3/arcade-core";

let board = createRandomBoard(); // five ships, placed at random

if (isValidShot(board, 3, 7)) {
  board = updateBoard(board, 3, 7); // records the shot as a hit or a miss
}

board.shots.at(-1); // → { x: 3, y: 7, hit: false }
isGameComplete(board); // → true once every ship is sunk

const forOpponent = concealBoard(board); // hides ships still afloat
```

### API

| Function                                                     | Returns                                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `isValidShot(board, x, y)`                                   | `true` if the square is on the board and hasn't been fired at yet.                                                       |
| `updateBoard(board, x, y)`                                   | New board with the shot recorded as a hit or a miss. Throws on an invalid shot.                                          |
| `createRandomBoard(random?)`                                 | Board with the five ships placed randomly, horizontal or vertical, with no overlaps. `random` defaults to `Math.random`. |
| `isGameComplete(board)`                                      | `true` when no ships remain afloat.                                                                                      |
| `concealBoard(board)`                                        | The board as the opponent may see it: all shots, but only sunk ships keep their positions.                               |
| `isSunk(board, ship)`, `sunkShips(board)`                    | Whether a ship is sunk / every sunk ship.                                                                                |
| `shipAt`, `shotAt`, `isOnBoard`, `canPlaceShip`, `shipCells` | Helpers.                                                                                                                 |
| `squareName(x, y)`                                           | Human-readable square name, e.g. `squareName(6, 1)` → `"B7"`.                                                            |
| `FLEET`, `BOARD_SIZE`                                        | The five ships (carrier 5, battleship 4, cruiser 3, submarine 3, destroyer 2) and the board size (10).                   |

Pass a seeded generator for a repeatable layout: `createRandomBoard(createRng(42))`.

## Liar's Dice

Variant: five dice each, re-rolled every round; **ones are wild**, so bids name a face from 2 to 6; a bid must name more dice, or the same number of a higher face; the loser of a challenge loses one die and opens the next round; the last player with dice wins.

```js
import {
  rollDice,
  isHigherBid,
  countMatching,
  resolveChallenge,
} from "@zixial3/arcade-core";

rollDice(5); // → e.g. [3, 1, 6, 6, 2]
isHigherBid({ quantity: 3, face: 5 }, { quantity: 3, face: 4 }); // → true
countMatching([1, 5, 5, 2], 5); // → 3 (the 1 is wild)
resolveChallenge({ quantity: 4, face: 5 }, [1, 5, 5, 2]); // → { actual: 3, bidHolds: false }
```

The game state functions (`newGame`, `placeBid`, `challenge`, `forfeit`) take a state and return a new one, throwing `RuleError` with a message for illegal moves.

## Socket protocol

`ClientMessage` and `ServerMessage` describe every WebSocket message as `{ type, payload }`. Import them in both services so the compiler catches any mismatch:

```ts
import type { ClientMessage, ServerMessage } from "@zixial3/arcade-core";

function handle(message: ServerMessage) {
  switch (message.type) {
    case "room:state":
      message.payload.you?.dice; // narrowed to RoomView
      break;
  }
}
```

## Development

```bash
npm install
npm test        # vitest
npm run build   # TypeScript → dist/
```

## License

MIT
