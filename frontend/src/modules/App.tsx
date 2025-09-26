import React, { useEffect, useMemo, useState } from 'react';
import { AppBar, Toolbar, Typography, Container, Grid, Paper, Button, TextField, Box, List, ListItem, ListItemText, Dialog, DialogTitle, DialogContent, DialogActions, IconButton } from '@mui/material';
import { Edit, Delete } from '@mui/icons-material';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787';
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8790/ws';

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
  const [openAdd, setOpenAdd] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [editingCamera, setEditingCamera] = useState<Camera | null>(null);
  const [newName, setNewName] = useState('');
  const [newRtsp, setNewRtsp] = useState('');
  const [newLoc, setNewLoc] = useState('');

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

  const addCamera = async () => {
    if (!newName || !newRtsp) return;
    await fetch(`${API_BASE}/api/cameras`, { method: 'POST', headers, body: JSON.stringify({ name: newName, rtspUrl: newRtsp, location: newLoc }) });
    setOpenAdd(false);
    setNewName(''); setNewRtsp(''); setNewLoc('');
    const r = await fetch(`${API_BASE}/api/cameras`, { headers }).then(r => r.json());
    setCameras(r.items || []);
  };

  const editCamera = async () => {
    if (!editingCamera || !newName || !newRtsp) return;
    await fetch(`${API_BASE}/api/cameras/${editingCamera.id}`, { method: 'PUT', headers, body: JSON.stringify({ name: newName, rtspUrl: newRtsp, location: newLoc }) });
    setOpenEdit(false);
    setEditingCamera(null);
    setNewName(''); setNewRtsp(''); setNewLoc('');
    const r = await fetch(`${API_BASE}/api/cameras`, { headers }).then(r => r.json());
    setCameras(r.items || []);
  };

  const deleteCamera = async (id: string) => {
    if (!confirm('Delete this camera?')) return;
    await fetch(`${API_BASE}/api/cameras/${id}`, { method: 'DELETE', headers });
    const r = await fetch(`${API_BASE}/api/cameras`, { headers }).then(r => r.json());
    setCameras(r.items || []);
  };

  const startEdit = (camera: Camera) => {
    setEditingCamera(camera);
    setNewName(camera.name);
    setNewRtsp(camera.rtspUrl);
    setNewLoc(camera.location || '');
    setOpenEdit(true);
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
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" onClick={() => setOpenAdd(true)}>Add Camera</Button>
        </Box>
        <Grid container spacing={2}>
          {cameras.map((c) => (
            <Grid key={c.id} item xs={12} sm={6} md={4} lg={3}>
              <Paper sx={{ p: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="subtitle1">{c.name}</Typography>
                  <Box>
                    <IconButton size="small" onClick={() => startEdit(c)}><Edit /></IconButton>
                    <IconButton size="small" onClick={() => deleteCamera(c.id)}><Delete /></IconButton>
                  </Box>
                </Box>
                <Box sx={{ background: '#000', height: 180, mb: 1, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <video 
                    width="100%" 
                    height="100%" 
                    controls 
                    style={{ backgroundColor: '#000' }}
                    poster="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjE4MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjMzMzIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iI2ZmZiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPldlYlJUQyBQbGF5ZXI8L3RleHQ+PC9zdmc+"
                  >
                    <source src={`rtsp://${c.rtspUrl}`} type="application/x-rtsp" />
                    Your browser does not support the video tag.
                  </video>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <Button size="small" variant="contained" onClick={async () => {
                    await fetch(`${API_BASE}/api/cameras/${c.id}/start`, { method: 'POST', headers });
                  }}>Start</Button>
                  <Button size="small" variant="outlined" onClick={async () => {
                    await fetch(`${API_BASE}/api/cameras/${c.id}/stop`, { method: 'POST', headers });
                  }}>Stop</Button>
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

      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add Camera</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField label="Name" value={newName} onChange={e => setNewName(e.target.value)} />
            <TextField label="RTSP URL" value={newRtsp} onChange={e => setNewRtsp(e.target.value)} />
            <TextField label="Location" value={newLoc} onChange={e => setNewLoc(e.target.value)} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
          <Button variant="contained" onClick={addCamera}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={openEdit} onClose={() => setOpenEdit(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit Camera</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField label="Name" value={newName} onChange={e => setNewName(e.target.value)} />
            <TextField label="RTSP URL" value={newRtsp} onChange={e => setNewRtsp(e.target.value)} />
            <TextField label="Location" value={newLoc} onChange={e => setNewLoc(e.target.value)} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEdit(false)}>Cancel</Button>
          <Button variant="contained" onClick={editCamera}>Save</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};


