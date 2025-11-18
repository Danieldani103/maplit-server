// server.js (entry) - uses gameLogic and accounts
const http = require('http');
const WebSocket = require('ws');
const { loadAccounts } = require('./accounts');
const { createWorld, handleMessage, getWorldSnapshot } = require('./gameLogic');

const PORT = process.env.PORT || 3000;

loadAccounts();

const world = createWorld();

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end('Maplit server online');
});

const wss = new WebSocket.Server({ server });

wss.on('connection', ws => {
  console.log('Nueva conexión');

  ws.on('message', async msg => {
    let data;
    try { data = JSON.parse(msg); } catch { return; }
    handleMessage(world, ws, data);

    // If gameLogic attached a temporary chat in ws._lastChat, broadcast it
    if (ws._lastChat) {
      const payload = JSON.stringify(ws._lastChat);
      wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(payload); });
      delete ws._lastChat;
    }
  });

  ws.on('close', () => {
    console.log('Conexión cerrada');
    if (ws.playerId != null) {
      // TODO: guardar personaje final si hace falta (saveUser from accounts)
      delete world.players[ws.playerId];
    }
  });
});

// Broadcast cada 100 ms
setInterval(() => {
  const snapshot = getWorldSnapshot(world);
  const payload = JSON.stringify({ type: 'worldState', state: snapshot });
  wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(payload); });
}, 100);

server.listen(PORT, () => {
  console.log('Servidor escuchando en puerto', PORT);
});
