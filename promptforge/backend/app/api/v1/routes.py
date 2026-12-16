from fastapi import APIRouter, Depends, HTTPException, Request

from app.config import Settings, get_settings
from app.limiter import daily_generation_limit, limiter, rate_limit_string
from app.prompts.meta_prompt import PRESETS, build_meta_options
from app.schemas.prompt import (
    EnhanceRequest,
    EnhanceResponse,
    HealthResponse,
    MetaOptionsResponse,
    PresetPrompt,
    RegenerateRequest,
)
from app.services.enhancer import PromptEnhancerService, create_provider
from app.services.llm_base import ProviderError

router = APIRouter(prefix="/api/v1", tags=["promptforge"])


def get_enhancer_service(
    settings: Settings = Depends(get_settings),
) -> PromptEnhancerService:
    provider = create_provider(settings)
    return PromptEnhancerService(provider=provider)


@router.get("/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    configured = settings.has_active_api_key()
    return HealthResponse(
        status="ok" if configured else "degraded",
        app=settings.app_name,
        version=settings.app_version,
        provider=settings.llm_provider,
        model=settings.active_model_name(),
        provider_configured=configured,
    )


@router.get("/meta", response_model=MetaOptionsResponse)
async def get_meta_options() -> MetaOptionsResponse:
    return MetaOptionsResponse(**build_meta_options())


@router.get("/presets", response_model=list[PresetPrompt])
async def get_presets() -> list[PresetPrompt]:
    return PRESETS


@router.post("/enhance", response_model=EnhanceResponse)
@limiter.limit(rate_limit_string)
@daily_generation_limit
async def enhance_prompt(
    request: Request,
    payload: EnhanceRequest,
    settings: Settings = Depends(get_settings),
    service: PromptEnhancerService = Depends(get_enhancer_service),
) -> EnhanceResponse:
    if len(payload.raw_prompt) > settings.max_input_chars:
        raise HTTPException(
            status_code=422,
            detail=f"Prompt exceeds maximum length of {settings.max_input_chars} characters.",
        )

    try:
        return await service.enhance(payload)
    except ProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/regenerate", response_model=EnhanceResponse)
@limiter.limit(rate_limit_string)
@daily_generation_limit
async def regenerate_variation(
    request: Request,
    payload: RegenerateRequest,
    settings: Settings = Depends(get_settings),
    service: PromptEnhancerService = Depends(get_enhancer_service),
) -> EnhanceResponse:
    if len(payload.raw_prompt) > settings.max_input_chars:
        raise HTTPException(
            status_code=422,
            detail=f"Prompt exceeds maximum length of {settings.max_input_chars} characters.",
        )

    try:
        return await service.regenerate_variation(payload)
    except ProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
