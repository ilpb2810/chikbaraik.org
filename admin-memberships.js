import { supabase } from "./supabase-client.js";
import { bindAdminSignOut, requireAdminAccess, setFeedback } from "./admin-common.js";

const accessStatus = document.querySelector("#admin-access-status");
const loginLink = document.querySelector("#admin-login-link");
const pageContent = document.querySelector("#admin-page-content");
const adminNavigation = document.querySelector("#admin-navigation");
const accountPanel = document.querySelector("#admin-account-panel");
const welcomeLabel = document.querySelector("#admin-welcome");
const signOutButton = document.querySelector("#admin-sign-out");
const adminMessage = document.querySelector("#membership-admin-message");
const applicationsList = document.querySelector("#membership-applications");

function addApplicationDetail(container, label, value) {
  if (!value) {
    return;
  }

  const paragraph = document.createElement("p");
  paragraph.textContent = `${label}: ${value}`;
  container.append(paragraph);
}

async function loadMembershipApplications() {
  applicationsList.replaceChildren();
  setFeedback(adminMessage, "Loading pending applications…");

  try {
    const { data, error } = await supabase
      .from("membership_profiles")
      .select("user_id, email, full_name, phone, village, district, state, membership_note, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (error) {
      throw error;
    }
    if (data.length === 0) {
      setFeedback(adminMessage, "There are no pending applications.", "info");
      return;
    }

    setFeedback(
      adminMessage,
      `${data.length} application${data.length === 1 ? "" : "s"} awaiting review.`,
      "info"
    );

    for (const application of data) {
      const item = document.createElement("li");
      const details = document.createElement("div");
      const title = document.createElement("h4");
      const actions = document.createElement("div");
      const approveButton = document.createElement("button");
      const rejectButton = document.createElement("button");

      item.className = "membership-application";
      title.textContent = application.full_name;
      details.append(title);
      addApplicationDetail(details, "Email", application.email);
      addApplicationDetail(details, "Phone", application.phone);
      addApplicationDetail(details, "Village / town", application.village);
      addApplicationDetail(details, "District", application.district);
      addApplicationDetail(details, "State", application.state);
      addApplicationDetail(details, "Note", application.membership_note);

      actions.className = "membership-application-actions";
      approveButton.className = "button button-primary";
      approveButton.type = "button";
      approveButton.textContent = "Approve";
      approveButton.addEventListener("click", () => {
        void updateApplicationStatus(application.user_id, "approved");
      });

      rejectButton.className = "button button-outline";
      rejectButton.type = "button";
      rejectButton.textContent = "Reject";
      rejectButton.addEventListener("click", () => {
        void updateApplicationStatus(application.user_id, "rejected");
      });

      actions.append(approveButton, rejectButton);
      item.append(details, actions);
      applicationsList.append(item);
    }
  } catch (error) {
    setFeedback(adminMessage, `Applications could not be loaded: ${error.message}`, "error");
    console.error("Membership applications could not be loaded:", error);
  }
}

async function updateApplicationStatus(userId, status) {
  setFeedback(adminMessage, "Updating membership…");

  try {
    const { data, error } = await supabase
      .from("membership_profiles")
      .update({ status })
      .eq("user_id", userId)
      .eq("status", "pending")
      .select("user_id")
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!data) {
      throw new Error("This application is no longer pending. Refresh the list.");
    }

    await loadMembershipApplications();
  } catch (error) {
    setFeedback(adminMessage, `Membership could not be updated: ${error.message}`, "error");
    console.error("Membership approval update failed:", error);
  }
}

bindAdminSignOut(signOutButton, adminMessage);

try {
  const user = await requireAdminAccess({
    accessStatus,
    loginLink,
    pageContent,
    adminNavigation,
    accountPanel,
    welcomeLabel,
  });
  if (user) {
    await loadMembershipApplications();
  }
} catch (error) {
  setFeedback(accessStatus, `Administrator access could not be verified: ${error.message}`, "error");
  console.error("Administrator access check failed:", error);
}
