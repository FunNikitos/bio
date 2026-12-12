export const COMPACT_PROFILE_WIDTH = 600;

type BackgroundVideo = { mediaUrl: string; mobileVideoUrl?: string };

export function chooseBackgroundVideo(
  background: BackgroundVideo,
  profileWidth: number | null,
  failed: ReadonlySet<string>
): string {
  if (profileWidth === null || !Number.isFinite(profileWidth) || profileWidth <= 0) return '';
  const desktop = typeof background.mediaUrl === 'string' ? background.mediaUrl.trim() : '';
  const mobile = typeof background.mobileVideoUrl === 'string' ? background.mobileVideoUrl.trim() : '';
  const candidates = profileWidth <= COMPACT_PROFILE_WIDTH ? [mobile, desktop] : [desktop, mobile];
  return candidates.find((url) => url && !failed.has(url)) ?? '';
}
