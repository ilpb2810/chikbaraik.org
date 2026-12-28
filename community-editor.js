import { supabase } from "./supabase-client.js";
import { bindAdminSignOut, requireAdminAccess, setFeedback } from "./admin-common.js";

const accessStatus = document.querySelector("#admin-access-status");
const loginLink = document.querySelector("#admin-login-link");
const pageContent = document.querySelector("#admin-page-content");
const adminNavigation = document.querySelector("#admin-navigation");
const accountPanel = document.querySelector("#admin-account-panel");
const welcomeLabel = document.querySelector("#admin-welcome");
const signOutButton = document.querySelector("#admin-sign-out");
const editorMessage = document.querySelector("#community-editor-message");
const communityOverviewEditor = document.querySelector("#community-overview-editor");
let communityOverviewSections = [];

function createCommunityOverviewEditor(section, index) {
  const form = document.createElement("form");
  const titleLabel = document.createElement("label");
  const titleInput = document.createElement("input");
  const bodyLabel = document.createElement("label");
  const bodyInput = document.createElement("textarea");
  const sourcesLabel = document.createElement("label");
  const sourcesInput = document.createElement("textarea");
  const saveButton = document.createElement("button");
  const feedback = document.createElement("p");
  const titleId = `community-overview-title-${index}`;
  const bodyId = `community-overview-body-${index}`;
  const sourcesId = `community-overview-sources-${index}`;

  form.className = "community-overview-editor-form";
  titleLabel.htmlFor = titleId;
  titleLabel.textContent = "Section heading";
  titleInput.id = titleId;
  titleInput.className = "community-overview-editor-input";
  titleInput.required = true;
  titleInput.maxLength = 120;
  titleInput.value = section.title;

  bodyLabel.htmlFor = bodyId;
  bodyLabel.textContent = "Section text";
  bodyInput.id = bodyId;
  bodyInput.className = "community-overview-editor-input";
  bodyInput.rows = 5;
  bodyInput.required = true;
  bodyInput.value = section.body;

  sourcesLabel.htmlFor = sourcesId;
  sourcesLabel.textContent = "Source URLs (one HTTPS URL per line)";
  sourcesInput.id = sourcesId;
  sourcesInput.className = "community-overview-editor-input";
  sourcesInput.rows = 2;
  sourcesInput.value = Array.isArray(section.source_urls) ? section.source_urls.join("\n") : "";

  saveButton.className = "button button-primary";
  saveButton.type = "submit";
  saveButton.textContent = "Save section";
  feedback.className = "member-feedback";
  feedback.setAttribute("role", "status");
  feedback.setAttribute("aria-live", "polite");
  feedback.hidden = true;

  form.append(
    titleLabel,
    titleInput,
    bodyLabel,
    bodyInput,
    sourcesLabel,
    sourcesInput,
    saveButton,
    feedback
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const body = bodyInput.value.trim();
    const sourceUrls = sourcesInput.value
      .split(/\r?\n/)
      .map((value) => value.trim())
      .filter(Boolean);

    if (!title || !body) {
      setFeedback(feedback, "Enter both a heading and section text.", "error");
      return;
    }

    for (const value of sourceUrls) {
      try {
        if (new URL(value).protocol !== "https:") {
          setFeedback(feedback, "Source links must use HTTPS.", "error");
          return;
        }
      } catch {
        setFeedback(feedback, "Enter valid HTTPS URLs for sources.", "error");
        return;
      }
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving…";
    setFeedback(feedback, "Saving this section…");

    try {
      const { data, error } = await supabase
        .from("community_overview_sections")
        .update({ title, body, source_urls: sourceUrls })
        .eq("section_key", section.section_key)
        .select("section_key, title, body, source_urls, display_order, updated_at")
        .maybeSingle();

      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error("This section could not be found. Reload the page and try again.");
      }

      const sectionIndex = communityOverviewSections.findIndex(
        (overviewSection) => overviewSection.section_key === section.section_key
      );
      if (sectionIndex >= 0) {
        communityOverviewSections[sectionIndex] = data;
      }
      setFeedback(feedback, "Saved. This section is now public.", "success");
      setFeedback(editorMessage, "Community information saved. Refresh the public page to see the changes.", "success");
    } catch (error) {
      setFeedback(feedback, `This section could not be saved: ${error.message}`, "error");
      console.error("Community overview section could not be saved:", error);
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save section";
    }
  });

  return form;
}

async function loadCommunityOverviewEditor() {
  communityOverviewEditor.replaceChildren();
  setFeedback(editorMessage, "Loading community information…");

  try {
    const { data, error } = await supabase
      .from("community_overview_sections")
      .select("section_key, title, body, source_urls, display_order, updated_at")
      .order("display_order", { ascending: true });

    if (error) {
      throw error;
    }

    if (data.length === 0) {
      communityOverviewSections = [];
      setFeedback(editorMessage, "No community information is available to edit.", "info");
      return;
    }

    communityOverviewSections = data;
    data.forEach((section, index) => {
      communityOverviewEditor.append(createCommunityOverviewEditor(section, index));
    });
    setFeedback(editorMessage, "Edit a section and save it to publish changes.", "info");
  } catch (error) {
    setFeedback(editorMessage, `Community information could not be loaded: ${error.message}`, "error");
    console.error("Community overview editor could not be loaded:", error);
  }
}

bindAdminSignOut(signOutButton, editorMessage);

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
    await loadCommunityOverviewEditor();
  }
} catch (error) {
  setFeedback(accessStatus, `Administrator access could not be verified: ${error.message}`, "error");
  console.error("Administrator access check failed:", error);
}
