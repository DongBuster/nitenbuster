import { BOARD_SIZE, type TrayPiece } from '../engine/types.ts';

export interface BoardRectLike {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

export interface BoardGridMetrics {
  readonly rect: BoardRectLike;
  readonly gapPx: number;
  readonly tilePx: number;
  readonly stepPx: number;
}

export interface BoardAnchorCoord {
  readonly row: number;
  readonly col: number;
}

const DEFAULT_BOARD_GAP_PX = 3;
const MIN_TOUCH_LIFT_PX = 18;
const MAX_TOUCH_LIFT_PX = 30;

/**
 * Computes exact 8x8 tile size and center-to-center step from the measured
 * board rect and CSS grid gap so the floating piece aligns 1:1 with board cells.
 */
export function computeBoardGridMetrics(
  rect: BoardRectLike,
  gapPx = DEFAULT_BOARD_GAP_PX,
): BoardGridMetrics {
  const safeGap = Number.isFinite(gapPx) && gapPx >= 0 ? gapPx : DEFAULT_BOARD_GAP_PX;
  const tilePx = Math.max(
    12,
    (rect.width - safeGap * (BOARD_SIZE - 1)) / BOARD_SIZE,
  );
  const stepPx = tilePx + safeGap;
  return { rect, gapPx: safeGap, tilePx, stepPx };
}

/**
 * Computes a natural, finger-hugging vertical lift for touch drags so the piece
 * stays closely connected to the finger tip instead of jumping far above it.
 */
export function computeTouchDragOffsetY(
  pointerType: string,
  stepPx: number,
): number {
  if (pointerType !== 'touch') return 0;
  const scaled = Math.round(stepPx * 0.62);
  return -Math.min(MAX_TOUCH_LIFT_PX, Math.max(MIN_TOUCH_LIFT_PX, scaled));
}

/**
 * Computes the screen-space center of the floating dragged piece for a given pointer event.
 * Both the visual floating piece and board anchor snapping share this exact point.
 */
export function computeDragVisualPoint(
  clientX: number,
  clientY: number,
  pointerType: string,
  stepPx: number,
): { x: number; y: number } {
  return {
    x: clientX,
    y: clientY + computeTouchDragOffsetY(pointerType, stepPx),
  };
}

/**
 * Maps a pointer coordinate onto the exact 8x8 board anchor (top-left row/col)
 * matching the centered floating piece pixel-for-pixel.
 */
export function mapClientToBoardAnchor(
  metrics: BoardGridMetrics | null,
  clientX: number,
  clientY: number,
  piece: Pick<TrayPiece, 'width' | 'height'>,
  pointerType: string,
): BoardAnchorCoord | null {
  if (!metrics || metrics.rect.width <= 0 || metrics.rect.height <= 0) {
    return null;
  }

  const { rect, gapPx, tilePx, stepPx } = metrics;
  const { x: cx, y: cy } = computeDragVisualPoint(
    clientX,
    clientY,
    pointerType,
    stepPx,
  );

  if (
    cx < rect.left - stepPx ||
    cx > rect.right + stepPx ||
    cy < rect.top - stepPx ||
    cy > rect.bottom + stepPx
  ) {
    return null;
  }

  const pieceWidthPx = piece.width * tilePx + Math.max(0, piece.width - 1) * gapPx;
  const pieceHeightPx = piece.height * tilePx + Math.max(0, piece.height - 1) * gapPx;
  const topLeftX = cx - pieceWidthPx / 2;
  const topLeftY = cy - pieceHeightPx / 2;

  const row = Math.round((topLeftY - rect.top) / stepPx);
  const col = Math.round((topLeftX - rect.left) / stepPx);
  return { row, col };
}
