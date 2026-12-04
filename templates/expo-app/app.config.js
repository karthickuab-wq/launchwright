// app.json holds the app's settings; Expo reads it first and passes it here as `config` (D-38).
// The one change: a store build (eas.json's "production" profile sets LW_STORE_BUILD to 1) turns
// expo-updates off, so store versions never ask Expo's update service for anything and run only the
// code they were built with. Test versions keep updates on, for quick test updates on "preview".
module.exports = ({ config }) => ({ ...config, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' } });
