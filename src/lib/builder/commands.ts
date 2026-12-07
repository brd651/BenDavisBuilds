export type CommandGroup = 'primary'|'utility'|'pane/window'|'playful';
export const commandRegistry: {name:string;group:CommandGroup;description:string;usage:string}[] = [
  {name:'about',group:'primary',description:'Who I am and what I work on',usage:'about'},
  {name:'projects',group:'primary',description:'Browse projects',usage:'projects'},
  {name:'writing',group:'primary',description:'Read writing and field notes',usage:'writing'},
  {name:'labs',group:'primary',description:'Labs overview and published data',usage:'labs [open | projects | open <slug>]'},
  {name:'contact',group:'primary',description:'Get in touch',usage:'contact'},
  {name:'page',group:'primary',description:'Open the active document as a page',usage:'page'},
  {name:'home',group:'primary',description:'Return to the entrance',usage:'home'},
  ...[
    ['help','Main commands, or the expanded catalog','help [--all | command]'],
    ['commands','Discover commands by group','commands --all'],
    ['man','Read one command’s instructions','man <command>'],
    ['neofetch','Show the avatar and profile','neofetch'],
    ['whoami','Show the visitor identity','whoami'],
    ['ls','List the local content directory','ls [path]'],
    ['cd','Change the local content directory','cd [path]'],
    ['pwd','Print the local content directory','pwd'],
    ['cat','Read a published text file','cat <path>'],
    ['tree','Show the local content tree','tree [path]'],
    ['echo','Print your text','echo [text]'],
    ['date','Show your browser’s current date','date'],
    ['uname','Name this browser-based environment','uname'],
    ['history','Show this pane’s command history','history'],
    ['clear','Clear this pane’s scrollback','clear'],
    ['reset','Restore this local workspace to one terminal','reset'],
    ['open','Open a known project, article, or index','open <projects | writing | collection/slug>'],
    ['browser','Open a supported website route','browser <site-route>'],
    ['theme','Choose the page appearance','theme <dark | light | system>'],
  ].map(([name,description,usage])=>({name:name!,description:description!,usage:usage!,group:'utility' as const})),
  ...[
    ['split','Split left/right or top/bottom','split [h | v] (h = left/right, v = top/bottom)'],
    ['focus','Focus a pane','focus <next | previous | pane-number>'],
    ['resize','Resize the nearest split','resize <20..80>'],
    ['close','Close this pane','close'],
    ['zoom','Zoom this pane, or restore the layout','zoom'],
    ['window','Create or switch windows','window <new | next | previous | number>'],
  ].map(([name,description,usage])=>({name:name!,description:description!,usage:usage!,group:'pane/window' as const})),
  ...[
    ['cowsay','A small local ASCII visitor','cowsay [text]'],
    ['fortune','A short engineering reminder','fortune'],
    ['matrix','A brief local character effect; Ctrl+C stops it','matrix'],
    ['ping','A playful local response. No packets or network probes.','ping [label]'],
    ['sudo','A playful local response. No privileges or password prompt.','sudo [text]'],
  ].map(([name,description,usage])=>({name:name!,description:description!,usage:usage!,group:'playful' as const})),
];
export function parseCommand(raw:string):string[] {
  const tokens:string[]=[];let token='',quote='';let started=false;
  for(const char of raw.trim()){
    if(quote){if(char===quote)quote='';else token+=char;started=true;}
    else if(char==='"'||char==="'"){quote=char;started=true;}
    else if(/\s/.test(char)){if(started){tokens.push(token);token='';started=false;}}
    else {token+=char;started=true;}
  }
  if(quote)throw new Error('unclosed quote');if(started)tokens.push(token);return tokens;
}
