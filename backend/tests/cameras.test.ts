import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL || 'postgresql://app:app@localhost:5432/skylark_test' } }
});

describe('Camera API', () => {
  let token: string;
  let userId: string;

  beforeAll(async () => {
    await prisma.alert.deleteMany();
    await prisma.camera.deleteMany();
    await prisma.user.deleteMany();
    
    const user = await prisma.user.create({
      data: { email: 'test@example.com', password: 'password123' }
    });
    userId = user.id;

    const loginRes = await fetch('http://localhost:8787/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password123' })
    });
    const loginData = await loginRes.json();
    token = loginData.token;
  });

  afterAll(async () => {
    await prisma.alert.deleteMany();
    await prisma.camera.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('should create a camera', async () => {
    const response = await fetch('http://localhost:8787/api/cameras', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ 
        name: 'Test Camera', 
        rtspUrl: 'rtsp://test.com/stream',
        location: 'Test Location'
      })
    });
    
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.name).toBe('Test Camera');
    expect(data.rtspUrl).toBe('rtsp://test.com/stream');
  });

  it('should list cameras', async () => {
    const response = await fetch('http://localhost:8787/api/cameras', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.items).toBeDefined();
    expect(data.items.length).toBeGreaterThan(0);
  });

  it('should require authentication', async () => {
    const response = await fetch('http://localhost:8787/api/cameras');
    expect(response.status).toBe(401);
  });
});
