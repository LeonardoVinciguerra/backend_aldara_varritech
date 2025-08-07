// backend/validators/auth.js
const { Joi, Segments } = require('celebrate');

const hexAddress = Joi.string()
  .length(42)
  .pattern(/^0x[a-fA-F0-9]{40}$/)
  .required();

const ethSignature = Joi.string()
  .length(132)
  .pattern(/^0x[a-fA-F0-9]{130}$/)
  .required();

exports.login = {
  [Segments.BODY]: Joi.object().keys({
    walletAddress: hexAddress,
    message:        Joi.string().required(),
    signature:      ethSignature
  })
};

exports.challenge = {
  [Segments.QUERY]: Joi.object().keys({
    wallet: hexAddress
  })
};