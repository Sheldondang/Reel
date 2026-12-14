"""The picture of a cut-out product (cutout.py), for the page and for a member checking the cut."""

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session as DbSession

from .db import get_db
from .errors import ApiError
from .models import Cutout, Session
from .sessions import current_member
from .storage import DirectoryStorage, get_storage

router = APIRouter(prefix="/api/cutouts")


@router.get("/{cutout_id}/image")
def cutout_image(
    cutout_id: int,
    me: Session = Depends(current_member),
    db: DbSession = Depends(get_db),
    storage: DirectoryStorage = Depends(get_storage),
) -> FileResponse:
    cutout = db.get(Cutout, cutout_id)
    if cutout is None or not cutout.key or not storage.exists(cutout.key):
        raise ApiError(404, "cutout_not_found", "Chưa có ảnh tách nền này")
    return FileResponse(
        storage.path(cutout.key), media_type="image/png", headers={"Cache-Control": "private, max-age=3600"}
    )
