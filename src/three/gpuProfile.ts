export type GpuPerformanceProfile = 'high' | 'eco';

export interface GpuDetectionResult {
  profile: GpuPerformanceProfile;
  reason: 'mobile' | 'low-cores' | 'modest-gpu' | 'high-capability' | 'fallback';
  rendererName: string | null;
}

export interface InitialGpuProfileState {
  profile: GpuPerformanceProfile;
  autoDetected: boolean;
  rendererName: string | null;
}

export const GPU_PROFILE_STORAGE_KEY = 'pc-lab-gpu-profile';

const MODEST_GPU_REGEX =
  /(intel\s*(?:\(r\)\s*)?(?:uhd|hd)\b|mesa\s+intel|llvmpipe|swiftshader|softpipe|microsoft basic render)/i;

const MOBILE_UA_REGEX =
  /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i;

function isMobileDevice(): boolean {
  if (typeof navigator !== 'undefined' && MOBILE_UA_REGEX.test(navigator.userAgent)) {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (coarse && Math.min(window.innerWidth, window.innerHeight) <= 900) {
      return true;
    }
  }
  return false;
}

function hasLowCpuCores(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency;
  return typeof cores === 'number' && cores > 0 && cores <= 4;
}

/**
 * Safely probes WebGL renderer string on a throwaway 1x1 canvas and
 * immediately releases the context so it never counts against context limits.
 */
function probeWebGLRendererName(): string | null {
  if (typeof document === 'undefined') return null;

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const attrs: WebGLContextAttributes = {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    };
    gl =
      (canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null);

    if (!gl) return null;

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const raw = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);

    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // ignore cleanup failures on restricted contexts
    }
  }
}

/**
 * Automatically classifies the host GPU into 'eco' (modest integrated GPUs,
 * software renderers, mobile devices, or <= 4 logical cores) vs 'high'.
 */
export function detectGpuPerformanceProfile(): GpuDetectionResult {
  try {
    if (isMobileDevice()) {
      return { profile: 'eco', reason: 'mobile', rendererName: null };
    }

    if (hasLowCpuCores()) {
      return { profile: 'eco', reason: 'low-cores', rendererName: null };
    }

    const rendererName = probeWebGLRendererName();
    if (rendererName && MODEST_GPU_REGEX.test(rendererName)) {
      return { profile: 'eco', reason: 'modest-gpu', rendererName };
    }

    return { profile: 'high', reason: 'high-capability', rendererName };
  } catch {
    return { profile: 'eco', reason: 'fallback', rendererName: null };
  }
}

/**
 * Resolves the starting GPU profile, respecting any manual user override stored
 * in localStorage before falling back to automatic hardware detection.
 */
export function getInitialGpuProfile(): InitialGpuProfileState {
  try {
    const saved = window.localStorage.getItem(GPU_PROFILE_STORAGE_KEY);
    if (saved === 'eco' || saved === 'high') {
      return { profile: saved, autoDetected: false, rendererName: null };
    }
  } catch {
    // ignore storage errors
  }

  const detected = detectGpuPerformanceProfile();
  return {
    profile: detected.profile,
    autoDetected: true,
    rendererName: detected.rendererName,
  };
}
