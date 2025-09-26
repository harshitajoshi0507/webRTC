import { WebSocketServer } from 'ws';
import type { Server } from 'http';

type AlertPayload = {
  id: string;
  cameraId: string;
  message: string;
  createdAt: string;
  snapshotUrl?: string | null;
};

let wss: WebSocketServer | null = null;

export function createWebSocketServer(server: Server) {
  wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'welcome' }));
  });
  return wss;
}

export function broadcastAlert(alert: AlertPayload) {
  if (!wss) return;
  const message = JSON.stringify({ type: 'alert', payload: alert });
  for (const client of wss.clients) {
    if ((client as any).readyState === 1) {
      try { (client as any).send(message); } catch {}
    }
  }
}

export function createWebSocketStandalone(port: number) {
  wss = new WebSocketServer({ port, path: '/ws' });
  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'welcome' }));
  });
  console.log(`WebSocket listening on ws://0.0.0.0:${port}/ws`);
  return wss;
}


