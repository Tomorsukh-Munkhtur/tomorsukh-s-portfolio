"use server";

import { z } from "zod";
import { isSupabaseConfigured } from "../config";
import { createPublicClient } from "../supabase/public";

export type ContactFields = { name: string; email: string; body: string };

/** After a failed send the visitor's text comes back, so the form can show it again. */
export type ContactState = { status: "idle" | "success" | "error" | "invalid"; fields?: ContactFields };

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(200),
  subject: z.string().trim().max(200),
  body: z.string().trim().min(1).max(5000),
});

/** Saves a message from the «Холбогдох» panel; it shows up in the admin's inbox. */
export async function sendMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Honeypot: real visitors never see or fill this field.
  if (formData.get("website")) return { status: "success" };

  const fields: ContactFields = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? "").trim(),
    body: String(formData.get("body") ?? ""),
  };
  const parsed = schema.safeParse({ ...fields, subject: formData.get("subject") ?? "" });
  if (!parsed.success) return { status: "invalid", fields };

  if (!isSupabaseConfigured) return { status: "success" };

  const { error } = await createPublicClient().from("messages").insert(parsed.data);
  if (error) {
    console.error("Failed to save contact message:", error.message);
    return { status: "error", fields };
  }
  return { status: "success" };
}
