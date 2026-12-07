"""Restricted operator-provisioned Cowrie entry. No upstream output plugins."""
import json
import os
import stat
import sys
import time
from pathlib import Path

# Config must be read before Cowrie protocol classes initialize their constants.
os.chdir('/app')
from twisted.logger import globalLogBeginner
globalLogBeginner.beginLoggingTo([lambda event: None], redirectStandardIO=False)
from cowrie.core.config import CowrieConfig
CowrieConfig.read('/app/cowrie.cfg')
assert CowrieConfig.get('honeypot', 'backend') == 'shell'
assert not CowrieConfig.getboolean('ssh', 'sftp_enabled')
assert not CowrieConfig.getboolean('ssh', 'forwarding')
assert not CowrieConfig.getboolean('honeypot', 'ttylog')
assert all(not CowrieConfig.getboolean(section,'enabled',fallback=False) for section in CowrieConfig.sections() if section.startswith('output_'))
from portfolio import install
pack = json.loads(Path('/app/public.json').read_text())
install(pack)

from twisted.conch.ssh.keys import Key
from twisted.cred import portal, error
from twisted.cred.checkers import ICredentialsChecker
from twisted.internet import reactor, defer
from zope.interface import implementer
from cowrie.core.credentials import IUsernamePasswordIP
from cowrie.shell.realm import HoneyPotRealm
from cowrie.ssh.factory import CowrieSSHFactory

@implementer(ICredentialsChecker)
class DemoIdentity:
    credentialInterfaces = (IUsernamePasswordIP,)
    def requestAvatarId(self, credentials):
        import hmac
        if credentials.username == b'visitor' and hmac.compare_digest(credentials.password, b'portfolio-demo-only'):
            return defer.succeed(b'visitor')
        return defer.fail(error.UnauthorizedLogin())

class Factory(CowrieSSHFactory):
    active_transports = 0
    def buildProtocol(self, address):
        if self.active_transports >= 3:
            return None
        proto = super().buildProtocol(address)
        self.active_transports += 1
        original = proto.connectionLost
        released = False
        def lost(reason):
            nonlocal released
            if not released:
                released = True
                self.active_transports -= 1
            return original(reason)
        proto.connectionLost = lost
        return proto
    def startFactory(self):
        key = Key.fromFile('/state/host-key')
        if key.sshType() != b'ssh-ed25519':
            raise ValueError('expected operator ed25519 key')
        self.privateKeys = {key.sshType(): key}
        self.publicKeys = {key.sshType(): key.public()}
        self.primes = None
        self.starttime = time.time()
        self.ourVersionString = b'SSH-2.0-BuiltSignal_Emulated_1'

# Initial process waits without listening. The trusted operator writes the key
# through docker exec stdin into bounded tmpfs, then creates a public ready marker.
if sys.argv[1:] == ['provision']:
    raw = sys.stdin.buffer.read(4097)
    if len(raw) > 4096 or Key.fromString(raw).sshType() != b'ssh-ed25519':
        raise ValueError('invalid dedicated host key')
    fd = os.open('/state/host-key', os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'wb') as f:
        f.write(raw)
    Path('/state/provisioned').touch(mode=0o600)
    sys.exit(0)

def start():
    if not Path('/state/provisioned').exists():
        reactor.callLater(.25, start)
        return
    factory = Factory('shell', None)
    factory.portal = portal.Portal(HoneyPotRealm(), [DemoIdentity()])
    reactor.listenTCP(2222, factory, interface='0.0.0.0', backlog=4)
    Path('/state/listening').touch(mode=0o600)
reactor.callWhenRunning(start)
reactor.run()
