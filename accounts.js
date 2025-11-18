const fs = require('fs');
const path = require('path');

const SAVE_FILE = path.join(__dirname, 'accounts.json');

let accounts = {
  users: {
    // "username": { pass: "hash", chars: [ { ... }, ... ], lastCharacter: 0 }
  }
};

function loadAccounts() {
  if (fs.existsSync(SAVE_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8'));
      accounts = data;
      console.log('Cuentas cargadas');
    } catch (e) {
      console.error('Error cargando accounts.json:', e);
    }
  } else {
    console.log('No hay accounts.json, empezando vacio');
  }
}

function saveAccounts() {
  try {
    fs.writeFileSync(SAVE_FILE, JSON.stringify(accounts, null, 2));
  } catch (e) {
    console.error('Error guardando accounts.json:', e);
  }
}

function getUser(username) {
  return accounts.users[username] || null;
}

function createUser(username, passHash) {
  if (accounts.users[username]) return false;
  accounts.users[username] = { pass: passHash, chars: [], lastCharacter: null };
  saveAccounts();
  return true;
}

function saveUser(username, userObj) {
  accounts.users[username] = userObj;
  saveAccounts();
}

module.exports = {
  loadAccounts,
  saveAccounts,
  getUser,
  createUser,
  saveUser,
  accounts
};
