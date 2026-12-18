// WebSocket connection to the booth laptop's room server (server.js, path /ws).

export function wsUrl(loc = location) {
  return `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}/ws`;
}

export class NetClient {
  constructor({ url = wsUrl(), onMessage = () => {}, onClose = () => {} } = {}) {
    this.url = url;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.ws = null;
    this.rtt = 0;
  }

  get open() {
    return this.ws?.readyState === 1;
  }

  connect(timeoutMs = 5000) {
    if (this.open) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let done = false;
      const ws = new WebSocket(this.url);
      this.ws = ws;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        ws.close();
        reject(new Error('timeout'));
      }, timeoutMs);
      ws.onopen = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.pingTimer = setInterval(() => this.send({ t: 'ping', at: performance.now() }), 2000);
        resolve();
      };
      ws.onmessage = (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.t === 'pong') this.rtt = Math.round(performance.now() - msg.at);
        else this.onMessage(msg);
      };
      ws.onclose = ws.onerror = () => {
        clearInterval(this.pingTimer);
        if (!done) {
          done = true;
          clearTimeout(timer);
          reject(new Error('closed'));
          return;
        }
        if (this.ws === ws) {
          this.ws = null;
          this.onClose();
        }
      };
    });
  }

  send(msg) {
    if (this.open) this.ws.send(JSON.stringify(msg));
  }

  close() {
    clearInterval(this.pingTimer);
    const ws = this.ws;
    this.ws = null;
    try {
      ws?.close();
    } catch {}
  }
}
