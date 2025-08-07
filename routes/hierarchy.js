// backend/routes/hierarchy.js
const router = require('express').Router();
const auth = require('../middleware/auth');
const { request, gql } = require('graphql-request');
const moment = require('moment');
const endpoint = process.env.GRAPHQL_ENDPOINT;

/**
 * GET /api/v1/hierarchy/downline/:id
 * Returns this user's downline from the subgraph. :id can be username or address.
 */
router.get('/downline/:id', auth, async (req, res) => {
  try {
    let { id } = req.params;
    //id = id.toLowerCase();
    let userId;

    if (id.startsWith('0x')) {
      // It's an address, use directly
      userId = id;
      console.log(id);
    } else {
      console.log(id);
      // It's a username, resolve to address
      const resolveQuery = gql`
        query($username: String!) {
          subscriptionEntities(where: { username: $username }) {
            owner {
              id
            }
          }
        }
      `;
      const resolveVars = { username: id };
      const resolveData = await request(endpoint, resolveQuery, resolveVars);
      if (!resolveData.subscriptionEntities || resolveData.subscriptionEntities.length === 0) {
        return res.status(404).json({ success: false, data: null, message: 'User not found with this username' });
      }
      userId = resolveData.subscriptionEntities[0].owner.id;
    }

    // Now, query the user's direct referrals with their subscription details
    const query = gql`
      query($id: ID!) {
        user(id: $id) {
          id
          referrals {
            id
            totalReferrals
            subscriptions(first: 1, orderBy: expiry, orderDirection: desc) {
              username
              expiry
              mintedAt
              renewedAt
              upgradedAt
            }
          }
        }
      }
    `;
    const vars = { id: userId };
    const data = await request(endpoint, query, vars);
    if (!data.user) {
      return res.status(404).json({ success: false, data: null, message: 'User not found' });
    }

    const nowUnix = moment().unix();
    const users = (data.user.referrals || []).map(u => {
      const sub = u.subscriptions && u.subscriptions.length > 0 ? u.subscriptions[0] : null;
      let joinDate = sub ? Number(sub.mintedAt) : 0;
      let lastActivity = joinDate;
      if (sub) {
        const renewedTimestamps = sub.renewedAt.map(ts => Number(ts));
        const upgradedTs = sub.upgradedAt ? Number(sub.upgradedAt) : 0;
        lastActivity = Math.max(joinDate, upgradedTs, ...renewedTimestamps);
      }
      const isActive = sub ? Number(sub.expiry) > nowUnix : false;
      const totalDownline = Number(u.totalReferrals) || 0;

      return {
        username: sub && sub.username ? sub.username : u.id.slice(0, 6), // Fallback to truncated address if no username
        id: u.id, // Include full address for further fetches
        isActive,
        totalDownline,
        hasDirectDownline: totalDownline > 0,
        joinDate,
        lastActivity
      };
    });

    return res.json({
      success: true,
      data: {
        username: id.startsWith('0x') ? id.slice(0, 6) : id, // For consistency, return input as 'username'
        users,
        totalCount: users.length
      },
      message: 'Successfully retrieved downline users'
    });
  } catch (err) {
    console.error('Hierarchy error:', err);
    return res.status(500).json({ success: false, data: null, message: 'Failed to load downline' });
  }
});

module.exports = router;