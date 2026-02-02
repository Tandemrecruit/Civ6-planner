import { describe, expect, it } from "vitest";

import type { Tile } from "../../types/model";
import { coordKey } from "../../types/model";

import { calculateAdjacency, getAdjacencyColor, getAdjacencyRating } from "./adjacencyCalculator";

function makeTile(partial: Partial<Tile> & Pick<Tile, "coord">): Tile {
  return {
    coord: partial.coord,
    terrain: partial.terrain ?? "grassland",
    modifier: partial.modifier,
    features: partial.features ?? [],
    resource: partial.resource,
    riverEdges: partial.riverEdges ?? [false, false, false, false, false, false],
    naturalWonder: partial.naturalWonder,
    improvement: partial.improvement,
    district: partial.district,
    wonder: partial.wonder,
    owningCityId: partial.owningCityId,
    isPillaged: partial.isPillaged ?? false,
    plannedStates: partial.plannedStates ?? [],
    isLocked: partial.isLocked ?? false,
  };
}

describe("adjacencyCalculator", () => {
  it("getAdjacencyColor and getAdjacencyRating map bonus values", () => {
    expect(getAdjacencyColor(0)).toBe("#6b7280");
    expect(getAdjacencyColor(2)).toBe("#eab308");
    expect(getAdjacencyColor(4)).toBe("#f97316");
    expect(getAdjacencyColor(5)).toBe("#22c55e");

    expect(getAdjacencyRating(0)).toBe("Poor");
    expect(getAdjacencyRating(2)).toBe("Decent");
    expect(getAdjacencyRating(4)).toBe("Good");
    expect(getAdjacencyRating(5)).toBe("Excellent");
  });

  it("calculateAdjacency computes a simple Campus adjacency with district bonus", () => {
    const center = { q: 0, r: 0 } as const;

    // Neighbors (in the axial directions used by hexNeighbors):
    // E (1,0): mountain
    // NE (1,-1): mountain
    // NW (0,-1): rainforest
    // W (-1,0): city center (counts for district adjacency)
    // SW (-1,1): holy site (counts for district adjacency)
    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center })],
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, modifier: "mountain" })],
      [coordKey({ q: 1, r: -1 }), makeTile({ coord: { q: 1, r: -1 }, modifier: "mountain" })],
      [coordKey({ q: 0, r: -1 }), makeTile({ coord: { q: 0, r: -1 }, features: ["rainforest"] })],
      [coordKey({ q: -1, r: 0 }), makeTile({ coord: { q: -1, r: 0 }, district: "city_center" })],
      [coordKey({ q: -1, r: 1 }), makeTile({ coord: { q: -1, r: 1 }, district: "holy_site" })],
    ]);

    const result = calculateAdjacency(center, "campus", tiles);

    // Mountain (2 × 1 = 2) + Rainforest (1 × 0.5 = 0.5) + District adjacency (2 × 0.5 = 1) = 3.5 → floor = 3
    expect(result.bonus).toBe(3);

    const bySource = new Map(result.breakdown.map((s) => [s.source, s]));
    expect(bySource.get("Mountain")?.totalBonus).toBe(2);
    expect(bySource.get("Rainforest")?.totalBonus).toBe(0.5);
    expect(bySource.get("District")?.totalBonus).toBe(1);
  });

  it("applies policy multiplier only to the targeted district", () => {
    const center = { q: 0, r: 0 } as const;

    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center })],
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, modifier: "mountain" })],
      [coordKey({ q: 1, r: -1 }), makeTile({ coord: { q: 1, r: -1 }, modifier: "mountain" })],
      [coordKey({ q: 0, r: -1 }), makeTile({ coord: { q: 0, r: -1 }, features: ["rainforest"] })],
      [coordKey({ q: -1, r: 0 }), makeTile({ coord: { q: -1, r: 0 }, features: ["woods"] })],
    ]);

    const baseCampus = calculateAdjacency(center, "campus", tiles);
    const baseHolySite = calculateAdjacency(center, "holy_site", tiles);

    const campusWithPolicy = calculateAdjacency(center, "campus", tiles, undefined, {
      policyMultiplier: 2,
      policyDistrict: "campus",
    });
    const holyWithPolicy = calculateAdjacency(center, "holy_site", tiles, undefined, {
      policyMultiplier: 2,
      policyDistrict: "campus",
    });

    expect(campusWithPolicy.bonus).toBe(baseCampus.bonus * 2);
    expect(campusWithPolicy.appliedMultiplier).toBe(2);
    expect(holyWithPolicy.bonus).toBe(baseHolySite.bonus);
    expect(holyWithPolicy.appliedMultiplier).toBeUndefined();
  });

  it("calculateAdjacency computes Industrial Zone adjacency (aqueduct/dam/canal, strategic, quarry, mine, lumber mill)", () => {
    const center = { q: 0, r: 0 } as const;

    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center })],
      // Aqueduct / Dam / Canal (+2 each)
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, district: "aqueduct" })],
      [coordKey({ q: 1, r: -1 }), makeTile({ coord: { q: 1, r: -1 }, district: "dam" })],
      [coordKey({ q: 0, r: -1 }), makeTile({ coord: { q: 0, r: -1 }, district: "canal" })],
      // Quarry (+1)
      [coordKey({ q: -1, r: 0 }), makeTile({ coord: { q: -1, r: 0 }, improvement: "quarry" })],
      // Strategic resource (+1 even if unrevealed/unimproved)
      [
        coordKey({ q: -1, r: 1 }),
        makeTile({
          coord: { q: -1, r: 1 },
          resource: { name: "Iron", type: "strategic", revealed: false },
        }),
      ],
      // Mine (+0.5) and Lumber Mill (+0.5)
      [coordKey({ q: 0, r: 1 }), makeTile({ coord: { q: 0, r: 1 }, improvement: "mine" })],
      [coordKey({ q: 1, r: 1 }), makeTile({ coord: { q: 1, r: 1 }, improvement: "lumber_mill" })],
    ]);

    const result = calculateAdjacency(center, "industrial_zone", tiles);

    // (3 × 2) + 1 + 1 + 0.5 + 0.5 + district adjacency (3 × 0.5 = 1.5) = 10.5 → 10
    expect(result.bonus).toBe(10);

    const doubled = calculateAdjacency(center, "industrial_zone", tiles, undefined, { policyMultiplier: 2 });
    expect(doubled.baseBonus).toBe(10);
    expect(doubled.bonus).toBe(20);
  });

  it("counts natural wonders for Campus adjacency", () => {
    const center = { q: 0, r: 0 } as const;

    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center })],
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, naturalWonder: "pamukkale" })],
      [coordKey({ q: 1, r: -1 }), makeTile({ coord: { q: 1, r: -1 }, naturalWonder: "great_barrier_reef" })],
    ]);

    const result = calculateAdjacency(center, "campus", tiles);

    expect(result.bonus).toBe(4);
    const bySource = new Map(result.breakdown.map((s) => [s.source, s]));
    expect(bySource.get("Pamukkale / Great Barrier Reef")?.totalBonus).toBe(4);
  });

  it("does not count non-science natural wonders for Campus adjacency", () => {
    const center = { q: 0, r: 0 } as const;

    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center })],
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, naturalWonder: "yosemite" })],
    ]);

    const result = calculateAdjacency(center, "campus", tiles);

    expect(result.bonus).toBe(0);
    const bySource = new Map(result.breakdown.map((s) => [s.source, s]));
    expect(bySource.get("Pamukkale / Great Barrier Reef")).toBeUndefined();
  });

  it("counts Pamukkale as a natural wonder plus its bonus for Holy Site", () => {
    const center = { q: 0, r: 0 } as const;

    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center })],
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, naturalWonder: "pamukkale" })],
    ]);

    const result = calculateAdjacency(center, "holy_site", tiles);

    expect(result.bonus).toBe(3);
    const bySource = new Map(result.breakdown.map((s) => [s.source, s]));
    expect(bySource.get("Natural Wonder")?.totalBonus).toBe(2);
    expect(bySource.get("Pamukkale (GS)")?.totalBonus).toBe(1);
  });

  it("calculateAdjacency computes Harbor adjacency with sea resources", () => {
    const center = { q: 0, r: 0 } as const;

    const tiles = new Map<string, Tile>([
      [coordKey(center), makeTile({ coord: center, terrain: "coast" })],
      // Adjacent city center (+2)
      [coordKey({ q: 1, r: 0 }), makeTile({ coord: { q: 1, r: 0 }, district: "city_center" })],
      // Adjacent sea resources (+1 each)
      [
        coordKey({ q: 1, r: -1 }),
        makeTile({
          coord: { q: 1, r: -1 },
          terrain: "coast",
          resource: { name: "Fish", type: "bonus", revealed: true },
        }),
      ],
      [
        coordKey({ q: 0, r: -1 }),
        makeTile({
          coord: { q: 0, r: -1 },
          terrain: "ocean",
          resource: { name: "Crabs", type: "bonus", revealed: true },
        }),
      ],
      // Adjacent district (+0.5 per standard district adjacency)
      [coordKey({ q: -1, r: 0 }), makeTile({ coord: { q: -1, r: 0 }, district: "campus" })],
    ]);

    const result = calculateAdjacency(center, "harbor", tiles);

    // City Center (2) + Sea Resources (2 × 1 = 2) + District (1 × 0.5 = 0.5) = 4.5 → floor = 4
    expect(result.bonus).toBe(4);
  });
});
