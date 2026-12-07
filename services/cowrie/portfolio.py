"""Built Signal integration v1, for Cowrie 3.1.11 only.

Application dispatch happens after Cowrie parsing in HoneyPotCommand handlers.
Control events are authenticated SSH requests, never terminal escape sequences.
"""
from __future__ import annotations
import errno
import json
import re
import time
from pathlib import Path

VERSION = 1
COMMAND_LIMIT = 4096
MUTATION_LIMIT = 64
APP_ACTIONS = {'projects', 'writing', 'contact', 'labs', 'page', 'home', 'open', 'split', 'focus', 'window', 'zoom', 'close', 'boot', 'visitor', 'clear', 'reset'}
SAFE_COMMANDS = {'ls', 'pwd', 'cd', 'cat', 'echo', 'date', 'whoami', 'uname', 'mkdir', 'touch', 'rm', 'rmdir', 'history', 'head', 'tail', 'wc', 'true', 'false'}
LITERAL = re.compile(r'^[a-z?]+(?:[ \t]+[a-zA-Z0-9_/?-]+)*[ \t]*$')


def channel(proto):
    return proto.terminal.transport.session


def emit(proto, kind, **fields):
    ch = channel(proto)
    if not getattr(ch, 'portfolio_id', None):
        raise ValueError('uninitialized portfolio channel')
    data = json.dumps({'version': VERSION, 'type': kind, 'seq': getattr(proto, 'portfolio_seq', 0), **fields}, separators=(',', ':')).encode()
    if len(data) > 8192:
        raise ValueError('control event too large')
    from twisted.internet.defer import Deferred, succeed
    if kind == 'action':
        if getattr(ch, 'portfolio_pending', None) is not None:
            raise ValueError('one action at a time')
        ch.portfolio_pending = Deferred()
        ch.portfolio_pending_seq = getattr(proto, 'portfolio_seq', 0)
        result = ch.portfolio_pending
    else:
        result = succeed(b'')
    ch.conn.sendRequest(ch, b'portfolio-v1', data, wantReply=False)
    return result


def install(pack):
    from twisted.conch.ssh import session as conchsession
    from cowrie.ssh import session as sshsession
    from cowrie.shell import protocol, honeypot, server, fs, pipe, avatar
    from cowrie.shell.bashparse import Command
    from cowrie.shell.command import HoneyPotCommand

    class PortfolioSession(sshsession.HoneyPotSSHSession):
        portfolio_id = None
        portfolio_started = False

        def requestReceived(self, requestType, data):
            if requestType not in (b'portfolio-init-v1', b'portfolio-result-v1', b'pty-req', b'shell', b'window-change'):
                return False
            if requestType == b'portfolio-init-v1':
                if self.portfolio_id or not re.fullmatch(rb'[A-Za-z0-9_-]{32}', data):
                    return False
                self.portfolio_id = data.decode('ascii')
                return True
            if not self.portfolio_id:
                return False
            if requestType == b'portfolio-result-v1':
                if len(data) > 24576 or getattr(self, 'portfolio_pending', None) is None:
                    return False
                try:
                    response = json.loads(data)
                    valid = isinstance(response, dict) and set(response) == {'seq', 'text', 'outcome'} and type(response['seq']) is int and response['seq'] == self.portfolio_pending_seq and isinstance(response['text'], str) and len(response['text'].encode()) <= 8192 and isinstance(response['outcome'],str) and response['outcome'] in ('unknown','success','failure')
                except (ValueError, TypeError, UnicodeError):
                    valid = False
                if not valid:
                    pending, self.portfolio_pending = self.portfolio_pending, None
                    pending.errback(ValueError('invalid portfolio result'))
                    return False
                text = ''.join(c for c in response['text'] if c.isprintable() or c in '\n\t')
                pending, self.portfolio_pending = self.portfolio_pending, None
                pending.callback((text.encode(), response['outcome']))
                return True
            if requestType in (b'pty-req', b'window-change'):
                from twisted.conch.ssh.common import getNS
                import struct
                dimensions = data
                if requestType == b'pty-req':
                    term, dimensions = getNS(data)
                    if term != b'xterm-256color':
                        return False
                if len(dimensions) < 16:
                    return False
                cols, rows, _, _ = struct.unpack('>4L', dimensions[:16])
                if not 20 <= cols <= 240 or not 5 <= rows <= 100:
                    return False
            if requestType == b'shell':
                if self.portfolio_started or not self.session or not self.session.has_pty or data:
                    return False
                self.portfolio_started = True
            return conchsession.SSHSession.requestReceived(self, requestType, data)

    sshsession.HoneyPotSSHSession = PortfolioSession
    original_lookup = avatar.CowrieUser.lookupChannel
    def lookup(self, channelType, *args):
        from twisted.conch.error import ConchError
        if channelType != b'session' or getattr(self, 'portfolio_channel', False):
            raise ConchError(1, 'one session channel permitted')
        self.portfolio_channel = True
        return original_lookup(self, channelType, *args)
    avatar.CowrieUser.lookupChannel = lookup

    # Only known non-network emulators remain. No text-command or script fallback.
    registered = protocol.HoneyPotBaseProtocol.commands
    allowed = {key: value for key, value in registered.items() if key.rsplit('/', 1)[-1] in SAFE_COMMANDS}
    def get_command(self, cmd, paths, cwd):
        if cmd in allowed:
            return allowed[cmd]
        if '/' not in cmd:
            return next((value for key, value in allowed.items() if key.rsplit('/', 1)[-1] == cmd), None)
        return None
    protocol.HoneyPotBaseProtocol.getCommand = get_command
    protocol.HoneyPotBaseProtocol.commands = allowed

    class TextCommand(HoneyPotCommand):
        def call(self):
            name = self.pp.argv0
            if name in ('help', '?'):
                if not self.args:
                    text = pack['help']
                elif self.args == ['--all']:
                    text = pack['extended']
                else:
                    text = pack['manual'].get(self.args[0], 'No manual entry. Type ? for main commands.')
            elif name in ('man', 'commands'):
                text = pack['extended'] if self.args == ['--all'] else pack['manual'].get(self.args[0] if self.args else '', 'Type ? for main commands.')
            else:
                text = pack['text'].get(name, 'Emulated portfolio environment.')
            self.write(text + '\n')

    class ActionCommand(HoneyPotCommand):
        def start(self):
            # Only a literal, top-level interactive parsed invocation may act.
            if not getattr(self.protocol, 'portfolio_eligible', False) or self.pp.stdin_from_pipe:
                self.write('Application actions require a direct interactive command.\n')
                self.exit_code = 1
                self.exit()
                return
            name = self.pp.argv0
            args = list(self.args)
            if len(args) > 2 or any(len(x.encode()) > 120 for x in args):
                self.exit_code = 1
                self.exit()
                return
            def done(result):
                data, outcome = result
                self.protocol.portfolio_action_outcome = (self.protocol.portfolio_seq, outcome)
                self.exit_code = 1 if outcome == 'failure' else 0
                if data:
                    self.write(data.decode('utf-8', errors='replace')[:8192] + '\n')
                self.exit()
            def fail(_failure):
                self.write('That site action is unavailable. Local controls remain available.\n')
                self.exit_code = 1
                self.exit()
            emit(self.protocol, 'action', name=name, args=args).addTimeout(2.25, __import__('twisted.internet.reactor', fromlist=['reactor'])).addCallbacks(done, fail)

        def handle_CTRL_C(self):
            ch = channel(self.protocol)
            pending, ch.portfolio_pending = getattr(ch, 'portfolio_pending', None), None
            if pending is not None:
                pending.cancel()


    for name in APP_ACTIONS:
        allowed[name] = ActionCommand
    for name in ('?', 'help', 'man', 'commands', 'about', 'neofetch', 'whoami', 'uname', 'uptime', 'ping', 'sudo', 'fortune', 'cowsay'):
        allowed[name] = TextCommand

    original_run = honeypot.HoneyPotShell.runCommand
    def run_command(self):
        node = self.cmdpending[0] if self.cmdpending else None
        # Deliberately restricted shell: no scripts, loops, functions, groups or pipes.
        # This is narrower than upstream; shell compatibility is not an isolation control.
        if node is not None and not isinstance(node, Command):
            self.cmdpending.pop(0)
            self.protocol.terminal.write(b'This shell supports simple emulated commands only.\n')
            self.last_exit_code = 2
            self._advance()
            return
        self.protocol.portfolio_eligible = bool(node is not None and self.interactive and len(self.protocol.cmdstack) == 1 and node.op is None and LITERAL.fullmatch(node.line.strip()))
        return original_run(self)
    honeypot.HoneyPotShell.runCommand = run_command

    original_feed = honeypot.HoneyPotShell._feed_line
    def feed(self, line, *, run):
        if len(line.encode('utf-8')) > COMMAND_LIMIT or sum(len(s.encode('utf-8')) + 1 for s in self._pending) + len(line.encode('utf-8')) > COMMAND_LIMIT:
            self.protocol.end_process(137)
            return
        if self.interactive and len(self.protocol.cmdstack) == 1 and not self._pending and line.strip():
            self.protocol.portfolio_seq = getattr(self.protocol, 'portfolio_seq', 0) + 1
            if self.protocol.portfolio_seq > 256:
                self.protocol.end_process(137)
                return
            # Sensitive text is redacted by the gateway before its only enabled sink.
            emit(self.protocol, 'command', text=line)
        return original_feed(self, 'help' if line.strip() == '?' else line, run=run)
    honeypot.HoneyPotShell._feed_line = feed
    original_prompt = honeypot.HoneyPotShell.showPrompt
    def prompt(self):
        if self.interactive and len(self.protocol.cmdstack) == 1:
            if not getattr(self.protocol, 'portfolio_ready', False):
                self.protocol.portfolio_ready = True
                emit(self.protocol, 'ready')
            elif not self._pending and getattr(self.protocol, 'portfolio_seq', 0) > getattr(self.protocol, 'portfolio_completed_seq', 0):
                self.protocol.portfolio_completed_seq = self.protocol.portfolio_seq
                action = getattr(self.protocol, 'portfolio_action_outcome', None)
                outcome = action[1] if action and action[0] == self.protocol.portfolio_seq else ('success' if self.last_exit_code == 0 else 'failure')
                emit(self.protocol, 'complete', outcome=outcome)
        return original_prompt(self)
    honeypot.HoneyPotShell.showPrompt = prompt
    original_key = protocol.HoneyPotInteractiveProtocol.keystrokeReceived
    def key(self, keyID, modifier):
        buffered = b''.join(getattr(self, 'lineBuffer', []))
        if len(buffered) > COMMAND_LIMIT:
            self.end_process(137)
            return
        return original_key(self, keyID, modifier)
    protocol.HoneyPotInteractiveProtocol.keystrokeReceived = key

    original_init = server.CowrieServer.initFileSystem
    def init_files(self, home):
        if self.fs is not None:
            return
        original_init(self, home)
        import posixpath, stat
        self.fs.portfolio_seed = True
        for path, text in pack['files'].items():
            parts = posixpath.dirname(path).split('/')
            current = ''
            for part in parts:
                if not part:
                    continue
                current += '/' + part
                if not self.fs.exists(current):
                    self.fs.mkdir(current, 1000, 1000, 0, stat.S_IFDIR | 0o755)
            if not self.fs.exists(path):
                self.fs.mkfile(path, 1000, 1000, len(text.encode()), stat.S_IFREG | 0o444)
            self.fs._ensure_private_fs()
            node = self.fs.getfile(path)
            node[fs.A_REALFILE] = None
            node[fs.A_CONTENTS] = text.encode()
        self.fs.portfolio_seed = False
        self.fs.portfolio_mutations = 0
    server.CowrieServer.initFileSystem = init_files

    # No artifact paths, including redirection/stdin capture. Metadata edits are
    # per-connection copy-on-write in Cowrie, bounded to 64 successful mutations.
    original_setup = pipe.PipeProtocol._setup_redirections
    def setup(self):
        if self.redirections:
            self.targets = {0: ('stdin', None), 1: pipe.TERMINAL_STDOUT, 2: pipe.TERMINAL_STDERR}
            self.redirection_error = True
            self._emit_redirection_error('Redirection and artifact capture are disabled.\n')
            return
        return original_setup(self)
    pipe.PipeProtocol._setup_redirections = setup
    def no_file(*_args, **_kwargs):
        raise OSError(errno.EPERM, 'Artifact access disabled')
    fs.HoneyPotFilesystem.open = no_file
    fs.HoneyPotFilesystem.write = no_file
    server.CowrieServer.logout = lambda self, events: None
    for name in ('mkfile', 'mkdir'):
        original = getattr(fs.HoneyPotFilesystem, name)
        def mutate(self, *args, _original=original, **kwargs):
            count = getattr(self, 'portfolio_mutations', 0)
            if count >= MUTATION_LIMIT and not getattr(self, 'portfolio_seed', False):
                raise OSError(errno.EDQUOT, 'Session file limit')
            result = _original(self, *args, **kwargs)
            self.portfolio_mutations = count + 1
            return result
        setattr(fs.HoneyPotFilesystem, name, mutate)
    # Remove generated fake status metrics; keep the portfolio environment explicit.
    protocol.HoneyPotInteractiveProtocol.displayMOTD = lambda self: None
    return PortfolioSession
