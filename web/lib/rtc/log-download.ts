import {
  LOGS_ANSWER_MS,
  LOGS_CHANNEL,
  LOGS_QUIET_MS,
  LogReceiver,
  logRequest,
  type LogFile,
  type LogProgress,
} from "@/lib/log-transfer";

export type LogDownload = {
  file: Promise<LogFile>;
  /** Ends it; `file` rejects with this message. Does nothing once the file is here. */
  cancel: (message: string) => void;
};

/** Opens the logs channel on a live call and collects the file. */
export function downloadLogs(
  pc: RTCPeerConnection,
  hours: number | null,
  onProgress: (progress: LogProgress) => void,
): LogDownload {
  const channel = pc.createDataChannel(LOGS_CHANNEL);
  channel.binaryType = "arraybuffer";
  const receiver = new LogReceiver();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let finish: (end: { file: LogFile } | { error: string }) => void = () => undefined;

  const file = new Promise<LogFile>((resolve, reject) => {
    let over = false;
    finish = (end) => {
      if (over) return;
      over = true;
      if (timer) clearTimeout(timer);
      channel.close();
      if ("file" in end) resolve(end.file);
      else reject(new Error(end.error));
    };
  });

  const wait = (ms: number, error: string) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => finish({ error }), ms);
  };

  wait(LOGS_ANSWER_MS, "The phone didn't answer. Its Kevin app may be too old to send logs.");
  channel.onopen = () => channel.send(logRequest(hours));
  channel.onclose = () => finish({ error: "The download stopped. Try again." });
  channel.onmessage = (event: MessageEvent<unknown>) => {
    wait(LOGS_QUIET_MS, "The phone went quiet. Try again.");
    const result = receiver.accept(event.data);
    if (!result) return;
    if ("progress" in result) onProgress(result.progress);
    else if ("done" in result) finish({ file: result.done });
    else finish({ error: result.error });
  };

  return { file, cancel: (error) => finish({ error }) };
}
