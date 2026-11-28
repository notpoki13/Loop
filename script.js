// ==========================================
// LOOP 0.3 | CREATOR NETWORK
// ==========================================

const KEYS = {
  accounts: "loop_accounts",
  session: "loop_session",
  posts: "loop_posts",
  likes: "loop_likes",
  bookmarks: "loop_bookmarks",
  reports: "loop_reports"
};

function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const $ = id => document.getElementById(id);

let accounts = read(KEYS.accounts, []);
let currentUser = read(KEYS.session, null);
let likes = read(KEYS.likes, []);
let bookmarks = read(KEYS.bookmarks, []);
let reports = read(KEYS.reports, []);

let posts = read(KEYS.posts, []);
let currentPage = "For You";
let viewedUsername = null;
let signupMode = false;
let videoURLs = new Map();

if (!posts.length) {
  posts = [
    {
      id: "welcome",
      username: "loop",
      displayName: "Loop Official",
      caption: "Welcome to Loop! Your next favorite video is waiting.",
      type: "sample",
      theme: "",
      likes: 128,
      comments: [],
      createdAt: Date.now()
    },
    {
      id: "creative",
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
      id: "explore",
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
  save(KEYS.posts, posts);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    $("toast").classList.remove("show");
  }, 2400);
}

function getAccount(username) {
  return accounts.find(a => a.username === username);
}

function me() {
  return currentUser
    ? accounts.find(a => a.id === currentUser.id)
    : null;
}

function isFollowing(username) {
  const account = me();
  return !!account && (account.following || []).includes(username);
}

function verifiedBadge(username) {
  const account = getAccount(username);
  return account?.verified
    ? '<span class="verified-badge" title="Verified creator">✓</span>'
    : "";
}

function saveAccounts() {
  save(KEYS.accounts, accounts);
}

function savePosts() {
  save(KEYS.posts, posts);
}

// ==========================================
// AUTHENTICATION
// ==========================================

async function hashPassword(password) {
  if (!crypto?.subtle) {
    throw new Error("Open the website through HTTPS to use accounts.");
  }

  const bytes = new TextEncoder().encode(password);
  const result = await crypto.subtle.digest("SHA-256", bytes);

  return Array.from(new Uint8Array(result))
    .map(b => b.toString(16).padStart(2, "0"))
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
  $("authSubmit").textContent = signupMode ? "Create account" : "Login";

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
          "Username must be 3-24 characters using letters, numbers or underscores.";
        return;
      }

      if (accounts.some(a => a.email === email)) {
        message.textContent = "This email already has an account.";
        return;
      }

      if (getAccount(username)) {
        message.textContent = "That username is already taken.";
        return;
      }

      const account = {
        id: crypto.randomUUID(),
        username,
        displayName: username,
        bio: "",
        email,
        passwordHash,
        following: [],
        verified: false
      };

      accounts.push(account);
      saveAccounts();
      login(account);
      closeModal("authModal");
      toast("Welcome to Loop!");
    } else {
      const account = accounts.find(a =>
        a.email === email && a.passwordHash === passwordHash
      );

      if (!account) {
        message.textContent = "Incorrect email or password.";
        return;
      }

      login(account);
      closeModal("authModal");
      toast("Welcome back!");
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

function login(account) {
  currentUser = { id: account.id };
  save(KEYS.session, currentUser);
  updateAccount();
  render();
}

function logout() {
  currentUser = null;
  localStorage.removeItem(KEYS.session);
  viewedUsername = null;
  updateAccount();
  navigate("For You");
  toast("Logged out.");
}

$("logoutButton").addEventListener("click", logout);

function updateAccount() {
  const account = me();

  $("openAuth").hidden = !!account;
  $("logoutButton").hidden = !account;
  $("accountLabel").textContent = account
    ? "@" + account.username
    : "Guest";

  if (account) {
    $("creatorName").value = account.displayName;
  }
}

// ==========================================
// NAVIGATION
// ==========================================

function navigate(page) {
  currentPage = page;
  viewedUsername = null;

  $("pageTitle").textContent = page;
  $("profilePage").hidden = page !== "Profile";
  $("feed").hidden = page === "Profile";

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => navigate(button.dataset.page));
});

$("homeButton").addEventListener("click", event => {
  event.preventDefault();
  navigate("For You");
});

// ==========================================
// FOLLOW SYSTEM
// ==========================================

function toggleFollow(username) {
  const account = me();

  if (!account) {
    toast("Login to follow creators.");
    openModal("authModal");
    return;
  }

  if (account.username === username) {
    toast("You cannot follow yourself.");
    return;
  }

  const target = getAccount(username);
  if (!target) {
    toast("Creator not found.");
    return;
  }

  account.following = account.following || [];

  if (account.following.includes(username)) {
    account.following = account.following.filter(name => name !== username);
    toast("Unfollowed @" + username);
  } else {
    account.following.push(username);
    toast("Following @" + username);
  }

  saveAccounts();
  render();
}

function followerCount(username) {
  return accounts.filter(account =>
    (account.following || []).includes(username)
  ).length;
}

// ==========================================
// FEED
// ==========================================

function getVisiblePosts() {
  let result = [...posts];
  const account = me();

  if (currentPage === "Following") {
    if (!account) return [];
    result = result.filter(post =>
      (account.following || []).includes(post.username)
    );
  }

  if (currentPage === "Bookmarks") {
    result = result.filter(post => bookmarks.includes(post.id));
  }

  if (currentPage === "Discover") {
    result = result.sort((a, b) => b.likes - a.likes);
  }

  if (currentPage === "Profile") {
    result = result.filter(post =>
      post.username === viewedUsername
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

function renderPost(post) {
  const liked = likes.includes(post.id);
  const saved = bookmarks.includes(post.id);
  const account = me();
  const ownPost = account && account.username === post.username;

  let media;

  if (post.type === "video") {
    const videoURL = videoURLs.get(post.id);

    media = videoURL
      ? `<video class="post-media" controls playsinline preload="metadata"
          src="${escapeHTML(videoURL)}"></video>`
      : `<div class="sample-media"><p>Video preview expired. Upload it again to preview.</p></div>`;
  } else {
    media = `
      <div class="post-media sample-media ${escapeHTML(post.theme || "")}">
        <div>
          <span>LOOP.</span>
          <p>${escapeHTML(post.displayName)}</p>
        </div>
      </div>`;
  }

  const comments = (post.comments || []).slice(-3).map(comment => `
    <div class="comment">
      <strong>${escapeHTML(comment.username)}:</strong>
      ${escapeHTML(comment.text)}
    </div>
  `).join("");

  return `
    <article class="post">
      <div class="post-header">
        <div class="avatar">
          ${escapeHTML(post.displayName.charAt(0).toUpperCase())}
        </div>

        <div class="creator-info">
          <button class="creator-link" data-profile="${escapeHTML(post.username)}">
            ${escapeHTML(post.displayName)}${verifiedBadge(post.username)}
          </button>
          <small>@${escapeHTML(post.username)}</small>
        </div>

        ${ownPost ? `
          <button class="action-button post-menu"
            data-action="delete" data-id="${escapeHTML(post.id)}">
            Delete
          </button>
        ` : ""}
      </div>

      ${media}

      <div class="post-caption">${escapeHTML(post.caption)}</div>

      <div class="post-actions">
        <button class="action-button ${liked ? "selected" : ""}"
          data-action="like" data-id="${escapeHTML(post.id)}">
          ${liked ? "Liked" : "Like"} · ${post.likes + (liked ? 1 : 0)}
        </button>

        <button class="action-button"
          data-action="comment" data-id="${escapeHTML(post.id)}">
          Comment · ${(post.comments || []).length}
        </button>

        <button class="action-button ${saved ? "selected" : ""}"
          data-action="bookmark" data-id="${escapeHTML(post.id)}">
          ${saved ? "Saved" : "Save"}
        </button>

        <button class="action-button"
          data-action="share" data-id="${escapeHTML(post.id)}">
          Share
        </button>

        ${!ownPost ? `
          <button class="action-button"
            data-action="report" data-id="${escapeHTML(post.id)}">
            Report
          </button>
        ` : ""}
      </div>

      ${comments ? `<div class="comment-list">${comments}</div>` : ""}
    </article>
  `;
}

function renderFeed() {
  const feed = $("feed");
  const visible = getVisiblePosts();

  if (!visible.length) {
    let message = "Nothing here yet.";

    if (currentPage === "Following") {
      message = me()
        ? "Follow creators to see their videos here."
        : "Login to see your Following feed.";
    } else if (currentPage === "Bookmarks") {
      message = "Your saved videos will appear here.";
    } else if ($("searchInput").value.trim()) {
      message = "No matching videos found.";
    }

    feed.innerHTML = `
      <div class="empty-state">
        <h2>It's quiet here</h2>
        <p>${escapeHTML(message)}</p>
      </div>`;
    return;
  }

  feed.innerHTML = visible.map(renderPost).join("");
}

$("feed").addEventListener("click", async event => {
  const profileButton = event.target.closest("[data-profile]");

  if (profileButton) {
    openCreatorProfile(profileButton.dataset.profile);
    return;
  }

  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;
  const post = posts.find(p => String(p.id) === id);

  if (!post) return;

  if (action === "like") {
    if (!me()) {
      toast("Login to like videos.");
      openModal("authModal");
      return;
    }

    if (likes.includes(post.id)) {
      likes = likes.filter(item => item !== post.id);
    } else {
      likes.push(post.id);
    }

    save(KEYS.likes, likes);
  }

  if (action === "bookmark") {
    if (!me()) {
      toast("Login to save videos.");
      openModal("authModal");
      return;
    }

    if (bookmarks.includes(post.id)) {
      bookmarks = bookmarks.filter(item => item !== post.id);
    } else {
      bookmarks.push(post.id);
    }

    save(KEYS.bookmarks, bookmarks);
  }

  if (action === "comment") {
    if (!me()) {
      toast("Login to comment.");
      openModal("authModal");
      return;
    }

    const text = prompt("Write your comment:");

    if (text && text.trim()) {
      post.comments = post.comments || [];
      post.comments.push({
        username: me().username,
        text: text.trim().slice(0, 300)
      });
      savePosts();
      toast("Comment added.");
    }
  }

  if (action === "delete") {
    if (!confirm("Delete this post?")) return;

    posts = posts.filter(p => String(p.id) !== id);
    savePosts();
    toast("Post deleted.");
  }

  if (action === "share") {
    const url = new URL(location.href);
    url.searchParams.set("post", id);

    try {
      if (navigator.share) {
        await navigator.share({
          title: "Loop video",
          text: post.caption,
          url: url.href
        });
      } else {
        await navigator.clipboard.writeText(url.href);
        toast("Post link copied!");
      }
    } catch (error) {
      if (error.name !== "AbortError") toast("Could not share this post.");
    }
  }

  if (action === "report") {
    if (!me()) {
      toast("Login to report posts.");
      openModal("authModal");
      return;
    }

    const reason = prompt("Why are you reporting this post?");

    if (reason && reason.trim()) {
      reports.push({
        postId: id,
        username: me().username,
        reason: reason.trim().slice(0, 200),
        createdAt: Date.now()
      });

      save(KEYS.reports, reports);
      toast("Report saved in this browser.");
    }
  }

  render();
});

$("searchInput").addEventListener("input", () => {
  if (currentPage === "Profile") {
    renderProfile();
  } else {
    renderFeed();
  }
});

// ==========================================
// CREATOR PROFILES
// ==========================================

function openCreatorProfile(username) {
  const account = getAccount(username);

  if (!account) {
    toast("This is a demo creator profile.");
    return;
  }

  viewedUsername = username;
  currentPage = "Profile";

  $("pageTitle").textContent = "Creator Profile";
  $("feed").hidden = true;
  $("profilePage").hidden = false;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === "Profile");
  });

  renderProfile();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderProfile() {
  const account = viewedUsername
    ? getAccount(viewedUsername)
    : me();

  if (!account) {
    $("profilePage").innerHTML = `
      <div class="empty-state">
        <h2>You're browsing as a guest</h2>
        <p>Login to view your profile.</p>
        <button class="button primary" id="profileLogin">Login / Sign up</button>
      </div>`;

    $("profileLogin").addEventListener("click", () => openModal("authModal"));
    return;
  }

  const ownProfile = me()?.username === account.username;
  const isFollowed = isFollowing(account.username);
  const ownPosts = posts.filter(p => p.username === account.username);
  const followers = followerCount(account.username);
  const followingCount = (account.following || []).length;

  $("profilePage").innerHTML = `
    <div class="profile-card">
      <div class="profile-top">
        <div class="profile-avatar">
          ${escapeHTML(account.displayName.charAt(0).toUpperCase())}
        </div>

        <div>
          <h2>
            ${escapeHTML(account.displayName)}
            ${verifiedBadge(account.username)}
          </h2>
          <p>@${escapeHTML(account.username)}</p>
        </div>
      </div>

      <p>${escapeHTML(account.bio || "No bio yet.")}</p>

      <div class="profile-stats">
        <div><strong>${ownPosts.length}</strong> <span>Posts</span></div>
        <div><strong>${followers}</strong> <span>Followers</span></div>
        <div><strong>${followingCount}</strong> <span>Following</span></div>
      </div>

      <div class="profile-actions">
        ${ownProfile ? `
          <button class="button primary" id="editProfile">Edit profile</button>
          <button class="button secondary" id="verificationToggle">
            ${account.verified ? "Remove demo badge" : "Enable demo badge"}
          </button>
        ` : `
          <button class="button primary" id="followButton">
            ${isFollowed ? "Following" : "Follow"}
          </button>
        `}
      </div>

      ${ownProfile ? `
        <div class="profile-editor" id="profileEditor" hidden>
          <label for="editDisplayName">Display name</label>
          <input id="editDisplayName" maxlength="30"
            value="${escapeHTML(account.displayName)}">

          <label for="editBio">Bio</label>
          <textarea id="editBio" maxlength="160">${escapeHTML(account.bio || "")}</textarea>

          <button class="button primary" id="saveProfile">Save changes</button>
          <p class="tiny-note">
            Demo badge is a local preview only. It does not verify your real identity.
          </p>
        </div>
      ` : ""}
    </div>

    <h2>Videos by @${escapeHTML(account.username)}</h2>
    <div id="creatorPosts"></div>
  `;

  if (!ownProfile) {
    $("followButton").addEventListener("click", () => {
      toggleFollow(account.username);
    });
  } else {
    $("editProfile").addEventListener("click", () => {
      $("profileEditor").hidden = !$("profileEditor").hidden;
    });

    $("saveProfile").addEventListener("click", saveProfile);
    $("verificationToggle").addEventListener("click", toggleDemoVerification);
  }

  const creatorPosts = $("creatorPosts");

  if (!ownPosts.length) {
    creatorPosts.innerHTML = `
      <div class="empty-state"><p>This creator hasn't posted yet.</p></div>`;
  } else {
    creatorPosts.innerHTML = ownPosts
      .filter(post => {
        const query = $("searchInput").value.trim().toLowerCase();
        return !query || post.caption.toLowerCase().includes(query);
      })
      .map(renderPost)
      .join("");
  }
}

function saveProfile() {
  const account = me();
  if (!account) return;

  const name = $("editDisplayName").value.trim();
  const bio = $("editBio").value.trim();

  if (!name) {
    toast("Display name cannot be empty.");
    return;
  }

  account.displayName = name;
  account.bio = bio;

  posts.forEach(post => {
    if (post.username === account.username) {
      post.displayName = name;
    }
  });

  saveAccounts();
  savePosts();
  updateAccount();
  renderProfile();
  toast("Profile updated!");
}

function toggleDemoVerification() {
  const account = me();
  if (!account) return;

  account.verified = !account.verified;
  saveAccounts();
  renderProfile();

  toast(account.verified
    ? "Demo green verification enabled!"
    : "Demo verification removed.");
}

// ==========================================
// SEARCH CREATORS
// ==========================================

function renderDiscover() {
  const query = $("searchInput").value.trim().toLowerCase();

  const results = accounts.filter(account =>
    account.username.includes(query) ||
    account.displayName.toLowerCase().includes(query)
  );

  const creatorHTML = results.map(account => `
    <div class="post-header">
      <div class="avatar">
        ${escapeHTML(account.displayName.charAt(0).toUpperCase())}
      </div>

      <div class="creator-info">
        <button class="creator-link" data-profile="${escapeHTML(account.username)}">
          ${escapeHTML(account.displayName)}${verifiedBadge(account.username)}
        </button>
        <small>@${escapeHTML(account.username)}</small>
      </div>

      <button class="action-button post-menu"
        data-follow="${escapeHTML(account.username)}">
        ${isFollowing(account.username) ? "Following" : "Follow"}
      </button>
    </div>
  `).join("");

  return creatorHTML;
}

// ==========================================
// CREATE VIDEO POSTS
// ==========================================

function openUpload() {
  if (!me()) {
    toast("Login first to create a post.");
    openModal("authModal");
    return;
  }

  $("creatorName").value = me().displayName;
  $("uploadMessage").textContent = "";
  openModal("uploadModal");
}

$("openUpload").addEventListener("click", openUpload);
$("mobileCreate").addEventListener("click", openUpload);

$("publishButton").addEventListener("click", () => {
  const account = me();
  const file = $("videoFile").files[0];
  const caption = $("videoCaption").value.trim();
  const name = $("creatorName").value.trim();

  if (!account) {
    toast("Login first.");
    return;
  }

  if (!file || !file.type.startsWith("video/")) {
    $("uploadMessage").textContent = "Choose a valid video file.";
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    $("uploadMessage").textContent = "Video must be under 50 MB.";
    return;
  }

  if (name) account.displayName = name.slice(0, 30);

  const id = crypto.randomUUID();
  const url = URL.createObjectURL(file);

  videoURLs.set(id, url);

  posts.unshift({
    id,
    username: account.username,
    displayName: account.displayName,
    caption: caption || "My new Loop video!",
    type: "video",
    likes: 0,
    comments: [],
    createdAt: Date.now()
  });

  saveAccounts();
  savePosts();

  $("videoCaption").value = "";
  $("videoFile").value = "";

  closeModal("uploadModal");
  navigate("For You");
  toast("Video published!");
});

// ==========================================
// MODALS
// ==========================================

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => closeModal(button.dataset.close));
});

document.querySelectorAll(".modal").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) modal.classList.remove("open");
  });
});

// ==========================================
// INITIALIZE
// ==========================================

if (currentUser && !me()) {
  currentUser = null;
  localStorage.removeItem(KEYS.session);
}

function render() {
  if (currentPage === "Profile") {
    renderProfile();
  } else if (currentPage === "Discover") {
    renderFeed();
    const creatorResults = renderDiscover();

    if (creatorResults) {
      $("feed").insertAdjacentHTML("afterbegin", `
        <div class="post">
          <div class="post-caption"><strong>Creators</strong></div>
          ${creatorResults}
        </div>
      `);
    }
  } else {
    renderFeed();
  }
}

updateAccount();
render();

// Open a shared post link when its post is available in this browser.
const sharedPost = new URLSearchParams(location.search).get("post");

if (sharedPost) {
  const post = posts.find(p => String(p.id) === sharedPost);

  if (post) {
    navigate("For You");
    setTimeout(() => {
      const postElement = [...document.querySelectorAll(".post")]
        .find(element => element.textContent.includes(post.caption));

      postElement?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  }
}
