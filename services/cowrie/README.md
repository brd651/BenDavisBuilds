# Restricted portfolio shell integration

This version-specific extension targets Cowrie 3.1.11, pinned in `infra/terminal/pins.json`. It runs Cowrie's emulated shell with a deliberately smaller command registry. Application actions use authenticated SSH channel requests, never terminal output matching.

`test_portfolio.py` exercises the real pinned parser with an in-memory transport. Install the pinned Cowrie source and dependencies in a disposable local Python environment, then run `python services/cowrie/test_portfolio.py`. It does not verify container isolation.

Backend admission and the public feature flag default off. Prepared infrastructure must not be activated until the runtime, network, mount, resource and proxy checks pass independent review. Operational instructions and evidence stay outside this public repository.

Operator image packaging supports either an isolated local Docker build or `scripts/terminal/assemble-images.py`. The latter uses the separate `tools/terminal-images` Go module to verify the pinned base and assemble hash-locked offline wheels and static binaries as data, without executing image contents. Both produce private archives; neither proves runtime isolation. `infra/terminal-preflight.yml` checks only the dedicated manager budget and a bounded networkless namespace probe, then stops a manager it started. It does not start Docker or enable admission.

The Ubuntu helper-path reconciliation playbook uses only an already-loaded, package-verified distro RootlessKit policy. That vendor policy is **unconfined** and allows user namespaces for the host helper; it is not per-container AppArmor protection. No custom profile, sysctl change, policy reload, or application startup is performed. The canonical helper is pinned, root-owned and executable only by its dedicated group; the bounded probe reports actual namespace IDs and AppArmor labels.

The separate engine-only diagnostic verifies pinned artifacts, dedicated rootless engine/controller support, helper identity, and process placement, then stops the engine and manager. Its account-local masks and startup audit prevent unrelated default user units from running. Passing this diagnostic verifies neither gVisor execution nor container/network isolation; image loading and public admission remain separate gates.
