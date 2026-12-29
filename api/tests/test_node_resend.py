"""The render machine's side (reels_api/node.py): an hour's render survives a dropped connection while it is sent.
docs/decisions/2026-12-28-render-machine-resend.md."""

import io
import json
import urllib.error
import zipfile

import pytest

from reels_api import node, render_nodes


def refused(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://studio.test", code, "refused", {}, io.BytesIO(b"{}"))


DROPPED = urllib.error.URLError("EOF occurred in violation of protocol")


@pytest.fixture
def machine(monkeypatch):
    """A machine with one job: `answers` holds what the server does with each request to a path ending, in order; past
    the list it accepts. `sent` lists what arrived or was tried, `renders` how many times the video was drawn."""

    class Machine(node.Client):
        answers: dict[str, list] = {}

        def __init__(self):
            super().__init__("https://studio.test", "token")
            self.sent, self.renders = [], 0

        def call(self, method, path, body=None, content_type=None, length=None):
            step = path.rsplit("/", 1)[-1]
            if step == "bundle":
                packed = io.BytesIO()
                with zipfile.ZipFile(packed, "w") as archive:
                    archive.writestr("manifest.json", json.dumps({"kind": "render"}))
                packed.seek(0)
                return packed
            self.sent.append((step, body.read() if step == "output" else body))
            trouble = self.answers.get(step)
            problem = trouble.pop(0) if trouble else None
            if problem:
                raise problem
            return io.BytesIO(b'{"ok": true}')

        def steps(self):
            return [step for step, _ in self.sent]

    made = Machine()

    def render(folder, manifest):
        made.renders += 1
        (folder / "output.mp4").write_bytes(b"the video")
        return {"seconds": 1.0, "elapsed": 3600.0, "qc": None}

    monkeypatch.setattr(render_nodes, "render_bundle", render)
    monkeypatch.setattr(node.time, "sleep", lambda seconds: None)
    return made


def test_a_video_whose_sending_was_cut_is_sent_again_whole_and_not_rendered_again(machine):
    machine.answers = {"output": [DROPPED, ConnectionResetError("reset"), refused(502)]}
    node.work(machine, 7, "matcat")
    assert machine.steps() == ["output"] * 4 + ["done"]
    assert {body for step, body in machine.sent if step == "output"} == {b"the video"}
    assert machine.renders == 1


def test_done_is_told_again_and_a_done_the_server_already_has_counts(machine):
    machine.answers = {"done": [TimeoutError("timed out"), refused(409)]}
    node.work(machine, 7, "matcat")
    assert machine.steps() == ["output", "done", "done"]


@pytest.mark.parametrize(("step", "code"), [("output", 409), ("output", 413), ("done", 409)])
def test_a_refusal_is_not_repeated(machine, step, code):
    machine.answers = {step: [refused(code)]}
    with pytest.raises(urllib.error.HTTPError):
        node.work(machine, 7, "matcat")
    assert machine.steps().count(step) == 1


def test_a_server_that_stays_away_ends_the_job(machine):
    machine.answers = {"output": [DROPPED] * 1000}
    with pytest.raises(urllib.error.URLError):
        node.work(machine, 7, "matcat")
    assert machine.steps() == ["output"] * node.SEND_TRIES
