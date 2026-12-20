"use server";

import { getServerSupabase } from "@abe/supabase-auth/server";
import { safeNextPath } from "@abe/supabase-auth/redirect";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formValues, type FormState } from "@/lib/forms";
import { siteUrl } from "@/lib/env";

const email = z.string().trim().toLowerCase().email("Enter a valid email address");
const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "Use 72 characters or fewer");

function fieldError(field: string, message: string, values: Record<string, string>): FormState {
  return { status: "error", fieldErrors: { [field]: message }, values };
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["email", "password", "next"]);
  const parsed = email.safeParse(values.email);
  if (!parsed.success) return fieldError("email", parsed.error.issues[0].message, values);
  if (!values.password) return fieldError("password", "Enter your password", values);

  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data,
    password: values.password,
  });
  if (error) {
    const unconfirmed = error.code === "email_not_confirmed";
    return {
      status: "error",
      message: unconfirmed
        ? "Please confirm your email address first. Check your inbox for the link."
        : "That email and password don't match an account.",
      values: { email: values.email, next: values.next },
    };
  }
  redirect(safeNextPath(values.next, "/dashboard"));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["full_name", "email", "password"]);
  const keep = { full_name: values.full_name, email: values.email };
  const fullName = values.full_name.trim().slice(0, 200);
  const parsedEmail = email.safeParse(values.email);
  if (!parsedEmail.success) return fieldError("email", parsedEmail.error.issues[0].message, keep);
  const parsedPassword = password.safeParse(values.password);
  if (!parsedPassword.success) {
    return fieldError("password", parsedPassword.error.issues[0].message, keep);
  }

  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.signUp({
    email: parsedEmail.data,
    password: parsedPassword.data,
    options: {
      data: fullName ? { full_name: fullName } : {},
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/dashboard`,
    },
  });
  if (error) {
    const weak = error.code === "weak_password";
    return {
      status: "error",
      message: weak
        ? "Choose a stronger password."
        : "We couldn't create your account. Please try again.",
      values: keep,
    };
  }
  // Same message whether or not the address already has an account, so the
  // form can't be used to discover who has signed up.
  return {
    status: "success",
    message: `We've sent a confirmation link to ${parsedEmail.data}. Open it to finish creating your account.`,
  };
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["email"]);
  const parsed = email.safeParse(values.email);
  if (!parsed.success) return fieldError("email", parsed.error.issues[0].message, values);
  const supabase = await getServerSupabase();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
  });
  return {
    status: "success",
    message: "If an account exists for that address, we've sent a link to reset the password.",
  };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["password", "confirm"]);
  const parsed = password.safeParse(values.password);
  if (!parsed.success) return fieldError("password", parsed.error.issues[0].message, {});
  if (values.password !== values.confirm) return fieldError("confirm", "The passwords don't match", {});
  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    return {
      status: "error",
      message:
        error.code === "same_password"
          ? "Choose a password you haven't used for this account."
          : "We couldn't update your password. Request a new reset link and try again.",
    };
  }
  redirect("/dashboard?password=updated");
}
