"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, apiClient, unwrap } from "@/lib/api/client";
import {
  briefSchema,
  formValues,
  parseForm,
  taskSchema,
  ventureDetailsSchema,
  ventureUpdateSchema,
  type FormState,
} from "@/lib/forms";
import { BRIEF_SECTIONS } from "@/lib/options";

const DETAIL_FIELDS = [
  "name", "tagline", "description", "industry", "country_code",
  "currency_code", "startup_capital", "stage",
] as const;
const BRIEF_FIELDS = BRIEF_SECTIONS.map((s) => s.name);

/** Turn an API error into form state; let redirects and 404s through. */
function apiFailure(error: unknown, values?: Record<string, string>): FormState {
  if (error instanceof ApiError) {
    return {
      status: "error",
      message: error.status === 403 ? "You don't have permission to do that." : error.message,
      fieldErrors: error.fields,
      values,
    };
  }
  throw error;
}

export async function createVenture(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, [...DETAIL_FIELDS, ...BRIEF_FIELDS]);
  const details = parseForm(ventureDetailsSchema, values);
  if (!details.ok) return details.state;
  const brief = parseForm(briefSchema.omit({ change_note: true }), values);
  if (!brief.ok) return brief.state;
  const hasBrief = Object.values(brief.data).some((v) => v !== null);

  let ventureId: string;
  try {
    const api = await apiClient();
    const venture = unwrap(
      await api.POST("/v1/ventures", {
        body: { ...details.data, brief: hasBrief ? brief.data : null },
      }),
    );
    ventureId = venture.id;
  } catch (error) {
    return apiFailure(error, values);
  }
  revalidatePath("/", "layout");
  redirect(`/ventures/${ventureId}?created=1`);
}

export async function updateVenture(
  ventureId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData, [...DETAIL_FIELDS, "status"]);
  const parsed = parseForm(ventureUpdateSchema, values);
  if (!parsed.ok) return parsed.state;
  try {
    const api = await apiClient();
    unwrap(
      await api.PATCH("/v1/ventures/{venture_id}", {
        params: { path: { venture_id: ventureId } },
        body: parsed.data,
      }),
    );
  } catch (error) {
    return apiFailure(error, values);
  }
  revalidatePath("/", "layout");
  return { status: "success", message: "Venture details saved." };
}

export async function saveBrief(
  ventureId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData, [...BRIEF_FIELDS, "change_note"]);
  const parsed = parseForm(briefSchema, values);
  if (!parsed.ok) return parsed.state;
  try {
    const api = await apiClient();
    const brief = unwrap(
      await api.POST("/v1/ventures/{venture_id}/briefs", {
        params: { path: { venture_id: ventureId } },
        body: parsed.data,
      }),
    );
    revalidatePath(`/ventures/${ventureId}`);
    revalidatePath("/dashboard");
    return { status: "success", message: `Saved as version ${brief.version}.` };
  } catch (error) {
    return apiFailure(error, values);
  }
}

export async function deleteVenture(ventureId: string): Promise<{ error: string } | void> {
  try {
    const api = await apiClient();
    const result = await api.DELETE("/v1/ventures/{venture_id}", {
      params: { path: { venture_id: ventureId } },
    });
    if (!result.response.ok) unwrap(result);
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/ventures?deleted=1");
}

export async function addTask(
  ventureId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData, ["title", "priority", "due_date"]);
  const parsed = parseForm(taskSchema, values);
  if (!parsed.ok) return parsed.state;
  try {
    const api = await apiClient();
    unwrap(
      await api.POST("/v1/ventures/{venture_id}/tasks", {
        params: { path: { venture_id: ventureId } },
        body: parsed.data,
      }),
    );
  } catch (error) {
    return apiFailure(error, values);
  }
  revalidatePath(`/ventures/${ventureId}`);
  revalidatePath("/dashboard");
  return { status: "success", message: "Task added." };
}

export async function setTaskStatus(ventureId: string, taskId: string, status: string) {
  const allowed = ["todo", "in_progress", "blocked", "done", "cancelled"] as const;
  const next = allowed.find((s) => s === status);
  if (!next) return;
  const api = await apiClient();
  unwrap(
    await api.PATCH("/v1/tasks/{task_id}", {
      params: { path: { task_id: taskId } },
      body: { status: next },
    }),
  );
  revalidatePath(`/ventures/${ventureId}`);
  revalidatePath("/dashboard");
}

export async function deleteTask(ventureId: string, taskId: string) {
  const api = await apiClient();
  const result = await api.DELETE("/v1/tasks/{task_id}", {
    params: { path: { task_id: taskId } },
  });
  if (!result.response.ok) unwrap(result);
  revalidatePath(`/ventures/${ventureId}`);
  revalidatePath("/dashboard");
}
