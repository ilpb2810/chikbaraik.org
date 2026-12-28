import { supabase } from "./supabase-client.js";
import { localized, setLocalizedText } from "./i18n.js";

export function setFeedback(element, text, state = "info") {
  const { key, values = {} } = typeof text === "string" ? localized(text) : text;
  setLocalizedText(element, key, values);
  element.dataset.state = state;
  element.hidden = !key;
}

export async function requireAdminAccess({
  accessStatus,
  loginLink,
  pageContent,
  adminNavigation,
  accountPanel,
  welcomeLabel,
}) {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw error;
  }

  const user = data.session?.user;
  if (!user) {
    setFeedback(accessStatus, "Sign in with an administrator account to continue.", "info");
    loginLink.hidden = false;
    return null;
  }

  const { data: adminRecord, error: adminError } = await supabase
    .from("membership_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError) {
    throw adminError;
  }

  if (!adminRecord) {
    setFeedback(accessStatus, "This account does not have administrator access.", "error");
    loginLink.hidden = false;
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("membership_profiles")
    .select("full_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  const metadataName = typeof user.user_metadata?.full_name === "string"
    ? user.user_metadata.full_name.trim()
    : "";
  const name = profile?.full_name?.trim() || metadataName || user.email || "administrator";
  setLocalizedText(welcomeLabel, "Hello, {name}", { name });
  accountPanel.hidden = false;
  adminNavigation.hidden = false;
  pageContent.hidden = false;
  accessStatus.hidden = true;
  loginLink.hidden = true;
  return user;
}

export function bindAdminSignOut(button, feedback) {
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }
      window.location.assign("./index.html#members");
    } catch (error) {
      setFeedback(feedback, localized("Sign-out failed: {error}", { error: error.message }), "error");
      console.error("Administrator sign-out failed:", error);
    } finally {
      button.disabled = false;
    }
  });
}
