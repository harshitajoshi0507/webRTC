import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { jwt } from 'hono/jwt';
import { PrismaClient } from '@prisma/client';
import { createWebSocketServer, createWebSocketStandalone, broadcastAlert } from './ws.js';
import { authRoutes } from './routes/auth.js';
import { cameraRoutes, publicCameraRoutes } from './routes/cameras.js';
import { alertRoutes, ingestAlertRoutes } from './routes/alerts.js';
import { createServer } from 'http';
import { serve } from '@hono/node-server';

const app = new Hono();
const prisma = new PrismaClient();

app.use('/*', cors());

app.route('/auth', authRoutes(prisma));

// Protected routes
app.use('/api/*', async (c, next) => {
  const secret = process.env.JWT_SECRET || 'devsecret';
  return jwt({ secret })(c, next);
});

app.route('/api/cameras', cameraRoutes(prisma));
app.route('/api/alerts', alertRoutes(prisma, broadcastAlert));
// Public endpoint for worker to push alerts
app.route('/ingest/alerts', ingestAlertRoutes(prisma, broadcastAlert));
// Public endpoint to read camera by id (for worker)
app.route('/ingest/cameras', publicCameraRoutes(prisma));

app.get('/', (c) => c.json({ ok: true }));

const port = Number(process.env.PORT || 8787);

const server = serve({ fetch: app.fetch, port });
// @ts-ignore Access underlying Node server for ws binding when available
const nodeServer = (server as any)?.server as ReturnType<typeof createServer> | undefined;
if (nodeServer) {
  createWebSocketServer(nodeServer);
}
// Also start a standalone WS on 8790 for environments where path-based ws is not proxied
const wsPort = Number(process.env.WS_PORT || 8790);
createWebSocketStandalone(wsPort);
console.log(`API listening on http://0.0.0.0:${port}`);


