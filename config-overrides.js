const importAttributes = require.resolve("@babel/plugin-syntax-import-attributes");

function addImportAttributesPlugin(config) {
  const oneOfRule = (config.module.rules || []).find((rule) => Array.isArray(rule.oneOf));
  const rules = oneOfRule ? oneOfRule.oneOf : config.module.rules || [];
  for (const rule of rules) {
    const uses = Array.isArray(rule.use) ? rule.use : rule.loader ? [rule] : [];
    for (const use of uses) {
      const loader = typeof use === "string" ? use : use && use.loader;
      if (!loader || !String(loader).includes("babel-loader") || !use.options) continue;
      const plugins = use.options.plugins || [];
      if (!plugins.includes(importAttributes)) {
        use.options.plugins = [...plugins, importAttributes];
      }
    }
  }
  return config;
}

module.exports = {
  webpack: function override(config) {
    addImportAttributesPlugin(config);
    // MetaMask SDK analytics expects the CommonJS openapi-fetch export.
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "openapi-fetch": require.resolve("openapi-fetch/dist/cjs/index.cjs"),
    };
    return config;
  },
};
