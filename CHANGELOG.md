# Changelog

All notable changes to this package are documented here. This project follows [Semantic Versioning](https://semver.org/).

## 1.3.0

### Added

- Liar's Dice rules: `rollDice`, `isHigherBid`, `countMatching` and `resolveChallenge`, plus a pure game state (`newGame`, `placeBid`, `challenge`, `forfeit`, `isGameOver`) used by the API.
- The WebSocket protocol as TypeScript types: `ClientMessage` and `ServerMessage` unions (discriminated by `type`), `RoomView`, `ChatMessage`, and shared limits such as `TICKET_TTL_SECONDS`.

No breaking changes: every 1.2.0 export is unchanged.

## 1.2.0

### Added

- Battleship logic: `isValidShot`, `updateBoard`, `createRandomBoard` and `isGameComplete`, plus `concealBoard` to hide an opponent's unsunk ships, `isSunk`, `sunkShips`, `squareName` and placement helpers.
- `FLEET` and `BOARD_SIZE` constants.

### Changed

- The source is split into `game2048.ts`, `battleship.ts` and `rng.ts`. Every 1.1.0 export is unchanged, so this is not a breaking change.

## 1.1.0

### Added

- `createRng(seed)`: a seeded random number generator to pass to `spawn`. The same seed always spawns the same tiles, and `rng.state` lets a game resume the exact same sequence after a reload.
- `startBoard(rng?, size?)`: an empty board with two starting tiles.

No breaking changes: every 1.0.0 function keeps its signature and behaviour.

## 1.0.0

### Added

- `move(board, direction)`, `spawn(board, rng?)`, `hasMoves(board)` and `canMove(board, direction)`.
- `moveWithDetails(board, direction)`, which reports where every tile went, which cells merged and the points earned.
- `createBoard`, `emptyCells` and `maxTile` helpers.
- TypeScript type declarations.
