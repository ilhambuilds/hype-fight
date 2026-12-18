// Minimal WebSocket server (RFC 6455), text frames only, no dependencies.
// Enough for small JSON messages on a local network.
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME = 64 * 1024;

export function acceptKey(key) {
  return createHash('sha1').update(key + GUID).digest('base64');
}

export function encodeFrame(text, opcode = 0x1) {
  const data = Buffer.from(text);
  const len = data.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) {
    head = Buffer.alloc(4);
    head[0] = 0x80 | opcode;
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[0] = 0x80 | opcode;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([head, data]);
}

/** Parse as many complete frames as the buffer holds. Returns { frames, rest }. */
export function decodeFrames(buf) {
  const frames = [];
  let off = 0;
  while (buf.length - off >= 2) {
    const b0 = buf[off];
    const b1 = buf[off + 1];
    let len = b1 & 0x7f;
    let p = off + 2;
    if (len === 126) {
      if (buf.length - p < 2) break;
      len = buf.readUInt16BE(p);
      p += 2;
    } else if (len === 127) {
      if (buf.length - p < 8) break;
      len = Number(buf.readBigUInt64BE(p));
      p += 8;
    }
    if (len > MAX_FRAME) throw new Error('frame too large');
    const masked = (b1 & 0x80) !== 0;
    const mask = masked ? buf.subarray(p, p + 4) : null;
    if (masked) p += 4;
    if (buf.length < p + len) break;
    const payload = Buffer.from(buf.subarray(p, p + len));
    if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    frames.push({ fin: (b0 & 0x80) !== 0, opcode: b0 & 0x0f, payload });
    off = p + len;
  }
  return { frames, rest: buf.subarray(off) };
}

/** Attach to an http server; onConnect(client) gets { send(obj), close(), on(msg|close) }. */
export function attachWebSocket(server, path, onConnect) {
  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url, 'http://localhost');
    const key = req.headers['sec-websocket-key'];
    if (url.pathname !== path || !key) {
      socket.destroy();
      return;
    }
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`,
    );
    socket.setNoDelay(true);
    const handlers = { message: () => {}, close: () => {} };
    let open = true;
    let pending = Buffer.alloc(0);
    let partial = [];
    const client = {
      send(obj) {
        if (open && !socket.destroyed) socket.write(encodeFrame(JSON.stringify(obj)));
      },
      close() {
        if (!open) return;
        open = false;
        try {
          socket.end(Buffer.from([0x88, 0]));
        } catch {}
        handlers.close();
      },
      on(name, fn) {
        handlers[name] = fn;
      },
    };
    socket.on('data', (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      let parsed;
      try {
        parsed = decodeFrames(pending);
      } catch {
        client.close();
        socket.destroy();
        return;
      }
      pending = Buffer.from(parsed.rest);
      for (const fr of parsed.frames) {
        if (fr.opcode === 0x8) return client.close();
        if (fr.opcode === 0x9) {
          socket.write(Buffer.concat([Buffer.from([0x8a, fr.payload.length]), fr.payload]));
          continue;
        }
        if (fr.opcode === 0x1 || fr.opcode === 0x0) {
          partial.push(fr.payload);
          if (!fr.fin) continue;
          const text = Buffer.concat(partial).toString('utf8');
          partial = [];
          let msg;
          try {
            msg = JSON.parse(text);
          } catch {
            continue;
          }
          handlers.message(msg);
        }
      }
    });
    const gone = () => {
      if (open) {
        open = false;
        handlers.close();
      }
    };
    socket.on('close', gone);
    socket.on('error', gone);
    onConnect(client);
  });
}
