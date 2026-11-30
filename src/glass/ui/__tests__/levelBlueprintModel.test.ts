import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GLASS_LEVEL_COURSES } from '../../sim/levels.ts';
import {
  BLUEPRINT_HEIGHT,
  BLUEPRINT_WIDTH,
  projectCourseToBlueprint,
} from '../levelBlueprintModel.ts';

describe('projectCourseToBlueprint', () => {
  it('projects all 15 Glass Carry courses within normalized 120x68 bounds with valid start and finish markers', () => {
    const entries = Object.entries(GLASS_LEVEL_COURSES);
    assert.equal(entries.length, 15);

    for (const [key, course] of entries) {
      const bp = projectCourseToBlueprint(course);
      assert.equal(bp.width, BLUEPRINT_WIDTH);
      assert.equal(bp.height, BLUEPRINT_HEIGHT);
      assert.equal(bp.platforms.length, course.platforms.length, `${key} platform count`);

      // Finish sits above start in screen Y (bottom-to-top +Z progression)
      assert.ok(
        bp.finishLine.y < bp.p1Start.y && bp.finishLine.y < bp.p2Start.y,
        `${key} finishLine y (${bp.finishLine.y}) must sit above start (${bp.p1Start.y})`,
      );
      assert.ok(
        bp.finishLine.y >= 4 && bp.p1Start.y <= BLUEPRINT_HEIGHT - 3,
        `${key} endpoints stay inside padded viewBox`,
      );

      for (const rect of bp.platforms) {
        assert.ok(Number.isFinite(rect.x) && Number.isFinite(rect.y));
        assert.ok(rect.width > 0 && rect.height > 0);
        assert.ok(rect.x >= 0 && rect.x + rect.width <= BLUEPRINT_WIDTH);
        assert.ok(rect.y >= 0 && rect.y + rect.height <= BLUEPRINT_HEIGHT);
      }

      assert.ok(bp.routePolyline.split(' ').length >= 2, `${key} routePolyline needs >=2 points`);
    }
  });

  it('produces visibly distinct blueprint geometry between twin-rail, S-curve, L-bend, and high-climb courses', () => {
    const twinRail = projectCourseToBlueprint(GLASS_LEVEL_COURSES['cabin_bridge:2']);
    const sCurve = projectCourseToBlueprint(GLASS_LEVEL_COURSES['cabin_bridge:3']);
    const multiTier = projectCourseToBlueprint(GLASS_LEVEL_COURSES['cabin_bridge:4']);
    const splitElev = projectCourseToBlueprint(GLASS_LEVEL_COURSES['sky_scaffold:3']);
    const lBend = projectCourseToBlueprint(GLASS_LEVEL_COURSES['sky_scaffold:4']);
    const zFerry = projectCourseToBlueprint(GLASS_LEVEL_COURSES['candy_factory:4']);

    // High-tier climbs tag elevationTier === 2
    assert.ok(multiTier.platforms.some((p) => p.elevationTier === 2));
    assert.ok(splitElev.platforms.some((p) => p.elevationTier === 2));
    assert.equal(twinRail.platforms.some((p) => p.elevationTier === 2), false);

    // Wide lateral curves span noticeably left/right of center (centerX = 60)
    const sCurveXs = sCurve.platforms.map((p) => p.x + p.width / 2);
    assert.ok(Math.max(...sCurveXs) > 78, 'cabin_bridge:3 swings far East');
    assert.ok(Math.min(...sCurveXs) < 42, 'cabin_bridge:3 swings far West');

    const lBendRightMax = Math.max(...lBend.platforms.map((p) => p.x + p.width));
    assert.ok(lBendRightMax > 92, 'sky_scaffold:4 L-bend reaches far East');

    // Movers and fragile decks preserve mechanical classification
    assert.ok(
      zFerry.movers.some((m) => m.axis === 'z'),
      'candy_factory:4 preserves longitudinal Z-ferry track',
    );
    assert.ok(
      splitElev.platforms.some((p) => p.fragile),
      'sky_scaffold:3 marks fragile rails',
    );
    assert.ok(
      zFerry.platforms.some((p) => p.conveyorDir === 'fwd'),
      'candy_factory:4 marks forward conveyor',
    );
  });
});
