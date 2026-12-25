const { getDefaultConfig } = require('expo/metro-config');

const { checkPrivateWord } = require('./content/checkPrivateWord');

checkPrivateWord(__dirname);

module.exports = getDefaultConfig(__dirname);
