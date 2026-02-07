import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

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

    console.log(`[simulate-payment] User ${userId} simulating payment for transaction ${transaction_id}`);

    // Get transaction - must be pending and belong to user
    const { data: transaction, error: txnError } = await supabase
      .from("transactions")
      .select("*")
      .eq("id", transaction_id)
      .eq("user_id", userId)
      .eq("status", "pending")
      .maybeSingle();

    if (txnError || !transaction) {
      console.error(`[simulate-payment] Transaction not found or not pending:`, txnError);
      return new Response(
        JSON.stringify({ error: "Transaction not found or not in pending status" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get Pakasir credentials
    const projectSlug = Deno.env.get("PAKASIR_SLUG")!;
    const apiKey = Deno.env.get("PAKASIR_API_KEY")!;
    const orderId = transaction.payment_reference || `TISI-${transaction_id.slice(0, 8).toUpperCase()}`;

    console.log(`[simulate-payment] Calling Pakasir simulation API for order_id: ${orderId}, amount: ${transaction.total_price}`);

    // Call Pakasir Payment Simulation API
    const simulationResponse = await fetch("https://app.pakasir.com/api/paymentsimulation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project: projectSlug,
        order_id: orderId,
        amount: transaction.total_price,
        api_key: apiKey,
      }),
    });

    const simulationData = await simulationResponse.json();
    console.log(`[simulate-payment] Pakasir simulation response:`, JSON.stringify(simulationData));

    if (!simulationResponse.ok) {
      console.error(`[simulate-payment] Pakasir simulation failed with status ${simulationResponse.status}`);
      return new Response(
        JSON.stringify({ 
          error: "Payment simulation failed", 
          details: simulationData 
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Payment simulation triggered. Webhook will process the payment shortly.",
        data: simulationData 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(`[simulate-payment] Unexpected error:`, err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
