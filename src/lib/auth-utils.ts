import { z } from "zod";

// ─────────────────────────────────────────────────────────────
// Validation Schemas
// ─────────────────────────────────────────────────────────────

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Nomor HP harus diisi")
  .regex(/^08\d{8,13}$/, "Format: 08xxxxxxxxxx (10-15 digit)");

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email harus diisi")
  .email("Format email tidak valid")
  .max(255, "Email maksimal 255 karakter");

export const passwordSchema = z
  .string()
  .min(6, "Password minimal 6 karakter")
  .max(72, "Password maksimal 72 karakter");

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, "Nama lengkap harus diisi")
  .max(100, "Nama maksimal 100 karakter");

export const otpSchema = z
  .string()
  .length(6, "Kode OTP harus 6 digit")
  .regex(/^\d{6}$/, "Kode OTP harus berupa angka");

export const signupFormSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
});

export const resetPasswordFormSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Password tidak cocok",
    path: ["confirmPassword"],
  });

// ─────────────────────────────────────────────────────────────
// Error Extraction
// ─────────────────────────────────────────────────────────────

/**
 * Extract user-friendly error message from Supabase edge function errors.
 * Works with FunctionsHttpError that has context.body as JSON string or object.
 * ALWAYS prioritizes error/hint from the response body.
 */
export async function extractEdgeFunctionError(err: any): Promise<string> {
  const fallback = "Terjadi kesalahan. Silakan coba lagi.";

  const safeParse = (input: unknown): any => {
    try {
      if (!input) return undefined;
      if (typeof input === "object") return input;
      if (typeof input !== "string") return undefined;

      const raw = input.trim();
      if (!raw) return undefined;

      // If the message contains a technical prefix, remove it before parsing.
      const stripped = raw.replace(/^Edge function returned \d+:\s*(Error,?\s*)?/i, "").trim();

      // If JSON is embedded in a longer string, extract the {...} portion.
      const start = stripped.indexOf("{");
      const end = stripped.lastIndexOf("}");
      const jsonLike = start !== -1 && end !== -1 && end > start ? stripped.slice(start, end + 1) : stripped;

      // Attempt JSON parse; if it fails, just return the cleaned string.
      try {
        return JSON.parse(jsonLike);
      } catch {
        // Some environments escape quotes like: {\"error\":...}
        try {
          return JSON.parse(jsonLike.replace(/\\"/g, '"'));
        } catch {
          return stripped || undefined;
        }
      }
    } catch {
      return undefined;
    }
  };

  const joinMsg = (parsed: any): string | null => {
    if (!parsed) return null;
    if (typeof parsed === "string") return parsed.trim() || null;
    const msg = parsed?.error || parsed?.message;
    const hint = parsed?.hint;
    const joined = [msg, hint].filter(Boolean).join(". ");
    return joined || null;
  };

  try {
    // 1) FunctionsHttpError (supabase.functions.invoke) puts body in context.body
    const contextBody = err?.context?.body;
    if (contextBody) {
      const fromContext = joinMsg(safeParse(contextBody));
      if (fromContext) return fromContext;
    }

    // 2) Some environments attach response.body
    const responseBody = err?.response?.body;
    if (responseBody) {
      const fromResponse = joinMsg(safeParse(responseBody));
      if (fromResponse) return fromResponse;
    }

    // 3) Supabase often embeds JSON inside err.message for non-2xx:
    //    "Edge function returned 409: Error, {\"error\":...,\"hint\":...}"
    const message = typeof err?.message === "string" ? err.message : "";
    if (message) {
      const jsonMatch = message.match(/(\{[\s\S]*\})/);
      if (jsonMatch?.[1]) {
        const fromMessageJson = joinMsg(safeParse(jsonMatch[1]));
        if (fromMessageJson) return fromMessageJson;
      }

      // If it's still the raw technical prefix, strip it
      const cleaned = message.replace(/^Edge function returned \d+:\s*(Error,?\s*)?/i, "").trim();
      if (cleaned && cleaned !== message && cleaned.length > 0) return cleaned;
    }

    // 4) Some auth errors use error_description
    const errorDescription = err?.error_description;
    if (typeof errorDescription === "string" && errorDescription.trim()) return errorDescription;

    // 5) Direct error property
    if (typeof err?.error === "string" && err.error.trim()) {
      const hint = typeof err?.hint === "string" ? err.hint : "";
      return [err.error, hint].filter(Boolean).join(". ");
    }

    // 6) Use message if it exists and isn't a technical error
    if (message && !message.includes("Edge function returned") && message.length < 200) {
      return message;
    }
  } catch {
    // ignore parsing errors
  }

  return fallback;
}

/**
 * Normalize phone number to Indonesian format (628xxx)
 */
export function normalizePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("08")) {
    cleaned = "62" + cleaned.substring(1);
  } else if (cleaned.startsWith("+62")) {
    cleaned = cleaned.substring(1);
  }
  return cleaned;
}

/**
 * Format phone for display (0812-xxxx-xxxx)
 */
export function formatPhoneDisplay(phone: string): string {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length < 10) return phone;

  // Convert 62 to 0 if needed
  let local = cleaned;
  if (local.startsWith("62")) {
    local = "0" + local.substring(2);
  }

  // Format as 0812-xxxx-xxxx
  if (local.length >= 12) {
    return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
  }
  return local;
}
