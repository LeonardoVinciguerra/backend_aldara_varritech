// backend/routes/progress.js
const router = require('express').Router();
const auth = require('../middleware/auth');
const { getProgress } = require('../services/subgraph');

/**
 * GET /api/v1/progress
 * Response: { success, data: ProgressStats, message }
 */
router.get('/', auth, async (req, res) => {
  try {
    const stats = await getProgress(req.user.walletAddress);
    return res.json({ success: true, data: stats, message: 'Progress data retrieved successfully' });
  } catch (err) {
    console.error('Error fetching progress:', err);
    return res.status(500).json({ success: false, data: null, message: 'Failed to fetch progress' });
  }
});

module.exports = router;
