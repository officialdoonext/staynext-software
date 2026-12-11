import { readFileSync } from 'fs'
import { join } from 'path'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

function getDeploymentVersion(): string {
  const vercelId =
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA

  if (vercelId) {
    return vercelId.trim()
  }

  try {
    const buildId = readFileSync(join(process.cwd(), '.next', 'BUILD_ID'), 'utf8').trim()
    if (buildId) {
      return buildId
    }
  } catch {
    // Expected in local development before a production build exists
  }

  return 'dev'
}

export async function GET() {
  return NextResponse.json(
    { version: getDeploymentVersion() },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        Pragma: 'no-cache',
      },
    }
  )
}
