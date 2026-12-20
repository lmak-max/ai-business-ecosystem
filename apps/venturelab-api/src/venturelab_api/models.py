"""Request and response models for the VentureLab API.

Limits mirror the database constraints so most bad input is rejected here with
a clear message, before it reaches Postgres (which enforces them again).
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Any

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
)


class VentureStage(StrEnum):
    IDEA = "idea"
    RESEARCH = "research"
    VALIDATION = "validation"
    PLANNING = "planning"
    LAUNCH = "launch"
    GROWTH = "growth"


class VentureStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"
    ARCHIVED = "archived"


class TaskStatus(StrEnum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    BLOCKED = "blocked"
    DONE = "done"
    CANCELLED = "cancelled"


class TaskPriority(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


def _blank_to_none(value: str | None) -> str | None:
    return value or None


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
ShortText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=300),
    AfterValidator(_blank_to_none),
]
MediumText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=5000),
    AfterValidator(_blank_to_none),
]
LongText = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=10000),
    AfterValidator(_blank_to_none),
]


def _upper(value: object) -> object:
    return value.strip().upper() if isinstance(value, str) else value


CountryCode = Annotated[str, BeforeValidator(_upper), StringConstraints(pattern=r"^[A-Z]{2}$")]
CurrencyCode = Annotated[str, BeforeValidator(_upper), StringConstraints(pattern=r"^[A-Z]{3}$")]
Money = Annotated[Decimal, Field(ge=0, max_digits=18, decimal_places=2)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --------------------------------------------------------------------- briefs
class BriefFields(_Input):
    problem: LongText = None
    solution: LongText = None
    target_customers: LongText = None
    value_proposition: LongText = None
    revenue_model: LongText = None
    competitors_known: LongText = None
    founder_context: LongText = None


class BriefCreate(BriefFields):
    key_assumptions: list[
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    ] = Field(default_factory=list, max_length=50)
    change_note: ShortText = None


class Brief(BaseModel):
    id: uuid.UUID
    venture_id: uuid.UUID
    version: int
    problem: str | None
    solution: str | None
    target_customers: str | None
    value_proposition: str | None
    revenue_model: str | None
    competitors_known: str | None
    founder_context: str | None
    key_assumptions: list[str]
    change_note: str | None
    created_by: uuid.UUID | None
    created_at: datetime


# ------------------------------------------------------------------- ventures
class VentureCreate(_Input):
    organization_id: uuid.UUID | None = Field(
        default=None, description="Defaults to the caller's personal workspace."
    )
    name: Name
    tagline: ShortText = None
    description: LongText = None
    industry: Annotated[
        str | None,
        StringConstraints(strip_whitespace=True, max_length=200),
        AfterValidator(_blank_to_none),
    ] = None
    country_code: CountryCode | None = None
    target_markets: list[CountryCode] = Field(default_factory=list, max_length=50)
    currency_code: CurrencyCode = "USD"
    startup_capital: Money | None = None
    stage: VentureStage = VentureStage.IDEA
    brief: BriefFields | None = Field(
        default=None, description="Optional first version of the venture brief."
    )


class VentureUpdate(_Input):
    name: Name | None = None
    tagline: ShortText = None
    description: LongText = None
    industry: Annotated[
        str | None,
        StringConstraints(strip_whitespace=True, max_length=200),
        AfterValidator(_blank_to_none),
    ] = None
    country_code: CountryCode | None = None
    target_markets: list[CountryCode] | None = Field(default=None, max_length=50)
    currency_code: CurrencyCode | None = None
    startup_capital: Money | None = None
    stage: VentureStage | None = None
    status: VentureStatus | None = None


class VentureSummary(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    name: str
    tagline: str | None
    industry: str | None
    country_code: str | None
    currency_code: str
    stage: VentureStage
    status: VentureStatus
    brief_version: int | None
    brief_completeness: int = Field(description="Share of core brief fields filled in, 0-100.")
    open_tasks: int
    created_at: datetime
    updated_at: datetime


class Venture(VentureSummary):
    created_by: uuid.UUID | None
    description: str | None
    target_markets: list[str]
    startup_capital: Decimal | None
    current_brief: Brief | None
    can_edit: bool
    can_delete: bool


# ---------------------------------------------------------------------- tasks
class TaskCreate(_Input):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
    description: MediumText = None
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    assignee_id: uuid.UUID | None = None
    due_date: date | None = None


class TaskUpdate(_Input):
    title: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
        | None
    ) = None
    description: MediumText = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    assignee_id: uuid.UUID | None = None
    due_date: date | None = None


class Task(BaseModel):
    id: uuid.UUID
    venture_id: uuid.UUID
    title: str
    description: str | None
    status: TaskStatus
    priority: TaskPriority
    assignee_id: uuid.UUID | None
    due_date: date | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


# ------------------------------------------------------------------ dashboard
class NextStep(BaseModel):
    venture_id: uuid.UUID
    venture_name: str
    action: str
    reason: str


class ActivityItem(BaseModel):
    kind: str  # venture_created | brief_saved | task_completed
    venture_id: uuid.UUID
    venture_name: str
    detail: str
    at: datetime


class Dashboard(BaseModel):
    total_ventures: int
    ventures_in_development: int
    ventures_by_stage: dict[str, int]
    open_tasks: int
    overdue_tasks: int
    completed_assessments: int | None = Field(
        description="Null until the AI Venture Board exists (Milestone 6)."
    )
    recent_activity: list[ActivityItem]
    next_steps: list[NextStep] = Field(
        description="Rule-based suggestions from missing venture information. Not AI-generated."
    )


def to_model(model: type[BaseModel], row: dict[str, Any]) -> Any:
    return model.model_validate(row)
