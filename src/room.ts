import { DurableObject } from "cloudflare:workers";

export class CollabRoom extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    this.ctx.acceptWebSocket(server);

    const saved = await this.ctx.storage.get<ArrayBuffer>("state");
    queueMicrotask(() => {
      try {
        if (saved && server.readyState === WebSocket.OPEN) {
          server.send(saved);
        }
        this.broadcastCount();
      } catch {}
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (message instanceof ArrayBuffer) {
      await this.ctx.storage.put("state", message);
    }

    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws && peer.readyState === WebSocket.OPEN) {
        peer.send(message);
      }
    }
  }

  async webSocketClose(): Promise<void> {
    this.broadcastCount();
  }

  private broadcastCount(): void {
    const count = this.ctx.getWebSockets().length;
    const payload = JSON.stringify({ type: "peers", count });
    for (const peer of this.ctx.getWebSockets()) {
      if (peer.readyState === WebSocket.OPEN) {
        peer.send(payload);
      }
    }
  }
}
