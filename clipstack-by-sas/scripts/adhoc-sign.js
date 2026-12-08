'use strict';
// electron-builder "afterPack" hook.
// Without an Apple Developer ID the app can't be properly signed or notarized, but Apple
// Silicon Macs still refuse to run completely unsigned code. An ad-hoc signature ("-") is
// free and makes the app launchable (users still approve it once via right-click > Open).
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function adhocSign(context) {
  if (process.platform !== 'darwin' || context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  console.log(`  • ad-hoc signing ${appPath}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
