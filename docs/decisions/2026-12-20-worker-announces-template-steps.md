# The worker announces its "Video mẫu" steps; the api never queues a newer one before it

Date: 2026-12-20

## Context

CI deploys the api first (it runs the migrations), then builds and deploys the worker, which takes 16–17 minutes. On
2026-12-20 PR #28 added the `music` step. Its api was live at 03:56 UTC, its worker only at 04:15. At 04:02, Huyền thoại 3D
#9 chose "Nhạc GG Setup": the new api queued `music`, the old worker ran it through the old `run_step`, where
`TIMEOUTS[step]` raised `KeyError: 'music'`. The final rendered next by that worker had no `--music`, so it played the
template's own music. The episode's data was not the cause: data written before the feature never needed a "music" key
(a regression test covers it). The web had also been deployed by hand before CI finished, which showed the new button
early.

## Decision

- On start, the worker writes the steps of the shared queue it runs (`mat_cat.STEPS`) to `app_settings` under
  `worker_template_steps` (`worker.announce_steps`).
- `mat_cat.enqueue` (and the music picker, before copying the track) refuses with 409 `worker_updating` ("Máy chủ đang
  cập nhật…") a step outside `BASE_STEPS` (the steps every worker since the start runs) that the worker has not
  announced, and a draft or final of an episode with chosen music until the worker announces `music`.
- The base steps never wait, so an update never blocks the usual work, and a worker without the row (the code before this
  change) is treated as knowing only them.
- Do not deploy the web by hand before CI/CD on `main` has finished: its `deploy-web` job runs after the worker.

## Not done

- A worker on code from before this change cannot announce, so the first deploy of this change still has its window.
  The window is harmless here, because `music` is the only newer step and the api refuses it until the new worker
  starts.
