#!/usr/bin/env node
require('dotenv').config();
const { Wallet } = require('ethers');

async function main() {
  const msg = process.argv[2];
  if (!msg) {
    console.error("Usage: node sign.js \"<message>\"");
    process.exit(1);
  }

  try {
    const wallet = new Wallet(process.env.PRIVATE_KEY);
    const signature = await wallet.signMessage(msg);
    console.log(signature);
  } catch (err) {
    console.error("Error signing message:", err);
    process.exit(1);
  }
}

main();
