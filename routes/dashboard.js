// backend/routes/dashboard.js
const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const { getDashboardData } = require('../services/dashboard');

/**
 * GET /api/v1/dashboard
 * Response: { success, data: DashboardData, message }
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const payload = await getDashboardData(req.user.walletAddress);
    return res.json({ success: true, data: payload, message: 'Dashboard data retrieved successfully' });
  } catch (err) {
    console.error('Dashboard error:', err);
    return res.status(500).json({ success: false, data: null, message: 'Failed to load dashboard data' });
  }
});

module.exports = router;
