import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rodmeajkvmzqgklatmwv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_716iRxDLs4XjMEhcmmZL0Q_4E0lU5iP";
const AUTH_REDIRECT_URL = "https://ilpb2810.github.io/chikbaraik.org/";
const PHOTO_BUCKET = "community-photos";
const PHOTO_LIMIT_BYTES = 10 * 1024 * 1024;
const PHOTO_BATCH_LIMIT = 20;
const PHOTO_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const card = document.querySelector(".supabase-status-card");
const status = document.querySelector("#supabase-status");
const message = document.querySelector("#supabase-message");
const results = document.querySelector("#supabase-results");
const membershipForm = document.querySelector("#membership-form");
const membershipEmail = document.querySelector("#membership-email");
const membershipPasswordField = document.querySelector("#membership-password-field");
const membershipPassword = document.querySelector("#membership-password");
const membershipSubmitLabel = document.querySelector("#membership-submit-label");
const membershipFields = ["full_name", "phone", "village", "district", "state", "membership_note"];
const loginForm = document.querySelector("#member-login-form");
const loginEmail = document.querySelector("#member-email");
const loginPassword = document.querySelector("#member-password");
const loginSubmit = document.querySelector("#member-login-submit");
const loginSubmitLabel = document.querySelector("#member-login-submit-label");
const passwordResetRequest = document.querySelector("#member-password-reset-request");
const passwordResetForm = document.querySelector("#member-password-reset-form");
const newPassword = document.querySelector("#member-new-password");
const passwordUpdateButton = document.querySelector("#member-password-update");
const authMessage = document.querySelector("#member-auth-message");
const loginMessage = document.querySelector("#member-login-message");
const memberSession = document.querySelector("#member-session");
const memberEmail = document.querySelector("#member-email-address");
const membershipStatus = document.querySelector("#membership-status");
const signOutButton = document.querySelector("#member-sign-out");
const photoForm = document.querySelector("#photo-upload-form");
const photoAlbumSelect = document.querySelector("#community-photo-album");
const photoInput = document.querySelector("#community-photo");
const photoCaption = document.querySelector("#community-photo-caption");
const photoUploadButton = document.querySelector("#community-photo-submit");
const photoUploadFeedback = document.querySelector("#photo-upload-feedback");
const photoFeedback = document.querySelector("#photo-feedback");
const photoGallery = document.querySelector("#photo-gallery");
const communityAlbumForm = document.querySelector("#community-album-form");
const communityAlbumTitle = document.querySelector("#community-album-title");
const communityAlbumSubmit = document.querySelector("#community-album-submit");
const communityAlbumFeedback = document.querySelector("#community-album-feedback");
const communityVideoForm = document.querySelector("#community-video-form");
const videoAlbumSelect = document.querySelector("#community-video-album");
const videoUrlInput = document.querySelector("#community-video-url");
const videoCaptionInput = document.querySelector("#community-video-caption");
const videoSubmitButton = document.querySelector("#community-video-submit");
const videoFeedback = document.querySelector("#community-video-feedback");
const adminPanel = document.querySelector("#membership-admin-panel");
const adminMessage = document.querySelector("#membership-admin-message");
const applicationsList = document.querySelector("#membership-applications");
const contactStatus = document.querySelector("#contact-status");
const contactDetails = document.querySelector("#contact-details");
const communityOverviewStatus = document.querySelector("#community-overview-status");
const communityOverviewHeading = document.querySelector("#community-overview-heading");
const communityOverviewIntro = document.querySelector("#community-overview-intro");
const communityOverviewTopics = document.querySelector("#community-overview-topics");
const communityOverviewAdminMessage = document.querySelector("#community-overview-admin-message");
const communityOverviewEditor = document.querySelector("#community-overview-editor");
let currentUser = null;
let currentProfile = null;
let isAdmin = false;
let membershipLoadId = 0;
let membershipLoading = false;
let isPasswordRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
let communityAlbums = [];
let communityOverviewSections = [];

function setFeedback(element, text, state = "info") {
  element.textContent = text;
  element.dataset.state = state;
  element.hidden = !text;
}

function authErrorMessage(action, error) {
  if (error?.code === "over_email_send_rate_limit") {
    return `Supabase temporarily limited outgoing email for ${action}. Wait before trying again. For reliable delivery, the project needs a custom SMTP provider.`;
  }

  if (error?.code === "invalid_credentials") {
    return "Email or password is incorrect.";
  }

  if (error?.code === "email_not_confirmed") {
    return "Confirm your email address using the message sent when you registered, then sign in again.";
  }

  if (error?.code === "user_already_exists") {
    return "An account already exists for this email. Sign in or use the password reset option.";
  }

  return `${action} failed: ${error.message}`;
}

try {
  const { data, error } = await supabase
    .from("todos")
    .select("title")
    .limit(5);

  if (error) {
    throw error;
  }

  card.dataset.state = "connected";
  status.textContent = "Connected to Supabase";
  message.textContent = `Read ${data.length} sample record${data.length === 1 ? "" : "s"} from the database.`;

  for (const row of data) {
    const item = document.createElement("li");
    item.textContent = row.title;
    results.append(item);
  }
} catch (error) {
  card.dataset.state = "error";
  status.textContent = "Connection could not be verified";
  message.textContent = error.message;
  console.error("Supabase connection check failed:", error);
}

function addContactLink(label, value, href, openInNewTab = false) {
  if (!value || !href) {
    return;
  }

  const item = document.createElement("li");
  const link = document.createElement("a");
  link.textContent = value;
  link.href = href;

  if (openInNewTab) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }

  link.setAttribute("aria-label", `${label}: ${value}`);
  item.append(link);
  contactDetails.append(item);
}

function addContactAddress(value) {
  if (!value) {
    return;
  }

  const item = document.createElement("li");
  const address = document.createElement("span");
  address.className = "contact-address";
  address.textContent = value;
  item.append(address);
  contactDetails.append(item);
}

async function loadContactDetails() {
  try {
    const { data, error } = await supabase
      .from("site_contact")
      .select("email, phone, whatsapp_url, address, website_url, facebook_url, instagram_url")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      contactStatus.textContent = "Association contact details have not been published yet.";
      return;
    }

    const email = typeof data.email === "string" ? data.email.trim() : "";
    const phone = typeof data.phone === "string" ? data.phone.trim() : "";
    const phoneNumber = phone.replace(/[^\d]/g, "");

    addContactLink("Email", email, email ? `mailto:${email}` : "");
    addContactLink("Phone", phone, phoneNumber ? `tel:${phoneNumber}` : "");

    const webLinks = [
      ["WhatsApp", data.whatsapp_url],
      ["Website", data.website_url],
      ["Facebook", data.facebook_url],
      ["Instagram", data.instagram_url],
    ];

    for (const [label, value] of webLinks) {
      if (typeof value !== "string" || !value.trim()) {
        continue;
      }

      try {
        const url = new URL(value.trim());

        if (url.protocol === "https:") {
          addContactLink(label, label, url.href, true);
        }
      } catch (error) {
        console.warn(`Ignoring invalid ${label} contact URL.`);
      }
    }

    addContactAddress(typeof data.address === "string" ? data.address.trim() : "");

    contactStatus.textContent = contactDetails.childElementCount
      ? "Choose a contact option below."
      : "Association contact details have not been published yet.";
  } catch (error) {
    contactStatus.textContent = "Contact details could not be loaded. Please try again later.";
    console.error("Association contact details could not be loaded:", error);
  }
}

function appendOverviewParagraphs(container, body) {
  for (const text of body.split(/\r?\n/).map((paragraph) => paragraph.trim()).filter(Boolean)) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    container.append(paragraph);
  }
}

function appendOverviewSources(container, sourceUrls) {
  if (!Array.isArray(sourceUrls) || sourceUrls.length === 0) {
    return;
  }

  const sources = document.createElement("div");
  const label = document.createElement("span");
  const sourceLabels = new Map([
    ["en.wikipedia.org", "Wikipedia"],
    ["trijharkhand.in", "TRI Jharkhand"],
    ["www.trijharkhand.in", "TRI Jharkhand"],
    ["joshuaproject.net", "Joshua Project"],
  ]);
  sources.className = "community-overview-sources";
  label.textContent = "Sources: ";
  sources.append(label);

  for (const value of sourceUrls) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:") {
        continue;
      }

      const link = document.createElement("a");
      link.href = url.href;
      link.textContent = sourceLabels.get(url.hostname) ?? url.hostname.replace(/^www\./, "");
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (sources.querySelector("a")) {
        sources.append(document.createTextNode(" · "));
      }
      sources.append(link);
    } catch {
      console.warn("Ignoring an invalid community overview source URL.");
    }
  }

  if (sources.querySelector("a")) {
    container.append(sources);
  }
}

function renderCommunityOverview(sections) {
  communityOverviewIntro.replaceChildren();
  communityOverviewTopics.replaceChildren();

  const introduction = sections.find((section) => section.section_key === "overview");
  if (!introduction) {
    setFeedback(communityOverviewStatus, "The community overview introduction is not available.", "error");
    return;
  }

  communityOverviewHeading.textContent = introduction.title;
  appendOverviewParagraphs(communityOverviewIntro, introduction.body);
  appendOverviewSources(communityOverviewIntro, introduction.source_urls);

  for (const section of sections) {
    if (section.section_key === "overview") {
      continue;
    }

    const topic = document.createElement("details");
    const summary = document.createElement("summary");
    const content = document.createElement("div");
    topic.className = "community-overview-topic";
    summary.textContent = section.title;
    content.className = "community-overview-topic-content";
    appendOverviewParagraphs(content, section.body);
    appendOverviewSources(content, section.source_urls);
    topic.append(summary, content);
    communityOverviewTopics.append(topic);
  }

  communityOverviewStatus.hidden = true;
}

async function loadCommunityOverview() {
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
      communityOverviewIntro.replaceChildren();
      communityOverviewTopics.replaceChildren();
      setFeedback(communityOverviewStatus, "The community overview has not been published yet.", "info");
      return;
    }

    communityOverviewSections = data;
    renderCommunityOverview(communityOverviewSections);
  } catch (error) {
    setFeedback(communityOverviewStatus, "The community overview could not be loaded. Please try again later.", "error");
    console.error("Community overview could not be loaded:", error);
  }
}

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
    setFeedback(feedback, "Saving this section…", "info");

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

      section.title = data.title;
      section.body = data.body;
      section.source_urls = data.source_urls;
      section.updated_at = data.updated_at;
      const sectionIndex = communityOverviewSections.findIndex(
        (overviewSection) => overviewSection.section_key === section.section_key
      );
      if (sectionIndex >= 0) {
        communityOverviewSections[sectionIndex] = data;
      }
      renderCommunityOverview(communityOverviewSections);
      setFeedback(feedback, "Saved. This section is now public.", "success");
      setFeedback(communityOverviewAdminMessage, "Overview changes are saved and published.", "success");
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
  setFeedback(communityOverviewAdminMessage, "Loading overview sections…", "info");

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
      setFeedback(communityOverviewAdminMessage, "No overview sections are available to edit.", "info");
      return;
    }

    communityOverviewSections = data;
    renderCommunityOverview(communityOverviewSections);
    data.forEach((section, index) => {
      communityOverviewEditor.append(createCommunityOverviewEditor(section, index));
    });
    setFeedback(communityOverviewAdminMessage, "Edit a section and save it to publish the changes.", "info");
  } catch (error) {
    setFeedback(communityOverviewAdminMessage, `Overview sections could not be loaded: ${error.message}`, "error");
    console.error("Community overview editor could not be loaded:", error);
  }
}

function updateAlbumSelect(select, albums) {
  const previousValue = select.value;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.textContent = albums.length ? "Choose an album" : "Create an album first";
  select.replaceChildren(placeholder);

  for (const album of albums) {
    const option = document.createElement("option");
    option.value = album.id;
    option.textContent = album.title;
    select.append(option);
  }

  select.value = albums.some((album) => album.id === previousValue) ? previousValue : "";
}

function renderCommunityAlbumControls() {
  const approved = currentProfile?.status === "approved";
  const memberAlbums = communityAlbums.filter((album) => album.owner_id === currentUser?.id);

  communityAlbumForm.hidden = !approved;
  photoForm.hidden = !approved || memberAlbums.length === 0;
  communityVideoForm.hidden = !approved || memberAlbums.length === 0;
  updateAlbumSelect(photoAlbumSelect, memberAlbums);
  updateAlbumSelect(videoAlbumSelect, memberAlbums);

  if (!currentUser) {
    setFeedback(photoUploadFeedback, "Sign in and receive membership approval to create albums and upload.", "info");
  } else if (membershipLoading) {
    setFeedback(photoUploadFeedback, "Checking membership approval…", "info");
  } else if (!approved) {
    setFeedback(photoUploadFeedback, "Your membership must be approved before you can create albums or upload.", "info");
  } else if (memberAlbums.length === 0) {
    setFeedback(photoUploadFeedback, "Create an album theme to start adding photos and video links.", "info");
  } else {
    setFeedback(photoUploadFeedback, "");
  }
}

function parseCommunityVideoLink(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  if (["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
    const id = host === "youtu.be"
      ? url.pathname.split("/").filter(Boolean)[0]
      : url.pathname === "/watch"
        ? url.searchParams.get("v")
        : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];

    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) {
      return null;
    }

    return {
      provider: "YouTube",
      sourceUrl: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/\/(?:video\/)?(\d+)(?:\/|$)/)?.[1];
    if (!id) {
      return null;
    }

    return {
      provider: "Vimeo",
      sourceUrl: `https://vimeo.com/${id}`,
      embedUrl: `https://player.vimeo.com/video/${id}`,
    };
  }

  if (host === "facebook.com" || host === "m.facebook.com" || host === "fb.watch") {
    let sourceUrl;
    if (host === "fb.watch") {
      const slug = url.pathname.split("/").filter(Boolean)[0];
      if (!slug || !/^[A-Za-z0-9_-]+$/.test(slug)) {
        return null;
      }
      sourceUrl = `https://fb.watch/${slug}/`;
    } else if (/\/(?:videos?|reel)\/\d+(?:\/|$)/.test(url.pathname)) {
      sourceUrl = `https://www.facebook.com${url.pathname}`;
    } else if (url.pathname.startsWith("/watch") && url.searchParams.has("v")) {
      sourceUrl = `https://www.facebook.com/watch/?v=${encodeURIComponent(url.searchParams.get("v"))}`;
    } else {
      return null;
    }

    return {
      provider: "Facebook",
      sourceUrl,
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(sourceUrl)}&show_text=false`,
    };
  }

  if (host === "instagram.com" || host === "instagr.am") {
    const match = url.pathname.match(/^\/(p|reel|tv)\/([A-Za-z0-9_-]+)(?:\/|$)/);
    if (!match) {
      return null;
    }

    const [, kind, shortcode] = match;
    const sourceUrl = `https://www.instagram.com/${kind}/${shortcode}/`;
    return {
      provider: "Instagram",
      sourceUrl,
      embedUrl: `${sourceUrl}embed/`,
    };
  }

  return null;
}

function renderMembershipState() {
  const signedIn = Boolean(currentUser);
  const approved = currentProfile?.status === "approved";

  membershipForm.hidden = membershipLoading || Boolean(currentProfile);
  membershipEmail.disabled = signedIn;
  membershipPasswordField.hidden = signedIn;
  membershipPassword.required = !signedIn;
  membershipSubmitLabel.textContent = signedIn ? "Submit application" : "Create account";
  if (signedIn && !membershipEmail.value) {
    membershipEmail.value = currentUser.email ?? "";
  }
  loginForm.hidden = signedIn || isPasswordRecovery;
  passwordResetForm.hidden = !isPasswordRecovery;
  memberSession.hidden = !signedIn || isPasswordRecovery;
  memberEmail.textContent = currentUser?.email ?? "";
  adminPanel.hidden = !isAdmin;

  if (!signedIn) {
    membershipStatus.textContent = "";
  } else if (!currentProfile) {
    membershipStatus.textContent = "Complete your membership application below.";
  } else if (approved) {
    membershipStatus.textContent = "Your membership is approved. You can create albums and add photos or video links.";
  } else if (currentProfile.status === "rejected") {
    membershipStatus.textContent = "Your membership application was not approved. Contact the association for help.";
  } else {
    membershipStatus.textContent = "Your membership application is awaiting administrator approval.";
  }

  renderCommunityAlbumControls();
}

function showAuthCallbackError() {
  const callbackParams = new URLSearchParams(window.location.hash.slice(1));
  const errorCode = callbackParams.get("error_code");

  if (!errorCode) {
    return;
  }

  if (errorCode === "otp_expired") {
    setFeedback(authMessage, "This email confirmation or password reset link has expired or was already used. Request a new email and try again.", "error");
  } else {
    const description = callbackParams.get("error_description");
    setFeedback(
      authMessage,
      description
        ? `Authentication could not be completed: ${description}`
        : `Authentication could not be completed (${errorCode}). Try again or request a new password reset email.`,
      "error"
    );
  }

  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
}

function profileFromMetadata(user) {
  const metadata = user.user_metadata ?? {};
  return {
    user_id: user.id,
    email: user.email,
    full_name: metadata.full_name,
    phone: metadata.phone,
    village: metadata.village,
    district: metadata.district,
    state: metadata.state,
    membership_note: metadata.membership_note ?? "",
  };
}

async function readMembershipProfile(user) {
  const { data, error } = await supabase
    .from("membership_profiles")
    .select("user_id, email, full_name, phone, village, district, state, membership_note, status, created_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

async function createMembershipProfile(user, details) {
  const { data, error } = await supabase
    .from("membership_profiles")
    .insert({
      ...details,
      user_id: user.id,
      email: user.email,
      status: "pending",
    })
    .select("user_id, email, full_name, phone, village, district, state, membership_note, status, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return readMembershipProfile(user);
    }

    throw error;
  }

  return data;
}

async function loadMembershipState(user) {
  const loadId = ++membershipLoadId;
  currentUser = user;
  currentProfile = null;
  isAdmin = false;
  membershipLoading = Boolean(user);
  renderMembershipState();

  if (!user) {
    return;
  }

  setFeedback(authMessage, "Checking your membership…", "info");

  try {
    let profile = await readMembershipProfile(user);
    if (loadId !== membershipLoadId) {
      return;
    }

    if (!profile && typeof user.user_metadata?.full_name === "string") {
      profile = await createMembershipProfile(user, profileFromMetadata(user));
    }
    if (loadId !== membershipLoadId) {
      return;
    }

    const { data: adminRecord, error: adminError } = await supabase
      .from("membership_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError) {
      throw adminError;
    }

    currentProfile = profile;
    isAdmin = Boolean(adminRecord);
    membershipLoading = false;
    renderMembershipState();
    setFeedback(authMessage, "");

    if (isAdmin) {
      await Promise.all([
        loadMembershipApplications(),
        loadCommunityOverviewEditor(),
      ]);
    }
  } catch (error) {
    if (loadId === membershipLoadId) {
      membershipLoading = false;
      renderMembershipState();
      setFeedback(authMessage, `Membership status could not be loaded: ${error.message}`, "error");
      console.error("Membership status lookup failed:", error);
    }
  }
}

function addApplicationDetail(container, label, value) {
  if (!value) {
    return;
  }

  const paragraph = document.createElement("p");
  paragraph.textContent = `${label}: ${value}`;
  container.append(paragraph);
}

async function updateApplicationStatus(userId, status) {
  adminMessage.textContent = "Updating membership…";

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
    adminMessage.textContent = `Membership could not be updated: ${error.message}`;
    console.error("Membership approval update failed:", error);
  }
}

async function loadMembershipApplications() {
  applicationsList.replaceChildren();
  adminMessage.textContent = "Loading pending applications…";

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
      adminMessage.textContent = "There are no pending applications.";
      return;
    }

    adminMessage.textContent = `${data.length} application${data.length === 1 ? "" : "s"} awaiting review.`;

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
    adminMessage.textContent = `Applications could not be loaded: ${error.message}`;
    console.error("Membership applications could not be loaded:", error);
  }
}

function createCommunityMediaFigure(item, albumTitle) {
  const figure = document.createElement("figure");

  if (item.media_type === "photo" && item.storage_path) {
    const { data: image } = supabase.storage
      .from(PHOTO_BUCKET)
      .getPublicUrl(item.storage_path);
    const img = document.createElement("img");
    img.src = image.publicUrl;
    img.alt = item.caption || `Photo from ${albumTitle}`;
    img.loading = "lazy";
    figure.append(img);

    if (item.caption) {
      const caption = document.createElement("figcaption");
      caption.textContent = item.caption;
      figure.append(caption);
    }
    return figure;
  }

  if (item.media_type === "video" && item.video_url) {
    const video = parseCommunityVideoLink(item.video_url);
    if (!video) {
      return null;
    }

    const frame = document.createElement("iframe");
    frame.className = "community-video-frame";
    frame.src = video.embedUrl;
    frame.title = item.caption || `${video.provider} video from ${albumTitle}`;
    frame.loading = "lazy";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";

    const link = document.createElement("a");
    link.className = "community-video-link";
    link.href = video.sourceUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.caption || `Open video on ${video.provider}`;
    figure.append(frame, link);
    return figure;
  }

  return null;
}

async function loadCommunityGallery() {
  photoGallery.replaceChildren();
  photoFeedback.textContent = "Loading community albums…";

  try {
    const { data: albums, error: albumsError } = await supabase
      .from("community_albums")
      .select("id, owner_id, title, created_at")
      .order("created_at", { ascending: false });

    if (albumsError) {
      throw albumsError;
    }

    communityAlbums = albums;
    renderCommunityAlbumControls();
    if (albums.length === 0) {
      photoFeedback.textContent = "No themed albums have been shared yet.";
      return;
    }

    const { data: items, error: itemsError } = await supabase
      .from("community_album_items")
      .select("id, album_id, media_type, storage_path, video_url, caption, created_at")
      .in("album_id", albums.map((album) => album.id))
      .order("created_at", { ascending: false });

    if (itemsError) {
      throw itemsError;
    }

    const itemsByAlbum = new Map(albums.map((album) => [album.id, []]));
    for (const item of items) {
      itemsByAlbum.get(item.album_id)?.push(item);
    }

    const publishedAlbums = albums.filter((album) => itemsByAlbum.get(album.id).length > 0);
    const ownDrafts = albums.filter(
      (album) => album.owner_id === currentUser?.id && itemsByAlbum.get(album.id).length === 0
    );

    if (publishedAlbums.length === 0) {
      photoFeedback.textContent = ownDrafts.length > 0
        ? "Your album draft is not public yet. Add a photo or video to share it."
        : "No themed albums have been shared yet.";
      return;
    }

    photoFeedback.textContent = `${publishedAlbums.length} themed album${publishedAlbums.length === 1 ? "" : "s"} shared by the community.`;

    for (const album of publishedAlbums) {
      const section = document.createElement("section");
      const heading = document.createElement("h4");
      const albumItems = document.createElement("div");
      const albumMedia = itemsByAlbum.get(album.id);

      section.className = "community-photo-album";
      heading.textContent = album.title;
      albumItems.className = "community-photo-album-items";

      for (const item of albumMedia) {
        const figure = createCommunityMediaFigure(item, album.title);
        if (figure) {
          albumItems.append(figure);
        }
      }

      section.append(heading, albumItems);
      photoGallery.append(section);
    }
  } catch (error) {
    photoFeedback.textContent = `Community albums could not be loaded: ${error.message}`;
    console.error("Community gallery loading failed:", error);
  }
}

membershipForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(membershipForm);
  const details = Object.fromEntries(
    membershipFields.map((field) => [field, String(form.get(field) ?? "").trim()])
  );

  if (currentUser) {
    const submitButton = document.querySelector("#membership-submit");
    submitButton.disabled = true;
    membershipSubmitLabel.textContent = "Submitting…";
    setFeedback(authMessage, "Submitting your membership application…", "info");

    try {
      currentProfile = await createMembershipProfile(currentUser, details);
      renderMembershipState();
      setFeedback(authMessage, "Your application is submitted and awaiting administrator approval.", "success");
    } catch (error) {
      setFeedback(authMessage, `Your application could not be submitted: ${error.message}`, "error");
      console.error("Membership application submission failed:", error);
    } finally {
      submitButton.disabled = false;
    }
    return;
  }

  const submitButton = document.querySelector("#membership-submit");
  const email = String(form.get("email") ?? "").trim();
  const password = membershipPassword.value;
  submitButton.disabled = true;
  membershipSubmitLabel.textContent = "Creating account…";
  setFeedback(authMessage, "Creating your account…", "info");

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: AUTH_REDIRECT_URL,
        data: details,
      },
    });

    if (error) {
      throw error;
    }

    membershipPassword.value = "";
    if (data.session) {
      setFeedback(authMessage, "Account created and signed in. Your application is being submitted for administrator review.", "success");
    } else {
      setFeedback(
        authMessage,
        `If this is a new account, check ${email} for a confirmation email. After confirming, sign in with your password to submit your application. If you have used this email before, sign in or use the password-reset option instead.`,
        "info"
      );
    }
  } catch (error) {
    setFeedback(authMessage, authErrorMessage("Account creation", error), "error");
    console.error("Membership account creation failed:", error);
  } finally {
    submitButton.disabled = false;
    if (!currentUser) {
      membershipSubmitLabel.textContent = "Create account";
    }
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = loginEmail.value.trim();
  const password = loginPassword.value;
  loginSubmit.disabled = true;
  loginSubmitLabel.textContent = "Signing in…";
  setFeedback(loginMessage, "Signing in…", "info");

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    loginPassword.value = "";
    setFeedback(loginMessage, "");
  } catch (error) {
    setFeedback(loginMessage, authErrorMessage("Sign-in", error), "error");
    console.error("Supabase password sign-in failed:", error);
  } finally {
    loginSubmit.disabled = false;
    loginSubmitLabel.textContent = "Sign in";
  }
});

passwordResetRequest.addEventListener("click", async () => {
  if (!loginEmail.checkValidity()) {
    loginEmail.reportValidity();
    return;
  }

  const email = loginEmail.value.trim();
  passwordResetRequest.disabled = true;
  setFeedback(loginMessage, "Requesting a password reset email…", "info");

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: AUTH_REDIRECT_URL,
    });

    if (error) {
      throw error;
    }

    setFeedback(
      loginMessage,
      `If an account exists for ${email}, password reset instructions will be sent. Check your inbox and spam folder.`,
      "success"
    );
  } catch (error) {
    setFeedback(loginMessage, authErrorMessage("Password reset", error), "error");
    console.error("Password reset email request failed:", error);
  } finally {
    passwordResetRequest.disabled = false;
  }
});

passwordResetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  passwordUpdateButton.disabled = true;
  setFeedback(loginMessage, "Updating your password…", "info");

  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword.value });

    if (error) {
      throw error;
    }

    isPasswordRecovery = false;
    passwordResetForm.reset();
    renderMembershipState();
    setFeedback(loginMessage, "Password updated. You are signed in.", "success");
  } catch (error) {
    setFeedback(loginMessage, authErrorMessage("Password update", error), "error");
    console.error("Password update failed:", error);
  } finally {
    passwordUpdateButton.disabled = false;
  }
});

showAuthCallbackError();

signOutButton.addEventListener("click", async () => {
  setFeedback(authMessage, "Signing out…", "info");

  try {
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }

    setFeedback(authMessage, "You are signed out.", "success");
  } catch (error) {
    setFeedback(authMessage, `Sign-out failed: ${error.message}`, "error");
    console.error("Supabase sign-out failed:", error);
  }
});

communityAlbumForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = communityAlbumTitle.value.trim();
  if (!currentUser || currentProfile?.status !== "approved") {
    setFeedback(communityAlbumFeedback, "Only approved members can create community albums.", "error");
    return;
  }

  communityAlbumSubmit.disabled = true;
  setFeedback(communityAlbumFeedback, "Creating album…", "info");

  try {
    const { data, error } = await supabase
      .from("community_albums")
      .insert({ owner_id: currentUser.id, title })
      .select("id, owner_id, title, created_at")
      .single();

    if (error) {
      throw error;
    }

    communityAlbums = [data, ...communityAlbums];
    renderCommunityAlbumControls();
    photoAlbumSelect.value = data.id;
    videoAlbumSelect.value = data.id;
    communityAlbumForm.reset();
    setFeedback(communityAlbumFeedback, `Album “${data.title}” created. Add photos or video links below.`, "success");
    await loadCommunityGallery();
    photoAlbumSelect.value = data.id;
    videoAlbumSelect.value = data.id;
  } catch (error) {
    setFeedback(communityAlbumFeedback, `Album could not be created: ${error.message}`, "error");
    console.error("Community album creation failed:", error);
  } finally {
    communityAlbumSubmit.disabled = false;
  }
});

photoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const files = Array.from(photoInput.files ?? []);
  const albumId = photoAlbumSelect.value;
  const caption = photoCaption.value.trim();

  if (!currentUser || currentProfile?.status !== "approved") {
    setFeedback(photoUploadFeedback, "Only approved members can upload photos.", "error");
    return;
  }

  if (!communityAlbums.some((album) => album.id === albumId && album.owner_id === currentUser.id)) {
    setFeedback(photoUploadFeedback, "Choose one of your albums before uploading.", "error");
    return;
  }

  if (files.length === 0 || files.length > PHOTO_BATCH_LIMIT) {
    setFeedback(photoUploadFeedback, `Choose between 1 and ${PHOTO_BATCH_LIMIT} photos per upload.`, "error");
    return;
  }

  const invalidFile = files.find((file) => !PHOTO_EXTENSIONS.has(file.type) || file.size > PHOTO_LIMIT_BYTES);
  if (invalidFile) {
    setFeedback(photoUploadFeedback, `${invalidFile.name} is not a JPEG, PNG or WebP image up to 10 MB.`, "error");
    return;
  }

  photoUploadButton.disabled = true;
  let uploadedCount = 0;
  const failures = [];

  try {
    for (const file of files) {
      const extension = PHOTO_EXTENSIONS.get(file.type);
      const path = `${currentUser.id}-${crypto.randomUUID()}.${extension}`;

      try {
        const { error: uploadError } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, file, { contentType: file.type, upsert: false });

        if (uploadError) {
          throw uploadError;
        }

        const { error: mediaError } = await supabase
          .from("community_album_items")
          .insert({
            album_id: albumId,
            media_type: "photo",
            storage_path: path,
            caption,
          });

        if (mediaError) {
          const { error: cleanupError } = await supabase.storage
            .from(PHOTO_BUCKET)
            .remove([path]);

          if (cleanupError) {
            throw new Error(`Photo details could not be saved (${mediaError.message}); cleanup also failed (${cleanupError.message}).`);
          }
          throw mediaError;
        }

        uploadedCount += 1;
      } catch (error) {
        failures.push(`${file.name}: ${error.message}`);
      }
    }

    const selectedAlbumId = albumId;
    photoForm.reset();
    await loadCommunityGallery();
    photoAlbumSelect.value = selectedAlbumId;

    if (failures.length === 0) {
      setFeedback(photoUploadFeedback, `${uploadedCount} photo${uploadedCount === 1 ? "" : "s"} added to the album.`, "success");
    } else {
      setFeedback(
        photoUploadFeedback,
        `${uploadedCount} of ${files.length} photos uploaded. ${failures.join(" ")}`,
        "error"
      );
      console.error("Some community photos could not be uploaded:", failures);
    }
  } catch (error) {
    setFeedback(photoUploadFeedback, `Photo upload failed: ${error.message}`, "error");
    console.error("Community photo upload failed:", error);
  } finally {
    photoUploadButton.disabled = false;
  }
});

communityVideoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const albumId = videoAlbumSelect.value;
  const video = parseCommunityVideoLink(videoUrlInput.value);

  if (!currentUser || currentProfile?.status !== "approved") {
    setFeedback(videoFeedback, "Only approved members can add video links.", "error");
    return;
  }

  if (!communityAlbums.some((album) => album.id === albumId && album.owner_id === currentUser.id)) {
    setFeedback(videoFeedback, "Choose one of your albums before adding a video.", "error");
    return;
  }

  if (!video) {
    setFeedback(videoFeedback, "Use a public YouTube, Vimeo, Facebook video or Instagram post link.", "error");
    return;
  }

  videoSubmitButton.disabled = true;
  setFeedback(videoFeedback, "Adding video link…", "info");

  try {
    const { error } = await supabase
      .from("community_album_items")
      .insert({
        album_id: albumId,
        media_type: "video",
        video_url: video.sourceUrl,
        caption: videoCaptionInput.value.trim(),
      });

    if (error) {
      throw error;
    }

    communityVideoForm.reset();
    await loadCommunityGallery();
    videoAlbumSelect.value = albumId;
    setFeedback(videoFeedback, `Video link added to the album.`, "success");
  } catch (error) {
    setFeedback(videoFeedback, `Video link could not be added: ${error.message}`, "error");
    console.error("Community video link could not be added:", error);
  } finally {
    videoSubmitButton.disabled = false;
  }
});

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    isPasswordRecovery = true;
    setFeedback(loginMessage, "Choose a new password for your account.", "info");
  } else if (event === "SIGNED_OUT") {
    isPasswordRecovery = false;
  }

  currentUser = session?.user ?? null;
  currentProfile = null;
  isAdmin = false;
  membershipLoading = Boolean(currentUser);
  renderMembershipState();
  const userId = currentUser?.id ?? null;
  window.setTimeout(() => {
    if ((currentUser?.id ?? null) === userId) {
      void loadMembershipState(session?.user ?? null);
    }
  }, 0);
});

try {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  await loadMembershipState(data.session?.user ?? null);
} catch (error) {
  setFeedback(authMessage, `Member session could not be checked: ${error.message}`, "error");
  console.error("Supabase session check failed:", error);
}

await Promise.all([
  loadCommunityGallery(),
  loadContactDetails(),
  loadCommunityOverview(),
]);
