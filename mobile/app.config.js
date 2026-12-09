module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    [
      "expo-build-properties",
      {
        android: {
          usesCleartextTraffic: process.env.ONHAND_LOCAL_TEST === "1",
        },
      },
    ],
  ],
});
