const WebSocket = require('ws');

const url = process.argv[2] || 'ws://localhost:3000';
const ws = new WebSocket(url);

ws.on('open', ()=>{
  console.log('OPEN');
  ws.send(JSON.stringify({ type: 'signup', username: 'testbot', password: 'secret' }));
  setTimeout(()=> ws.send(JSON.stringify({ type: 'login', username: 'testbot', password: 'secret' })), 300);
  setTimeout(()=> ws.send(JSON.stringify({ type: 'createChar', slot: 0, name: 'BotOne', appearance: { hair:'#111111', outfit:'#222222', skin:'#f1d2b6', eye:'#000000', style:'Clásico', gender:'male' } })), 700);
});

ws.on('message', (m)=>{
  console.log('RECV:', m.toString());
});

ws.on('close', ()=> console.log('CLOSED'));
ws.on('error', e=> console.error('ERR', e && e.message));
