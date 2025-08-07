// sign.js
// backend/scripts/tests/sign.js
const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../../.env')
});

const { Wallet } = require('ethers');

(async () => {
  // Replace with the same private key you’ve configured in your .env (or any test key)
  const PRIVATE_KEY = process.env.PRIVATE_KEY;  
  if (!PRIVATE_KEY) {
    console.error('Set PRIVATE_KEY in env before running');
    process.exit(1);
  }

  const wallet = new Wallet(PRIVATE_KEY);
  const ts = Math.floor(Date.now() / 1000);
  const message = `Sign this message to authenticate with Aldara: ${ts}`;
  const signature = await wallet.signMessage(message);

  console.log(JSON.stringify({
    walletAddress: wallet.address,
    message,
    signature
  }, null, 2));
})();
