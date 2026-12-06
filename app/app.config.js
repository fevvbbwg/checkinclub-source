module.exports = ({ config }) => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

  return {
    ...config,
    ...(projectId
      ? {
          extra: {
            ...config.extra,
            eas: { ...config.extra?.eas, projectId },
          },
        }
      : {}),
  };
};
