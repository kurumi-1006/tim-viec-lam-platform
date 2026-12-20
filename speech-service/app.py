import asyncio
import logging
import os
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from faster_whisper import WhisperModel

MAX_AUDIO_BYTES = 20 * 1024 * 1024
ALLOWED_SUFFIXES = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mp4": ".m4a",
    "audio/x-m4a": ".m4a",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/aac": ".aac",
}
whisper_model: WhisperModel | None = None
transcription_lock = asyncio.Semaphore(1)


def load_model() -> WhisperModel:
    return WhisperModel(
        os.getenv("WHISPER_MODEL_SIZE", "base"),
        device=os.getenv("WHISPER_DEVICE", "cpu"),
        compute_type=os.getenv("WHISPER_COMPUTE_TYPE", "int8"),
        download_root=os.getenv("HF_HOME", "/models/huggingface"),
        cpu_threads=max(1, (os.cpu_count() or 2) // 2),
        num_workers=1,
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    global whisper_model
    whisper_model = await asyncio.to_thread(load_model)
    yield
    whisper_model = None


app = FastAPI(title="Local speech transcription", docs_url=None, redoc_url=None, lifespan=lifespan)


@app.get("/healthz")
async def healthz():
    if whisper_model is None:
        raise HTTPException(status_code=503, detail="Speech model is starting.")
    return {"ok": True}


@app.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    language: Literal["vi", "en"] = Form("vi"),
):
    if whisper_model is None:
        raise HTTPException(status_code=503, detail="Speech model is not ready.")

    content_type = (file.content_type or "").split(";", maxsplit=1)[0].lower()
    suffix = ALLOWED_SUFFIXES.get(content_type)
    if suffix is None:
        raise HTTPException(status_code=415, detail="Unsupported audio format.")

    audio = await file.read(MAX_AUDIO_BYTES + 1)
    if not audio:
        raise HTTPException(status_code=400, detail="Audio is empty.")
    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio is larger than 20 MB.")

    temporary_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temporary_file:
            temporary_file.write(audio)
            temporary_path = temporary_file.name

        def run_transcription() -> str:
            assert whisper_model is not None
            segments, _ = whisper_model.transcribe(
                temporary_path,
                language=language,
                beam_size=5,
                vad_filter=True,
                condition_on_previous_text=False,
            )
            return "".join(segment.text for segment in segments).strip()

        async with transcription_lock:
            text = await asyncio.to_thread(run_transcription)
        return {"text": text}
    except HTTPException:
        raise
    except Exception as error:
        logging.getLogger(__name__).exception(
            "Speech transcription failed (content_type=%s, bytes=%d, language=%s)",
            content_type,
            len(audio),
            language,
        )
        raise HTTPException(status_code=422, detail="Could not transcribe this audio.") from error
    finally:
        if temporary_path:
            Path(temporary_path).unlink(missing_ok=True)
        await file.close()
