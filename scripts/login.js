// backend/scripts/login.js

require('dotenv').config();
const http = require('http');    // <- use http, not https

async function login() {
  const payload = {
    walletAddress: '0x5877892a1572929c90Da2F6ee29Ff208c41fb5a9',
    message:       'login 12345',
    signature:     '0xa34be707969ca4c414d35ae4ae7fd9d3707f4893e0c1e7022b1109e0639d71ad0957507991ee320fd2e4d7efffd48023e2a761f4128cf713860795a77b3ccddd1c'
  };
  const data = JSON.stringify(payload);

  const options = {
    hostname: 'localhost',
    port:     process.env.PORT || 4000,
    path:     '/api/v1/auth/login',
    method:   'POST',
    headers: {
      'Content-Type':   'application/json',
      'Content-Length': Buffer.byteLength(data),
    },
  };

  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Response:', body);
        resolve();
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

login().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
