// backend/models/User.js
const { Schema, model } = require('mongoose');

const UserSchema = new Schema({
  walletAddress: { type: String, unique: true, required: true },
  username:      { type: String, required: true },
  referralCode:  { type: String, unique: true, required: true },
  status:        { type: String, default: 'Member' },
  referrer:      { type: String, default: null }  // walletAddress of the uplink
}, { timestamps: true });

module.exports = model('User', UserSchema);
