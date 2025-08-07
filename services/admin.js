// backend/services/admin.js
require('dotenv').config();
const { request, gql } = require('graphql-request');

// Point at your admin subgraph endpoint
const endpoint = process.env.GRAPHQL_ENDPOINT_ADMIN;
if (!endpoint) {
  throw new Error('GRAPH_ENDPOINT_ADMIN is not defined in environment variables');
}

/**
 * Fetch the GlobalStats entity (id: "global") from admin subgraph
 */
async function getAdminStats() {
  const query = gql`
    query {
      globalStats(id: "global") {
        id
        totalNFTsSold
        totalBasePayments
        totalMatchingBonusesPaid
        totalFastStartBonusesPaid
        totalTreasuryPayments
        totalPremiums
        totalBasics
        totalRevenue
        totalActiveUsers
      }
    }
  `;
  const { globalStats } = await request(endpoint, query);
  return globalStats;
}

module.exports = { getAdminStats };
