// util.js
const crypto = require('crypto');

async function hashPasswordServer(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

module.exports = { hashPasswordServer };
