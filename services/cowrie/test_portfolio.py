"""Real pinned Cowrie parser tests using its in-memory transport. No shell listener."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).parent))
from cowrie.core.config import CowrieConfig
CowrieConfig.read(str(Path(__file__).with_name('cowrie.cfg')))
import portfolio
pack = {'help': 'about       Technical background\nprojects    Builds\nwriting     Notes\nlabs        Experiments\ncontact     Contact\npage        Regular page\nhome        Entrance', 'extended': 'shell, help, man', 'manual': {'cat': 'cat path'}, 'text': {'about': 'Approved technical profile', 'whoami': 'Ben Davis', 'neofetch': 'ASCII profile'}, 'files': {'/home/visitor/about.txt': 'Approved technical profile'}}
Session = portfolio.install(pack)
from cowrie.shell.protocol import HoneyPotInteractiveProtocol
from cowrie.test.fake_server import FakeAvatar, FakeServer
from cowrie.test.fake_transport import FakeTransport

class Conn:
    def __init__(self): self.events = []
    def sendRequest(self, ch, kind, data, wantReply):
        assert kind == b'portfolio-v1' and not wantReply
        self.events.append(json.loads(data))

def make():
    proto = HoneyPotInteractiveProtocol(FakeAvatar(FakeServer()))
    ch = Session.__new__(Session)
    ch.portfolio_id = 'A' * 32
    ch.conn = Conn()
    proto.portfolio_channel = ch
    tr = FakeTransport('', '31337')
    proto.makeConnection(tr)
    tr.clear()
    return proto, tr, ch
portfolio.channel = lambda proto: proto.portfolio_channel

class Integration(unittest.TestCase):
    def setUp(self): self.p, self.tr, self.ch = make()
    def tearDown(self): self.p.connectionLost()
    def test_parser_and_ordered_action_result(self):
        self.p.lineReceived(b'projects')
        events = self.ch.conn.events
        self.assertEqual([e['type'] for e in events], ['ready', 'command', 'action'])
        self.assertNotIn(b'root@', self.tr.value())
        seq = events[-1]['seq']
        self.assertTrue(self.ch.requestReceived(b'portfolio-result-v1', json.dumps({'seq': seq, 'text': 'Approved response', 'outcome':'unknown'}).encode()))
        self.assertIn(b'Approved response', self.tr.value())
        self.assertLess(self.tr.value().index(b'Approved response'), self.tr.value().index(b'visitor@'))
        self.assertEqual(events[-1]['type'], 'complete')
        self.assertEqual(events[-1]['outcome'], 'unknown')
    def test_printed_lookalike_and_interactive_stdin_cannot_act(self):
        self.p.lineReceived(b'echo projects')
        self.p.lineReceived(b'cat')
        self.p.lineReceived(b'projects')
        self.p.handle_CTRL_C()
        self.assertNotIn('action', [e['type'] for e in self.ch.conn.events])
        self.assertIn(b'projects', self.tr.value())
    def test_primary_help_and_unsafe_channels(self):
        self.p.lineReceived(b'?')
        self.assertIn(b'about', self.tr.value())
        self.assertNotIn(b'shell, help', self.tr.value())
        for kind in (b'exec', b'subsystem', b'env', b'auth-agent-req@openssh.com', b'x11-req'):
            self.assertFalse(self.ch.requestReceived(kind, b''))
    def test_artifacts_network_commands_and_complex_shell_disabled(self):
        for line in (b'wget https://example.invalid', b'curl https://example.invalid', b'ssh host', b'scp file host:', b'echo nope > /tmp/artifact', b'echo projects | sh', b'while true; do echo x; done'):
            self.p.lineReceived(line)
        self.assertNotIn('action', [e['type'] for e in self.ch.conn.events])
        self.assertFalse(self.p.fs.exists('/tmp/artifact'))
        with self.assertRaises(OSError): self.p.fs.open('/tmp/a', 1, 0o600)
    def test_byte_limit_before_parser(self):
        with patch.object(self.p, 'end_process') as end:
            self.p.lineReceived(('é' * 2049).encode())
            end.assert_called_once_with(137)
    def test_metadata_is_private_and_mutations_bounded(self):
        other, tr, _ = make()
        try:
            self.p.lineReceived(b'touch /tmp/portfolio-private')
            self.assertTrue(self.p.fs.exists('/tmp/portfolio-private'))
            self.assertFalse(other.fs.exists('/tmp/portfolio-private'))
            self.p.fs.portfolio_mutations = 64
            with self.assertRaises(OSError): self.p.fs.mkfile('/tmp/over',0,0,0,0o100600)
        finally: other.connectionLost()
    def test_malformed_and_scalar_results_fail_cleanly(self):
        for raw in (b'no-json', b'null', b'[]', b'{"seq":true,"text":"bad"}'):
            self.p.lineReceived(b'projects')
            self.assertFalse(self.ch.requestReceived(b'portfolio-result-v1', raw))
            self.assertIsNone(self.ch.portfolio_pending)

    def test_unmatched_result_rejected(self):
        self.assertFalse(self.ch.requestReceived(b'portfolio-result-v1', b'{"seq":1,"text":"bad"}'))

if __name__ == '__main__': unittest.main()
