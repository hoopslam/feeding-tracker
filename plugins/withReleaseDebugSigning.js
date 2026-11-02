const fs = require("fs");
const path = require("path");
const { withAppBuildGradle, withDangerousMod } = require("expo/config-plugins");

/**
 * Sign release APKs with signing/debug.keystore.
 * That file is the key used since 1.0.0. A different key would force an uninstall
 * and wipe the on-phone SQLite log. Personal sideloading only, not Play upload.
 */
function withReleaseDebugSigning(config) {
  config = withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = signReleaseWithDebug(cfg.modResults.contents);
    return cfg;
  });
  return withDangerousMod(config, [
    "android",
    (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, "signing", "debug.keystore");
      const dest = path.join(cfg.modRequest.platformProjectRoot, "app", "debug.keystore");
      if (!fs.existsSync(src)) {
        throw new Error(`Missing sideload keystore at ${src}`);
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
      return cfg;
    },
  ]);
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
