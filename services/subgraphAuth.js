// services/subgraphAuth.js
require('dotenv').config();
const { request, gql } = require('graphql-request');
const endpoint = process.env.GRAPHQL_ENDPOINT;
if (!endpoint) throw new Error('GRAPHQL_ENDPOINT is not defined');

/**
 * Fetch the user entity from your subgraph by wallet address,
 * including their on-chain subscription “package” (0 = lowest, 1 = highest).
 */
async function getSubgraphUser(owner) {
  const query = gql`
    query ($owner: ID!) {
      users(where: { id: $owner }) {
        id
        earnings
        earningsMB
        totalReferrals
        hasMatchingBonus
        totalSubtreeReferrals
        subscriptions {
          package_
          username
        }
      }
    }
  `;
  const vars = { owner: owner.toLowerCase() };
  const { users } = await request(endpoint, query, vars);
  return users[0] || null;
}

module.exports = { getSubgraphUser };


