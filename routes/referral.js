// backend/routes/referral.js
const router = require('express').Router();
const auth = require('../middleware/auth');
const { getReferralLink, giftSubscription } = require('../services/contract');

/**
 * GET /api/v1/referral/link
 * Response: { success, data: { referralCode, referralLink }, message }
 */
router.get('/link', auth, async (req, res) => {
  try {
    const { referralCode, referralLink } = await getReferralLink(req.user.walletAddress);
    return res.json({ success: true, data: { referralCode, referralLink }, message: 'Referral link retrieved successfully' });
  } catch (err) {
    console.error('Error in /referral/link:', err);
    return res.status(500).json({ success: false, data: null, message: 'Failed to get referral link' });
  }
});

/**
 * POST /api/v1/referral/gift
 * Body: { recipientAddress, giftType }
 * Response: { success, data: { transactionHash, giftType, recipientAddress }, message }
 */
router.post('/gift', auth, async (req, res) => {
  const { recipientAddress, giftType } = req.body;
  if (!recipientAddress || !giftType) {
    return res.status(400).json({ success: false, data: null, message: 'Missing recipientAddress or giftType' });
  }

  try {
    const { transactionHash } = await giftSubscription(recipientAddress, giftType, req.user.walletAddress);
    return res.json({
      success: true,
      data: { transactionHash, giftType, recipientAddress },
      message: 'Gift sent successfully'
    });
  } catch (err) {
    console.error('Error in /referral/gift:', err);
    return res.status(500).json({ success: false, data: null, message: 'Gift transaction failed' });
  }
});

module.exports = router;
