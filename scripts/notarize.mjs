import fs from 'fs'
import path from 'path'
import { notarize } from '@electron/notarize'

export default async function afterSign(context) {
  if (context.electronPlatformName !== 'darwin') return

  const { appleId, appleIdPassword, teamId } = {
    appleId: process.env.APPLE_ID,
    appleIdPassword: process.env.APPLE_APP_SPECIFIC_PASSWORD,
    teamId: process.env.APPLE_TEAM_ID,
  }

  if (!appleId || !appleIdPassword || !teamId) {
    console.log('[notarize] Apple credentials not configured; skipping notarization')
    return
  }

  const appPath = path.join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
  )
  if (!fs.existsSync(appPath)) {
    throw new Error(`[notarize] app not found: ${appPath}`)
  }

  console.log(`[notarize] notarizing ${appPath}`)
  await notarize({ appPath, appleId, appleIdPassword, teamId })
  console.log('[notarize] notarization complete')
}
