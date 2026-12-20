"use client";

import { Alert, Badge, Card, CardHeader, EmptyState, SelectField, TextField, cn } from "@abe/ui";
import { CheckCircle2, Circle, ListTodo, Trash2 } from "lucide-react";
import { useActionState, useOptimistic, useTransition } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { Task } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { initialFormState } from "@/lib/forms";
import { labelFor, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/options";
import { addTask, deleteTask, setTaskStatus } from "../actions";

const priorityTone = { low: "neutral", medium: "neutral", high: "warning", urgent: "danger" } as const;

export function TaskPanel({
  ventureId,
  tasks,
  canEdit,
}: {
  ventureId: string;
  tasks: Task[];
  canEdit: boolean;
}) {
  const [state, formAction] = useActionState(addTask.bind(null, ventureId), initialFormState);
  const [optimistic, applyOptimistic] = useOptimistic(
    tasks,
    (current, change: { id: string; status?: Task["status"]; removed?: boolean }) =>
      change.removed
        ? current.filter((t) => t.id !== change.id)
        : current.map((t) => (t.id === change.id && change.status ? { ...t, status: change.status } : t)),
  );
  const [, startTransition] = useTransition();
  const today = new Date().toISOString().slice(0, 10);

  const toggle = (task: Task) => {
    const status = task.status === "done" ? "todo" : "done";
    startTransition(async () => {
      applyOptimistic({ id: task.id, status });
      await setTaskStatus(ventureId, task.id, status);
    });
  };
  const remove = (task: Task) => {
    startTransition(async () => {
      applyOptimistic({ id: task.id, removed: true });
      await deleteTask(ventureId, task.id);
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Tasks" description="Next steps for this venture." />
        {optimistic.length === 0 ? (
          <EmptyState
            icon={<ListTodo className="size-7" />}
            title="No tasks yet"
            description="Add the next things to find out or do, such as interviewing ten potential customers."
          />
        ) : (
          <ul className="divide-y divide-border">
            {optimistic.map((task) => {
              const done = task.status === "done" || task.status === "cancelled";
              const overdue = !done && task.due_date && task.due_date < today;
              return (
                <li key={task.id} className="flex items-start gap-3 py-3">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggle(task)}
                    aria-label={task.status === "done" ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                    className="mt-0.5 rounded-full text-fg-subtle hover:text-accent disabled:cursor-default"
                  >
                    {task.status === "done" ? (
                      <CheckCircle2 className="size-5 text-success" />
                    ) : (
                      <Circle className="size-5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", done ? "text-fg-subtle line-through" : "text-fg")}>{task.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                      {task.status !== "todo" && task.status !== "done" ? (
                        <span>{labelFor(TASK_STATUSES, task.status)}</span>
                      ) : null}
                      {task.priority !== "medium" ? (
                        <Badge tone={priorityTone[task.priority]}>{labelFor(TASK_PRIORITIES, task.priority)}</Badge>
                      ) : null}
                      {task.due_date ? (
                        <span className={overdue ? "text-danger" : undefined}>
                          {overdue ? "Overdue · " : "Due "}
                          {formatDate(task.due_date)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={() => remove(task)}
                      aria-label={`Delete "${task.title}"`}
                      className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-raised hover:text-danger"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {canEdit ? (
        <Card>
          <CardHeader title="Add a task" />
          <form action={formAction} className="flex flex-col gap-4" noValidate key={state.status === "success" ? tasks.length : "form"}>
            {state.status === "error" && state.message ? <Alert>{state.message}</Alert> : null}
            <TextField
              label="Task"
              name="title"
              required
              maxLength={300}
              defaultValue={state.status === "error" ? state.values?.title : ""}
              error={state.fieldErrors?.title}
            />
            <SelectField
              label="Priority"
              name="priority"
              options={TASK_PRIORITIES}
              defaultValue={state.status === "error" ? state.values?.priority : "medium"}
            />
            <TextField
              label="Due date"
              name="due_date"
              type="date"
              defaultValue={state.status === "error" ? state.values?.due_date : ""}
              error={state.fieldErrors?.due_date}
            />
            <SubmitButton pendingLabel="Adding…">Add task</SubmitButton>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
