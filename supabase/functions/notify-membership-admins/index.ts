import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ADMIN_APPLICATIONS_URL = "https://ilpb2810.github.io/chikbaraik.org/membership-admin.html";

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in to submit a membership application." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const resendFromEmail = Deno.env.get("RESEND_FROM_EMAIL");

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !resendApiKey || !resendFromEmail) {
    console.error("Membership email notification secrets are not configured.");
    return jsonResponse({ error: "Administrator email notifications are not configured yet." }, 503);
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) {
    return jsonResponse({ error: "Your session could not be verified." }, 401);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: profile, error: profileError } = await serviceClient
      .from("membership_profiles")
      .select("user_id, email, full_name, status, created_at")
      .eq("user_id", callerData.user.id)
      .maybeSingle();

    if (profileError) {
      throw profileError;
    }
    if (!profile || profile.status !== "pending") {
      return jsonResponse({ error: "There is no pending application to notify administrators about." }, 403);
    }

    const { data: adminRecords, error: adminsError } = await serviceClient
      .from("membership_admins")
      .select("user_id");

    if (adminsError) {
      throw adminsError;
    }
    if (!adminRecords) {
      throw new Error("The administrator list could not be loaded.");
    }

    const adminUsers = await Promise.all(
      adminRecords.map(async ({ user_id }) => {
        const { data, error } = await serviceClient.auth.admin.getUserById(user_id);
        if (error) {
          throw error;
        }
        return data.user?.email;
      })
    );
    const recipients = [...new Set(adminUsers.filter((email): email is string => Boolean(email)))];

    if (recipients.length === 0) {
      throw new Error("No administrator accounts have email addresses.");
    }

    const { data: claimed, error: claimError } = await serviceClient.rpc(
      "claim_membership_application_notification",
      { application_user_id: callerData.user.id }
    );

    if (claimError) {
      throw claimError;
    }
    if (!claimed) {
      return jsonResponse({ sent: false, message: "This application was already notified or is being processed." });
    }

    const safeName = escapeHtml(profile.full_name);
    const safeEmail = escapeHtml(profile.email);
    const idempotencyKey = `membership-application-${profile.user_id}-${new Date(profile.created_at).getTime()}`;

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          from: resendFromEmail,
          to: recipients,
          subject: `New membership application: ${profile.full_name}`,
          text: `${profile.full_name} (${profile.email}) submitted a membership application.\nReview it at ${ADMIN_APPLICATIONS_URL}`,
          html: `<p><strong>${safeName}</strong> (${safeEmail}) submitted a membership application.</p><p><a href="${ADMIN_APPLICATIONS_URL}">Review pending applications</a></p>`,
        }),
      });

      if (!response.ok) {
        throw new Error(`Resend returned ${response.status}: ${await response.text()}`);
      }

      const { error: updateError } = await serviceClient
        .from("membership_application_notification_attempts")
        .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
        .eq("user_id", profile.user_id);

      if (updateError) {
        throw updateError;
      }

      return jsonResponse({ sent: true });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const { error: updateError } = await serviceClient
        .from("membership_application_notification_attempts")
        .update({ status: "failed", last_error: errorMessage })
        .eq("user_id", profile.user_id);

      if (updateError) {
        console.error("Failed to record membership email notification failure:", updateError);
      }
      throw error;
    }
  } catch (error) {
    console.error("Membership administrator email notification failed:", error);
    return jsonResponse({ error: "The administrator email notification could not be sent." }, 502);
  }
});
