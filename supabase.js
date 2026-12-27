import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rodmeajkvmzqgklatmwv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_716iRxDLs4XjMEhcmmZL0Q_4E0lU5iP";
const PHOTO_BUCKET = "community-photos";
const PHOTO_LIMIT_BYTES = 10 * 1024 * 1024;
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
const membershipSubmitLabel = document.querySelector("#membership-submit-label");
const membershipFields = ["full_name", "phone", "village", "district", "state", "membership_note"];
const loginForm = document.querySelector("#member-login-form");
const loginEmail = document.querySelector("#member-email");
const authMessage = document.querySelector("#member-auth-message");
const memberSession = document.querySelector("#member-session");
const memberEmail = document.querySelector("#member-email-address");
const membershipStatus = document.querySelector("#membership-status");
const signOutButton = document.querySelector("#member-sign-out");
const photoForm = document.querySelector("#photo-upload-form");
const photoInput = document.querySelector("#community-photo");
const photoFeedback = document.querySelector("#photo-feedback");
const photoGallery = document.querySelector("#photo-gallery");
const adminPanel = document.querySelector("#membership-admin-panel");
const adminMessage = document.querySelector("#membership-admin-message");
const applicationsList = document.querySelector("#membership-applications");
const contactStatus = document.querySelector("#contact-status");
const contactDetails = document.querySelector("#contact-details");
let currentUser = null;
let currentProfile = null;
let isAdmin = false;
let membershipLoadId = 0;
let membershipLoading = false;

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

function renderMembershipState() {
  const signedIn = Boolean(currentUser);
  const approved = currentProfile?.status === "approved";

  membershipForm.hidden = membershipLoading || Boolean(currentProfile);
  membershipEmail.disabled = signedIn;
  membershipSubmitLabel.textContent = signedIn ? "Submit application" : "Apply by email";
  if (signedIn && !membershipEmail.value) {
    membershipEmail.value = currentUser.email ?? "";
  }
  loginForm.hidden = signedIn;
  memberSession.hidden = !signedIn;
  memberEmail.textContent = currentUser?.email ?? "";
  photoForm.hidden = !approved;
  adminPanel.hidden = !isAdmin;

  if (!signedIn) {
    membershipStatus.textContent = "";
    photoFeedback.textContent = "Sign in and receive membership approval to upload.";
  } else if (!currentProfile) {
    membershipStatus.textContent = "Complete your membership application below.";
    photoFeedback.textContent = "Your application must be approved before you can upload.";
  } else if (approved) {
    membershipStatus.textContent = "Your membership is approved. You can upload photos.";
    photoFeedback.textContent = "Your uploads are public and attributed to your member account.";
  } else if (currentProfile.status === "rejected") {
    membershipStatus.textContent = "Your membership application was not approved. Contact the association for help.";
    photoFeedback.textContent = "Only approved members can upload photos.";
  } else {
    membershipStatus.textContent = "Your membership application is awaiting administrator approval.";
    photoFeedback.textContent = "Only approved members can upload photos.";
  }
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

  authMessage.textContent = "Checking your membership…";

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
    authMessage.textContent = "";

    if (isAdmin) {
      await loadMembershipApplications();
    }
  } catch (error) {
    if (loadId === membershipLoadId) {
      membershipLoading = false;
      renderMembershipState();
      authMessage.textContent = `Membership status could not be loaded: ${error.message}`;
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

async function loadCommunityPhotos() {
  photoGallery.replaceChildren();
  photoFeedback.textContent = "Loading community photos…";

  try {
    const { data, error } = await supabase
      .storage
      .from(PHOTO_BUCKET)
      .list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });

    if (error) {
      throw error;
    }

    if (data.length === 0) {
      photoFeedback.textContent = "No photos have been shared yet.";
      return;
    }

    photoFeedback.textContent = `${data.length} photo${data.length === 1 ? "" : "s"} shared by the community.`;

    for (const photo of data) {
      const { data: image } = supabase.storage
        .from(PHOTO_BUCKET)
        .getPublicUrl(photo.name);
      const figure = document.createElement("figure");
      const img = document.createElement("img");
      const caption = document.createElement("figcaption");

      img.src = image.publicUrl;
      img.alt = "Community photo";
      img.loading = "lazy";
      caption.textContent = photo.name;
      figure.append(img, caption);
      photoGallery.append(figure);
    }
  } catch (error) {
    photoFeedback.textContent = `Photos could not be loaded: ${error.message}`;
    console.error("Community photo listing failed:", error);
  }
}

membershipForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(membershipForm);
  const details = Object.fromEntries(
    membershipFields.map((field) => [field, String(form.get(field) ?? "").trim()])
  );

  if (currentUser) {
    authMessage.textContent = "Submitting your membership application…";

    try {
      currentProfile = await createMembershipProfile(currentUser, details);
      renderMembershipState();
      authMessage.textContent = "Your application is submitted and awaiting administrator approval.";
    } catch (error) {
      authMessage.textContent = `Your application could not be submitted: ${error.message}`;
      console.error("Membership application submission failed:", error);
    }
    return;
  }

  authMessage.textContent = "Sending your email verification link…";

  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: String(form.get("email") ?? "").trim(),
      options: {
        shouldCreateUser: true,
        emailRedirectTo: window.location.origin,
        data: details,
      },
    });

    if (error) {
      throw error;
    }

    authMessage.textContent = "Check your email to verify your address and submit your application.";
  } catch (error) {
    authMessage.textContent = `Your application link could not be sent: ${error.message}`;
    console.error("Membership registration link failed:", error);
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authMessage.textContent = "Sending your magic link…";

  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: loginEmail.value.trim(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      throw error;
    }

    authMessage.textContent = "Check your email for a sign-in link. Pending applicants cannot upload until approved.";
  } catch (error) {
    authMessage.textContent = `Sign-in link could not be sent: ${error.message}`;
    console.error("Supabase magic-link request failed:", error);
  }
});

signOutButton.addEventListener("click", async () => {
  authMessage.textContent = "Signing out…";

  try {
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }

    authMessage.textContent = "You are signed out.";
  } catch (error) {
    authMessage.textContent = `Sign-out failed: ${error.message}`;
    console.error("Supabase sign-out failed:", error);
  }
});

photoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = photoInput.files[0];
  const extension = PHOTO_EXTENSIONS.get(file?.type);

  if (!currentUser) {
    photoFeedback.textContent = "Sign in with an invited member account before uploading.";
    return;
  }

  if (!file || !extension) {
    photoFeedback.textContent = "Choose a JPEG, PNG or WebP image.";
    return;
  }

  if (file.size > PHOTO_LIMIT_BYTES) {
    photoFeedback.textContent = "Choose an image no larger than 10 MB.";
    return;
  }

  photoFeedback.textContent = "Uploading your photo…";

  try {
    const path = `${currentUser.id}-${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });

    if (error) {
      throw error;
    }

    photoForm.reset();
    await loadCommunityPhotos();
  } catch (error) {
    photoFeedback.textContent = `Photo upload failed: ${error.message}`;
    console.error("Community photo upload failed:", error);
  }
});

supabase.auth.onAuthStateChange((_event, session) => {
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
  authMessage.textContent = `Member session could not be checked: ${error.message}`;
  console.error("Supabase session check failed:", error);
}

await Promise.all([loadCommunityPhotos(), loadContactDetails()]);
