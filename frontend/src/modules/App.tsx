import React, { useEffect, useMemo, useState } from 'react';
import { AppBar, Toolbar, Typography, Container, Grid, Paper, Button, TextField, Box, List, ListItem, ListItemText } from '@mui/material';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787';
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8787/ws';

type Camera = {
  id: string;
  name: string;
  rtspUrl: string;
  location?: string;
  enabled: boolean;
};

type Alert = {
  id: string;
  cameraId: string;
  message: string;
  createdAt: string;
  snapshotUrl?: string | null;
}

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('admin@example.com');
  const [password, setPassword] = useState('password123');
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [alerts, setAlerts] = useState<Record<string, Alert[]>>({});

  const headers = useMemo(() => ({ 'Content-Type': 'application/json', Authorization: token ? `Bearer ${token}` : '' }), [token]);

  useEffect(() => {
    if (!token) return;
    fetch(`${API_BASE}/api/cameras`, { headers }).then(r => r.json()).then(r => setCameras(r.items || []));
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const ws = new WebSocket(WS_URL);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'alert') {
          const a: Alert = msg.payload;
          setAlerts(prev => ({ ...prev, [a.cameraId]: [a, ...(prev[a.cameraId] || [])].slice(0, 10) }));
        }
      } catch {}
    };
    return () => ws.close();
  }, [token]);

  const login = async () => {
    const res = await fetch(`${API_BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const data = await res.json();
    if (data.token) setToken(data.token);
  };

  if (!token) {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6">Login</Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
            <TextField label="Email" value={email} onChange={e => setEmail(e.target.value)} />
            <TextField label="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} />
            <Button variant="contained" onClick={login}>Login</Button>
          </Box>
        </Paper>
      </Container>
    );
  }

  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>Skylark Dashboard</Typography>
          <Button color="inherit" onClick={() => setToken(null)}>Logout</Button>
        </Toolbar>
      </AppBar>
      <Container sx={{ mt: 3 }}>
        <Grid container spacing={2}>
          {cameras.map((c) => (
            <Grid key={c.id} item xs={12} sm={6} md={4} lg={3}>
              <Paper sx={{ p: 1 }}>
                <Typography variant="subtitle1">{c.name}</Typography>
                <Box sx={{ background: '#000', height: 180, mb: 1, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  WebRTC Player Placeholder
                </Box>
                <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <Button size="small" variant="contained" onClick={() => fetch(`${API_BASE}/api/cameras/${c.id}/start`, { method: 'POST', headers })}>Start</Button>
                  <Button size="small" variant="outlined" onClick={() => fetch(`${API_BASE}/api/cameras/${c.id}/stop`, { method: 'POST', headers })}>Stop</Button>
                </Box>
                <Typography variant="caption">Recent alerts</Typography>
                <List dense>
                  {(alerts[c.id] || []).map(a => (
                    <ListItem key={a.id}>
                      <ListItemText primary={a.message} secondary={new Date(a.createdAt).toLocaleTimeString()} />
                    </ListItem>
                  ))}
                </List>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Container>
    </>
  );
};


