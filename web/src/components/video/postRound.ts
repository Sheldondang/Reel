"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, type PostRoundOutcome, type VideoDetail } from "@/lib/api";
import type { PlatformKey } from "@/lib/postResults";

/** One platform of "Đăng lên N nền tảng": the request that starts its job. */
export type PostStep =
  | {
      platform: "facebook";
      body: { fanpage_id: number; scheduled_at: string | null; auto_comment: boolean; ai_label: boolean };
    }
  | { platform: "tiktok"; body: { account_id: number; mode: "draft"; privacy_level: null } }
  | { platform: "youtube"; body: { channel_id: number; title: string; planned_at: string | null } }
  | { platform: "instagram"; body: { fanpage_id: number; scheduled_at: string | null; ai_label: boolean } };

/** How one platform's try ended: out (or scheduled), or why not and the job "Thử lại" sends again. */
export type PostOutcome = {
  platform: PlatformKey;
  ok: boolean;
  scheduled: boolean;
  error: string | null;
  retryJobId: number | null;
};

const outcomeOf = (outcome: PostRoundOutcome): PostOutcome => ({
  platform: outcome.platform,
  ok: outcome.ok,
  scheduled: outcome.scheduled,
  error: outcome.error,
  retryJobId: outcome.retry_job_id ?? null,
});

type Started = { video: VideoDetail; round_id: string; outcomes: PostRoundOutcome[] };

/**
 * "Đăng lên N nền tảng": the api keeps the platforms and its worker sends them one after another, so leaving the page
 * stops nothing (docs/decisions/2026-12-25-post-round-on-server.md). `running` follows the video's own round, also one
 * started before the page was opened; `onDone` gets how each platform of a round started here ended.
 */
export function usePostRound(
  video: VideoDetail | null,
  receive: (video: VideoDetail) => void,
  onDone: (outcomes: PostOutcome[]) => void,
) {
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  /** The round started here whose end is still to be told. */
  const mine = useRef<string | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  const round = video?.post_round ?? null;
  const pending = round !== null && round.pending.length > 0;

  useEffect(() => {
    if (!round || round.id !== mine.current || round.pending.length > 0) return;
    mine.current = null;
    done.current(round.outcomes.map(outcomeOf));
  }, [round]);

  const videoId = video?.id;
  const start = useCallback(
    (steps: PostStep[]) => {
      if (busy.current || pending || steps.length === 0 || videoId === undefined) return;
      busy.current = true;
      setSending(true);
      api<Started>(`/videos/${videoId}/post-round`, "POST", { steps })
        .then(
          (answer) => {
            if (answer.video.post_round?.id === answer.round_id) mine.current = answer.round_id;
            // No platform made a job: how each ended is already known.
            else done.current(answer.outcomes.map(outcomeOf));
            receive(answer.video);
          },
          (err) => {
            const error = errorMessage(err);
            done.current(
              steps.map((step) => ({ platform: step.platform, ok: false, scheduled: false, error, retryJobId: null })),
            );
          },
        )
        .finally(() => {
          busy.current = false;
          setSending(false);
        });
    },
    [videoId, pending, receive],
  );

  return { start, running: sending || pending };
}
