type Project = {
  id: string;
  name: string;
  description: string;
  uri: string;
  thumbnail: string;
  version: string;
  status: string;
  categories: string[];
  stack: string[];
  updated: string;
  source?: string;
  docs?: string;
};
export const projects: Project[] = [
  {
    id: "nullforge",
    name: "Nullforge: Inside the System",
    uri: "/nullforge/",
    thumbnail: "nullforge.webp",
    description:
      "Ride the Skyrail through nine districts of a fictional city inside my homelab. Follow five connected incidents in The Empty Seal, or take the discovery tour and see how the city works.",
    version: "0.2.0",
    status: "Playable alpha",
    categories: ["Cybersecurity", "3D adventure"],
    stack: ["Babylon.js", "TypeScript", "Web Audio"],
    updated: "2026-12-12",
  },
];
