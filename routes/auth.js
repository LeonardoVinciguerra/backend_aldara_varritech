require('dotenv').config();
const router         = require('express').Router();
const { verifyMessage } = require('ethers');
const jwt            = require('jsonwebtoken');
const { celebrate }  = require('celebrate');
const validators     = require('../validators/auth');
const User           = require('../models/User');
const { getSubgraphUser } = require('../services/subgraphAuth');
const authMiddleware = require('../middleware/auth');

/**
 * POST /api/v1/auth/login
 */
router.post(
  '/login',
  celebrate(validators.login),
  async (req, res) => {
    const { walletAddress, message, signature } = req.body;
    // 1) Check required fields (validated by Celebrate)

    // 2) Validate message format + freshness (±5 min)
    const prefix = 'Sign this message to authenticate with Aldara: ';
    if (!message.startsWith(prefix)) {
      return res.status(400).json({ success: false, data: null, message: 'Invalid message format' });
    }
    const ts  = parseInt(message.slice(prefix.length), 10);
    const now = Math.floor(Date.now() / 1000);
    if (isNaN(ts) || Math.abs(now - ts) > 300) {
      return res.status(400).json({ success: false, data: null, message: 'Message timestamp is invalid or expired' });
    }

    // 3) Recover & verify the signer
    let recovered;
    try {
      recovered = verifyMessage(message, signature);
    } catch {
      return res.status(400).json({ success: false, data: null, message: 'Invalid signature format' });
    }
    if (recovered.toLowerCase() !== walletAddress.toLowerCase()) {
      return res.status(401).json({ success: false, data: null, message: 'Signature does not match wallet address' });
    }

    // 4) Pull on-chain data from Subgraph
    let subgraphUser = null;
    try {
      subgraphUser = await getSubgraphUser(walletAddress);
    } catch (err) {
      console.error('Subgraph fetch error:', err);
      // proceed with null—defaults will apply
    }

    // 5) Determine on-chain status
    let onChainStatus = 'Standard';
    if (subgraphUser?.subscriptions?.length) {
      const pkgs = subgraphUser.subscriptions.map(s => s.package_);
      if (pkgs.includes('PREMIUM')) {
        onChainStatus = 'Gold';
      } else if (pkgs.includes('BASIC')) {
        onChainStatus = 'Silver';
      }
    }

    // 6) Extract on-chain username (may be null)
    const onChainUsername = subgraphUser?.subscriptions?.[0]?.username ?? null;

    // 7) Upsert user in MongoDB (overwrite all on-chain fields)
    const update = {
      earnings:              subgraphUser?.earnings               ?? 0,
      earningsMB:            subgraphUser?.earningsMB             ?? 0,
      totalReferrals:        subgraphUser?.totalReferrals         ?? 0,
      hasMatchingBonus:      subgraphUser?.hasMatchingBonus       ?? false,
      totalSubtreeReferrals: subgraphUser?.totalSubtreeReferrals  ?? 0,
      status:                onChainStatus,
      username:              onChainUsername
    };

    let user = await User.findOneAndUpdate(
      { walletAddress: walletAddress.toLowerCase() },
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    // 8) Ensure referralCode exists & fallback username
    if (!user.referralCode) {
      user.referralCode = Math.random().toString(36).substr(2, 6).toUpperCase();
    }
    if (!user.username) {
      user.username = walletAddress.slice(2, 8);
    }
    await user.save();

    // 9) Issue JWT
    const token = jwt.sign(
      { walletAddress: user.walletAddress },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    // 10) Shape and send response
    const responseUser = {
      id:            user._id.toString(),
      username:      user.username,
      walletAddress: user.walletAddress,
      status:        user.status,
      referralCode:  user.referralCode
    };

    return res.json({
      success: true,
      data:    { user: responseUser, token },
      message: 'Login successful'
    });
  }
);

/**
 * POST /api/v1/auth/verify
 */
router.post('/verify', authMiddleware, async (req, res) => {
  try {
    const user = await User.findOne({ walletAddress: req.user.walletAddress });
    if (!user) {
      return res.status(404).json({ success: false, data: null, message: 'User not found' });
    }

    const responseUser = {
      id:            user._id.toString(),
      username:      user.username,
      walletAddress: user.walletAddress,
      status:        user.status,
      referralCode:  user.referralCode
    };

    return res.json({ success: true, data: { user: responseUser }, message: 'Token verified successfully' });
  } catch (err) {
    console.error('Auth verify error:', err);
    return res.status(500).json({ success: false, data: null, message: 'Failed to verify token' });
  }
});

module.exports = router;
