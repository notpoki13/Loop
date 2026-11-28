
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const STORAGE_KEY = "loop_1_0_database";
const ADMIN_USERNAME = "loop";

let db;
let currentUserId = null;
let activeCommentPost = null;
let selectedImage = "";
let toastTimer;

const starterUsers = [
  {
    id: "u_loop_admin",
    username: "loop",
    displayName: "Loop",
    bio: "Official Loop account.",
    role: "admin",
    verified: true,
    banned: false,
    following: [],
    createdAt: Date.now()
  },
  {
    id: "u_welcome",
    username: "welcome",
    displayName: "Welcome to Loop",
    bio: "Your world. Your loop.",
    role: "user",
    verified: true,
    banned: false,
    following: [],
    createdAt: Date.now()
  }
];

const starterPosts = [
  {
    id: "p_welcome",
    userId: "u_welcome",
    text: "Welcome to Loop! Share your moments, discover new people, and make your own loop.",
    image: "",
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now()
  }
];

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    db = saved ? JSON.parse(saved) : null;
  } catch {
    db = null;
  }

  if (!db || !Array.isArray(db.users) || !Array.isArray(db.posts)) {
    db = {
      users: structuredClone(starterUsers),
      posts: structuredClone(starterPosts),
      notifications: [],
      saved: []
    };
  }

  db.notifications ||= [];
  db.saved ||= [];

  // Ensure the official @loop account exists.
  let admin = db.users.find(user =>
    user.username?.toLowerCase() === ADMIN_USERNAME
  );

  if (!admin) {
    admin = structuredClone(starterUsers[0]);
    db.users.push(admin);
  }

  // The @loop username is the local demo admin identity.
  admin.username = ADMIN_USERNAME;
  admin.role = "admin";
  admin.verified = true;
  admin.banned = false;

  db.users.forEach(user => {
    user.following ||= [];
    if (user.id !== admin.id) {
      user.role = "user";
    }
  });

  db.posts.forEach(post => {
    post.likes ||= [];
    post.comments ||= [];
    post.reports ||= [];
  });

  saveData();
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function me() {
  return db.users.find(user => user.id === currentUserId) || null;
}

function isAdmin() {
  return me()?.username?.toLowerCase() === ADMIN_USERNAME;
}

function getUser(id) {
  return db.users.find(user => user.id === id);
}

function makeId(prefix) {
  return prefix + "_" + Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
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

function notify(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function requireLogin() {
  if (!me()) {
    openModal("authModal");
    notify("Sign in first.");
    return false;
  }
  if (me().banned) {
    notify("This account is banned.");
    return false;
  }
  return true;
}

function openModal(id) {
  $("#" + id).classList.add("open");
}

function closeModal(id) {
  $("#" + id).classList.remove("open");
}

$$("[data-close]").forEach(button => {
  button.addEventListener("click", () => closeModal(button.dataset.close));
});

function updateShell() {
  const adminButton = $("#adminNav");
  adminButton.hidden = !isAdmin();

  $("#profileButton").textContent = me()
    ? "@" + me().username
    : "Sign in";

  $("#openAuth").textContent = me()
    ? "@" + me().username
    : "Sign in";
}

function setPage(page) {
  if (page === "admin" && !isAdmin()) {
    notify("Admin access required.");
    return;
  }

  if (page === "profile" && !me()) {
    openModal("authModal");
    return;
  }

  $$(".page").forEach(section => section.hidden = true);
  $("#page-" + page).hidden = false;

  $$("[data-page]").forEach(button => {
    button.classList.toggle("selected", button.dataset.page === page);
  });

  renderPage(page);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$$("[data-page]").forEach(button => {
  button.addEventListener("click", () => setPage(button.dataset.page));
});

function renderPage(page) {
  if (page === "home") renderFeed($("#feed"), db.posts);
  if (page === "explore") renderFeed($("#exploreFeed"), db.posts);
  if (page === "following") {
    const following = me()?.following || [];
    renderFeed($("#followingFeed"), db.posts.filter(post =>
      following.includes(post.userId)
    ));
  }
  if (page === "saved") {
    renderFeed($("#savedFeed"), db.posts.filter(post =>
      db.saved.some(item =>
        item.userId === currentUserId && item.postId === post.id
      )
    ));
  }
  if (page === "notifications") renderNotifications();
  if (page === "profile") renderProfile();
  if (page === "admin") renderAdmin();
}

function renderFeed(container, posts) {
  if (!container) return;

  const visible = [...posts]
    .filter(post => {
      const author = getUser(post.userId);
      return author && !author.banned;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  if (!visible.length) {
    container.innerHTML = '<p class="muted">Nothing to show yet.</p>';
    return;
  }

  container.innerHTML = visible.map(post => {
    const author = getUser(post.userId);
    const liked = post.likes.includes(currentUserId);
    const saved = db.saved.some(item =>
      item.userId === currentUserId && item.postId === post.id
    );

    return `
      <article class="post">
        <div class="post-header">
          <div class="avatar">${escapeHTML(author.displayName[0] || "?")}</div>
          <div>
            <div class="post-author">
              ${escapeHTML(author.displayName)}
              ${author.verified ? '<span class="verified-badge">✓</span>' : ""}
            </div>
            <div class="post-time">@${escapeHTML(author.username)} ·
              ${new Date(post.createdAt).toLocaleString()}
            </div>
          </div>
        </div>

        <p class="post-content">${escapeHTML(post.text)}</p>
        ${post.image ? `<img class="post-image" src="${post.image}" alt="Post image">` : ""}

        <div class="post-actions">
          <button data-action="like" data-id="${post.id}" class="${liked ? "active-like" : ""}">
            ${liked ? "♥" : "♡"} ${post.likes.length}
          </button>
          <button data-action="comment" data-id="${post.id}">
            Comments (${post.comments.length})
          </button>
          <button data-action="save" data-id="${post.id}">
            ${saved ? "Saved" : "Save"}
          </button>
          <button data-action="share" data-id="${post.id}">Share</button>
          ${me() && post.userId !== currentUserId
            ? `<button data-action="report" data-id="${post.id}">Report</button>`
            : ""}
          ${isAdmin() || post.userId === currentUserId
            ? `<button class="danger" data-action="delete" data-id="${post.id}">Delete</button>`
            : ""}
        </div>
      </article>
    `;
  }).join("");
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  const post = db.posts.find(item => item.id === id);
  if (!post) return;

  if (action === "like") {
    if (!requireLogin()) return;
    post.likes = post.likes.includes(currentUserId)
      ? post.likes.filter(id => id !== currentUserId)
      : [...post.likes, currentUserId];
    saveData();
    refreshCurrentPage();
  }

  if (action === "save") {
    if (!requireLogin()) return;
    const index = db.saved.findIndex(item =>
      item.userId === currentUserId && item.postId === id
    );
    if (index >= 0) db.saved.splice(index, 1);
    else db.saved.push({ userId: currentUserId, postId: id });
    saveData();
    refreshCurrentPage();
  }

  if (action === "comment") {
    if (!requireLogin()) return;
    activeCommentPost = id;
    renderComments();
    openModal("commentsModal");
  }

  if (action === "share") {
    const shareText = `Check out this post on Loop: ${post.text}`;
    if (navigator.share) {
      navigator.share({ title: "Loop", text: shareText }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).then(() => notify("Copied!"));
    } else {
      notify("Sharing is unavailable in this browser.");
    }
  }

  if (action === "report") {
    if (!requireLogin()) return;
    if (post.reports.includes(currentUserId)) {
      notify("You already reported this post.");
      return;
    }
    post.reports.push(currentUserId);
    saveData();
    notify("Report saved locally.");
  }

  if (action === "delete") {
    if (!isAdmin() && post.userId !== currentUserId) return;
    if (!confirm("Delete this post?")) return;
    db.posts = db.posts.filter(item => item.id !== id);
    db.saved = db.saved.filter(item => item.postId !== id);
    saveData();
    refreshCurrentPage();
    notify("Post deleted.");
  }
});

function refreshCurrentPage() {
  const page = $(".page:not([hidden])");
  if (page) renderPage(page.id.replace("page-", ""));
}

$("#publishPost").addEventListener("click", async () => {
  if (!requireLogin()) return;

  const text = $("#postText").value.trim();
  if (!text && !selectedImage) {
    notify("Write something or choose a photo.");
    return;
  }

  db.posts.push({
    id: makeId("post"),
    userId: currentUserId,
    text,
    image: selectedImage,
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now()
  });

  $("#postText").value = "";
  $("#postImage").value = "";
  $("#uploadName").textContent = "";
  selectedImage = "";

  saveData();
  renderFeed($("#feed"), db.posts);
  notify("Your post is live in this browser.");
});

$("#postImage").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    notify("Choose an image file.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    notify("Image must be under 5 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    selectedImage = reader.result;
    $("#uploadName").textContent = "Photo selected: " + file.name;
  };
  reader.readAsDataURL(file);
});

function renderComments() {
  const post = db.posts.find(item => item.id === activeCommentPost);
  if (!post) return;

  $("#commentsList").innerHTML = post.comments.map(comment => {
    const author = getUser(comment.userId);
    return `
      <div class="comment-item">
        <strong>@${escapeHTML(author?.username || "unknown")}</strong>
        <p>${escapeHTML(comment.text)}</p>
      </div>
    `;
  }).join("") || '<p class="muted">No comments yet.</p>';
}

$("#sendComment").addEventListener("click", () => {
  if (!requireLogin()) return;

  const text = $("#commentInput").value.trim();
  if (!text) return;

  const post = db.posts.find(item => item.id === activeCommentPost);
  if (!post) return;

  post.comments.push({
    id: makeId("comment"),
    userId: currentUserId,
    text,
    createdAt: Date.now()
  });

  $("#commentInput").value = "";
  saveData();
  renderComments();
  notify("Comment added.");
});

function renderNotifications() {
  const items = db.notifications.filter(item =>
    item.userId === currentUserId
  ).sort((a, b) => b.createdAt - a.createdAt);

  $("#notificationsList").innerHTML = items.length
    ? items.map(item => `<div class="panel">${escapeHTML(item.text)}</div>`).join("")
    : '<p class="muted">No notifications yet.</p>';
}

function renderProfile() {
  const user = me();
  if (!user) return;

  const posts = db.posts.filter(post => post.userId === user.id);

  $("#profileContent").innerHTML = `
    <div class="profile-card">
      <div class="avatar">${escapeHTML(user.displayName[0] || "?")}</div>
      <h1>${escapeHTML(user.displayName)}
        ${user.verified ? '<span class="verified-badge">✓</span>' : ""}
      </h1>
      <p class="muted">@${escapeHTML(user.username)}</p>
      <p>${escapeHTML(user.bio || "")}</p>
      <p>${posts.length} posts · ${user.following.length} following</p>
      <button id="profileEditButton">Edit profile</button>
    </div>
    <div id="ownPosts"></div>
  `;

  $("#profileEditButton").addEventListener("click", showEditProfile);
  renderFeed($("#ownPosts"), posts);
}

function showEditProfile() {
  if (!me()) return;
  $("#editDisplay").value = me().displayName;
  $("#editBio").value = me().bio || "";
  openModal("editModal");
}

$("#editProfile").addEventListener("click", showEditProfile);

$("#saveProfile").addEventListener("click", () => {
  if (!requireLogin()) return;

  const display = $("#editDisplay").value.trim();
  if (!display) {
    notify("Display name cannot be empty.");
    return;
  }

  me().displayName = display;
  me().bio = $("#editBio").value.trim();
  saveData();
  closeModal("editModal");
  updateShell();
  renderProfile();
  notify("Profile updated.");
});

function renderAdmin() {
  if (!isAdmin()) return;

  $("#statUsers").textContent = db.users.length;
  $("#statPosts").textContent = db.posts.length;
  $("#statReports").textContent = db.posts.filter(post =>
    post.reports.length
  ).length;

  $("#adminUsers").innerHTML = db.users.map(user => {
    const isProtected = user.username.toLowerCase() === ADMIN_USERNAME;

    return `
      <div class="admin-user">
        <strong>${escapeHTML(user.displayName)}</strong>
        <span class="muted">@${escapeHTML(user.username)}</span>
        ${user.verified ? '<span class="verified-badge">✓</span>' : ""}
        <div class="admin-user-actions">
          <button data-admin="verify" data-id="${user.id}"
            ${isProtected ? "disabled" : ""}>
            ${user.verified ? "Remove verification" : "Verify"}
          </button>
          <button data-admin="ban" data-id="${user.id}"
            class="danger" ${isProtected ? "disabled" : ""}>
            ${user.banned ? "Unban" : "Ban"}
          </button>
        </div>
        <p class="tiny muted">Status: ${user.banned ? "Banned" : "Active"}</p>
      </div>
    `;
  }).join("");

  const reported = db.posts.filter(post => post.reports.length);

  $("#adminReports").innerHTML = reported.length
    ? reported.map(post => `
      <div class="report-item">
        <p>${escapeHTML(post.text || "Image post")}</p>
        <p class="muted">${post.reports.length} report(s)</p>
        <div class="admin-user-actions">
          <button class="danger" data-admin="deletePost" data-id="${post.id}">Delete post</button>
          <button data-admin="dismiss" data-id="${post.id}">Dismiss reports</button>
        </div>
      </div>
    `).join("")
    : '<p class="muted">No reported posts.</p>';
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-admin]");
  if (!button || !isAdmin()) return;

  const action = button.dataset.admin;
  const id = button.dataset.id;
  const user = getUser(id);

  if (action === "verify" || action === "ban") {
    if (!user || user.username.toLowerCase() === ADMIN_USERNAME) return;
  }

  if (action === "verify") {
    user.verified = !user.verified;
    saveData();
    renderAdmin();
    notify(user.verified ? "Account verified." : "Verification removed.");
  }

  if (action === "ban") {
    user.banned = !user.banned;
    saveData();
    renderAdmin();
    notify(user.banned ? "Account banned locally." : "Account unbanned.");
  }

  if (action === "deletePost") {
    db.posts = db.posts.filter(post => post.id !== id);
    db.saved = db.saved.filter(item => item.postId !== id);
    saveData();
    renderAdmin();
    notify("Post deleted.");
  }

  if (action === "dismiss") {
    const post = db.posts.find(item => item.id === id);
    if (post) post.reports = [];
    saveData();
    renderAdmin();
    notify("Reports dismissed.");
  }
});

function createProfile(username, displayName) {
  username = username.trim().replace(/^@/, "").toLowerCase();
  displayName = displayName.trim() || username;

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    notify("Username must be 3-20 letters, numbers, or underscores.");
    return;
  }

  const existing = db.users.find(user =>
    user.username.toLowerCase() === username
  );

  if (existing) {
    currentUserId = existing.id;
    if (existing.banned) {
      currentUserId = null;
      notify("This account is banned.");
      return;
    }
    closeModal("authModal");
    updateShell();
    setPage("home");
    notify("Switched to @" + username);
    return;
  }

  if (username === ADMIN_USERNAME) {
    notify("That username is reserved.");
    return;
  }

  const user = {
    id: makeId("user"),
    username,
    displayName,
    bio: "",
    role: "user",
    verified: false,
    banned: false,
    following: [],
    createdAt: Date.now()
  };

  db.users.push(user);
  currentUserId = user.id;
  saveData();
  closeModal("authModal");
  updateShell();
  setPage("home");
  notify("Welcome to Loop!");
}

$("#createAccount").addEventListener("click", () => {
  createProfile($("#authUsername").value, $("#authDisplay").value);
});

function loginAdmin() {
  const admin = db.users.find(user =>
    user.username.toLowerCase() === ADMIN_USERNAME
  );

  if (!admin) return notify("Admin account unavailable.");

  admin.role = "admin";
  admin.verified = true;
  admin.banned = false;
  currentUserId = admin.id;

  saveData();
  closeModal("authModal");
  updateShell();
  setPage("admin");
  notify("Welcome to the Admin Dashboard.");
}

$("#adminLoginButton").addEventListener("click", loginAdmin);

$("#openAuth").addEventListener("click", () => {
  if (me()) setPage("profile");
  else openModal("authModal");
});

$("#profileButton").addEventListener("click", () => {
  if (me()) setPage("profile");
  else openModal("authModal");
});

$("#switchProfile").addEventListener("click", () => {
  currentUserId = null;
  updateShell();
  openModal("authModal");
});

$("#logoutButton").addEventListener("click", () => {
  currentUserId = null;
  updateShell();
  setPage("home");
  notify("Logged out.");
});

$("#searchInput").addEventListener("input", event => {
  const query = event.target.value.toLowerCase().trim();

  if (!query) {
    renderFeed($("#feed"), db.posts);
    return;
  }

  const results = db.posts.filter(post => {
    const author = getUser(post.userId);
    return post.text.toLowerCase().includes(query) ||
      author?.username.toLowerCase().includes(query) ||
      author?.displayName.toLowerCase().includes(query);
  });

  setPage("home");
  renderFeed($("#feed"), results);
});

$("#exportData").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "loop-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});

$("#importData").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported.users) || !Array.isArray(imported.posts)) {
        throw new Error("Invalid backup");
      }
      if (!confirm("Replace your current local Loop data with this backup?")) return;
      db = imported;
      loadData();
      currentUserId = null;
      updateShell();
      setPage("home");
      notify("Backup imported.");
    } catch {
      notify("That backup file is invalid.");
    }
  };
  reader.readAsText(file);
});

function initialize() {
  loadData();
  updateShell();

  if (currentUserId && !getUser(currentUserId)) {
    currentUserId = null;
  }

  renderFeed($("#feed"), db.posts);
  setPage("home");
}

initialize();
