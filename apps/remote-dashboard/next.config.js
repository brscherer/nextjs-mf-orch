//@ts-check

const { composePlugins, withNx } = require('@nx/next');
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');

/**
 * @type {import('@nx/next/plugins/with-nx').WithNxOptions}
 **/
const nextConfig = {
  nx: {},
  webpack(config, options) {
    const { isServer } = options;

    config.plugins.push(
      new ModuleFederationPlugin({
        name: 'dashboard',
        filename: 'static/chunks/remoteEntry.js',
        remotes: {},
        exposes: {
          './DashboardPage': './src/components/DashboardPage',
          './StatsWidget': './src/components/StatsWidget',
        },
        shared: {
          react: { singleton: true, requiredVersion: '^18.0.0' },
          'react-dom': { singleton: true, requiredVersion: '^18.0.0' },
        },
      })
    );

    return config;
  },
};

const plugins = [withNx];

module.exports = composePlugins(...plugins)(nextConfig);
