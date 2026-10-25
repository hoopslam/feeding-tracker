const { withAppBuildGradle } = require("expo/config-plugins");

/**
 * Point the Android release build type at the debug keystore.
 * This APK is for personal sideloading, not Play upload.
 */
function withReleaseDebugSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = signReleaseWithDebug(cfg.modResults.contents);
    return cfg;
  });
}

function signReleaseWithDebug(src) {
  const buildTypes = src.indexOf("buildTypes");
  if (buildTypes < 0) return src;
  const releaseAt = src.indexOf("release", buildTypes);
  if (releaseAt < 0) return src;
  const open = src.indexOf("{", releaseAt);
  if (open < 0) return src;
  const close = matchingBrace(src, open);
  if (close < 0) return src;

  let body = src.slice(open + 1, close);
  const kts = /signingConfig\s*=/.test(src);
  if (/signingConfigs\.getByName\(["']release["']\)/.test(body)) {
    body = body.replace(
      /signingConfigs\.getByName\(["']release["']\)/,
      'signingConfigs.getByName("debug")',
    );
  } else if (/signingConfigs\.release/.test(body)) {
    body = body.replace(/signingConfigs\.release/, "signingConfigs.debug");
  } else if (!/signingConfigs\.debug|getByName\(["']debug["']\)/.test(body)) {
    const line = kts
      ? '            signingConfig = signingConfigs.getByName("debug")\n'
      : "            signingConfig signingConfigs.debug\n";
    body = `\n${line}${body}`;
  }
  return src.slice(0, open + 1) + body + src.slice(close);
}

function matchingBrace(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth += 1;
    else if (src[i] === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

module.exports = withReleaseDebugSigning;
