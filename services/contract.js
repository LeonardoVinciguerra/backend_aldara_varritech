// backend/services/contract.js
require('dotenv').config();
const { JsonRpcProvider, Wallet, Contract } = require('ethers');
const Artifact = require('../../artifacts/contracts/SubscriptionNFT.sol/SubscriptionNFT.json');

const provider = new JsonRpcProvider(process.env.BSC_MAINNET_RPC);
const wallet   = new Wallet(process.env.PRIVATE_KEY, provider);
const SUB_ADDR = process.env.SUBSCRIPTION_NFT_ADDRESS;
const subNFT   = new Contract(SUB_ADDR, Artifact.abi, wallet);

// Updated to use aldara.app base URL
async function getReferralLink(walletAddress) {
  const User = require('../models/User');
  const user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
  if (!user) throw new Error('User not found');
  return {
    referralCode: user.referralCode,
    referralLink: `https://aldara.app/refer/${user.referralCode}`
  };
}

// Map giftType strings to your Package enum values
const packageMap = {
  Standard: 0,
  Explorer: 1,
  Adventurer: 2,
  // …add all your enum mappings here
};

/**
 * Mints and gifts a Subscription NFT.
 * @returns { transactionHash }
 */
async function giftSubscription(recipientAddress, giftType, referrerAddress) {
  const pkg = packageMap[giftType];
  if (pkg === undefined) throw new Error('Invalid giftType');
  const fee = await subNFT.mintPrice(pkg);
  // mint NFT (contract logic mints to msg.sender, so if you need to transfer afterwards, do so)
  const tx = await subNFT.mint(pkg, referrerAddress, { value: fee });
  const receipt = await tx.wait();
  return { transactionHash: receipt.transactionHash };
}

module.exports = { getReferralLink, giftSubscription };
