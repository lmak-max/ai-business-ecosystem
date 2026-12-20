"""Dashboard summary for the signed-in user, across every organization they belong to.

Next steps are simple rules over missing information, not AI output.
"""

from __future__ import annotations

from fastapi import APIRouter
from platform_core.auth import CurrentUser
from platform_core.db import DatabaseDep

from venturelab_api.models import ActivityItem, Dashboard, NextStep

router = APIRouter(tags=["dashboard"])

# Order matters: the first missing field is the suggested next step.
_BRIEF_PROMPTS = (
    ("problem", "Describe the problem", "Every assessment starts from the problem being solved."),
    (
        "target_customers",
        "Identify your customers",
        "Market and growth analysis need a target customer.",
    ),
    ("solution", "Explain your solution", "The brief does not yet say how the problem is solved."),
    ("value_proposition", "Write the value proposition", "Customers need a reason to choose you."),
    (
        "revenue_model",
        "Describe the revenue model",
        "Financial analysis needs to know how you earn money.",
    ),
)


@router.get("/dashboard")
async def get_dashboard(user: CurrentUser, database: DatabaseDep) -> Dashboard:
    async with database.as_user(user) as conn:
        cur = await conn.execute(
            """
            select count(*)::int as total,
                   (count(*) filter (where status = 'active' and stage <> 'growth'))::int
                     as in_development
            from venturelab.ventures
            """
        )
        totals = await cur.fetchone()
        assert totals is not None

        cur = await conn.execute(
            "select stage::text as stage, count(*)::int as n from venturelab.ventures "
            "where status <> 'archived' group by stage"
        )
        by_stage = {row["stage"]: row["n"] for row in await cur.fetchall()}

        cur = await conn.execute(
            """
            select (count(*) filter (where status in ('todo', 'in_progress', 'blocked')))::int
                     as open,
                   (count(*) filter (where status in ('todo', 'in_progress', 'blocked')
                                       and due_date < current_date))::int as overdue
            from venturelab.venture_tasks
            """
        )
        tasks = await cur.fetchone()
        assert tasks is not None

        cur = await conn.execute(
            """
            (select 'venture_created' as kind, v.id as venture_id, v.name as venture_name,
                    'Venture created' as detail, v.created_at as at
               from venturelab.ventures v order by v.created_at desc limit 10)
            union all
            (select 'brief_saved', v.id, v.name, 'Brief version ' || b.version || ' saved',
                    b.created_at
               from venturelab.venture_briefs b join venturelab.ventures v on v.id = b.venture_id
              where b.version > 1
              order by b.created_at desc limit 10)
            union all
            (select 'task_completed', v.id, v.name, 'Completed: ' || t.title, t.completed_at
               from venturelab.venture_tasks t join venturelab.ventures v on v.id = t.venture_id
              where t.completed_at is not null
              order by t.completed_at desc limit 10)
            order by at desc limit 10
            """
        )
        activity = [ActivityItem.model_validate(row) for row in await cur.fetchall()]

        cur = await conn.execute(
            """
            select v.id, v.name, b.problem, b.target_customers, b.solution,
                   b.value_proposition, b.revenue_model, b.id as brief_id
            from venturelab.ventures v
            left join lateral (
              select * from venturelab.venture_briefs b
              where b.venture_id = v.id order by b.version desc limit 1
            ) b on true
            where v.status = 'active' and private.is_org_editor(v.organization_id)
            order by v.updated_at desc
            limit 20
            """
        )
        next_steps: list[NextStep] = []
        for row in await cur.fetchall():
            for field, action, reason in _BRIEF_PROMPTS:
                if not row[field]:
                    next_steps.append(
                        NextStep(
                            venture_id=row["id"],
                            venture_name=row["name"],
                            action=action,
                            reason=reason,
                        )
                    )
                    break
            if len(next_steps) == 5:
                break

    return Dashboard(
        total_ventures=totals["total"],
        ventures_in_development=totals["in_development"],
        ventures_by_stage=by_stage,
        open_tasks=tasks["open"],
        overdue_tasks=tasks["overdue"],
        completed_assessments=None,
        recent_activity=activity,
        next_steps=next_steps,
    )
