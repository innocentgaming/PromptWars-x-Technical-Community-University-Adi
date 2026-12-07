import json
import logging
import threading
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import text

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    advanced,
    ai,
    alerts_reports_settings,
    auth,
    dashboard,
    expiry,
    facilities,
    forecasts,
    inventory,
    procurement,
    redistribution,
)
from app.seed import seed_database
from app.services.cache import get_cache_backend_info
from app.services.rate_limit import check_rate_limit, clear_rate_limiter

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("medistock")

settings = get_settings()


class _JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": self.formatTime(record, "%Y-%m-%dT%H:%M:%SZ"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for attr in ("request_id", "method", "path", "status_code", "duration_ms"):
            if hasattr(record, attr):
                payload[attr] = getattr(record, attr)
        return json.dumps(payload)


if settings.LOG_FORMAT.lower() == "json" or settings.ENVIRONMENT.lower() == "production":
    handler = logging.StreamHandler()
    handler.setFormatter(_JsonLogFormatter())
    logging.getLogger().handlers = [handler]
    logging.getLogger().setLevel(logging.INFO)

_metrics_lock = threading.Lock()
_metrics = {
    "requests_total": 0,
    "status_4xx": 0,
    "status_5xx": 0,
    "rate_limited_429": 0,
}

__all__ = ["app", "clear_rate_limiter"]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.ENVIRONMENT.lower() == "production" and "dev-only" in settings.JWT_SECRET_KEY:
        raise RuntimeError("Unsafe default JWT_SECRET_KEY detected in production environment.")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db, force=False)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Intelligent Healthcare Supply Chain & Medicine Shortage Prevention Platform",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


@app.middleware("http")
async def security_rate_limit_and_timing(request: Request, call_next):
    start = time.perf_counter()
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())

    # Rate limiting (exempt health/ready checks)
    path = request.url.path
    if path not in ("/api/health", "/api/ready"):
        client_ip = request.client.host if request.client else "unknown"
        is_auth = path.startswith("/api/auth/login") or path.startswith("/api/auth/register")
        limit = settings.AUTH_RATE_LIMIT_PER_MINUTE if is_auth else settings.RATE_LIMIT_PER_MINUTE
        bucket_key = f"{client_ip}:{'auth' if is_auth else 'api'}"
        if not check_rate_limit(bucket_key, limit=limit, window_seconds=60.0):
            with _metrics_lock:
                _metrics["requests_total"] += 1
                _metrics["status_4xx"] += 1
                _metrics["rate_limited_429"] += 1
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Rate limit exceeded. Please retry after 60 seconds."},
                headers={"Retry-After": "60"},
            )

    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    with _metrics_lock:
        _metrics["requests_total"] += 1
        if 400 <= response.status_code < 500:
            _metrics["status_4xx"] += 1
        elif response.status_code >= 500:
            _metrics["status_5xx"] += 1

    # HTTP Security & Observability Headers
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:;"
    )
    if settings.ENVIRONMENT.lower() == "production" or request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(facilities.router)
app.include_router(inventory.router)
app.include_router(forecasts.router)
app.include_router(expiry.router)
app.include_router(redistribution.router)
app.include_router(procurement.router)
app.include_router(ai.router)
app.include_router(advanced.router)
app.include_router(alerts_reports_settings.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "version": settings.APP_VERSION}


@app.get("/api/ready")
def readiness_check():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        cache_info = get_cache_backend_info()
        return {"status": "ready", "database": "connected", "cache_backend": cache_info["backend"]}
    except Exception as exc:
        logger.error("Readiness check failed: %s", exc)
        return JSONResponse(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, content={"status": "unready"})
    finally:
        db.close()


@app.get("/api/metrics")
def runtime_metrics():
    with _metrics_lock:
        http_metrics = dict(_metrics)
    return {
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "http": http_metrics,
        "cache": get_cache_backend_info(),
    }


@app.get("/api/metrics/prometheus", response_class=PlainTextResponse)
def prometheus_metrics():
    with _metrics_lock:
        http_metrics = dict(_metrics)
    cache_info = get_cache_backend_info()
    lines = [
        "# HELP medistock_http_requests_total Total HTTP requests handled.",
        "# TYPE medistock_http_requests_total counter",
        f"medistock_http_requests_total {http_metrics['requests_total']}",
        "# HELP medistock_http_4xx_total Total HTTP 4xx responses.",
        "# TYPE medistock_http_4xx_total counter",
        f"medistock_http_4xx_total {http_metrics['status_4xx']}",
        "# HELP medistock_http_5xx_total Total HTTP 5xx responses.",
        "# TYPE medistock_http_5xx_total counter",
        f"medistock_http_5xx_total {http_metrics['status_5xx']}",
        "# HELP medistock_rate_limited_429_total Total HTTP 429 rate-limited responses.",
        "# TYPE medistock_rate_limited_429_total counter",
        f"medistock_rate_limited_429_total {http_metrics['rate_limited_429']}",
        "# HELP medistock_cache_hits_total Total cache hits.",
        "# TYPE medistock_cache_hits_total counter",
        f"medistock_cache_hits_total {cache_info['hits']}",
        "# HELP medistock_cache_misses_total Total cache misses.",
        "# TYPE medistock_cache_misses_total counter",
        f"medistock_cache_misses_total {cache_info['misses']}",
    ]
    return "\n".join(lines) + "\n"
