require('dotenv').config();
console.log('GRAPHQL_ENDPOINT:', process.env.GRAPHQL_ENDPOINT);

const { request, gql } = require('graphql-request');
const moment = require('moment');
const endpoint = process.env.GRAPHQL_ENDPOINT;

/**
 * Fetches and shapes all dashboard data per API.md
 */
async function getDashboardData(owner) {
  const now = moment();

  if (!endpoint) {
    throw new Error('GRAPHQL_ENDPOINT is not defined in environment variables');
  }

  try {
    console.log(`Attempting GraphQL request for owner: ${owner} at ${now.toISOString()}`);
    const query = gql`
      query($owner: ID!) {
        users(where: { id: $owner }) {
          id
          earnings
          earningsMB
          earningsFS
          totalReferrals
          totalSubtreeReferrals
        }
        referralPayments(where: { to: $owner }) {
          amount
          timestamp
        }
        subscriptionEntities(where: { owner: $owner }) {
          expiry
          package_
          username
        }
      }
    `;
    const vars = { owner: owner.toLowerCase() };
    const { users, referralPayments, subscriptionEntities } =
      await request(endpoint, query, vars, {
        timeout: 10000,
        headers: {
          'Authorization': `Bearer ${process.env.GRAPH_API_KEY}`, // Use env variable for API key
        },
      });

    const userData = users[0] || { earnings: '0', earningsMB: '0', earningsFS: '0', totalReferrals: '0', totalSubtreeReferrals: '0' };
    const lifetimeEarnings = (parseFloat(userData.earnings) + parseFloat(userData.earningsMB) + parseFloat(userData.earningsFS)) / 1e18;

    // 2) Earnings M2D + monthly breakdown
    const startOfMonth = now.clone().startOf('month').unix();
    const endOfMonth = now.clone().endOf('month').add(1, 'second').unix();
    const m2d = referralPayments
      .filter(p => p.timestamp >= startOfMonth && p.timestamp < endOfMonth)
      .reduce((sum, p) => sum + parseFloat(p.amount) / 1e18, 0);

    const monthlyBreakdown = Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      const amt = referralPayments
        .filter(p => moment.unix(p.timestamp).month() + 1 === month)
        .reduce((sum, p) => sum + parseFloat(p.amount) / 1e18, 0);
      return { month, amount: +amt.toFixed(4) };
    });

    // 3) Subscription
    const expiryTs = Number(subscriptionEntities[0]?.expiry || now.unix());
    const expiry = moment.unix(expiryTs);
    const diffMs = Math.max(0, expiry.diff(now));
    const dur = moment.duration(diffMs);
    const canRenew = now.isAfter(expiry);
    const status = subscriptionEntities[0]?.package_ || 'standard';
    const username = subscriptionEntities[0]?.username || owner.slice(2, 8);

    // 4) Referrals
    const directCount = Number(userData.totalReferrals) || 0;
    const teamCount = Number(userData.totalSubtreeReferrals) - directCount || 0;

    // 5) Experience (Mock data)
    const isLocked = true; // Mock: Experience is not locked
    const unlocksAt = moment().add(7, 'days').toISOString(); // Mock: Unlocks in 7 days from now

    // 6) Assemble per spec
    return {
      user: {
        username: username,
        status: status,
        statusLabel: status,
        isActive: now.isBefore(expiry),
        walletAddress: owner,
      },
      earnings: {
        monthToDate: +m2d.toFixed(4),
        monthlyBreakdown,
        lifetime: +lifetimeEarnings.toFixed(4),
      },
      subscription: {
        nextRenewalDate: expiry.toISOString(),
        daysRemaining: dur.days(),
        hoursRemaining: dur.hours(),
        minutesRemaining: dur.minutes(),
        canRenew,
      },
      referrals: {
        direct: directCount,
        team: teamCount,
        lifetimeRank: userData.rank || 0,
      },
      experience: {
        isLocked,
        unlocksAt,
      },
      lastUpdated: now.toISOString(),
    };
  } catch (error) {
    console.error('GraphQL request failed:', error.message);
    if (error.response) {
      console.error('GraphQL response errors:', error.response.errors);
    }
    throw new Error('Failed to load dashboard data due to GraphQL error');
  }
}

module.exports = { getDashboardData };