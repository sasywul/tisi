import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const NGECHAT_API_URL = "https://ngechat.com/api/bot";

function generateOTP(): string {
  const digits = "0123456789";
  let otp = "";
  for (let i = 0; i < 6; i++) {
    otp += digits[Math.floor(Math.random() * 10)];
  }
  return otp;
}

function normalizePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  // Convert 08xx to 628xx for WhatsApp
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
    const { phone, purpose } = await req.json();

    if (!phone || !purpose) {
      return new Response(
        JSON.stringify({ error: "phone and purpose are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!["register", "reset_password"].includes(purpose)) {
      return new Response(
        JSON.stringify({ error: "Invalid purpose" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const normalizedPhone = normalizePhone(phone);
    const phoneVariants = buildPhoneVariants(phone);
    console.log(`[send-otp] Sending OTP to ${normalizedPhone} for ${purpose}`);

    // For register: check if phone already registered (check multiple formats)
    if (purpose === "register") {
      const { data: existing, error: existingError } = await supabase
        .from("profiles")
        .select("id")
        .in("phone", phoneVariants)
        .maybeSingle();

      if (existingError) {
        console.error("[send-otp] Failed checking existing phone:", existingError);
        return new Response(
          JSON.stringify({ error: "Gagal memeriksa nomor HP" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (existing) {
        // IMPORTANT: return 200 so the frontend can show inline error without the SDK throwing
        return new Response(
          JSON.stringify({
            error: "Nomor HP sudah terdaftar",
            hint: "Silakan login, atau gunakan menu Lupa Password jika tidak ingat password.",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // For reset_password: check if phone exists
    if (purpose === "reset_password") {
      const { data: existing, error: existingError } = await supabase
        .from("profiles")
        .select("id, user_id")
        .in("phone", phoneVariants)
        .maybeSingle();

      if (existingError) {
        console.error("[send-otp] Failed checking phone for reset_password:", existingError);
        return new Response(
          JSON.stringify({ error: "Gagal memeriksa nomor HP" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!existing) {
        return new Response(
          JSON.stringify({ error: "Nomor HP tidak ditemukan" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Rate limit: max 3 OTPs per phone per 10 minutes
    const phoneKey = normalizedPhone; // canonical key for otp_codes
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: recentOtps } = await supabase
      .from("otp_codes")
      .select("id")
      .eq("phone", phoneKey)
      .eq("purpose", purpose)
      .gte("created_at", tenMinutesAgo);

    if (recentOtps && recentOtps.length >= 3) {
      return new Response(
        JSON.stringify({ error: "Terlalu banyak permintaan OTP. Coba lagi dalam 10 menit." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate OTP
    const code = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes

    // Store OTP
    const { error: insertError } = await supabase
      .from("otp_codes")
      .insert({
        phone: phoneKey,
        code,
        purpose,
        expires_at: expiresAt,
      });

    if (insertError) {
      console.error("[send-otp] Failed to store OTP:", insertError);
      return new Response(
        JSON.stringify({ error: "Gagal membuat OTP" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Send via ngechat.com WhatsApp API
    const ngechatApiKey = Deno.env.get("NGECHAT_API_KEY");
    const ngechatSessionId = Deno.env.get("NGECHAT_SESSION_ID");

    if (!ngechatApiKey || !ngechatSessionId) {
      console.error("[send-otp] NGECHAT_API_KEY or NGECHAT_SESSION_ID not configured");
      return new Response(
        JSON.stringify({ error: "WhatsApp service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const purposeLabel = purpose === "register" ? "Registrasi" : "Reset Password";
    const message = `🎫 *TISI FEST - Kode OTP*\n\nKode OTP untuk ${purposeLabel}:\n\n*${code}*\n\nKode ini berlaku selama 5 menit.\nJangan bagikan kode ini kepada siapapun.\n\n_Pesan ini dikirim otomatis oleh TISI FEST_`;

    const ngechatResponse = await fetch(`${NGECHAT_API_URL}/send-message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ngechatApiKey,
      },
      body: JSON.stringify({
        sessionId: ngechatSessionId,
        to: normalizedPhone,
        message: message,
      }),
    });

    const ngechatResult = await ngechatResponse.json();
    console.log("[send-otp] ngechat response:", JSON.stringify(ngechatResult));

    if (!ngechatResult.success) {
      console.error("[send-otp] ngechat failed:", ngechatResult);
      return new Response(
        JSON.stringify({ error: "Gagal mengirim OTP via WhatsApp", details: ngechatResult.message }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "OTP berhasil dikirim ke WhatsApp",
        expires_in: 300 // 5 minutes in seconds
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[send-otp] Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
