"""FastAPI entrypoint for Grownest AI Voice Agent."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import db_manager
from .routes import analytics, audio, calls, customers, rules, scenarios, settings as settings_routes, system, voice_agent
from .services.seed_service import ensure_seed_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db_manager.connect()
    await ensure_seed_data()
    yield
    await db_manager.disconnect()


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-powered bilingual (English & Tamil) voice agent and conversational workflow management API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(system.router)
app.include_router(customers.router)
app.include_router(calls.router)
app.include_router(voice_agent.router)
app.include_router(rules.router)
app.include_router(analytics.router)
app.include_router(audio.router)
app.include_router(scenarios.router)
app.include_router(settings_routes.router)


@app.get("/")
async def root():
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "status": "/api/system/status",
    }
