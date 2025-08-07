require('dotenv').config();
const { request, gql } = require('graphql-request');
const moment = require('moment');
const endpoint = process.env.GRAPHQL_ENDPOINT;

/**
 * Fetches & shapes progress data per API spec
 */
async function getProgress(owner) {
  const now = moment();

  if (!endpoint) {
    throw new Error('GRAPHQL_ENDPOINT is not defined in environment variables');
  }

  // GraphQL query: fetch all referral payments, user earnings & referrals, and subscription (if needed)
  const query = gql`
    query($owner: ID!) {
      referralPayments(where: { to: $owner }) {
        amount
        timestamp
        from {
          id
          referrer {
            id
          }
        }
        isMatchingBonus
        isFastStart
      }
      user(id: $owner) {
        totalReferrals
        totalSubtreeReferrals
        hasMatchingBonus
        firstReferralTimestamp # For bonus time calculation
        subscriptions(first: 1, orderBy: mintedAt, orderDirection: asc) {
          mintedAt
        }
      }
    }
  `;

  const vars = { owner: owner.toLowerCase() };
  let data;
  try {
    data = await request(endpoint, query, vars, {
      timeout: 10000,
      headers: {
        Authorization: `Bearer ${process.env.GRAPH_API_KEY}`,
      },
    });
  } catch (error) {
    console.error('GraphQL request failed:', error.message);
    if (error.response) {
      console.error('GraphQL response errors:', error.response.errors);
    }
    throw new Error('Failed to load progress data due to GraphQL error');
  }

  const { referralPayments, user } = data;
  const userData = user || { totalReferrals: '0', totalSubtreeReferrals: '0', hasMatchingBonus: false, firstReferralTimestamp: null, subscriptions: [] };
  const totalReferrals = BigInt(userData.totalReferrals);
  const totalSubtreeReferrals = BigInt(userData.totalSubtreeReferrals);
  const directCount = Number(totalReferrals);
  const teamCount = Number(totalSubtreeReferrals - totalReferrals);

  const zero = BigInt(0);
  const ethDiv = 1e18;

  function sumEth(payments) {
    const sumWei = payments.reduce((sum, p) => sum + BigInt(p.amount), zero);
    return Number(sumWei) / ethDiv;
  }

  // Classify direct and indirect payments
  const directPayments = [];
  const indirectPayments = [];
  for (let p of referralPayments) {
    let isDirect = false;
    if (p.from) {
      if (p.from.referrer && p.from.referrer.id.toLowerCase() === vars.owner) {
        isDirect = true;
      }
    } else {
      // For bonuses without 'from'
      if (p.isFastStart) {
        isDirect = true;
      } else if (p.isMatchingBonus) {
        isDirect = false;
      }
    }
    if (isDirect) {
      directPayments.push(p);
    } else {
      indirectPayments.push(p);
    }
  }

  // Total earnings
  const total = sumEth(referralPayments);

  // Direct and indirect amounts
  const directAmount = sumEth(directPayments);
  const indirectAmount = sumEth(indirectPayments);

  // Monthly breakdown (Jan=1 .. Dec=12), aggregating across years
  const monthlyBreakdown = Array.from({ length: 12 }, (_, i) => {
    const monthIndex = i + 1;
    const monthPayments = referralPayments.filter(p => moment.unix(Number(p.timestamp)).month() + 1 === monthIndex);
    const amt = sumEth(monthPayments);
    return { month: monthIndex, amount: +amt.toFixed(4) };
  });

  // Percentage increase: compare current month vs previous month
  const startCurrent = now.clone().startOf('month').unix();
  const startPrev = now.clone().subtract(1, 'month').startOf('month').unix();
  const endPrev = now.clone().startOf('month').subtract(1, 'second').unix();
  const currentPayments = referralPayments.filter(p => Number(p.timestamp) >= startCurrent);
  const prevPayments = referralPayments.filter(p => Number(p.timestamp) >= startPrev && Number(p.timestamp) <= endPrev);
  const currentAmt = sumEth(currentPayments);
  const prevAmt = sumEth(prevPayments);
  const percentageIncrease = prevAmt === 0
    ? 100
    : +(((currentAmt - prevAmt) / prevAmt) * 100).toFixed(2);

  // CHANGE: Calculate time remaining strictly using firstReferralTimestamp; full 45 days if not started
  let timeRemaining = { days: 0, hours: 0, minutes: 0 };
  if (!userData.hasMatchingBonus) {
    const firstRefTs = userData.firstReferralTimestamp ? Number(userData.firstReferralTimestamp) : 0;
    if (firstRefTs > 0) {
      // Window has started; calculate actual remaining time
      const start = moment.unix(firstRefTs);
      const deadline = start.clone().add(45, 'days');
      const remainingMs = Math.max(0, deadline.valueOf() - now.valueOf());
      const dur = moment.duration(remainingMs);
      timeRemaining = {
        days: Math.floor(dur.asDays()),
        hours: dur.hours(),
        minutes: dur.minutes()
      };
    } else {
      // No first referral yet; show full 45 days remaining
      timeRemaining = {
        days: 45,
        hours: 0,
        minutes: 0
      };
    }
  }

  // Assemble response matching the ProgressStats API
  return {
    dateBasedStats: {
      totalEarnings: +total.toFixed(4),
      percentageIncrease,
      monthlyBreakdown,
      directReferrals: {
        count: directCount,
        amount: +directAmount.toFixed(4),
      },
      indirectReferrals: {
        count: teamCount,
        amount: +indirectAmount.toFixed(4),
      },
    },
    globalStats: {
      structure: {
        lifetimeEarnings: +total.toFixed(4),
        directReferrals: directCount,
        indirectReferrals: teamCount,
        allReferrals: directCount + teamCount,
      },
      matchingBonus: {
        isActive: userData.hasMatchingBonus,
        progress: userData.hasMatchingBonus ? 100 : (Math.min(directCount, 5) / 5 * 100),
        level: Math.min(directCount, 5),
        timeRemaining,
        maxUnlockPeriod: 45,
        earningPercentage: 50,
      },
    },
  };
}

module.exports = { getProgress };