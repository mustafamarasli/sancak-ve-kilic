import { RECONNECT_MS, type ClientMessage, type ServerMessage } from './protocol';

export interface ConnectionEvents {
  message(message: ServerMessage): void;
  /** Bağlantı koptu (yeniden deneniyor) ya da geri geldi. */
  status(online: boolean): void;
  /** Yeniden bağlanılamadı ya da sunucu bağlantıyı reddetti. */
  closed(reason: string): void;
}

/** Oda WebSocket'i: ilk mesajda kimlik, kopunca 30 sn boyunca yeniden bağlanır. */
export class RoomConnection {
  private socket?: WebSocket;
  private closedByUs = false;
  private lostAt = 0;
  private retry = 0;

  constructor(private readonly url: string, private readonly kimlik: string, private readonly events: ConnectionEvents) {
    this.open();
  }

  private open(): void {
    const socket = this.socket = new WebSocket(this.url);
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ t: 'hello', kimlik: this.kimlik } satisfies ClientMessage));
      if (this.lostAt) this.events.status(true);
      this.lostAt = 0;
    });
    socket.addEventListener('message', event => {
      try {
        this.events.message(JSON.parse(String(event.data)) as ServerMessage);
      } catch { /* bozuk mesaj */ }
    });
    socket.addEventListener('close', event => {
      if (this.closedByUs || socket !== this.socket) return;
      // 4000+: sunucu reddi (kimlik, dolu oda); yeniden deneme anlamsız.
      if (event.code >= 4000) return this.events.closed(event.reason || 'reddedildi');
      if (!this.lostAt) {
        this.lostAt = Date.now();
        this.events.status(false);
      }
      if (Date.now() - this.lostAt > RECONNECT_MS) return this.events.closed('bağlantı yok');
      this.retry = window.setTimeout(() => this.open(), 1500);
    });
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  close(): void {
    this.closedByUs = true;
    window.clearTimeout(this.retry);
    this.socket?.close();
  }
}
