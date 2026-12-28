import { AUTH_REDIRECT_URL, supabase } from "./supabase-client.js";
import { getLanguage, localized, setLocalizedAttribute, setLocalizedText, t } from "./i18n.js";

const PHOTO_BUCKET = "community-photos";
const PHOTO_LIMIT_BYTES = 10 * 1024 * 1024;
const PHOTO_BATCH_LIMIT = 20;
const PHOTO_EXTENSIONS = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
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
const headerAccount = document.querySelector("#header-account");
const headerWelcome = document.querySelector("#header-welcome");
const headerMembershipAdmin = document.querySelector("#header-membership-admin");
const headerCommunityEditor = document.querySelector("#header-community-editor");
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
const contactStatus = document.querySelector("#contact-status");
const contactDetails = document.querySelector("#contact-details");
const communityOverviewStatus = document.querySelector("#community-overview-status");
const communityOverviewHeading = document.querySelector("#community-overview-heading");
const communityOverviewIntro = document.querySelector("#community-overview-intro");
const communityOverviewTopics = document.querySelector("#community-overview-topics");
let currentUser = null;
let currentProfile = null;
let isAdmin = false;
let membershipLoadId = 0;
let membershipLoading = false;
let isPasswordRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
let communityAlbums = [];
let communityOverviewSections = [];
let communityOverviewLoadId = 0;

function setFeedback(element, message, state = "info") {
  const { key, values = {} } = typeof message === "string" ? localized(message) : message;
  setLocalizedText(element, key, values);
  element.dataset.state = state;
  element.hidden = !key;
}

function authErrorMessage(action, error) {
  if (error?.code === "over_email_send_rate_limit") {
    return localized(
      "Supabase temporarily limited outgoing email for {action}. Wait before trying again. For reliable delivery, the project needs a custom SMTP provider.",
      { action: localized(action) }
    );
  }

  if (error?.code === "invalid_credentials") {
    return localized("Email or password is incorrect.");
  }

  if (error?.code === "email_not_confirmed") {
    return localized("Confirm your email address using the message sent when you registered, then sign in again.");
  }

  if (error?.code === "user_already_exists") {
    return localized("An account already exists for this email. Sign in or use the password reset option.");
  }

  return localized("{action} failed: {error}", { action: localized(action), error: error.message });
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
  setLocalizedText(status, "Connected to Supabase");
  setLocalizedText(
    message,
    data.length === 1
      ? "Read {count} sample record from the database."
      : "Read {count} sample records from the database.",
    { count: data.length }
  );

  for (const row of data) {
    const item = document.createElement("li");
    if (row.title === "Supabase connection is working") {
      setLocalizedText(item, row.title);
    } else {
      item.textContent = row.title;
      item.dataset.noTranslate = "";
    }
    results.append(item);
  }
} catch (error) {
  card.dataset.state = "error";
  setLocalizedText(status, "Connection could not be verified");
  setLocalizedText(message, "Database connection error: {error}", { error: error.message });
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

  setLocalizedAttribute(link, "aria-label", `${label}: {value}`, { value });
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
      setLocalizedText(contactStatus, "Association contact details have not been published yet.");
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

    setLocalizedText(
      contactStatus,
      contactDetails.childElementCount
        ? "Choose a contact option below."
        : "Association contact details have not been published yet."
    );
  } catch (error) {
    setLocalizedText(contactStatus, "Contact details could not be loaded. Please try again later.");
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
  label.textContent = t("Sources: ");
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

  const language = getLanguage();
  communityOverviewHeading.textContent = language === "hi"
    ? introduction.title_hi || introduction.title
    : introduction.title;
  appendOverviewParagraphs(
    communityOverviewIntro,
    language === "hi" ? introduction.body_hi || introduction.body : introduction.body
  );
  appendOverviewSources(communityOverviewIntro, introduction.source_urls);

  for (const section of sections) {
    if (section.section_key === "overview") {
      continue;
    }

    const topic = document.createElement("details");
    const summary = document.createElement("summary");
    const content = document.createElement("div");
    topic.className = "community-overview-topic";
    summary.textContent = language === "hi" ? section.title_hi || section.title : section.title;
    content.className = "community-overview-topic-content";
    appendOverviewParagraphs(content, language === "hi" ? section.body_hi || section.body : section.body);
    appendOverviewSources(content, section.source_urls);
    topic.append(summary, content);
    communityOverviewTopics.append(topic);
  }

  communityOverviewStatus.hidden = true;
}

async function loadCommunityOverview() {
  const loadId = ++communityOverviewLoadId;
  try {
    const includeHindi = getLanguage() === "hi";
    let { data, error } = await supabase
      .from("community_overview_sections")
      .select(
        includeHindi
          ? "section_key, title, body, title_hi, body_hi, source_urls, display_order, updated_at"
          : "section_key, title, body, source_urls, display_order, updated_at"
      )
      .order("display_order", { ascending: true });

    if (includeHindi && error?.code === "42703" && /title_hi|body_hi/.test(error.message)) {
      const fallback = await supabase
        .from("community_overview_sections")
        .select("section_key, title, body, source_urls, display_order, updated_at")
        .order("display_order", { ascending: true });
      if (fallback.error) {
        throw fallback.error;
      }
      data = fallback.data.map((section) => ({ ...section, title_hi: null, body_hi: null }));
      error = null;
    }

    if (error) {
      throw error;
    }
    if (loadId !== communityOverviewLoadId) {
      return;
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
    if (loadId !== communityOverviewLoadId) {
      return;
    }
    setFeedback(communityOverviewStatus, "The community overview could not be loaded. Please try again later.", "error");
    console.error("Community overview could not be loaded:", error);
  }
}

function updateAlbumSelect(select, albums) {
  const previousValue = select.value;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.textContent = t(albums.length ? "Choose an album" : "Create an album first");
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

function renderMembershipState(updateAlbumControls = true) {
  const signedIn = Boolean(currentUser);
  const approved = currentProfile?.status === "approved";
  const metadataName = typeof currentUser?.user_metadata?.full_name === "string"
    ? currentUser.user_metadata.full_name.trim()
    : "";
  const greetingName = currentProfile?.full_name?.trim()
    || metadataName
    || currentUser?.email
    || "member";

  membershipForm.hidden = membershipLoading || Boolean(currentProfile);
  membershipEmail.disabled = signedIn;
  membershipPasswordField.hidden = signedIn;
  membershipPassword.required = !signedIn;
  setLocalizedText(membershipSubmitLabel, signedIn ? "Submit application" : "Create account");
  if (signedIn && !membershipEmail.value) {
    membershipEmail.value = currentUser.email ?? "";
  }
  loginForm.hidden = signedIn || isPasswordRecovery;
  passwordResetForm.hidden = !isPasswordRecovery;
  memberSession.hidden = !signedIn || isPasswordRecovery;
  memberEmail.textContent = currentUser?.email ?? "";
  headerAccount.hidden = !signedIn || isPasswordRecovery;
  setLocalizedText(
    headerWelcome,
    signedIn ? "Hello, {name}" : "",
    signedIn ? { name: greetingName } : {}
  );
  headerMembershipAdmin.hidden = !signedIn || !isAdmin;
  headerCommunityEditor.hidden = !signedIn || !isAdmin;

  if (!signedIn) {
    setLocalizedText(membershipStatus, "");
  } else if (!currentProfile) {
    setLocalizedText(membershipStatus, "Complete your membership application below.");
  } else if (approved) {
    setLocalizedText(membershipStatus, "Your membership is approved. You can create albums and add photos or video links.");
  } else if (currentProfile.status === "rejected") {
    setLocalizedText(membershipStatus, "Your membership application was not approved. Contact the association for help.");
  } else {
    setLocalizedText(membershipStatus, "Your membership application is awaiting administrator approval.");
  }

  if (updateAlbumControls) {
    renderCommunityAlbumControls();
  }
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
        ? localized("Authentication could not be completed: {description}", { description })
        : localized("Authentication could not be completed ({code}). Try again or request a new password reset email.", { code: errorCode }),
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

  } catch (error) {
    if (loadId === membershipLoadId) {
      membershipLoading = false;
      renderMembershipState();
      setFeedback(authMessage, localized("Membership status could not be loaded: {error}", { error: error.message }), "error");
      console.error("Membership status lookup failed:", error);
    }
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
    if (item.caption) {
      img.alt = item.caption;
      img.dataset.noTranslate = "";
    } else {
      setLocalizedAttribute(img, "alt", "Photo from {album}", { album: albumTitle });
    }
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
    if (item.caption) {
      frame.title = item.caption;
      frame.dataset.noTranslate = "";
    } else {
      setLocalizedAttribute(
        frame,
        "title",
        "{provider} video from {album}",
        { provider: video.provider, album: albumTitle }
      );
    }
    frame.loading = "lazy";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";

    const link = document.createElement("a");
    link.className = "community-video-link";
    link.href = video.sourceUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (item.caption) {
      link.textContent = item.caption;
      link.dataset.noTranslate = "";
    } else {
      setLocalizedText(link, "Open video on {provider}", { provider: video.provider });
    }
    figure.append(frame, link);
    return figure;
  }

  return null;
}

async function loadCommunityGallery() {
  photoGallery.replaceChildren();
  setLocalizedText(photoFeedback, "Loading community albums…");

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
      setLocalizedText(photoFeedback, "No themed albums have been shared yet.");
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
      setLocalizedText(
        photoFeedback,
        ownDrafts.length > 0
          ? "Your album draft is not public yet. Add a photo or video to share it."
          : "No themed albums have been shared yet."
      );
      return;
    }

    setLocalizedText(
      photoFeedback,
      publishedAlbums.length === 1
        ? "{count} themed album shared by the community."
        : "{count} themed albums shared by the community.",
      { count: publishedAlbums.length }
    );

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
    setLocalizedText(photoFeedback, "Community albums could not be loaded: {error}", { error: error.message });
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
    setLocalizedText(membershipSubmitLabel, "Submitting…");
    setFeedback(authMessage, "Submitting your membership application…", "info");

    try {
      currentProfile = await createMembershipProfile(currentUser, details);
      renderMembershipState();
      setFeedback(authMessage, "Your application is submitted and awaiting administrator approval.", "success");
    } catch (error) {
      setFeedback(authMessage, localized("Your application could not be submitted: {error}", { error: error.message }), "error");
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
  setLocalizedText(membershipSubmitLabel, "Creating account…");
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
        localized(
          "If this is a new account, check {email} for a confirmation email. After confirming, sign in with your password to submit your application. If you have used this email before, sign in or use the password-reset option instead.",
          { email }
        )
      );
    }
  } catch (error) {
    setFeedback(authMessage, authErrorMessage("Account creation", error), "error");
    console.error("Membership account creation failed:", error);
  } finally {
    submitButton.disabled = false;
    if (!currentUser) {
      setLocalizedText(membershipSubmitLabel, "Create account");
    }
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = loginEmail.value.trim();
  const password = loginPassword.value;
  loginSubmit.disabled = true;
  setLocalizedText(loginSubmitLabel, "Signing in…");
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
    setLocalizedText(loginSubmitLabel, "Sign in");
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
      localized(
        "If an account exists for {email}, password reset instructions will be sent. Check your inbox and spam folder.",
        { email }
      ),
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

document.addEventListener("site-language-change", () => {
  renderMembershipState(false);
  const memberAlbums = communityAlbums.filter((album) => album.owner_id === currentUser?.id);
  updateAlbumSelect(photoAlbumSelect, memberAlbums);
  updateAlbumSelect(videoAlbumSelect, memberAlbums);
  if (getLanguage() === "hi") {
    void loadCommunityOverview();
  } else {
    communityOverviewLoadId += 1;
    if (communityOverviewSections.length > 0) {
      renderCommunityOverview(communityOverviewSections);
    }
  }
});

signOutButton.addEventListener("click", async () => {
  setFeedback(authMessage, "Signing out…", "info");

  try {
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }

    setFeedback(authMessage, "You are signed out.", "success");
  } catch (error) {
    setFeedback(authMessage, localized("Sign-out failed: {error}", { error: error.message }), "error");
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
    setFeedback(
      communityAlbumFeedback,
      localized("Album “{title}” created. Add photos or video links below.", { title: data.title }),
      "success"
    );
    await loadCommunityGallery();
    photoAlbumSelect.value = data.id;
    videoAlbumSelect.value = data.id;
  } catch (error) {
    setFeedback(communityAlbumFeedback, localized("Album could not be created: {error}", { error: error.message }), "error");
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
    setFeedback(
      photoUploadFeedback,
      localized("Choose between 1 and {limit} photos per upload.", { limit: PHOTO_BATCH_LIMIT }),
      "error"
    );
    return;
  }

  const invalidFile = files.find((file) => !PHOTO_EXTENSIONS.has(file.type) || file.size > PHOTO_LIMIT_BYTES);
  if (invalidFile) {
    setFeedback(
      photoUploadFeedback,
      localized("{name} is not a JPEG, PNG or WebP image up to 10 MB.", { name: invalidFile.name }),
      "error"
    );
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
      setFeedback(
        photoUploadFeedback,
        localized(
          uploadedCount === 1
            ? "{count} photo added to the album."
            : "{count} photos added to the album.",
          { count: uploadedCount }
        ),
        "success"
      );
    } else {
      setFeedback(
        photoUploadFeedback,
        localized("{uploaded} of {total} photos uploaded. {failures}", {
          uploaded: uploadedCount,
          total: files.length,
          failures: failures.join(" "),
        }),
        "error"
      );
      console.error("Some community photos could not be uploaded:", failures);
    }
  } catch (error) {
    setFeedback(photoUploadFeedback, localized("Photo upload failed: {error}", { error: error.message }), "error");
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
    setFeedback(videoFeedback, "Video link added to the album.", "success");
  } catch (error) {
    setFeedback(videoFeedback, localized("Video link could not be added: {error}", { error: error.message }), "error");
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
  setFeedback(authMessage, localized("Member session could not be checked: {error}", { error: error.message }), "error");
  console.error("Supabase session check failed:", error);
}

await Promise.all([
  loadCommunityGallery(),
  loadContactDetails(),
  loadCommunityOverview(),
]);
