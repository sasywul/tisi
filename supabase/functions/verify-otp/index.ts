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
    const { phone, code, purpose } = await req.json();

    if (!phone || !code || !purpose) {
      return new Response(
        JSON.stringify({ error: "phone, code, and purpose are required" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const phoneVariants = buildPhoneVariants(phone);
    const phoneKey = normalizePhone(phone);
    console.log(`[verify-otp] Verifying OTP for ${phoneKey}, purpose: ${purpose}`);

    // Find latest unverified OTP for this phone and purpose
    // Backward compatible: old rows may store raw phone, new rows store normalized phoneKey
    const { data: otpRecord, error: findError } = await supabase
      .from("otp_codes")
      .select("*")
      .in("phone", [phone, phoneKey])
      .eq("purpose", purpose)
      .eq("verified", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (findError || !otpRecord) {
      console.log("[verify-otp] No valid OTP found");
      return new Response(
        JSON.stringify({ error: "Kode OTP tidak valid atau sudah kadaluarsa" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check attempts (max 5)
    if (otpRecord.attempts >= 5) {
      return new Response(
        JSON.stringify({ error: "Terlalu banyak percobaan. Minta kode OTP baru." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Increment attempts
    await supabase
      .from("otp_codes")
      .update({ attempts: otpRecord.attempts + 1 })
      .eq("id", otpRecord.id);

    // Verify code
    if (otpRecord.code !== code) {
      console.log("[verify-otp] Code mismatch");
      return new Response(
        JSON.stringify({ error: "Kode OTP salah" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Mark as verified
    await supabase
      .from("otp_codes")
      .update({ verified: true })
      .eq("id", otpRecord.id);

    console.log(`[verify-otp] OTP verified successfully for ${phoneKey}`);

    // For reset_password, generate a temporary token
    if (purpose === "reset_password") {
      // Find user by phone
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id, email")
        .in("phone", phoneVariants)
        .maybeSingle();

      if (!profile) {
        return new Response(
          JSON.stringify({ error: "Profil tidak ditemukan" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          verified: true,
          user_id: profile.user_id,
          email: profile.email,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, verified: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[verify-otp] Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
