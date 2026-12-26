// Public project examples only. Keep the website and Mission Control copies in sync.
// Use null for tools without a public destination.
type Tool = [name: string, href: `https://${string}` | null];
type Category = {
  title: string;
  entries: [tools: Tool[], use: string][];
};

const categories: Category[] = [
  {
    title: 'Programming languages',
    entries: [
      [[
        ['TypeScript', 'https://www.typescriptlang.org/'],
        ['JavaScript', 'https://github.com/tc39/ecma262'],
      ], 'TypeScript checks the data behind Ben Davis Builds and Mission Control. JavaScript runs the Builder terminal, search and interactive maps in the browser.'],
      [[
        ['Python', 'https://www.python.org/'],
      ], 'LabOps uses Python for its API. The lab also uses it for model benchmarks, network simulations and test data. On the website it checks links, design tokens and releases.'],
      [[
        ['Go', 'https://go.dev/'],
      ], 'A small Go service handles the contact form on Ben Davis Builds and sends mail over SMTP.'],
      [[
        ['Bash', 'https://www.gnu.org/software/bash/'],
        ['PowerShell', 'https://github.com/PowerShell/PowerShell'],
      ], 'Bash scripts build and release the site. PowerShell sets up Windows machines and runs tasks in the enterprise simulation.'],
      [[
        ['C', 'https://www.open-std.org/jtc1/sc22/wg14/'],
        ['C++', 'https://isocpp.org/'],
        ['C#', 'https://learn.microsoft.com/en-us/dotnet/csharp/'],
      ], 'The enterprise simulation uses C for network services, C++ for simulated cameras and C# for workstation tasks. The DNS log exporter also uses C#.'],
      [[
        ['SQL', 'https://www.postgresql.org/docs/current/tutorial-sql.html'],
        ['PromQL', 'https://prometheus.io/docs/prometheus/latest/querying/basics/'],
      ], 'SQL queries application records. PromQL queries time series, including power readings and network measurements.'],
      [[
        ['GLSL', 'https://github.com/KhronosGroup/GLSL'],
      ], 'Vertex and fragment shaders draw the opening scene on Ben Davis Builds.'],
    ],
  },
  {
    title: 'Open source web tools',
    entries: [
      [[
        ['Astro', 'https://astro.build/'],
        ['Markdown', 'https://daringfireball.net/projects/markdown/'],
        ['MDX', 'https://mdxjs.com/'],
      ], 'Astro builds Ben Davis Builds from Markdown articles and typed content collections. MDX lets me put a chart or an interactive example next to the paragraph that explains it.'],
      [[
        ['HTML', 'https://html.spec.whatwg.org/'],
        ['CSS', 'https://www.w3.org/Style/CSS/'],
        ['SVG', 'https://www.w3.org/groups/wg/svg/'],
      ], 'Both sites use semantic HTML, responsive CSS and SVG for diagrams and icons. The website uses the same color tokens across its dark and light themes.'],
      [[
        ['React', 'https://react.dev/'],
        ['React Router', 'https://reactrouter.com/'],
        ['Vite', 'https://vite.dev/'],
      ], 'React renders Mission Control. React Router gives each view a bookmarkable URL. Vite builds the app and loads larger views on demand.'],
      [[
        ['Three.js', 'https://threejs.org/'],
        ['WebGL', 'https://www.khronos.org/webgl/'],
        ['Anime.js', 'https://animejs.com/'],
      ], 'Three.js draws the opening scenes on both sites with WebGL. Anime.js handles motion on the About page.'],
      [[
        ['Recharts', 'https://recharts.org/'],
        ['Pele', 'https://github.com/obsidianmd/pele'],
        ['Lucide', 'https://lucide.dev/'],
      ], 'Mission Control uses Recharts for charts, Pele for topology diagrams and Lucide for interface icons.'],
      [[
        ['Sharp', 'https://sharp.pixelplumbing.com/'],
      ], 'The website build converts a portrait into the text avatar in Builder. Sharp also creates preview images for shared links.'],
      [[
        ['Web Workers', 'https://html.spec.whatwg.org/multipage/workers.html'],
        ['Web Crypto', 'https://www.w3.org/TR/webcrypto/'],
      ], 'The contact form runs its proof-of-work check in a browser worker so the page can still respond while it runs.'],
      [[
        ['FastAPI', 'https://fastapi.tiangolo.com/'],
        ['Pydantic', 'https://docs.pydantic.dev/latest/'],
        ['Uvicorn', 'https://uvicorn.dev/'],
      ], 'FastAPI defines the LabOps endpoints, Pydantic checks the shape of the data and Uvicorn serves the API.'],
      [[
        ['HTTPX', 'https://www.python-httpx.org/'],
        ['aiohttp', 'https://docs.aiohttp.org/en/stable/'],
        ['dnspython', 'https://www.dnspython.org/'],
      ], 'LabOps uses HTTPX to make requests. The enterprise traffic simulator uses Python clients for web requests and DNS lookups.'],
    ],
  },
  {
    title: 'Tooling & testing',
    entries: [
      [[
        ['Markdown publishing', 'https://docs.astro.build/en/guides/markdown-content/'],
        ['RSS', 'https://www.rssboard.org/rss-specification'],
      ], 'Astro content collections supply the site’s article pages, RSS feed and search index.'],
      [[
        ['Git', 'https://git-scm.com/'],
        ['GitHub', 'https://github.com/'],
        ['Forgejo', 'https://forgejo.org/'],
      ], 'Git worktrees keep changes separate while I test them. GitHub hosts Ben Davis Builds. Forgejo hosts the lab projects and their wiki.'],
      [[
        ['GitHub Actions', 'https://docs.github.com/en/actions'],
      ], 'The website workflow checks content, compiles the site, runs browser tests and checks the Go service.'],
      [[
        ['Node.js', 'https://nodejs.org/en'],
        ['npm', 'https://docs.npmjs.com/'],
      ], 'Both frontends use Node.js for builds and npm lockfiles for repeatable installs. The website also uses the Node test runner.'],
      [[
        ['Playwright', 'https://playwright.dev/'],
        ['Chromium', 'https://www.chromium.org/Home/'],
        ['axe-core', 'https://github.com/dequelabs/axe-core'],
      ], 'Playwright opens both apps in Chromium and exercises links, forms and keyboard navigation. I use axe-core to catch accessibility problems in the rendered pages.'],
      [[
        ['Vitest', 'https://vitest.dev/'],
        ['pytest', 'https://docs.pytest.org/en/stable/'],
        ['unittest', 'https://docs.python.org/3/library/unittest.html'],
      ], 'Vitest checks Mission Control behavior. Python tests cover simulation code, the website crawler and release rollback.'],
      [[
        ['go test', 'https://pkg.go.dev/cmd/go#hdr-Test_packages'],
        ['go vet', 'https://pkg.go.dev/cmd/vet'],
      ], 'The contact service checks include automated tests, race detection and static analysis.'],
      [[
        ['uv', 'https://docs.astral.sh/uv/'],
        ['pip', 'https://pip.pypa.io/en/stable/'],
      ], 'Python environments keep the packages for inference, simulation and evaluation separate.'],
      [[
        ['Ansible', 'https://docs.ansible.com/'],
        ['YAML', 'https://yaml.org/'],
        ['Jinja', 'https://jinja.palletsprojects.com/en/stable/'],
      ], 'Playbooks and templates describe server configuration, from the website’s web server to lab guests.'],
      [[
        ['Terraform', 'https://developer.hashicorp.com/terraform'],
        ['Packer', 'https://developer.hashicorp.com/packer'],
        ['HCL', 'https://github.com/hashicorp/hcl'],
      ], 'Terraform describes lab infrastructure. The image project uses HCL to define Packer templates for building repeatable test machines.'],
      [[
        ['JSON', 'https://www.json.org/json-en.html'],
        ['JSON Schema', 'https://json-schema.org/'],
        ['PyYAML', 'https://github.com/yaml/pyyaml'],
      ], 'Lab tools validate scenario definitions and traffic profiles before a test starts.'],
      [[
        ['Faker', 'https://github.com/joke2k/faker'],
        ['ReportLab', 'https://docs.reportlab.com/'],
        ['PyMuPDF', 'https://pymupdf.readthedocs.io/en/latest/'],
      ], 'The enterprise simulation needs fictional people and realistic documents. These Python tools generate test data, create PDFs and read them back.'],
    ],
  },
  {
    title: 'AI models',
    entries: [
      [[
        ['GPT-6', 'https://openai.com/index/gpt-6-astra/'],
      ], 'A second Codex agent used GPT-6 to review the implementation of the AI lab.'],
      [[
        ['Qwen4-35B-A3B', 'https://huggingface.co/Qwen/Qwen4-35B-A3B'],
      ], 'The model I kept for Ask Lab after comparing answer time, refusals and citations. I also used it to test two agents sharing one model.'],
      [[
        ['Qwen3.8-27B', 'https://huggingface.co/Qwen/Qwen3.8-27B'],
      ], 'The earlier Ask Lab model. I used it to measure the effect of changing the inference engine and the number of tokens proposed at a time.'],
      [[
        ['Inkling 2 Mini', 'https://huggingface.co/thinkingmachines/Inkling-2-Mini'],
        ['DSpark', 'https://huggingface.co/unsloth/Inkling-2-Mini-GGUF/tree/main/dspark'],
      ], 'I tested Inkling on the same Ask Lab questions as Qwen4. DSpark proposed tokens for Inkling to verify, so I could time the difference.'],
      [[
        ['Qwen2.5-Coder-14B-Instruct', 'https://huggingface.co/Qwen/Qwen2.5-Coder-14B-Instruct'],
      ], 'A coding and configuration model. I also tried it on the CPU as an alternative for short factual answers.'],
      [[
        ['Qwen3-Coder-30B-A3B', 'https://huggingface.co/Qwen/Qwen3-Coder-30B-A3B-Instruct'],
        ['GPT-OSS-120B', 'https://huggingface.co/openai/gpt-oss-120b'],
      ], 'Earlier benchmark runs covered coding tasks with Qwen3-Coder and reasoning and tool use with GPT-OSS.'],
      [[
        ['Qwen3.5-122B-A10B', 'https://huggingface.co/Qwen/Qwen3.5-122B-A10B'],
        ['Mistral Small 4 119B', 'https://huggingface.co/mistralai/Mistral-Small-4-119B-2603'],
        ['Gemma 4 26B A4B', 'https://huggingface.co/google/gemma-4-26B-A4B-it'],
      ], 'I benchmarked these models on the same mini PC to compare how quickly each read a prompt and generated tokens.'],
      [[
        ['LFM3', 'https://www.liquid.ai/blog/lfm3'],
      ], 'A local chat model I tested with short questions and a simulated investigation that required a citation.'],
      [[
        ['Nomic Embed Text v1.5', 'https://huggingface.co/nomic-ai/nomic-embed-text-v1.5'],
      ], 'Turns text into vectors for document retrieval. I also tried embedding similarity as a way to route requests.'],
      [[
        ['Laya Classic English', 'https://huggingface.co/convaiinnovations/laya'],
      ], 'I tested this CPU model on 112 requests to see when it would pick a destination or ask for clarification. I kept it out of the live request path.'],
    ],
  },
  {
    title: 'AI harnesses & agents',
    entries: [
      [[
        ['OpenAI Codex', 'https://openai.com/codex/'],
        ['Codex CLI', 'https://github.com/openai/codex'],
      ], 'I use Codex to write and review code, run tests and investigate problems across the website and lab.'],
      [[
        ['Hermes Agent', 'https://github.com/NousResearch/hermes-agent'],
      ], 'Hermes supports local model sessions in the lab. I’ve set it up with a command line and a web interface.'],
      [[
        ['Model Context Protocol (MCP)', 'https://modelcontextprotocol.io/'],
      ], 'MCP connects assistants to selected tools. One example is looking up a Grafana dashboard while investigating a change.'],
      [[
        ['Ask Lab evaluation harness', 'https://bendavisbuilds.com/writing/taking-ask-lab-from-7-75-to-69-47-tokens-per-second/'],
      ], 'The test runner checks facts, citations and refusals. A fast answer still fails if the model cites the wrong source.'],
      [[
        ['Local model benchmark harness', 'https://bendavisbuilds.com/writing/inkling-2-mini-vs-qwen4/'],
      ], 'A Python runner repeats prompts across models and records prompt processing, generation speed and hardware measurements.'],
      [[
        ['Two-agent review harness', 'https://bendavisbuilds.com/writing/two-agents-one-model/'],
      ], 'I ran the same reviewers in sequence and in parallel, then compared both with a single call to Qwen4.'],
      [[
        ['AI Security Dojo', null],
        ['Arena', null],
      ], 'Dojo runs controlled exercises. Its Arena module compares structured answers to a model answering on its own using the same fictional incident records.'],
      [[
        ['LangChain Core', 'https://github.com/langchain-ai/langchain/tree/master/libs/core'],
        ['Pydantic AI', 'https://ai.pydantic.dev/'],
        ['Instructor', 'https://github.com/567-labs/instructor'],
      ], 'I tested three ways to turn a model response into a structured review that the Arena harness could check.'],
      [[
        ['Agent Simulator', 'https://lab.bendavisbuilds.com/simulations/agent'],
      ], 'A browser exercise in Mission Control lets you change the safeguards and replay a decision. The agent and its actions are simulated.'],
    ],
  },
  {
    title: 'Inference & retrieval',
    entries: [
      [[
        ['llama.cpp', 'https://github.com/ggml-org/llama.cpp'],
        ['Gufo', 'https://github.com/gufo-org/gufo'],
      ], 'I compared both inference engines on six Ask Lab requests with matching model weights. Timing the reading and writing separately explained much of the difference.'],
      [[
        ['vLLM', 'https://github.com/vllm-project/vllm'],
        ['PyTorch', 'https://pytorch.org/'],
        ['Flash Attention', 'https://github.com/Dao-AILab/flash-attention'],
      ], 'I used the AMD builds for local inference with the Qwen coding model.'],
      [[
        ['AMD ROCm', 'https://rocm.docs.amd.com/en/latest/'],
        ['HIP', 'https://rocm.docs.amd.com/projects/HIP/en/latest/'],
        ['Vulkan', 'https://www.vulkan.org/'],
      ], 'The Ask Lab tests used ROCm and HIP for GPU acceleration. I also compared Vulkan with the same Qwen3.8 weights.'],
      [[
        ['Hugging Face', 'https://huggingface.co/'],
        ['Unsloth', 'https://github.com/unslothai/unsloth'],
        ['GGUF', 'https://github.com/ggml-org/ggml/blob/master/docs/gguf.md'],
      ], 'Hugging Face hosts model files. I used Unsloth’s quantized GGUF files and compared its llama.cpp build with the one I already had.'],
      [[
        ['LiteLLM', 'https://docs.litellm.ai/'],
        ['Qdrant', 'https://qdrant.tech/'],
      ], 'In a retrieval experiment, Qdrant held document vectors and LiteLLM routed model calls. The test checked whether the answer cited the source.'],
      [[
        ['Langfuse', 'https://langfuse.com/'],
        ['ClickHouse', 'https://github.com/ClickHouse/ClickHouse'],
      ], 'I traced model calls to compare latency and token counts across revisions. ClickHouse stored the trace data.'],
    ],
  },
  {
    title: 'Programs & services',
    entries: [
      [[
        ['Ubuntu', 'https://ubuntu.com/'],
        ['Debian', 'https://www.debian.org/'],
        ['Alpine Linux', 'https://alpinelinux.org/'],
        ['WSL', 'https://learn.microsoft.com/en-us/windows/wsl/'],
      ], 'I build the website in Ubuntu on Windows Subsystem for Linux. The lab also uses Debian and Alpine for servers, containers and browser experiments.'],
      [[
        ['Caddy', 'https://caddyserver.com/'],
        ['nginx', 'https://nginx.org/en/'],
        ['Linode', 'https://www.linode.com/'],
      ], 'Caddy serves Ben Davis Builds over HTTPS on an Akamai Linode virtual machine. The lab uses nginx for several web interfaces.'],
      [[
        ['Google Workspace', 'https://workspace.google.com/'],
        ['ALTCHA', 'https://altcha.org/'],
        ['SQLite', 'https://sqlite.org/'],
      ], 'The website contact form uses an ALTCHA challenge and SQLite to check for repeated submissions. Google Workspace delivers the message.'],
      [[
        ['Proxmox VE', 'https://www.proxmox.com/en/products/proxmox-virtual-environment/overview'],
        ['QEMU', 'https://www.qemu.org/'],
        ['KVM', 'https://docs.kernel.org/virt/kvm/index.html'],
        ['LXC', 'https://linuxcontainers.org/lxc/'],
      ], 'Proxmox manages the virtual machines and Linux containers. Cloning a guest gives an experiment a repeatable starting point.'],
      [[
        ['Docker', 'https://www.docker.com/'],
        ['Docker Compose', 'https://docs.docker.com/compose/'],
        ['Podman', 'https://podman.io/'],
      ], 'Compose defines groups of lab services. I used Podman for the isolated web training applications.'],
      [[
        ['cloud-init', 'https://github.com/canonical/cloud-init'],
        ['systemd', 'https://systemd.io/'],
        ['QEMU Guest Agent', 'https://www.qemu.org/docs/master/interop/qemu-ga.html'],
      ], 'These tools set up a guest on first boot, start its services and let the virtualization host check the guest.'],
      [[
        ['PostgreSQL', 'https://www.postgresql.org/'],
        ['Valkey', 'https://valkey.io/'],
      ], 'Lab applications use PostgreSQL for durable records and Valkey for work queues and caching.'],
      [[
        ['Keycloak', 'https://www.keycloak.org/'],
        ['OpenBao', 'https://openbao.org/'],
      ], 'Lab projects use Keycloak for sign-in and OpenBao for secrets and certificates.'],
      [[
        ['Prometheus', 'https://prometheus.io/'],
        ['Grafana', 'https://grafana.com/oss/grafana/'],
        ['Uptime Kuma', 'https://github.com/louislam/uptime-kuma'],
      ], 'Prometheus collects measurements and Grafana plots them over time. Uptime Kuma has also handled availability checks.'],
      [[
        ['Node Exporter', 'https://github.com/prometheus/node_exporter'],
        ['cAdvisor', 'https://github.com/google/cadvisor'],
        ['AMD SMI', 'https://rocm.docs.amd.com/projects/amdsmi/en/latest/'],
      ], 'I’ve collected host, container and GPU measurements to see what else changed during a test.'],
      [[
        ['Mission Control', 'https://lab.bendavisbuilds.com/'],
        ['LabOps', 'https://lab.bendavisbuilds.com/systems/labops'],
        ['n8n', 'https://n8n.io/'],
      ], 'Mission Control displays data from the LabOps API. The lab setup also includes n8n for workflow automation.'],
      [[
        ['tmux', 'https://github.com/tmux/tmux'],
        ['ripgrep', 'https://github.com/BurntSushi/ripgrep'],
        ['jq', 'https://jqlang.org/'],
        ['rsync', 'https://rsync.samba.org/'],
      ], 'I use these command-line tools to keep sessions open, search code, inspect JSON and transfer built files.'],
    ],
  },
  {
    title: 'Networking tools',
    entries: [
      [[
        ['VyOS', 'https://github.com/vyos/vyos-1x'],
        ['NetBox', 'https://github.com/netbox-community/netbox'],
      ], 'I use VyOS for routing experiments. NetBox records devices, interfaces and address allocations so I can compare the inventory with what I observe.'],
      [[
        ['Containerlab', 'https://containerlab.dev/'],
        ['FRRouting (FRR)', 'https://frrouting.org/'],
      ], 'The network simulator builds repeatable topologies for BGP, multipath routing and EVPN over VXLAN.'],
      [[
        ['CapeOS Bolt', 'https://networkdoodles.com/posts/capeos-lab-network-os/'],
        ['Pulse', 'https://gitlab.com/networkdoodles/capeos'],
      ], 'The network lab also includes templates for a virtual router and switch in small IPv4 exercises.'],
      [[
        ['iproute2', 'https://git.kernel.org/pub/scm/network/iproute2/iproute2.git/'],
        ['tc', 'https://man7.org/linux/man-pages/man8/tc.8.html'],
        ['netem', 'https://man7.org/linux/man-pages/man8/tc-netem.8.html'],
        ['iperf3', 'https://software.es.net/iperf/'],
      ], 'Linux traffic controls introduce delay, loss or a rate limit. Ping and throughput tests help show what a client experiences.'],
      [[
        ['Technitium DNS Server', 'https://technitium.com/dns/'],
        ['hostapd', 'https://w1.fi/hostapd/'],
      ], 'I’ve used Technitium for DNS and hostapd to run a wireless access point for power monitoring.'],
      [[
        ['OpenSSH', 'https://www.openssh.org/'],
        ['Tailscale', 'https://tailscale.com/'],
        ['nftables', 'https://www.netfilter.org/projects/nftables/'],
      ], 'Lab projects use these for remote sessions, private connectivity and Linux packet filtering.'],
      [[
        ['curl', 'https://curl.se/'],
        ['dig', 'https://bind9.readthedocs.io/en/latest/manpages.html#dig-dns-lookup-utility'],
        ['OpenSSL', 'https://www.openssl.org/'],
      ], 'These checks help separate an HTTP problem from a DNS or certificate problem. I also use curl to verify website releases.'],
      [[
        ['Atlas', 'https://lab.bendavisbuilds.com/atlas'],
        ['Network Operations', 'https://lab.bendavisbuilds.com/noc'],
      ], 'Mission Control uses Atlas to show relationships between systems. Network Operations puts service checks and changes on a timeline.'],
      [[
        ['Nullforge Network Manager', null],
      ], 'A lab project for inspecting network devices. I’ve tested the console separately from the full management workflow.'],
      [[
        ['libpcap', 'https://github.com/the-tcpdump-group/libpcap'],
        ['Suricata', 'https://suricata.io/'],
        ['Bubblewrap', 'https://github.com/containers/bubblewrap'],
      ], 'The packet analysis project reads a saved capture and checks it against detection rules in an isolated process.'],
      [[
        ['BloodyRewind', null],
        ['Blood', 'https://github.com/anomalyco/blood'],
      ], 'I tested packet recording and replay with synthetic traffic, checking the order and contents of the frames after each run.'],
      [[
        ['unLAB', 'https://github.com/gregbell/unlab'],
        ['unkernel', 'https://github.com/pithings/unkernel'],
        ['WebAssembly', 'https://webassembly.org/'],
      ], 'These experiments put a network lab and a Linux desktop in the browser.'],
    ],
  },
  {
    title: 'Simulation & security',
    entries: [
      [[
        ['EntSim', 'https://lab.bendavisbuilds.com/projects#roadmap-enterprise-simulation'],
        ['GHOSTS', 'https://github.com/cmu-sei/GHOSTS'],
      ], 'EntSim models a fictional enterprise. GHOSTS simulates employee activity on Windows desktops, including working with documents and mail.'],
      [[
        ['Windows Server', 'https://www.microsoft.com/en-us/windows-server'],
        ['Windows 11', 'https://www.microsoft.com/en-us/windows/windows-11'],
        ['Active Directory', 'https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/get-started/virtual-dc/active-directory-domain-services-overview'],
      ], 'The enterprise lab uses domain accounts, Group Policy and Kerberos to test how workstations and users interact.'],
      [[
        ['Postfix', 'https://www.postfix.org/'],
        ['Dovecot', 'https://dovecot.org/'],
      ], 'The simulated offices send and read mail using SMTP and IMAP.'],
      [[
        ['Wazuh', 'https://wazuh.com/'],
        ['Filebeat', 'https://www.elastic.co/beats/filebeat'],
        ['OpenSearch', 'https://opensearch.org/'],
        ['AiSOC', 'https://github.com/beenuar/AiSOC'],
      ], 'The lab uses these tools to collect events, search records and review alerts from simulated activity.'],
      [[
        ['OWASP Juice Shop', 'https://owasp.org/projects/juice-shop'],
        ['WebGoat', 'https://owasp.org/projects/webgoat'],
        ['WebWolf', 'https://github.com/WebGoat/WebGoat'],
        ['WrongSecrets', 'https://owasp.org/projects/wrongsecrets'],
        ['PyGoat', 'https://github.com/adeyosemanputra/pygoat'],
      ], 'These applications provide self-contained lessons in an isolated web training lab.'],
      [[
        ['MITRE hvac-sim', 'https://github.com/mitre/hvac-sim'],
        ['BACnet', 'https://bacnet.org/'],
        ['GhostMeter', 'https://github.com/kencoolguy/GhostMeter'],
      ], 'The facilities project simulates cooling equipment and power meters. The readings in that exercise are synthetic.'],
      [[
        ['FUXA', 'https://github.com/frangoteam/FUXA'],
        ['Modbus', 'https://www.se.com/us/en/product-range/574-modbus/'],
        ['PyModbus', 'https://github.com/pymodbus-dev/pymodbus'],
      ], 'The industrial simulation uses a control panel and simulated equipment to show how a display changes as a sensor value changes.'],
      [[
        ['SNMPSim', 'https://github.com/lextudio/snmpsim'],
        ['Network UPS Tools', 'https://networkupstools.org/'],
        ['Redfish Dev Server', 'https://github.com/microsoft/Redfish-Dev-Server'],
      ], 'These tools stand in for sensors, battery backup and server hardware in the data center exercise.'],
    ],
  },
  {
    title: 'Hardware',
    entries: [
      [[
        ['GMKtec NucBox EVO-X2', 'https://www.gmktec.com/products/amd-ryzen%E2%84%A2-ai-max-395-evo-x2-ai-mini-pc'],
      ], 'I ran the Ask Lab benchmarks on this mini PC. The AMD Ryzen AI Max+ 395 and integrated Radeon 8060S share 128 GB of memory.'],
      [[
        ['Dell PowerEdge R640', 'https://i.dell.com/sites/csdocuments/shared-content_data-sheets_documents/en/us/poweredge-r640-technical-guide.pdf'],
      ], 'This server has two Intel Xeon Gold 6136 processors. I use it for network, enterprise and packet replay experiments.'],
      [[
        ['Minisforum UM790 Pro', 'https://store.minisforum.com/products/minisforum-um790-pro-mini-pc'],
      ], 'This Ryzen 9 7940HS mini PC runs Proxmox VE for lab services.'],
      [[
        ['Intel NUC', 'https://www.intel.com/content/www/us/en/ark/products/series/70407/intel-nuc-kits.html'],
      ], 'An Ubuntu workstation for command-line development and AI agent sessions.'],
      [[
        ['Raspberry Pi 5', 'https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-product-brief.pdf'],
      ], 'A separate, low-power machine for operations and recovery work.'],
      [[
        ['HP ProCurve 1800-24G', 'https://support.hpe.com/hpesc/public/docDisplay?docId=emr_na-c01955915&docLocale=en_US'],
      ], 'A physical switch for VLAN experiments and comparing what a configuration request said with what the switch actually did.'],
      [[
        ['Shelly power meters', 'https://www.shelly.com/collections/energy-metering'],
      ], 'The lab records actual power readings alongside software metrics so I can compare workloads.'],
    ],
  },
];

export const technology = categories.map(({ title, entries }) => ({
  title,
  entries: entries.map(([tools, use]) => {
    const parts = tools.map(([name, href], index) => ({
      name, href,
      separator: index === 0 ? '' : index === tools.length - 1 ? ' and ' : ', ',
    }));
    const label = parts.map(({ separator, name }) => separator + name).join('');
    return { label, parts, use };
  }),
}));
