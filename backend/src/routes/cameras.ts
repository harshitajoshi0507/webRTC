import { Hono } from 'hono';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

async function notifyWorker(path: string, payload: unknown) {
  const base = process.env.WORKER_BASE_URL || 'http://worker:8080';
  try {
    await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error('Failed to notify worker', err);
  }
}

const CameraSchema = z.object({
  name: z.string().min(1),
  rtspUrl: z.string().min(3),
  location: z.string().optional(),
  enabled: z.boolean().optional()
});

export function cameraRoutes(prisma: PrismaClient) {
  const app = new Hono();

  app.get('/', async (c) => {
    const page = Number(c.req.query('page') || 1);
    const pageSize = Number(c.req.query('pageSize') || 20);
    const [items, total] = await Promise.all([
      prisma.camera.findMany({ skip: (page-1)*pageSize, take: pageSize, orderBy: { createdAt: 'desc' } }),
      prisma.camera.count()
    ]);
    return c.json({ items, total, page, pageSize });
  });

  app.post('/', async (c) => {
    const body = await c.req.json();
    const parsed = CameraSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid body' }, 400);
    const camera = await prisma.camera.create({ data: { ...parsed.data, enabled: parsed.data.enabled ?? true } });
    return c.json(camera);
  });

  app.put('/:id', async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = CameraSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid body' }, 400);
    const camera = await prisma.camera.update({ where: { id }, data: parsed.data });
    return c.json(camera);
  });

  app.delete('/:id', async (c) => {
    const id = c.req.param('id');
    await prisma.camera.delete({ where: { id } });
    return c.json({ ok: true });
  });

  app.post('/:id/start', async (c) => {
    const id = c.req.param('id');
    // Notify worker to start processing this camera
    notifyWorker('/start', { cameraId: id });
    return c.json({ ok: true, id, action: 'start' });
  });

  app.post('/:id/stop', async (c) => {
    const id = c.req.param('id');
    notifyWorker('/stop', { cameraId: id });
    return c.json({ ok: true, id, action: 'stop' });
  });

  return app;
}

// Public read-only endpoints for worker ingestion without JWT
export function publicCameraRoutes(prisma: PrismaClient) {
  const app = new Hono();
  app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const cam = await prisma.camera.findUnique({ where: { id } });
    if (!cam) return c.json({ error: 'Not found' }, 404);
    return c.json({ id: cam.id, name: cam.name, rtspUrl: cam.rtspUrl, location: cam.location, enabled: cam.enabled });
  });
  return app;
}


