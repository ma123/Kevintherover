import { QUALITY, type QualityLevel } from "@/lib/protocol";

/** Ask the camera for a capture size, then cap the RTP sender. Full falls back to 640×480. */
export async function applyCaptureQuality(
  track: MediaStreamTrack,
  sender: RTCRtpSender | null,
  level: QualityLevel,
): Promise<void> {
  const target = level === "thumb" ? QUALITY.thumb : QUALITY.full;
  try {
    await track.applyConstraints({
      width: { ideal: target.width },
      height: { ideal: target.height },
      frameRate: { max: target.frameRate },
    });
  } catch (error) {
    if (level === "thumb") throw error;
    await track.applyConstraints({
      width: { ideal: QUALITY.fullFallback.width },
      height: { ideal: QUALITY.fullFallback.height },
      frameRate: { max: 30 },
    });
  }

  if (!sender) return;
  try {
    const params = sender.getParameters();
    const encodings = params.encodings.length > 0 ? params.encodings : [{}];
    encodings[0] = {
      ...encodings[0],
      maxBitrate: target.maxBitrate,
      maxFramerate: target.frameRate,
    };
    params.encodings = encodings;
    await sender.setParameters(params);
  } catch (error) {
    console.error("could not set video encoding", error);
  }
}
