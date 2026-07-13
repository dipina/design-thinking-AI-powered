from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.db import connect_db, disconnect_db
from app.redis_client import connect_redis, disconnect_redis
from app.utils.bootstrap_admin import bootstrap_admin
from app.ai.engine import ai_mode
from app.auth.google import google_login_enabled, hosted_domain
from app.config import PORT

from app.routers import auth, submissions, feed, recommendations, stats, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    await connect_redis()
    await bootstrap_admin()
    print(
        f"[deusto-voice] backend listening on :{PORT} "
        f"(AI mode: {ai_mode()}, Google SSO: "
        f"{'enabled for ' + hosted_domain() if google_login_enabled() else 'disabled'})"
    )
    yield
    await disconnect_db()
    await disconnect_redis()


app = FastAPI(title="Deusto Voice API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


# Error responses are kept as a flat {"error": ..., "message": ...} shape
# (rather than FastAPI's default {"detail": ...} wrapper) because the
# frontend's api.js reads `data.message || data.error` directly from the
# top-level response body.
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    if isinstance(exc.detail, dict):
        content = exc.detail
    else:
        content = {"error": str(exc.detail)}
    return JSONResponse(status_code=exc.status_code, content=content)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=400,
        content={"error": "validation_error", "message": str(exc.errors())},
    )


@app.get("/health")
async def health():
    return {"status": "ok", "ai_mode": ai_mode(), "google_login": google_login_enabled()}


app.include_router(auth.router, prefix="/api/auth")
app.include_router(submissions.router, prefix="/api/submissions")
app.include_router(feed.router, prefix="/api/feed")
app.include_router(recommendations.router, prefix="/api/recommendations")
app.include_router(stats.router, prefix="/api/stats")
app.include_router(admin.router, prefix="/api/admin")
