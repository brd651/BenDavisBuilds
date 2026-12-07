/** Owner-supplied Builder copy, shared by terminal, virtual files and ordinary HTML. */
export const builderCopy = {
  name: 'Ben Davis',
  tagline: 'Build. Test. Understand.',
  introduction: 'Networks, infrastructure, security, and the code that connects them. This is where I document what I build, how it works, and what I learn while testing it.',
  description: 'Hands-on networking, infrastructure, cybersecurity, and AI security experiments. Build notes, architecture decisions, and technical write-ups by Ben Davis.',
  whoami: 'Ben Davis. Networking, security, and hands-on systems work.',
  about: `My background is in networking, cybersecurity, and solutions engineering. I like getting into the details: tracing traffic, troubleshooting integrations, writing small tools, and figuring out why a system behaves the way it does.

My lab is where I explore infrastructure, local AI, and the security of models, agents, and the tools they use. I'm especially interested in how identity, permissions, and isolation hold up when those pieces are connected.

This is where I share build notes, architecture decisions, experiments, and the lessons that come out of them.`,
  profile: [
    ['Background', 'Networking / Cybersecurity / Solutions engineering'],
    ['Work', 'Systems architecture / Automation / Troubleshooting'],
    ['Exploring', 'Local AI / Agent security / MCP'],
    ['Notes', 'Builds / Experiments / Technical write-ups'],
  ],
  promptHint: 'Type ? for the main commands.',
  projects: "A closer look at what I'm building and testing: the problem, the design, the implementation, and what I learned.",
  labs: "Experiments in infrastructure, local AI, and security. Explore the setup, the questions being tested, and the results as they're published.",
  writing: "Technical notes on systems, security, and AI: things I've tested, problems I've traced, and decisions worth documenting.",
  contact: 'Have a technical problem, an interesting project, or something worth testing? Get in touch.',
  commands: {
    about: "My technical background and what I'm exploring.",
    projects: 'Builds, implementations, and experiments.',
    writing: 'Technical notes and troubleshooting write-ups.',
    labs: 'Lab projects and experiments.',
    contact: 'Get in touch about a technical problem or project.',
    page: 'Open the current content as a regular webpage.',
    home: 'Return to the main entrance.',
  },
} as const;
/** Existing category, not a new taxonomy or a claim that samples are real articles. */
export function isTechnicalWriting(entry:{collection:string;data:{category:string}}):boolean {
  return entry.collection==='writing' && entry.data.category.toLowerCase()==='engineering';
}
