// server.js
const http = require('http');
const WebSocket = require('ws');

const PORT = process.env.PORT || 3000;

// Estado simple del mundo
const world = {
  players: {},  // { id: { id, x, y, name } }
  nextId: 1
};

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end('Maplit server is running');
});

const wss = new WebSocket.Server({ server });

wss.on('connection', ws => {
  const id = world.nextId++;
  // Jugador nuevo con posición inicial
  world.players[id] = {
    id,
    x: 100,
    y: 100,
    name: 'Player' + id
  };
  ws.playerId = id;
  
  console.log('Jugador conectado:', id);

  // Enviar estado inicial solo a ese jugador
  ws.send(JSON.stringify({
    type: 'init',
    id,
    players: world.players
  }));

  ws.on('message', msg => {
    let data;
    try { data = JSON.parse(msg); } catch { return; }

    const p = world.players[ws.playerId];
    if (!p) return;

    if (data.type === 'move') {
      // Movimiento muy simple (sin colisión)
      const speed = 3;
      p.x += (data.dx || 0) * speed;
      p.y += (data.dy || 0) * speed;
    }
    if (data.type === 'setName' && typeof data.name === 'string') {
      p.name = data.name.slice(0, 16);
    }
  });

  ws.on('close', () => {
    console.log('Jugador desconectado:', ws.playerId);
    delete world.players[ws.playerId];
  });
});

// Enviar snapshot global a todos cada 100ms
setInterval(() => {
  const snapshot = {
    type: 'state',
    players: world.players
  };
  const payload = JSON.stringify(snapshot);
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}, 100);

server.listen(PORT, () => {
  console.log('Servidor escuchando en puerto', PORT);
});
