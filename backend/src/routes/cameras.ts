import { Hono } from 'hono';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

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
    // In a full implementation, publish message to worker via HTTP or MQ
    return c.json({ ok: true, id, action: 'start' });
  });

  app.post('/:id/stop', async (c) => {
    const id = c.req.param('id');
    return c.json({ ok: true, id, action: 'stop' });
  });

  return app;
}


