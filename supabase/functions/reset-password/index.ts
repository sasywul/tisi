import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function normalizePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("08")) {
    cleaned = "62" + cleaned.substring(1);
  } else if (cleaned.startsWith("+62")) {
    cleaned = cleaned.substring(1);
  }
  return cleaned;
}

function buildPhoneVariants(rawPhone: string): string[] {
  const cleaned = rawPhone.replace(/[\s\-\(\)]/g, "");
  const normalized = normalizePhone(cleaned);
  const variants = new Set<string>([cleaned, normalized]);

  if (cleaned.startsWith("08")) {
    variants.add("62" + cleaned.substring(1));
    variants.add("+62" + cleaned.substring(1));
  }

  if (normalized.startsWith("62")) {
    variants.add("0" + normalized.substring(2));
    variants.add("+" + normalized);
  }

  return Array.from(variants);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { phone, code, new_password } = await req.json();

    if (!phone || !code || !new_password) {
      return new Response(
        JSON.stringify({ error: "phone, code, and new_password are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (new_password.length < 6) {
      return new Response(
        JSON.stringify({ error: "Password minimal 6 karakter" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const phoneKey = normalizePhone(phone);
    const phoneVariants = buildPhoneVariants(phone);
    console.log(`[reset-password] Processing reset for phone: ${phoneKey}`);

    // Verify OTP is valid and verified
    const { data: otpRecord } = await supabase
      .from("otp_codes")
      .select("*")
      .in("phone", [phone, phoneKey])
      .eq("purpose", "reset_password")
      .eq("verified", true)
      .eq("code", code)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otpRecord) {
      return new Response(
        JSON.stringify({ error: "OTP tidak valid atau sudah kadaluarsa. Silakan minta kode baru." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find user by phone
    const { data: profile } = await supabase
      .from("profiles")
      .select("user_id")
      .in("phone", phoneVariants)
      .maybeSingle();

    if (!profile) {
      return new Response(
        JSON.stringify({ error: "Profil tidak ditemukan" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update password using admin API
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      profile.user_id,
      { password: new_password }
    );

    if (updateError) {
      console.error("[reset-password] Failed to update password:", updateError);
      return new Response(
        JSON.stringify({ error: "Gagal mengubah password" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Invalidate the used OTP
    await supabase
      .from("otp_codes")
      .delete()
      .eq("id", otpRecord.id);

    // Audit log
    await supabase.from("audit_logs").insert({
      user_id: profile.user_id,
      action: "password_reset",
      table_name: "auth.users",
      record_id: profile.user_id,
      details: { method: "whatsapp_otp" },
    });

    console.log(`[reset-password] Password reset successfully for user ${profile.user_id}`);

    return new Response(
      JSON.stringify({ success: true, message: "Password berhasil diubah" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[reset-password] Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
