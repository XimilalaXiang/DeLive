/**
 * electron-builder afterPack hook:
 * 1. Flip Electron fuses (disable RunAsNode, NODE_OPTIONS, inspect args, etc.)
 * 2. On macOS, re-sign ad-hoc after fuse changes.
 *
 * Reference: https://github.com/XimilalaXiang/DeLive/issues/15
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';

function getExecutablePath(context) {
  const productFilename = context.packager.appInfo.productFilename;
  if (context.electronPlatformName === 'darwin') {
    return path.join(
      context.appOutDir,
      `${productFilename}.app`,
      'Contents',
      'MacOS',
      productFilename,
    );
  }
  if (context.electronPlatformName === 'win32') {
    return path.join(context.appOutDir, `${productFilename}.exe`);
  }
  const linuxExecutableName = context.packager.executableName || context.packager.appInfo.name;
  return path.join(context.appOutDir, linuxExecutableName);
}

export default async function afterPack(context) {
  const executablePath = getExecutablePath(context);
  if (!fs.existsSync(executablePath)) {
    throw new Error(`[after-pack] executable not found: ${executablePath}`);
  }

  console.log(`[after-pack] 应用 Electron fuses: ${executablePath}`);
  await flipFuses(executablePath, {
    version: FuseVersion.V1,
    ...(context.electronPlatformName === 'darwin' ? { resetAdHocDarwinSignature: true } : {}),
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableCookieEncryption]: true,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
  });

  const hasRealSigningIdentity = Boolean(process.env.CSC_LINK || process.env.CSC_NAME);
  if (context.electronPlatformName !== 'darwin' || hasRealSigningIdentity) return;

  const appPath = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
  );

  console.log(`[fix-mac-signing] 正在重签: ${appPath}`);

  try {
    execSync(
      `codesign --force --deep --sign - "${appPath}"`,
      { stdio: 'inherit' },
    );

    const verify = execSync(
      `codesign --verify --deep --strict --verbose=2 "${appPath}" 2>&1`,
      { encoding: 'utf-8' },
    );
    console.log(`[fix-mac-signing] 验证通过: ${verify.trim() || 'valid on disk'}`);
  } catch (err) {
    console.error('[fix-mac-signing] 签名验证失败:', err.message);
    process.exit(1);
  }
}
