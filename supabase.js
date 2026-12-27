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
const loginForm = document.querySelector("#member-login-form");
const loginEmail = document.querySelector("#member-email");
const authMessage = document.querySelector("#member-auth-message");
const memberSession = document.querySelector("#member-session");
const memberEmail = document.querySelector("#member-email-address");
const signOutButton = document.querySelector("#member-sign-out");
const photoForm = document.querySelector("#photo-upload-form");
const photoInput = document.querySelector("#community-photo");
const photoFeedback = document.querySelector("#photo-feedback");
const photoGallery = document.querySelector("#photo-gallery");
let currentUser = null;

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

function updateMemberSession(session) {
  currentUser = session?.user ?? null;
  loginForm.hidden = Boolean(currentUser);
  memberSession.hidden = !currentUser;
  photoForm.hidden = !currentUser;
  memberEmail.textContent = currentUser?.email ?? "";

  if (currentUser) {
    photoFeedback.textContent = "Your uploads are public and attributed to your member account.";
  } else {
    photoFeedback.textContent = "Sign in with an invited member account to upload.";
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

    authMessage.textContent = "Check your email for a sign-in link. Only invited member accounts can sign in.";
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
  updateMemberSession(session);
});

try {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  updateMemberSession(data.session);
} catch (error) {
  authMessage.textContent = `Member session could not be checked: ${error.message}`;
  console.error("Supabase session check failed:", error);
}

await loadCommunityPhotos();
