# Restricted portfolio shell integration

This version-specific extension targets Cowrie 3.1.11, pinned in `infra/terminal/pins.json`. It runs Cowrie's emulated shell with a deliberately smaller command registry. Application actions use authenticated SSH channel requests, never terminal output matching.

`test_portfolio.py` exercises the real pinned parser with an in-memory transport. Install the pinned Cowrie source and dependencies in a disposable local Python environment, then run `python services/cowrie/test_portfolio.py`. It does not verify container isolation.

Backend admission and the public feature flag default off. Prepared infrastructure must not be activated until the runtime, network, mount, resource and proxy checks pass independent review. Operational instructions and evidence stay outside this public repository.
