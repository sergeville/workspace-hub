/**
 * portCheck.js
 * Probe a TCP port — returns true if something is listening, false otherwise.
 * Uses net.createServer so it works without curl or lsof.
 */

import net from 'net';

export function isPortOpen(port, host = '127.0.0.1', timeoutMs = 1000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let resolved = false;

    const done = (open) => {
      if (resolved) return;
      resolved = true;
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => done(true));
    socket.on('timeout', () => done(false));
    socket.on('error', () => done(false));
    socket.connect(port, host);
  });
}

// Check multiple ports; returns { port: boolean }
export async function checkPorts(ports) {
  const results = {};
  await Promise.all(
    ports.map(async (port) => {
      results[port] = await isPortOpen(port);
    })
  );
  return results;
}
