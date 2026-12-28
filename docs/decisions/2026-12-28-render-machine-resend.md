# A render machine sends the finished MP4 again when the connection drops (2026-12-28)

A Blender final took an hour on the company PC, the connection broke while the MP4 was sent, and the machine deleted
the file with its working folder: the job went back to the queue and was drawn again from the start.

- The MP4 and the "done" after it are sent again every 15 seconds, up to 40 times, while the heartbeat keeps the job.
- Only a dropped connection or a 5xx is retried. A 4xx (job cancelled or given to another machine, file too large) ends
  it at once, as before; a 409 for a repeated "done" means the first one arrived.
- The fix is on the machine's side: a machine gets it by `git pull` and starting `render-node.ps1` again.
