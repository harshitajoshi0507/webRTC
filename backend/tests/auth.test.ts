import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL || 'postgresql://app:app@localhost:5432/skylark_test' } }
});

describe('Auth API', () => {
  beforeAll(async () => {
    await prisma.user.deleteMany();
    await prisma.user.create({
      data: { email: 'test@example.com', password: 'password123' }
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('should login with valid credentials', async () => {
    const response = await fetch('http://localhost:8787/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password123' })
    });
    
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.token).toBeDefined();
  });

  it('should reject invalid credentials', async () => {
    const response = await fetch('http://localhost:8787/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'wrong' })
    });
    
    expect(response.status).toBe(401);
  });
});
