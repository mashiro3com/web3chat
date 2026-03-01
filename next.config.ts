import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  webpack: (config, { isServer }) => {
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      topLevelAwait: true,
      layers: true,
    };
    config.output.webassemblyModuleFilename = isServer
      ? "../static/wasm/[modulehash].wasm"
      : "static/wasm/[modulehash].wasm";

    // Suppress optional-dependency warnings from @metamask/sdk and @wagmi/connectors
    config.ignoreWarnings = [
      { module: /@metamask\/sdk/, message: /Can't resolve '@react-native-async-storage/ },
      { module: /@wagmi\/connectors/, message: /Can't resolve 'porto/ },
    ];

    return config;
  },

  transpilePackages: [
    "@xmtp/browser-sdk",
    "@xmtp/wasm-bindings",
    "@xmtp/proto",
  ],

  experimental: {
    optimizePackageImports: ["@xmtp/browser-sdk"],
  },
};

export default nextConfig;
