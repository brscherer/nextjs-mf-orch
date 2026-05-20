//@ts-check

const { composePlugins, withNx } = require('@nx/next');
const { ModuleFederationPlugin } = require('@module-federation/enhanced/webpack');

/**
 * @type {import('@nx/next/plugins/with-nx').WithNxOptions}
 **/
const nextConfig = {
  nx: {},
  async rewrites() {
    return [
      {
        source: '/checkout/:path*',
        destination: 'http://localhost:3001/:path*',
      },
      {
        source: '/dashboard/:path*',
        destination: 'http://localhost:3002/:path*',
      },
    ];
  },
  webpack(config, options) {
    const { isServer } = options;

    config.plugins.push(
      new ModuleFederationPlugin({
        name: 'host',
        filename: 'static/chunks/remoteEntry.js',
        remotes: {},
        exposes: {},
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
