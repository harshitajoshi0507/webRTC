import { Hono } from 'hono';
import { PrismaClient } from '@prisma/client';
import jwtLib from 'jsonwebtoken';
import { z } from 'zod';

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

export function authRoutes(prisma: PrismaClient) {
  const app = new Hono();

  app.post('/login', async (c) => {
    const body = await c.req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: 'Invalid body' }, 400);

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (!user || user.password !== parsed.data.password) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }
    const token = jwtLib.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET || 'devsecret', { expiresIn: '12h' });
    return c.json({ token });
  });

  return app;
}


