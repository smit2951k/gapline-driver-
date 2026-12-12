export const regions = [
  [
    "Sunset Valley",
    "Highway Valley",
    "Aspen Run",
    "Echo Summit",
    "Copper Ridge",
    "Eagle Bend",
    "Mill Creek",
    "Sierra Vista",
    "Last Light",
  ],
  [
    "Neon Coast",
    "Midnight Bay",
    "West Quay",
    "Harbor Lights",
    "East Gate",
    "Marina Loop",
    "Skyline Run",
    "Signal Point",
    "After Hours",
  ],
  [
    "Alpine Lakes",
    "Glacier Pass",
    "Frost Line",
    "Icefield Road",
    "Crystal Lake",
    "North Face",
    "White Peak",
    "Summit Run",
  ],
  [
    "Red Desert",
    "Mesa Ridge",
    "Canyon Run",
    "Dry Creek",
    "Red Bluff",
    "Arch Rock",
    "Dust Devil",
    "Painted Sky",
  ],
  [
    "Pacific Isles",
    "Coral Coast",
    "Lagoon Run",
    "Palm Point",
    "Azure Inlet",
    "Reef Break",
    "Island Link",
    "Paradise Bay",
  ],
  [
    "Polar Fjords",
    "Aurora Sound",
    "Ice Bridge",
    "Starfall",
    "Polar Circle",
    "Fjord Line",
    "Winter Moon",
    "Northern Reach",
  ],
  [
    "Amber Hills",
    "Maple Rise",
    "Ember Trail",
    "Orchard Run",
    "Amber Lake",
    "Golden Hills",
    "Harvest Pass",
    "October Road",
  ],
  [
    "Port District",
    "Cargo Link",
    "Iron Harbor",
    "Dock Nine",
    "Steel Mile",
    "Freight Line",
    "Storm Gate",
    "Terminal Run",
  ],
  [
    "Sakura City",
    "Fuji Sunrise",
    "Temple View",
    "Cherry Hill",
    "Canal Link",
    "Metro Loop",
    "Blossom Road",
    "Spring Gate",
  ],
  [
    "Lava Fields",
    "Cinder Pass",
    "Caldera Run",
    "Black Sand",
    "Ash Ridge",
    "Magma Flow",
    "Obsidian Way",
    "Inferno Peak",
  ],
] as const;
export type TrackId = string;
export type Track = {
  name: string;
  region: number;
  sky: string;
  length: number;
  seed: number;
  night: boolean;
  curve: number[];
  tunnels: number[];
  overpasses: number[];
  works: number;
  medals: number[];
  gaps: number[];
  signs: [number, string][];
  bridges: [number, number][];
};
export const tracks: Record<TrackId, Track> = {
  valley: {
    region: 0,
    bridges: [],
    name: "Highway Valley",
    sky: "/sky.png",
    length: 3000,
    seed: 271,
    night: false,
    curve: [27, 2, 12, 5],
    tunnels: [820, 2250],
    overpasses: [380, 1340, 1940, 2730],
    works: 1470,
    medals: [55, 63],
    gaps: [48, 41, 36, 32, 27, 23],
    signs: [
      [110, "Highway Valley"],
      [625, "Summit Tunnel"],
      [1410, "Road Works"],
      [2090, "Valley Tunnel"],
      [2600, "East Ridge"],
    ],
  },
  bay: {
    region: 1,
    bridges: [
      [180, 324],
      [2080, 324],
      [3330, 184],
    ],
    name: "Midnight Bay",
    sky: "/bay.png",
    length: 3600,
    seed: 817,
    night: true,
    curve: [-35, 2, 15, 6],
    tunnels: [1560],
    overpasses: [895, 1220, 1970, 3040, 3210],
    works: 2490,
    medals: [65, 75],
    gaps: [46, 40, 34, 31, 26, 22],
    signs: [
      [85, "Midnight Bay"],
      [695, "West Quay"],
      [1410, "Harbor Tunnel"],
      [1820, "Marina"],
      [2430, "Road Works"],
      [2860, "South Pier"],
      [3330, "East Gate"],
    ],
  },
};
export const courseIds = ["valley", "bay"];
// Each region shares a landscape. The named routes have stable geometry and traffic independent of menu order.
regions.forEach(([area, ...names], region) => {
  names.forEach((name, index) => {
    if (region < 2 && index === 0) return;
    const id = name.toLowerCase().replaceAll(" ", "-");
    const seed = Array.from(id).reduce(
      (n, c) => (31 * n + c.charCodeAt(0)) % 2147483647,
      197,
    );
    let state = seed;
    const pick = (n: number) =>
      Math.floor(((state = (state * 16807) % 2147483647) / 2147483647) * n);
    const sector = 420 + index * 46 + pick(7) * 10;
    const length = sector * 6;
    const night = [1, 5, 7, 9].includes(region);
    const bridge = [1, 4, 5, 7].includes(region);
    const workSector = 1 + pick(4),
      works = workSector * sector + pick(sector - 345) + 20;
    const tunnels: number[] = [],
      overpasses: number[] = [],
      bridges: [number, number][] = [];
    const signs: [number, string][] = [
      [90, name],
      [works - 60, "Road Works"],
    ];
    const tunnelSector = (workSector % 4) + 1;
    for (let i = 0; i < 6; i++) {
      const base = i * sector;
      if (i === workSector) continue;
      if (i === tunnelSector || (!bridge && i === 5 && index % 2)) {
        const mid = base + 185 + pick(sector - 314);
        tunnels.push(mid);
        signs.push([mid - 135, "Tunnel"]);
      } else if (bridge && (i === 0 || i === 5 || pick(3) === 0)) {
        bridges.push([base + 130, sector - 187]);
      } else {
        overpasses.push(base + 155 + pick(sector - 225));
        if (sector > 600) overpasses.push(base + sector - 42);
      }
    }
    signs.push([length - 190, area]);
    const k = 1 + pick(3),
      l = 4 + pick(4);
    const gain = length / (Math.PI * 2);
    const curve = [
      (gain * (0.074 + pick(60) * 0.001) * (pick(2) ? 1 : -1)) / k,
      k,
      (gain * (0.065 + pick(95) * 0.001) * (pick(2) ? 1 : -1)) / l,
      l,
    ];
    const density = pick(4) - Math.floor(index / 2);
    tracks[id] = {
      name,
      region,
      seed,
      sky:
        region < 2
          ? tracks[region ? "bay" : "valley"].sky
          : region < 6
            ? "/highlands.png"
            : "/frontiers.png",
      night,
      length,
      curve,
      tunnels,
      bridges,
      overpasses,
      works,
      signs,
      medals: [Math.ceil(length / 60 + 5), Math.ceil(length / 52 + 6)],
      gaps: [49, 43, 37, 32, 28, 24].map((n) => n + density),
    };
    courseIds.push(id);
  });
});
export function artPosition(region: number) {
  if (region < 2)
    return { backgroundPosition: "center", backgroundSize: "cover" };
  const tile = (region - 2) % 4;
  return {
    backgroundSize: "204% 204%",
    backgroundPosition:
      (tile % 2 ? "99%" : "1%") + " " + (tile >= 2 ? "99%" : "1%"),
  };
}
export function km(track: Track) {
  return (track.length / 1000).toFixed(2) + " km";
}

// The same curve drives the vertex shader, traffic and both cameras.
export function center(d: number, track: Track) {
  const [a, k, b, l] = track.curve,
    phase = (d * 2 * Math.PI) / track.length;
  return a * Math.sin(phase * k) + b * Math.sin(phase * l);
}
export function heading(d: number, track: Track) {
  const [a, k, b, l] = track.curve,
    f = (2 * Math.PI) / track.length,
    phase = d * f;
  return -Math.atan(
    f * (a * k * Math.cos(phase * k) + b * l * Math.cos(phase * l)),
  );
}
