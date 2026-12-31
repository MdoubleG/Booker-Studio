export type DeviceQualityTier = 'high_desktop' | 'standard' | 'mobile_ios' | 'software_gl';

export interface DeviceCapabilitiesInput {
  isSoftwareGl: boolean;
  userAgent?: string;
  maxTouchPoints?: number;
  devicePixelRatio?: number;
  hardwareConcurrency?: number;
  viewportWidth?: number;
}

export interface AdaptiveRenderProfile {
  tier: DeviceQualityTier;
  label: string;
  maxPixelRatio: number;
  enableAntialias: boolean;
  enableShadows: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  enablePostProcessing: boolean;
  crowdCount: number;
  maxAnisotropy: number;
  maxRiggedPolyBudget: number;
}

/**
 * Pure, testable device capability classifier that keeps Booker smooth on iPhone/mobile Safari
 * (Vercel deployments) while enabling full broadcast visual fidelity on desktop GPUs.
 */
export function resolveAdaptiveRenderProfile(
  caps: DeviceCapabilitiesInput
): AdaptiveRenderProfile {
  if (caps.isSoftwareGl) {
    return {
      tier: 'software_gl',
      label: 'Compatibility',
      maxPixelRatio: 1,
      enableAntialias: false,
      enableShadows: false,
      shadowMapSize: 512,
      enablePostProcessing: false,
      crowdCount: 220,
      maxAnisotropy: 2,
      maxRiggedPolyBudget: 15_000,
    };
  }

  const ua = caps.userAgent ?? '';
  const isIosOrMobileUa = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
  const isNarrowTouch = (caps.maxTouchPoints ?? 0) > 0 && (caps.viewportWidth ?? 1280) <= 900;
  const cores = caps.hardwareConcurrency ?? 8;

  if (isIosOrMobileUa || isNarrowTouch) {
    return {
      tier: 'mobile_ios',
      label: 'Mobile / iOS',
      maxPixelRatio: Math.min(caps.devicePixelRatio ?? 1.5, 1.35),
      enableAntialias: true,
      enableShadows: false,
      shadowMapSize: 512,
      enablePostProcessing: false,
      crowdCount: 180,
      maxAnisotropy: 4,
      maxRiggedPolyBudget: 12_000,
    };
  }

  if (cores <= 4 || (caps.viewportWidth ?? 1280) < 1024) {
    return {
      tier: 'standard',
      label: 'Balanced',
      maxPixelRatio: Math.min(caps.devicePixelRatio ?? 1.5, 1.5),
      enableAntialias: true,
      enableShadows: true,
      shadowMapSize: 1024,
      enablePostProcessing: true,
      crowdCount: 320,
      maxAnisotropy: 8,
      maxRiggedPolyBudget: 20_000,
    };
  }

  return {
    tier: 'high_desktop',
    label: 'Broadcast HD',
    maxPixelRatio: Math.min(caps.devicePixelRatio ?? 2, 2),
    enableAntialias: true,
    enableShadows: true,
    shadowMapSize: 2048,
    enablePostProcessing: true,
    crowdCount: 460,
    maxAnisotropy: 16,
    maxRiggedPolyBudget: 30_000,
  };
}

/**
 * Convenience helper that reads browser globals safely (with SSR/Node fallbacks).
 */
export function detectAdaptiveRenderProfile(isSoftwareGl: boolean): AdaptiveRenderProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return resolveAdaptiveRenderProfile({ isSoftwareGl });
  }
  return resolveAdaptiveRenderProfile({
    isSoftwareGl,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    devicePixelRatio: window.devicePixelRatio || 1,
    hardwareConcurrency: navigator.hardwareConcurrency ?? 8,
    viewportWidth: window.innerWidth || 1280,
  });
}
