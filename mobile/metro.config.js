const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const sharedRoot = path.resolve(projectRoot, '../packages/shared');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [sharedRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.extraNodeModules = {
  '@cypher-mind/shared': sharedRoot,
};
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'hash-wasm') {
    return { type: 'sourceFile', filePath: path.resolve(projectRoot, 'src/hashWasmStub.js') };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
