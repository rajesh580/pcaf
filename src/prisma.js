const net = require('net');
const dns = require('dns');
const { PrismaClient } = require('@prisma/client');

/**
 * Builds a PrismaClient that automatically routes *.neon.tech connections
 * through a local TCP proxy resolved via public DNS (8.8.8.8 / 1.1.1.1),
 * preventing "Can't reach database server" errors on networks whose router DNS
 * blocks or refuses Neon domains.
 */
function createPrismaClient() {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    return new PrismaClient();
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new PrismaClient();
  }

  if (!parsed.hostname.endsWith('.neon.tech')) {
    return new PrismaClient();
  }

  const targetHost = parsed.hostname;
  const targetPort = parseInt(parsed.port || '5432', 10);
  const endpointId = targetHost.split('.')[0].replace(/-pooler$/, '');
  const proxyPort = parseInt(process.env.NEON_PROXY_PORT || '5439', 10);

  const resolver = new dns.Resolver();
  resolver.setServers(['8.8.8.8', '1.1.1.1']);

  let cachedIp = null;
  let cachedAt = 0;
  const CACHE_TTL_MS = 60 * 1000;

  const resolveTargetIp = () =>
    new Promise((resolve, reject) => {
      if (cachedIp && Date.now() - cachedAt < CACHE_TTL_MS) {
        return resolve(cachedIp);
      }
      resolver.resolve4(targetHost, (err, addresses) => {
        if (!err && addresses && addresses.length > 0) {
          cachedIp = addresses[0];
          cachedAt = Date.now();
          return resolve(cachedIp);
        }
        dns.lookup(targetHost, { family: 4 }, (lookupErr, address) => {
          if (!lookupErr && address) {
            cachedIp = address;
            cachedAt = Date.now();
            return resolve(cachedIp);
          }
          if (cachedIp) return resolve(cachedIp);
          reject(err || lookupErr);
        });
      });
    });

  const proxyServer = net.createServer((clientSocket) => {
    clientSocket.pause();
    resolveTargetIp()
      .then((ip) => {
        const remoteSocket = net.connect(targetPort, ip, () => {
          remoteSocket.setKeepAlive(true, 15000);
          clientSocket.setKeepAlive(true, 15000);
          clientSocket.pipe(remoteSocket);
          remoteSocket.pipe(clientSocket);
          clientSocket.resume();
        });
        remoteSocket.on('error', () => clientSocket.destroy());
        clientSocket.on('error', () => remoteSocket.destroy());
      })
      .catch((err) => {
        console.error('[DB Proxy] Failed to resolve Neon host:', err.message);
        clientSocket.destroy();
      });
  });

  proxyServer.on('error', (err) => {
    if (err.code !== 'EADDRINUSE') {
      console.warn('[DB Proxy] Listener warning:', err.message);
    }
  });

  proxyServer.listen(proxyPort, '127.0.0.1');
  proxyServer.unref();

  const proxiedUrl = new URL(rawUrl);
  proxiedUrl.hostname = '127.0.0.1';
  proxiedUrl.port = String(proxyPort);
  if (!proxiedUrl.searchParams.has('options') && endpointId) {
    proxiedUrl.searchParams.set('options', `endpoint=${endpointId}`);
  }

  return new PrismaClient({
    datasources: {
      db: { url: proxiedUrl.toString() },
    },
  });
}

const prisma = createPrismaClient();

module.exports = prisma;
