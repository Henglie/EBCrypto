/* Headless engine domain facade: visual cipher & board contracts. */
export * from '../../core/rotorMachineContracts.js';
export * from '../../core/squareCipherContracts.js';
export * from '../../core/matrixGraphContracts.js';
export {
  hasBoardGridAdapter,
  getBoardGridSpec,
  hillKeyToMatrix,
  hillMatrixToKey,
  inspectHillMatrix,
  BOARD_GRID_PRESETS,
} from '../../core/boardGridAdapterSpecs.js';
export * from '../../core/physicalToolContracts.js';
