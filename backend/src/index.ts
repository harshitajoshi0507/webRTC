import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { jwt } from 'hono/jwt';
import { PrismaClient } from '@prisma/client';
import { createWebSocketServer, broadcastAlert } from './ws';
import { authRoutes } from './routes/auth';
import { cameraRoutes } from './routes/cameras';
import { alertRoutes } from './routes/alerts';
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

app.get('/', (c) => c.json({ ok: true }));

const port = Number(process.env.PORT || 8787);

const server = serve({ fetch: app.fetch, port });
// @ts-ignore Access underlying Node server for ws binding when available
const nodeServer = (server as any)?.server as ReturnType<typeof createServer> | undefined;
if (nodeServer) {
  createWebSocketServer(nodeServer);
}
console.log(`API listening on http://0.0.0.0:${port}`);


