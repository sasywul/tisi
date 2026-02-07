import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Helper to send ticket via WhatsApp after payment
async function sendTicketWhatsApp(transactionId: string) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const response = await fetch(`${supabaseUrl}/functions/v1/send-ticket-wa`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ transaction_id: transactionId }),
    });
    const result = await response.json();
    console.log(`[check-status] WhatsApp ticket send result:`, JSON.stringify(result));
    return result;
  } catch (err) {
    console.error(`[check-status] Failed to send WhatsApp ticket:`, err);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify user
    const anonClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user: authUser }, error: authError } = await anonClient.auth.getUser();
    if (authError || !authUser) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const userId = authUser.id;

    // Parse request body
    const { transaction_id } = await req.json();
    if (!transaction_id) {
      return new Response(
        JSON.stringify({ error: "transaction_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[check-status] User ${userId} checking status for transaction ${transaction_id}`);

    // Get transaction
    const { data: transaction, error: txnError } = await supabase
      .from("transactions")
      .select("*")
      .eq("id", transaction_id)
      .eq("user_id", userId)
      .maybeSingle();

    if (txnError || !transaction) {
      console.error(`[check-status] Transaction not found:`, txnError);
      return new Response(
        JSON.stringify({ error: "Transaction not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // If already paid or expired, return local status
    if (transaction.status === "paid" || transaction.status === "expired") {
      return new Response(
        JSON.stringify({ success: true, status: transaction.status }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check Pakasir status via Transaction Detail API
    const projectSlug = Deno.env.get("PAKASIR_SLUG")!;
    const apiKey = Deno.env.get("PAKASIR_API_KEY")!;
    const orderId = transaction.payment_reference || `TISI-${transaction_id.slice(0, 8).toUpperCase()}`;

    const checkUrl = `https://app.pakasir.com/api/transactiondetail?project=${encodeURIComponent(projectSlug)}&amount=${transaction.total_price}&order_id=${encodeURIComponent(orderId)}&api_key=${encodeURIComponent(apiKey)}`;

    console.log(`[check-status] Calling Pakasir check-status for order_id: ${orderId}`);

    const pakasirResponse = await fetch(checkUrl, { method: "GET" });
    const pakasirData = await pakasirResponse.json();

    console.log(`[check-status] Pakasir response:`, JSON.stringify(pakasirData));

    const paymentStatus = pakasirData.transaction?.status || "unknown";

    // If Pakasir says completed but our DB still pending, process payment
    if (paymentStatus === "completed" && transaction.status === "pending") {
      console.log(`[check-status] Payment confirmed by Pakasir, processing...`);
      const { data: processResult } = await supabase.rpc("process_payment", {
        p_transaction_id: transaction_id,
        p_payment_reference: orderId,
      });
      console.log(`[check-status] process_payment result:`, processResult);
      
      // Send ticket via WhatsApp after successful payment
      if (processResult) {
        console.log(`[check-status] Sending ticket via WhatsApp...`);
        await sendTicketWhatsApp(transaction_id);
      }
      
      return new Response(
        JSON.stringify({ success: true, status: "paid" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Map Pakasir status to our status
    let mappedStatus = transaction.status;
    if (paymentStatus === "completed") mappedStatus = "paid";
    else if (paymentStatus === "expired" || paymentStatus === "cancelled") {
      mappedStatus = "expired";
      // Update local DB
      if (transaction.status === "pending") {
        console.log(`[check-status] Payment expired/cancelled by Pakasir, expiring transaction...`);
        await supabase
          .from("transactions")
          .update({ status: "expired", updated_at: new Date().toISOString() })
          .eq("id", transaction_id);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        status: mappedStatus,
        data: pakasirData.transaction || null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(`[check-status] Unexpected error:`, err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
