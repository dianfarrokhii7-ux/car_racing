const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const DIST_DIR = path.join(__dirname, 'dist');
const WEB_DIR = fs.existsSync(DIST_DIR) ? DIST_DIR : path.join(__dirname, 'public');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, pingInterval: 25000, pingTimeout: 20000 });
const PORT = process.env.PORT || 3000;

app.use(express.static(WEB_DIR));
app.get('/health', (_req, res) => res.json({ ok: true, game: 'APEX RACING' }));
app.get('*', (_req, res) => res.sendFile(path.join(WEB_DIR, 'index.html')));

const rooms = new Map();
const cleanName = (value, fallback = 'Racer') => String(value || fallback).trim().replace(/[<>]/g, '').slice(0, 18) || fallback;
const roomCode = () => crypto.randomBytes(3).toString('hex').toUpperCase();

function publicRoom(room) {
  return {
    id: room.id,
    hostId: room.hostId,
    map: room.map,
    bots: room.bots,
    difficulty: room.difficulty,
    status: room.status,
    players: [...room.players.values()].map(p => ({ id: p.id, username: p.username, carId: p.carId, color: p.color, ready: !!p.ready }))
  };
}
function sendRoom(room) { io.to(room.id).emit('room:update', publicRoom(room)); }
function removePlayer(socket) {
  const id = socket.data.roomId;
  if (!id || !rooms.has(id)) return;
  const room = rooms.get(id);
  room.players.delete(socket.id);
  socket.leave(id);
  socket.data.roomId = null;
  if (!room.players.size) rooms.delete(id);
  else {
    if (room.hostId === socket.id) room.hostId = room.players.keys().next().value;
    sendRoom(room);
  }
}

io.on('connection', socket => {
  socket.on('room:create', (payload = {}, callback = () => {}) => {
    removePlayer(socket);
    let id = roomCode();
    while (rooms.has(id)) id = roomCode();
    const player = {
      id: socket.id,
      username: cleanName(payload.username),
      carId: Math.max(0, Math.min(4, Number(payload.carId) || 0)),
      color: String(payload.color || '#e7b64c').slice(0, 20),
      ready: true
    };
    const room = { id, hostId: socket.id, map: Math.max(0, Math.min(4, Number(payload.map) || 0)), bots: Math.max(0, Math.min(8, Number(payload.bots) || 0)), difficulty: ['easy','normal','hard','legend'][['easy','normal','hard','legend'].indexOf(payload.difficulty)] || 'normal', status: 'lobby', players: new Map([[socket.id, player]]) };
    rooms.set(id, room);
    socket.join(id); socket.data.roomId = id;
    callback({ ok: true, room: publicRoom(room) });
    sendRoom(room);
  });

  socket.on('room:join', (payload = {}, callback = () => {}) => {
    removePlayer(socket);
    const id = String(payload.roomId || '').toUpperCase().trim();
    const room = rooms.get(id);
    if (!room) return callback({ ok: false, error: 'اتاقی با این کد پیدا نشد.' });
    if (room.status !== 'lobby') return callback({ ok: false, error: 'این مسابقه شروع شده است.' });
    if (room.players.size >= 8) return callback({ ok: false, error: 'ظرفیت اتاق تکمیل است.' });
    room.players.set(socket.id, { id: socket.id, username: cleanName(payload.username), carId: Math.max(0, Math.min(4, Number(payload.carId) || 0)), color: String(payload.color || '#e7b64c').slice(0, 20), ready: true });
    socket.join(id); socket.data.roomId = id;
    callback({ ok: true, room: publicRoom(room) });
    sendRoom(room);
  });

  socket.on('room:settings', (payload = {}) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.hostId !== socket.id || room.status !== 'lobby') return;
    if (payload.map !== undefined) room.map = Math.max(0, Math.min(4, Number(payload.map) || 0));
    if (payload.bots !== undefined) room.bots = Math.max(0, Math.min(8, Number(payload.bots) || 0));
    if (payload.difficulty) room.difficulty = ['easy','normal','hard','legend'].includes(payload.difficulty) ? payload.difficulty : 'normal';
    sendRoom(room);
  });

  socket.on('room:car', (payload = {}) => {
    const room = rooms.get(socket.data.roomId); if (!room || room.status !== 'lobby') return;
    const player = room.players.get(socket.id); if (!player) return;
    player.carId = Math.max(0, Math.min(4, Number(payload.carId) || 0));
    player.color = String(payload.color || player.color).slice(0, 20);
    sendRoom(room);
  });

  socket.on('race:start', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room || room.hostId !== socket.id || room.status !== 'lobby') return;
    room.status = 'racing';
    io.to(room.id).emit('race:started', { room: publicRoom(room), startedAt: Date.now() });
  });

  socket.on('race:state', state => {
    const roomId = socket.data.roomId;
    if (!roomId || !rooms.has(roomId) || rooms.get(roomId).status !== 'racing') return;
    if (!state || !Number.isFinite(state.x) || !Number.isFinite(state.z) || !Number.isFinite(state.rotation)) return;
    socket.to(roomId).volatile.emit('race:state', { id: socket.id, x: state.x, z: state.z, rotation: state.rotation, speed: Number(state.speed) || 0 });
  });

  socket.on('race:finish', payload => {
    const room = rooms.get(socket.data.roomId); if (!room) return;
    io.to(room.id).emit('race:finish', { id: socket.id, username: cleanName(payload && payload.username), time: Math.max(0, Number(payload && payload.time) || 0) });
  });

  socket.on('room:leave', () => removePlayer(socket));
  socket.on('disconnect', () => removePlayer(socket));
});

server.listen(PORT, () => console.log(`APEX RACING running on ${PORT}`));
