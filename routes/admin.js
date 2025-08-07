// backend/routes/admin.js
const router = require('express').Router();
const auth = require('../middleware/auth');
const { getAdminStats } = require('../services/admin');

/**
 * GET /api/v1/admin
 * Returns global stats for the entire system.
 */
router.get('/', auth, async (req, res) => {
  try {
    const stats = await getAdminStats();
    console.log(stats);
    return res.json({
      success: true,
      data: stats,
      message: 'Admin stats retrieved successfully'
    });
  } catch (err) {
    console.error('Admin error:', err);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to load admin data'
    });
  }
});

module.exports = router;
