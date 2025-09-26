import { Hono } from 'hono';
import { PrismaClient } from '@prisma/client';
import jwtLib from 'jsonwebtoken';
import { z } from 'zod';
import bcrypt from 'bcryptjs';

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
    if (!user) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }
    
    // Check password (support both hashed and plain for migration)
    const isValidPassword = user.password.startsWith('$2') 
      ? await bcrypt.compare(parsed.data.password, user.password)
      : user.password === parsed.data.password;
      
    if (!isValidPassword) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }
    
    const token = jwtLib.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET || 'devsecret', { expiresIn: '12h' });
    return c.json({ token });
  });

  return app;
}


