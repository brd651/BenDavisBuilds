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
    thumbnail: "city.svg",
    description:
      "Walk through a fictional version of my homelab. An AI agent is taking instructions from a document. Can you stop it without taking the rest of the district offline?",
    version: "0.1.0",
    status: "Alpha",
    categories: ["Cybersecurity", "3D adventure"],
    stack: ["Babylon.js", "TypeScript", "Web Audio"],
    updated: "2026-12-12",
  },
];
