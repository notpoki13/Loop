
"use strict";

const STORAGE_KEY = "loop_1_3_database";

const BOTS = {
  byte: { id: "bot_byte", username: "byte", name: "Byte" },
  zara: { id: "bot_zara", username: "zara", name: "Zara" },
  glitch: { id: "bot_glitch", username: "glitch", name: "Glitch" }
};

let db = null;
let currentPage = "home";
let selectedBot = "byte";
let toastTimer = null;

function el(id) {
  return document.getElementById(id);
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[c]);
}

function showToast(message) {
  const toast = el("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2800);
}

function saveDatabase() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (error) {
    console.error("Storage error:", error);
    showToast("Could not save. Browser storage may be full.");
  }
}

function loadDatabase() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    db = saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error("Could not load saved data:", error);
    db = null;
  }

  if (!db || typeof db !== "object") db = {};
  if (!Array.isArray(db.users)) db.users = [];
  if (!Array.isArray(db.posts)) db.posts = [];
  if (!Array.isArray(db.notifications)) db.notifications = [];
  if (!db.chats || typeof db.chats !== "object") db.chats = {};

  ensureAccounts();
  saveDatabase();
}

function ensureAccounts() {
  let official = db.users.find(u => u.id === "loop_official_admin");

  if (!official) {
    official = {
      id: "loop_official_admin",
      username: "loop",
      isAdmin: true,
      verified: true,
      banned: false,
      createdAt: Date.now()
    };
    db.users.push(official);
  }

  official.username = "loop";
  official.isAdmin = true;
  official.verified = true;
  official.banned = false;

  Object.values(BOTS).forEach(bot => {
    if (!db.users.some(u => u.id === bot.id)) {
      db.users.push({
        id: bot.id,
        username: bot.username,
        isBot: true,
        verified: true,
        isAdmin: false,
        banned: false,
        createdAt: Date.now()
      });
    }
  });

  db.posts.forEach(post => {
    if (!Array.isArray(post.likes)) post.likes = [];
    if (!Array.isArray(post.savedBy)) post.savedBy = [];
    if (!Array.isArray(post.comments)) post.comments = [];
  });
}

function currentUser() {
  return db?.users.find(u => u.id === db.currentUserId && !u.banned) || null;
}

function isAdmin() {
  return currentUser()?.id === "loop_official_admin";
}

function userLabel(user) {
  if (!user) return "Unknown";
  return "@" + escapeHTML(user.username) +
    (user.verified ? ' <span class="verified">✓</span>' : "");
}

function formatDate(timestamp) {
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return "Recently";
  }
}

function notify(message) {
  db.notifications.unshift({
    id: makeId(),
    message,
    createdAt: Date.now()
  });
  db.notifications = db.notifications.slice(0, 100);
  saveDatabase();
}

/* LOGIN */

function loginOfficial() {
  try {
    if (!db) loadDatabase();

    const official = db.users.find(u => u.id === "loop_official_admin");
    if (!official) {
      if (el("loginStatus")) el("loginStatus").textContent = "Admin account could not be loaded.";
      return;
    }

    official.banned = false;
    db.currentUserId = official.id;
    saveDatabase();
    enterApp();
    showToast("Welcome, @loop!");
  } catch (error) {
    console.error("Admin login failed:", error);
    if (el("loginStatus")) el("loginStatus").textContent = "Login error. Reload the page and try again.";
  }
}

/* Direct global action for the admin button.
   This works independently of the delegated click handler. */
window.loopAdminLogin = loginOfficial;

function createAccount(username) {
  username = String(username || "").trim().replace(/^@/, "");

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    showToast("Use 3 to 20 letters, numbers, or underscores.");
    return;
  }

  if (["loop", "byte", "zara", "glitch"].includes(username.toLowerCase())) {
    showToast("That username is reserved.");
    return;
  }

  if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    showToast("That username is already taken.");
    return;
  }

  const user = {
    id: makeId(),
    username,
    verified: false,
    isAdmin: false,
    banned: false,
    createdAt: Date.now()
  };

  db.users.push(user);
  db.currentUserId = user.id;
  notify("Welcome to Loop, @" + username + "!");
  saveDatabase();
  enterApp();
}

function logout() {
  if (!db) return;
  db.currentUserId = null;
  saveDatabase();
  el("app")?.classList.add("hidden");
  el("loginScreen")?.classList.remove("hidden");
  if (el("usernameInput")) el("usernameInput").value = "";
}

function enterApp() {
  const user = currentUser();

  if (!user) {
    el("loginScreen")?.classList.remove("hidden");
    el("app")?.classList.add("hidden");
    return;
  }

  el("loginScreen")?.classList.add("hidden");
  el("app")?.classList.remove("hidden");

  if (el("sidebarUser")) el("sidebarUser").innerHTML = userLabel(user);
  if (el("topUser")) el("topUser").innerHTML = userLabel(user);

  document.querySelectorAll(".admin-nav").forEach(button => {
    button.classList.toggle("hidden", !isAdmin());
  });

  renderAll();
}

/* NAVIGATION */

function goTo(page) {
  if (!currentUser()) {
    logout();
    return;
  }

  const pages = ["home", "explore", "bots", "saved", "notifications", "profile", "admin"];
  if (!pages.includes(page)) return;

  if (page === "admin" && !isAdmin()) {
    showToast("Only @loop can open the Admin Panel.");
    return;
  }

  currentPage = page;

  document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
  el("page-" + page)?.classList.remove("hidden");

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  if (el("pageHeading")) {
    el("pageHeading").textContent = page.charAt(0).toUpperCase() + page.slice(1);
  }

  renderPage(page);
}

function renderPage(page) {
  switch (page) {
    case "home": renderFeed(); break;
    case "explore": renderExplore(); break;
    case "bots": renderChat(); break;
    case "saved": renderSaved(); break;
    case "notifications": renderNotifications(); break;
    case "profile": renderProfile(); break;
    case "admin": renderAdmin(); break;
  }
}

function renderAll() {
  renderPage(currentPage);
  goTo(currentPage);
}

/* POSTS */

function findPost(id) {
  return db.posts.find(p => p.id === id);
}

function renderPost(post) {
  const author = db.users.find(u => u.id === post.userId);
  const user = currentUser();
  const liked = user && post.likes.includes(user.id);
  const saved = user && post.savedBy.includes(user.id);
  const canDelete = user && (user.id === post.userId || isAdmin());

  const comments = post.comments.map(comment => {
    const commenter = db.users.find(u => u.id === comment.userId);
    return `<div class="comment"><strong>${userLabel(commenter)}:</strong> ${escapeHTML(comment.text)}</div>`;
  }).join("");

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.id)}">
      <div class="post-header">
        <div class="post-author">
          <div class="avatar">${escapeHTML((author?.username || "?")[0].toUpperCase())}</div>
          <div>
            <div class="author-name">${userLabel(author)}</div>
            <div class="post-date">${escapeHTML(formatDate(post.createdAt))}</div>
          </div>
        </div>
        ${canDelete ? `<button class="action-button" data-action="delete-post" data-id="${escapeHTML(post.id)}">Delete</button>` : ""}
      </div>

      <div class="post-text">${escapeHTML(post.text)}</div>

      <div class="post-actions">
        <button class="action-button ${liked ? "active" : ""}" data-action="like" data-id="${escapeHTML(post.id)}">♥ ${post.likes.length}</button>
        <button class="action-button" data-action="focus-comment" data-id="${escapeHTML(post.id)}">Comment ${post.comments.length}</button>
        <button class="action-button ${saved ? "active" : ""}" data-action="save" data-id="${escapeHTML(post.id)}">${saved ? "Saved" : "Save"}</button>
      </div>

      <div class="comments">${comments}</div>

      <form class="comment-box" data-form="comment" data-id="${escapeHTML(post.id)}">
        <input name="comment" maxlength="300" placeholder="Write a comment..." required>
        <button class="secondary-button" type="submit">Send</button>
      </form>
    </article>
  `;
}

function renderFeed() {
  const feed = el("feed");
  if (!feed) return;

  const posts = [...db.posts].sort((a, b) => b.createdAt - a.createdAt);
  feed.innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : '<div class="empty-state">No posts yet. Start the conversation!</div>';
}

function renderExplore() {
  const feed = el("exploreFeed");
  if (!feed) return;

  const query = (el("searchInput")?.value || "").toLowerCase().trim();
  const posts = [...db.posts].filter(post => {
    const author = db.users.find(u => u.id === post.userId);
    return post.text.toLowerCase().includes(query) ||
      (author && author.username.toLowerCase().includes(query));
  }).sort((a, b) => b.createdAt - a.createdAt);

  feed.innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : '<div class="empty-state">Nothing found.</div>';
}

function renderSaved() {
  const feed = el("savedFeed");
  if (!feed) return;

  const user = currentUser();
  const posts = db.posts.filter(p => p.savedBy.includes(user?.id));
  feed.innerHTML = posts.length
    ? posts.sort((a, b) => b.createdAt - a.createdAt).map(renderPost).join("")
    : '<div class="empty-state">You have no saved posts yet.</div>';
}

function publishPost(text) {
  const user = currentUser();
  text = String(text || "").trim();
  if (!user || !text) return;

  const post = {
    id: makeId(),
    userId: user.id,
    text: text.slice(0, 1000),
    createdAt: Date.now(),
    likes: [],
    savedBy: [],
    comments: []
  };

  db.posts.unshift(post);

  if (isAdmin()) botReactToPost(post);

  notify("Your post was published.");
  saveDatabase();
  renderAll();
  showToast("Your post is live!");
}

function toggleLike(id) {
  const post = findPost(id);
  const user = currentUser();
  if (!post || !user) return;

  const index = post.likes.indexOf(user.id);
  if (index === -1) {
    post.likes.push(user.id);
    if (post.userId !== user.id) notify("@" + user.username + " liked your post.");
  } else {
    post.likes.splice(index, 1);
  }

  saveDatabase();
  renderAll();
}

function toggleSave(id) {
  const post = findPost(id);
  const user = currentUser();
  if (!post || !user) return;

  const index = post.savedBy.indexOf(user.id);
  if (index === -1) {
    post.savedBy.push(user.id);
    showToast("Post saved.");
  } else {
    post.savedBy.splice(index, 1);
    showToast("Removed from Saved.");
  }

  saveDatabase();
  renderAll();
}

function addComment(id, text) {
  const post = findPost(id);
  const user = currentUser();
  text = String(text || "").trim();
  if (!post || !user || !text) return;

  post.comments.push({
    id: makeId(),
    userId: user.id,
    text: text.slice(0, 300),
    createdAt: Date.now()
  });

  if (isAdmin()) botReactToComment(post);

  saveDatabase();
  renderAll();
}

function deletePost(id) {
  const post = findPost(id);
  const user = currentUser();
  if (!post || !user) return;

  if (post.userId !== user.id && !isAdmin()) {
    showToast("You can't delete that post.");
    return;
  }

  db.posts = db.posts.filter(p => p.id !== id);
  saveDatabase();
  renderAll();
  showToast("Post deleted.");
}

/* BOTS */

function botReactToPost(post) {
  const messages = [
    "Wait, @loop just posted!",
    "Is that a new post from @loop?",
    "Oh, @loop is here!",
    "That was unexpected. @loop posted!",
    "@loop just shared something!"
  ];

  const bots = Object.values(BOTS);
  const count = 1 + Math.floor(Math.random() * 3);

  bots.slice(0, count).forEach((bot, index) => {
    post.comments.push({
      id: makeId(),
      userId: bot.id,
      text: messages[Math.floor(Math.random() * messages.length)],
      createdAt: Date.now() + index
    });
  });
}

function botReactToComment(post) {
  const bot = Object.values(BOTS)[Math.floor(Math.random() * 3)];
  const messages = [
    "@loop replied? Didn't expect that!",
    "Wait, @loop is talking here!",
    "That's @loop!",
    "@loop just joined the conversation!"
  ];

  post.comments.push({
    id: makeId(),
    userId: bot.id,
    text: messages[Math.floor(Math.random() * messages.length)],
    createdAt: Date.now()
  });
}

function getChat(key) {
  if (!Array.isArray(db.chats[key])) db.chats[key] = [];
  return db.chats[key];
}

function chooseBot(key) {
  if (!BOTS[key]) return;
  selectedBot = key;

  document.querySelectorAll("[data-bot]").forEach(button => {
    button.classList.toggle("selected", button.dataset.bot === key);
  });

  renderChat();
}

function botReply(text) {
  if (isAdmin()) {
    const reactions = [
      "Wait, @loop is talking to me!",
      "Oh! It's @loop!",
      "I didn't expect a message from @loop!",
      "@loop just messaged me. That's unexpected!",
      "Hold on, @loop is here!"
    ];
    return reactions[Math.floor(Math.random() * reactions.length)];
  }

  const lower = text.toLowerCase();

  if (/hello|hi|hey/.test(lower)) return "Hello! What's up?";
  if (lower.includes("how are you")) return "I'm doing fine. How can I help?";
  if (lower.includes("?")) return "That's a good question. I'm a demo bot, so my replies are limited.";

  const replies = [
    "Got it.",
    "Interesting.",
    "I see.",
    "Thanks for sharing that.",
    "Alright!",
    "That makes sense.",
    "Tell me more."
  ];

  return replies[Math.floor(Math.random() * replies.length)];
}

function sendBotMessage(text) {
  const user = currentUser();
  text = String(text || "").trim();
  if (!user || !text) return;

  const chat = getChat(selectedBot);
  chat.push({ id: makeId(), from: "me", text: text.slice(0, 500) });
  chat.push({ id: makeId(), from: "bot", text: botReply(text) });

  saveDatabase();
  renderChat();
}

function renderChat() {
  const messages = el("chatMessages");
  const header = el("chatHeader");
  if (!messages || !header) return;

  const bot = BOTS[selectedBot];
  header.textContent = "Chat with " + bot.name;

  const chat = getChat(selectedBot);
  if (!chat.length) {
    messages.innerHTML = `<div class="empty-state">Start a conversation with ${escapeHTML(bot.name)}.</div>`;
    return;
  }

  messages.innerHTML = chat.map(message => `
    <div class="chat-message ${message.from === "me" ? "mine" : ""}">
      <span class="message-name">${message.from === "me" ? "You" : escapeHTML(bot.name)}</span>
      ${escapeHTML(message.text)}
    </div>
  `).join("");

  messages.scrollTop = messages.scrollHeight;
}

/* PROFILE, NOTIFICATIONS, ADMIN */

function renderNotifications() {
  const list = el("notificationsList");
  if (!list) return;

  list.innerHTML = db.notifications.length
    ? db.notifications.map(item => `
        <div class="notification-item">
          <div>${escapeHTML(item.message)}</div>
          <small class="muted">${escapeHTML(formatDate(item.createdAt))}</small>
        </div>
      `).join("")
    : '<div class="empty-state">No notifications yet.</div>';
}

function renderProfile() {
  const container = el("profileContent");
  const user = currentUser();
  if (!container || !user) return;

  const posts = db.posts.filter(p => p.userId === user.id);

  container.innerHTML = `
    <div class="profile-card">
      <div class="profile-top">
        <div class="avatar">${escapeHTML(user.username[0].toUpperCase())}</div>
        <div>
          <h1>${userLabel(user)}</h1>
          <p class="muted">@${escapeHTML(user.username)}</p>
          <p class="muted tiny">${isAdmin() ? "Loop administrator demo account" : "Loop member"}</p>
        </div>
      </div>
      <p>${posts.length} posts</p>
    </div>
    <h2>Your Posts</h2>
    <div class="feed">
      ${posts.length ? posts.sort((a,b) => b.createdAt-a.createdAt).map(renderPost).join("") : '<div class="empty-state">You haven’t posted anything yet.</div>'}
    </div>
  `;
}

function renderAdmin() {
  if (!isAdmin()) return;

  const stats = el("adminStats");
  const users = el("adminUsers");
  const posts = el("adminPosts");
  if (!stats || !users || !posts) return;

  stats.innerHTML = `
    <div class="stat-card"><strong>${db.users.filter(u => !u.isBot).length}</strong><span class="muted">Accounts</span></div>
    <div class="stat-card"><strong>${db.posts.length}</strong><span class="muted">Posts</span></div>
    <div class="stat-card"><strong>${db.users.filter(u => u.isBot).length}</strong><span class="muted">Bots</span></div>
  `;

  users.innerHTML = db.users.filter(u => !u.isBot).map(user => `
    <div class="admin-card admin-row">
      <div>
        <strong>${userLabel(user)}</strong>
        <div class="muted tiny">${user.banned ? "Banned" : user.isAdmin ? "Admin" : "Member"}</div>
      </div>
      <div class="admin-actions">
        ${user.id !== "loop_official_admin" ? `
          <button class="secondary-button" data-action="verify-user" data-id="${escapeHTML(user.id)}">${user.verified ? "Unverify" : "Verify"}</button>
          <button class="${user.banned ? "secondary-button" : "danger-button"}" data-action="ban-user" data-id="${escapeHTML(user.id)}">${user.banned ? "Unban" : "Ban"}</button>
        ` : '<span class="verified">Official Admin</span>'}
      </div>
    </div>
  `).join("");

  posts.innerHTML = db.posts.length ? db.posts.map(post => {
    const author = db.users.find(u => u.id === post.userId);
    return `
      <div class="admin-card admin-row">
        <div>
          <strong>${escapeHTML(author ? "@" + author.username : "Unknown")}</strong>
          <div class="muted tiny">${escapeHTML(post.text.slice(0, 100))}</div>
        </div>
        <button class="danger-button" data-action="admin-delete-post" data-id="${escapeHTML(post.id)}">Delete</button>
      </div>
    `;
  }).join("") : '<div class="empty-state">No posts to manage.</div>';
}

function adminAction(action, id) {
  if (!isAdmin()) {
    showToast("Admin access required.");
    return;
  }

  const user = db.users.find(u => u.id === id);

  if (action === "verify-user" && user && user.id !== "loop_official_admin") {
    user.verified = !user.verified;
    showToast(user.verified ? "User verified." : "Verification removed.");
  }

  if (action === "ban-user" && user && user.id !== "loop_official_admin") {
    user.banned = !user.banned;
    if (user.banned && db.currentUserId === user.id) db.currentUserId = null;
    showToast(user.banned ? "User banned in this demo." : "User unbanned.");
  }

  if (action === "admin-delete-post") {
    db.posts = db.posts.filter(p => p.id !== id);
    showToast("Post deleted.");
  }

  saveDatabase();
  if (currentUser()) renderAll();
  else logout();
}

/* CENTRAL EVENT HANDLING */

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    event.preventDefault();
    goTo(pageButton.dataset.page);
    return;
  }

  const botButton = event.target.closest("[data-bot]");
  if (botButton) {
    chooseBot(botButton.dataset.bot);
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;

  const action = actionButton.dataset.action;
  const id = actionButton.dataset.id;

  switch (action) {
    case "like": toggleLike(id); break;
    case "save": toggleSave(id); break;
    case "delete-post": deletePost(id); break;
    case "admin-delete-post": adminAction(action, id); break;
    case "verify-user":
    case "ban-user": adminAction(action, id); break;
    case "focus-comment":
      actionButton.closest(".post-card")?.querySelector('input[name="comment"]')?.focus();
      break;
  }
});

document.addEventListener("submit", event => {
  const form = event.target;

  if (form.id === "loginForm") {
    event.preventDefault();
    createAccount(el("usernameInput")?.value);
    return;
  }

  if (form.id === "postForm") {
    event.preventDefault();
    const input = el("postInput");
    publishPost(input?.value);
    if (input) input.value = "";
    return;
  }

  if (form.id === "chatForm") {
    event.preventDefault();
    const input = el("chatInput");
    if (input?.value.trim()) {
      sendBotMessage(input.value);
      input.value = "";
    }
    return;
  }

  if (form.matches('[data-form="comment"]')) {
    event.preventDefault();
    addComment(form.dataset.id, form.querySelector('[name="comment"]')?.value);
  }
});

document.addEventListener("input", event => {
  if (event.target.id === "searchInput") renderExplore();
});

/* STARTUP */

function initializeLoop() {
  try {
    loadDatabase();

    el("logoutBtn")?.addEventListener("click", logout);

    if (currentUser()) {
      enterApp();
    } else {
      el("loginScreen")?.classList.remove("hidden");
      el("app")?.classList.add("hidden");
    }

    console.log("Loop 1.3 initialized.");
  } catch (error) {
    console.error("Loop startup error:", error);
    const status = el("loginStatus");
    if (status) status.textContent = "Loop couldn't start. Check that script.js was fully replaced.";
  }
}

window.addEventListener("error", event => {
  console.error("Loop error:", event.message, event.filename, event.lineno);
  showToast("A script error occurred. Reload Loop and check the files.");
});

window.addEventListener("unhandledrejection", event => {
  console.error("Loop async error:", event.reason);
  showToast("Something went wrong. Please reload Loop.");
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeLoop, { once: true });
} else {
  initializeLoop();
}
