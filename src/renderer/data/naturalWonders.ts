/**
 * @fileoverview Canonical list of natural wonders and IDs.
 *
 * IDs are stable, persistence-friendly strings used in Tile.naturalWonder.
 */

export const NATURAL_WONDERS = [
  { id: "barringer_crater", name: "Barringer Crater" },
  { id: "bermuda_triangle", name: "Bermuda Triangle" },
  { id: "cliffs_of_dover", name: "Cliffs of Dover" },
  { id: "dead_sea", name: "Dead Sea" },
  { id: "delicate_arch", name: "Delicate Arch" },
  { id: "eyjafjallajokull", name: "Eyjafjallajokull" },
  { id: "fountain_of_youth", name: "Fountain of Youth" },
  { id: "galapagos_islands", name: "Galapagos Islands" },
  { id: "giants_causeway", name: "Giants Causeway" },
  { id: "great_barrier_reef", name: "Great Barrier Reef" },
  { id: "ha_long_bay", name: "Ha Long Bay" },
  { id: "ik_kil", name: "Ik-Kil" },
  { id: "lake_baikal", name: "Lake Baikal" },
  { id: "lake_retba", name: "Lake Retba" },
  { id: "lake_victoria", name: "Lake Victoria" },
  { id: "matterhorn", name: "Matterhorn" },
  { id: "mato_tipila", name: "Mato Tipila" },
  { id: "mount_everest", name: "Mount Everest" },
  { id: "mount_kilimanjaro", name: "Mount Kilimanjaro" },
  { id: "mount_roraima", name: "Mount Roraima" },
  { id: "pamukkale", name: "Pamukkale" },
  { id: "pantanal", name: "Pantanal" },
  { id: "paititi", name: "Paititi" },
  { id: "piopiotahi", name: "Piopiotahi" },
  { id: "sahara_el_beyda", name: "Sahara el Beyda" },
  { id: "torres_del_paine", name: "Torres del Paine" },
  { id: "tsingy_de_bemaraha", name: "Tsingy de Bemaraha" },
  { id: "uluru", name: "Uluru" },
  { id: "ubsunur_hollow", name: "Ubsunur Hollow" },
  { id: "yosemite", name: "Yosemite" },
  { id: "zhangye_danxia", name: "Zhangye Danxia" },
] as const;

export type NaturalWonderId = (typeof NATURAL_WONDERS)[number]["id"];

const NATURAL_WONDER_ID_SET = new Set<string>(NATURAL_WONDERS.map((w) => w.id));

const NATURAL_WONDER_NAME_BY_ID: Record<NaturalWonderId, string> = NATURAL_WONDERS.reduce(
  (acc, wonder) => {
    acc[wonder.id] = wonder.name;
    return acc;
  },
  {} as Record<NaturalWonderId, string>,
);

export const isNaturalWonderId = (value: unknown): value is NaturalWonderId => {
  return typeof value === "string" && NATURAL_WONDER_ID_SET.has(value);
};

export const getNaturalWonderName = (id: string | undefined): string | undefined => {
  if (!id || !isNaturalWonderId(id)) return undefined;
  return NATURAL_WONDER_NAME_BY_ID[id];
};
