import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBoardGridMetrics,
  computeDragVisualPoint,
  computeTouchDragOffsetY,
  mapClientToBoardAnchor,
} from '../dragMath.ts';

describe('Block Blast drag coordinate math', () => {
  it('computes exact tile size and step accounting for CSS grid gap', () => {
    const rect = {
      left: 12,
      top: 140,
      right: 363,
      bottom: 491,
      width: 351, // 8 * 41.25 + 7 * 3 = 330 + 21 = 351
      height: 351,
    };
    const metrics = computeBoardGridMetrics(rect, 3);
    assert.equal(metrics.gapPx, 3);
    assert.equal(metrics.tilePx, 41.25);
    assert.equal(metrics.stepPx, 44.25);
  });

  it('uses zero offset for mouse and bounded finger-hugging lift for touch', () => {
    assert.equal(computeTouchDragOffsetY('mouse', 44), 0);
    assert.equal(computeTouchDragOffsetY('pen', 44), 0);

    const mobileLift = computeTouchDragOffsetY('touch', 44);
    assert.ok(
      mobileLift <= -18 && mobileLift >= -30,
      `expected bounded touch lift in [-30, -18], got ${mobileLift}`,
    );
  });

  it('maps the visual center of a piece directly onto the exact board anchor cells', () => {
    const rect = {
      left: 20,
      top: 120,
      right: 371,
      bottom: 471,
      width: 351,
      height: 351,
    };
    const metrics = computeBoardGridMetrics(rect, 3);
    const piece = { width: 3, height: 2 };

    // Target anchor at row 2, col 3 -> compute exact screen center of cells [2..3] x [3..5]
    const pieceWidthPx = 3 * metrics.tilePx + 2 * metrics.gapPx;
    const pieceHeightPx = 2 * metrics.tilePx + 1 * metrics.gapPx;
    const targetVisualCenterX = rect.left + 3 * metrics.stepPx + pieceWidthPx / 2;
    const targetVisualCenterY = rect.top + 2 * metrics.stepPx + pieceHeightPx / 2;

    // Mouse: pointer == visual center
    assert.deepEqual(
      mapClientToBoardAnchor(
        metrics,
        targetVisualCenterX,
        targetVisualCenterY,
        piece,
        'mouse',
      ),
      { row: 2, col: 3 },
    );

    // Touch: finger is below visual center by |touchLift|; visual center must match anchor 1:1
    const touchLift = computeTouchDragOffsetY('touch', metrics.stepPx);
    const fingerY = targetVisualCenterY - touchLift;
    const visualPoint = computeDragVisualPoint(
      targetVisualCenterX,
      fingerY,
      'touch',
      metrics.stepPx,
    );
    assert.equal(visualPoint.x, targetVisualCenterX);
    assert.equal(visualPoint.y, targetVisualCenterY);
    assert.deepEqual(
      mapClientToBoardAnchor(
        metrics,
        targetVisualCenterX,
        fingerY,
        piece,
        'touch',
      ),
      { row: 2, col: 3 },
    );
  });

  it('returns null when pointer is far outside the board bounds', () => {
    const rect = {
      left: 20,
      top: 120,
      right: 371,
      bottom: 471,
      width: 351,
      height: 351,
    };
    const metrics = computeBoardGridMetrics(rect, 3);
    assert.equal(
      mapClientToBoardAnchor(metrics, 200, 620, { width: 2, height: 2 }, 'mouse'),
      null,
    );
  });
});
