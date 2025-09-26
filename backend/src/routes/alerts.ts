import { Hono } from 'hono';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const AlertInSchema = z.object({
  cameraId: z.string(),
  message: z.string(),
  snapshotUrl: z.string().url().optional()
});

export function alertRoutes(prisma: PrismaClient, broadcast: (a: any) => void) {
  const app = new Hono();

  app.get('/', async (c) => {
    const cameraId = c.req.query('cameraId') || undefined;
    const page = Number(c.req.query('page') || 1);
    const pageSize = Number(c.req.query('pageSize') || 20);
    const where = cameraId ? { cameraId } : {};
    const [items, total] = await Promise.all([
      prisma.alert.findMany({ where, skip: (page-1)*pageSize, take: pageSize, orderBy: { createdAt: 'desc' } }),
      prisma.alert.count({ where })
    ]);
    return c.json({ items, total, page, pageSize });
  });

  // Worker posts alerts here
  app.post('/', async (c) => {
    const body = await c.req.json();
    const parsed = AlertInSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid body' }, 400);
    const created = await prisma.alert.create({ data: parsed.data });
    broadcast({
      id: created.id,
      cameraId: created.cameraId,
      message: created.message,
      snapshotUrl: created.snapshotUrl,
      createdAt: created.createdAt.toISOString()
    });
    return c.json(created);
  });

  return app;
}

// Public ingest endpoint for worker (no auth)
export function ingestAlertRoutes(prisma: PrismaClient, broadcast: (a: any) => void) {
  const app = new Hono();
  app.post('/', async (c) => {
    const body = await c.req.json();
    const parsed = AlertInSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid body' }, 400);
    const created = await prisma.alert.create({ data: parsed.data });
    broadcast({
      id: created.id,
      cameraId: created.cameraId,
      message: created.message,
      snapshotUrl: created.snapshotUrl,
      createdAt: created.createdAt.toISOString()
    });
    return c.json({ ok: true });
  });
  return app;
}


