// ======================================
// LOOP 0.2 | GITHUB-ONLY SOCIAL APP
// ======================================

const STORAGE = {
  accounts: "loop_accounts",
  session: "loop_session",
  likes: "loop_likes",
  bookmarks: "loop_bookmarks"
};

const $ = (id) => document.getElementById(id);

let accounts = readStorage(STORAGE.accounts, []);
let currentUser = readStorage(STORAGE.session, null);
let likes = readStorage(STORAGE.likes, []);
let bookmarks = readStorage(STORAGE.bookmarks, []);
let signupMode = false;
let currentPage = "For You";
let posts = [
  {
    id: 1,
    username: "loop",
    displayName: "Loop Official",
    caption: "Welcome to Loop! Your next favorite video is waiting.",
    type: "sample",
    theme: "",
    likes: 128,
    comments: ["Welcome to Loop!"],
    createdAt: Date.now()
  },
  {
    id: 2,
    username: "creator",
    displayName: "Creative Creator",
    caption: "A little creativity goes a long way.",
    type: "sample",
    theme: "purple",
    likes: 64,
    comments: [],
    createdAt: Date.now() - 1000
  },
  {
    id: 3,
    username: "explorer",
    displayName: "Video Explorer",
    caption: "Discover something new today.",
    type: "sample",
    theme: "blue",
    likes: 42,
    comments: [],
    createdAt: Date.now() - 2000
  }
];

// Read saved browser data safely.
function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2400);
}

// ======================================
// AUTHENTICATION
// ======================================

// This is a local demo account system, not secure
// production authentication.

async function hashPassword(password) {
  if (!window.crypto?.subtle) {
    throw new Error("Open the app through GitHub Pages HTTPS to use accounts.");
  }

  const data = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function openModal(id) {
  $(id).classList.add("open");
}

function closeModal(id) {
  $(id).classList.remove("open");
}

function updateAuthMode() {
  $("authTitle").textContent = signupMode
    ? "Create your account"
    : "Welcome back";

  $("authDescription").textContent = signupMode
    ? "Join the Loop community."
    : "Login to continue.";

  $("signupFields").hidden = !signupMode;

  $("authSubmit").textContent = signupMode
    ? "Create account"
    : "Login";

  $("switchAuth").textContent = signupMode
    ? "Already have an account? Login"
    : "Don't have an account? Sign up";

  $("authMessage").textContent = "";
}

$("openAuth").addEventListener("click", () => {
  signupMode = false;
  updateAuthMode();
  openModal("authModal");
});

$("switchAuth").addEventListener("click", () => {
  signupMode = !signupMode;
  updateAuthMode();
});

$("authSubmit").addEventListener("click", async () => {
  const email = $("authEmail").value.trim().toLowerCase();
  const password = $("authPassword").value;

  const message = $("authMessage");
  const button = $("authSubmit");

  if (!email || !password) {
    message.textContent = "Enter your email and password.";
    return;
  }

  if (password.length < 8) {
    message.textContent = "Password must be at least 8 characters.";
    return;
  }

  button.disabled = true;
  message.textContent = "Please wait...";

  try {
    const passwordHash = await hashPassword(password);

    if (signupMode) {
      const username = $("authUsername").value.trim().toLowerCase();

      if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        message.textContent =
          "Username must be 3-24 characters: letters, numbers or underscores.";
        return;
      }

      if (accounts.some(account => account.email === email)) {
        message.textContent = "This email already has a local account.";
        return;
      }

      if (accounts.some(account => account.username === username)) {
        message.textContent = "That username is already taken.";
        return;
      }

      const account = {
        id: Date.now().toString(),
        username,
        displayName: username,
        bio: "",
        email,
        passwordHash
      };

      accounts.push(account);
      saveStorage(STORAGE.accounts, accounts);

      login(account);
      closeModal("authModal");
      showToast("Your account has been created!");
    } else {
      const account = accounts.find(item =>
        item.email === email && item.passwordHash === passwordHash
      );

      if (!account) {
        message.textContent = "Incorrect email or password.";
        return;
      }

      login(account);
      closeModal("authModal");
      showToast("Welcome back!");
    }
  } catch (error) {
    message.textContent = error.message || "Something went wrong.";
  } finally {
    button.disabled = false;
  }
});

function login(account) {
  currentUser = {
    id: account.id,
    username: account.username
  };

  saveStorage(STORAGE.session, currentUser);
  updateAccount();
  renderFeed();
}

function logout() {
  currentUser = null;
  localStorage.removeItem(STORAGE.session);

  updateAccount();
  navigate("For You");
  showToast("Logged out.");
}

$("logoutButton").addEventListener("click", logout);

function getCurrentAccount() {
  if (!currentUser) return null;

  return accounts.find(account => account.id === currentUser.id) || null;
}

function updateAccount() {
  const account = getCurrentAccount();

  $("openAuth").hidden = !!account;
  $("logoutButton").hidden = !account;
  $("accountLabel").textContent = account
    ? "@" + account.username
    : "Guest";

  if (account) {
    $("creatorName").value = account.displayName;
  }
}

// ======================================
// NAVIGATION
// ======================================

function navigate(page) {
  currentPage = page;

  $("pageTitle").textContent = page;
  $("profilePage").hidden = page !== "Profile";
  $("feed").hidden = page === "Profile";

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  if (page === "Profile") {
    renderProfile();
  } else {
    renderFeed();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

$("homeButton").addEventListener("click", event => {
  event.preventDefault();
  navigate("For You");
});

// ======================================
// FEED
// ======================================

function getVisiblePosts() {
  let result = [...posts];

  if (currentPage === "Bookmarks") {
    result = result.filter(post => bookmarks.includes(post.id));
  }

  if (currentPage === "Profile") {
    result = result.filter(post =>
      post.username === currentUser?.username
    );
  }

  const search = $("searchInput").value.trim().toLowerCase();

  if (search) {
    result = result.filter(post =>
      post.caption.toLowerCase().includes(search) ||
      post.username.toLowerCase().includes(search) ||
      post.displayName.toLowerCase().includes(search)
    );
  }

  return result.sort((a, b) => b.createdAt - a.createdAt);
}

function renderFeed() {
  const feed = $("feed");
  const visiblePosts = getVisiblePosts();

  if (!visiblePosts.length) {
    feed.innerHTML = `
      <div class="empty-state">
        <h2>Nothing here yet</h2>
        <p>Try another search or create your first post.</p>
      </div>
    `;
    return;
  }

  feed.innerHTML = visiblePosts.map(post => {
    const liked = likes.includes(post.id);
    const saved = bookmarks.includes(post.id);

    let media = "";

    if (post.type === "video") {
      media = `
        <video class="post-media" controls playsinline
          preload="metadata" src="${escapeHTML(post.videoURL)}">
        </video>
      `;
    } else {
      media = `
        <div class="post-media sample-media ${escapeHTML(post.theme)}">
          <div>
            <span>LOOP.</span>
            <p>${escapeHTML(post.displayName)}</p>
          </div>
        </div>
      `;
    }

    return `
      <article class="post">
        <div class="post-header">
          <div class="avatar">
            ${escapeHTML(post.displayName.charAt(0).toUpperCase())}
          </div>

          <div class="creator-info">
            <strong>${escapeHTML(post.displayName)}</strong>
            <small>@${escapeHTML(post.username)}</small>
          </div>
        </div>

        ${media}

        <div class="post-caption">
          ${escapeHTML(post.caption)}
        </div>

        <div class="post-actions">
          <button class="action-button ${liked ? "selected" : ""}"
            data-action="like" data-id="${post.id}">
            ${liked ? "Liked" : "Like"} · ${post.likes + (liked ? 1 : 0)}
          </button>

          <button class="action-button"
            data-action="comment" data-id="${post.id}">
            Comment · ${post.comments.length}
          </button>

          <button class="action-button ${saved ? "selected" : ""}"
            data-action="bookmark" data-id="${post.id}">
            ${saved ? "Saved" : "Save"}
          </button>
        </div>
      </article>
    `;
  }).join("");
}

$("feed").addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);
  const action = button.dataset.action;
  const post = posts.find(item => item.id === id);

  if (!post) return;

  if (action === "like") {
    if (likes.includes(id)) {
      likes = likes.filter(item => item !== id);
    } else {
      likes.push(id);
    }

    saveStorage(STORAGE.likes, likes);
  }

  if (action === "bookmark") {
    if (bookmarks.includes(id)) {
      bookmarks = bookmarks.filter(item => item !== id);
    } else {
      bookmarks.push(id);
    }

    saveStorage(STORAGE.bookmarks, bookmarks);
  }

  if (action === "comment") {
    const comment = prompt("Write a comment:");

    if (comment && comment.trim()) {
      post.comments.push(comment.trim().slice(0, 300));
      showToast("Comment added.");
    }
  }

  renderFeed();
});

$("searchInput").addEventListener("input", renderFeed);

// ======================================
// CREATE POSTS
// ======================================

$("openUpload").addEventListener("click", openUpload);
$("mobileCreate").addEventListener("click", openUpload);

function openUpload() {
  if (!getCurrentAccount()) {
    showToast("Login first to create a post.");
    openModal("authModal");
    return;
  }

  $("uploadMessage").textContent = "";
  $("creatorName").value = getCurrentAccount().displayName;
  openModal("uploadModal");
}

$("publishButton").addEventListener("click", () => {
  const account = getCurrentAccount();

  if (!account) {
    showToast("Please login first.");
    return;
  }

  const file = $("videoFile").files[0];
  const caption = $("videoCaption").value.trim();
  const displayName = $("creatorName").value.trim();

  if (!file) {
    $("uploadMessage").textContent = "Choose a video first.";
    return;
  }

  if (!file.type.startsWith("video/")) {
    $("uploadMessage").textContent = "Please select a video file.";
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    $("uploadMessage").textContent =
      "For this demo, videos must be under 50 MB.";
    return;
  }

  if (displayName) {
    account.displayName = displayName.slice(0, 30);
    saveStorage(STORAGE.accounts, accounts);
  }

  const videoURL = URL.createObjectURL(file);

  posts.unshift({
    id: Date.now(),
    username: account.username,
    displayName: account.displayName,
    caption: caption || "My new Loop video!",
    type: "video",
    videoURL,
    likes: 0,
    comments: [],
    createdAt: Date.now()
  });

  $("videoCaption").value = "";
  $("videoFile").value = "";

  closeModal("uploadModal");
  navigate("For You");
  showToast("Your post is live in this browser!");
});

// ======================================
// PROFILE
// ======================================

function renderProfile() {
  const account = getCurrentAccount();

  if (!account) {
    $("profilePage").innerHTML = `
      <div class="empty-state">
        <h2>You're browsing as a guest</h2>
        <p>Login to view your profile.</p>
        <button class="button primary" id="profileLogin">
          Login / Sign up
        </button>
      </div>
    `;

    $("profileLogin").addEventListener("click", () => {
      openModal("authModal");
    });

    return;
  }

  const ownPosts = posts.filter(post =>
    post.username === account.username
  );

  $("profilePage").innerHTML = `
    <div class="profile-card">
      <div class="profile-avatar">
        ${escapeHTML(account.displayName.charAt(0).toUpperCase())}
      </div>

      <h2>${escapeHTML(account.displayName)}</h2>
      <p>@${escapeHTML(account.username)}</p>
      <p>${escapeHTML(account.bio || "No bio yet.")}</p>

      <p>${ownPosts.length} posts</p>

      <div class="profile-actions">
        <button class="button primary" id="editProfile">
          Edit profile
        </button>
      </div>
    </div>

    <h2>Your posts</h2>
    <div id="profilePosts"></div>
  `;

  $("editProfile").addEventListener("click", editProfile);

  const container = $("profilePosts");

  if (!ownPosts.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>You haven't posted anything yet.</p>
      </div>
    `;
  } else {
    container.innerHTML = ownPosts.map(post => `
      <div class="post">
        <div class="post-caption">
          ${escapeHTML(post.caption)}
        </div>
      </div>
    `).join("");
  }
}

function editProfile() {
  const account = getCurrentAccount();
  if (!account) return;

  const name = prompt("Your display name:", account.displayName);
  if (name === null) return;

  const bio = prompt("Your bio:", account.bio || "");
  if (bio === null) return;

  if (!name.trim()) {
    showToast("Display name cannot be empty.");
    return;
  }

  account.displayName = name.trim().slice(0, 30);
  account.bio = bio.trim().slice(0, 160);

  saveStorage(STORAGE.accounts, accounts);

  posts.forEach(post => {
    if (post.username === account.username) {
      post.displayName = account.displayName;
    }
  });

  updateAccount();
  renderProfile();
  showToast("Profile updated!");
}

// ======================================
// MODALS
// ======================================

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.dataset.close);
  });
});

document.querySelectorAll(".modal").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.classList.remove("open");
    }
  });
});

// ======================================
// START APP
// ======================================

if (currentUser && !getCurrentAccount()) {
  currentUser = null;
  localStorage.removeItem(STORAGE.session);
}

updateAccount();
renderFeed();
