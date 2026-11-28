"use strict";

/* LOOP 1.2
   Static GitHub Pages demo.
   Data is stored locally in this browser only.
*/

const STORAGE_KEY = "loop_1_2_database";

const BOT_INFO = {
  byte: { id: "bot_byte", username: "byte", name: "Byte" },
  zara: { id: "bot_zara", username: "zara", name: "Zara" },
  glitch: { id: "bot_glitch", username: "glitch", name: "Glitch" }
};

let db;
let currentPage = "home";
let selectedBot = "byte";
let toastTimer = null;

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function loadDatabase() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    db = saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error("Loop storage could not be read:", error);
    db = null;
  }

  if (!db || typeof db !== "object") {
    db = {
      users: [],
      posts: [],
      notifications: [],
      chats: {},
      currentUserId: null
    };
  }

  if (!Array.isArray(db.users)) db.users = [];
  if (!Array.isArray(db.posts)) db.posts = [];
  if (!Array.isArray(db.notifications)) db.notifications = [];
  if (!db.chats || typeof db.chats !== "object") db.chats = {};

  ensureOfficialAccount();
  ensureBots();
  saveDatabase();
}

function saveDatabase() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (error) {
    console.error("Loop could not save its data:", error);
    showToast("Couldn't save. Your browser storage may be full.");
  }
}

function ensureOfficialAccount() {
  let official = db.users.find(user => user.id === "loop_official_admin");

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
}

function ensureBots() {
  Object.values(BOT_INFO).forEach(bot => {
    if (!db.users.some(user => user.id === bot.id)) {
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
}

function getCurrentUser() {
  return db.users.find(user => user.id === db.currentUserId && !user.banned) || null;
}

function isOfficial(user = getCurrentUser()) {
  return Boolean(user && user.id === "loop_official_admin");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2800);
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

function formatDate(timestamp) {
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return "Recently";
  }
}

function getUser(username) {
  return db.users.find(user => user.username.toLowerCase() === username.toLowerCase());
}

function userLabel(user) {
  if (!user) return "Unknown";
  return "@" + user.username + (user.verified ? ' <span class="verified">✓</span>' : "");
}

function enterApp() {
  const user = getCurrentUser();
  if (!user) {
    document.getElementById("loginScreen")?.classList.remove("hidden");
    document.getElementById("app")?.classList.add("hidden");
    return;
  }

  document.getElementById("loginScreen")?.classList.add("hidden");
  document.getElementById("app")?.classList.remove("hidden");

  const sidebarUser = document.getElementById("sidebarUser");
  const topUser = document.getElementById("topUser");

  if (sidebarUser) sidebarUser.innerHTML = userLabel(user);
  if (topUser) topUser.innerHTML = userLabel(user);

  document.querySelectorAll(".admin-nav").forEach(button => {
    button.classList.toggle("hidden", !isOfficial(user));
  });

  renderAll();
}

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

  if (getUser(username)) {
    showToast("That username is already taken.");
    return;
  }

  const user = {
    id: makeId(),
    username,
    isAdmin: false,
    verified: false,
    banned: false,
    createdAt: Date.now()
  };

  db.users.push(user);
  db.currentUserId = user.id;
  notify("Welcome to Loop, @" + username + "!");
  saveDatabase();
  enterApp();
}

function loginOfficial() {
  const official = db.users.find(user => user.id === "loop_official_admin");
  if (!official) return;

  db.currentUserId = official.id;
  saveDatabase();
  enterApp();
  showToast("Entered as @loop.");
}

function logout() {
  db.currentUserId = null;
  saveDatabase();
  document.getElementById("app")?.classList.add("hidden");
  document.getElementById("loginScreen")?.classList.remove("hidden");
  const input = document.getElementById("usernameInput");
  if (input) input.value = "";
}

function goTo(page) {
  const user = getCurrentUser();
  if (!user) {
    logout();
    return;
  }

  if (page === "admin" && !isOfficial(user)) {
    showToast("Only @loop can open the Admin Panel.");
    return;
  }

  const validPages = ["home", "explore", "bots", "saved", "notifications", "profile", "admin"];
  if (!validPages.includes(page)) return;

  currentPage = page;

  document.querySelectorAll(".page").forEach(section => section.classList.add("hidden"));
  document.getElementById("page-" + page)?.classList.remove("hidden");

  document.querySelectorAll(".nav-button[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const heading = document.getElementById("pageHeading");
  if (heading) {
    heading.textContent = {
      home: "Home",
      explore: "Explore",
      bots: "Loop Bots",
      saved: "Saved",
      notifications: "Notifications",
      profile: "My Profile",
      admin: "Admin Panel"
    }[page];
  }

  renderPage(page);
}

function renderAll() {
  renderFeed();
  renderExplore();
  renderSaved();
  renderNotifications();
  renderProfile();
  renderAdmin();
  renderChat();
  goTo(currentPage);
}

function renderPost(post) {
  const author = db.users.find(user => user.id === post.userId);
  const currentUser = getCurrentUser();
  const liked = currentUser && post.likes.includes(currentUser.id);
  const saved = currentUser && post.savedBy.includes(currentUser.id);
  const canDelete = currentUser && (currentUser.id === post.userId || isOfficial(currentUser));

  const comments = post.comments.map(comment => {
    const commentUser = db.users.find(user => user.id === comment.userId);
    return `<div class="comment"><strong>${escapeHTML(commentUser ? "@" + commentUser.username : "Unknown")}:</strong> ${escapeHTML(comment.text)}</div>`;
  }).join("");

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.id)}">
      <div class="post-header">
        <div class="post-author">
          <div class="avatar">${escapeHTML((author?.username || "?").charAt(0).toUpperCase())}</div>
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
  const feed = document.getElementById("feed");
  if (!feed) return;

  const posts = [...db.posts].sort((a, b) => b.createdAt - a.createdAt);
  feed.innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : '<div class="empty-state">No posts yet. Start the conversation!</div>';
}

function renderExplore() {
  const feed = document.getElementById("exploreFeed");
  if (!feed) return;

  const search = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
  const posts = [...db.posts].sort((a, b) => b.createdAt - a.createdAt).filter(post => {
    const author = db.users.find(user => user.id === post.userId);
    return post.text.toLowerCase().includes(search) ||
      (author && author.username.toLowerCase().includes(search));
  });

  feed.innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : '<div class="empty-state">Nothing found.</div>';
}

function renderSaved() {
  const feed = document.getElementById("savedFeed");
  if (!feed) return;

  const user = getCurrentUser();
  const posts = db.posts.filter(post => post.savedBy.includes(user?.id));
  feed.innerHTML = posts.length
    ? posts.sort((a, b) => b.createdAt - a.createdAt).map(renderPost).join("")
    : '<div class="empty-state">You have no saved posts yet.</div>';
}

function publishPost(text) {
  const user = getCurrentUser();
  if (!user || user.banned) return;

  text = String(text || "").trim();
  if (!text) {
    showToast("Write something before posting.");
    return;
  }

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
  notify("Your post was published.");

  if (isOfficial(user)) {
    reactToOfficialPost(post);
  }

  saveDatabase();
  renderAll();
  showToast("Your post is live!");
}

function findPost(id) {
  return db.posts.find(post => post.id === id);
}

function toggleLike(id) {
  const user = getCurrentUser();
  const post = findPost(id);
  if (!user || !post) return;

  const index = post.likes.indexOf(user.id);
  if (index >= 0) {
    post.likes.splice(index, 1);
  } else {
    post.likes.push(user.id);
    if (post.userId !== user.id) {
      notify("@" + user.username + " liked your post.");
    }
  }

  saveDatabase();
  renderAll();
}

function toggleSave(id) {
  const user = getCurrentUser();
  const post = findPost(id);
  if (!user || !post) return;

  const index = post.savedBy.indexOf(user.id);
  if (index >= 0) {
    post.savedBy.splice(index, 1);
    showToast("Removed from Saved.");
  } else {
    post.savedBy.push(user.id);
    showToast("Post saved.");
  }

  saveDatabase();
  renderAll();
}

function addComment(id, text) {
  const user = getCurrentUser();
  const post = findPost(id);
  text = String(text || "").trim();

  if (!user || !post || !text) return;

  post.comments.push({
    id: makeId(),
    userId: user.id,
    text: text.slice(0, 300),
    createdAt: Date.now()
  });

  if (post.userId !== user.id) {
    notify("@" + user.username + " commented on your post.");
  }

  if (isOfficial(user)) {
    addBotPostReaction(post);
  }

  saveDatabase();
  renderAll();
}

function deletePost(id) {
  const user = getCurrentUser();
  const post = findPost(id);
  if (!user || !post) return;

  if (post.userId !== user.id && !isOfficial(user)) {
    showToast("You can't delete that post.");
    return;
  }

  db.posts = db.posts.filter(item => item.id !== id);
  saveDatabase();
  renderAll();
  showToast("Post deleted.");
}

function reactToOfficialPost(post) {
  const reactions = [
    "Wait, @loop just posted!",
    "Is that a new post from @loop?",
    "Oh, @loop is here!",
    "That was unexpected. @loop posted!",
    "@loop just shared something!"
  ];

  const count = 1 + Math.floor(Math.random() * 3);

  Object.values(BOT_INFO).slice(0, count).forEach((bot, index) => {
    post.comments.push({
      id: makeId(),
      userId: bot.id,
      text: reactions[(index + Math.floor(Math.random() * reactions.length)) % reactions.length],
      createdAt: Date.now() + index
    });
  });
}

function addBotPostReaction(post) {
  const bot = Object.values(BOT_INFO)[Math.floor(Math.random() * 3)];
  const reactions = [
    "@loop replied? Didn't expect that!",
    "Wait, @loop is talking here!",
    "That's @loop!",
    "@loop just joined the conversation!"
  ];

  post.comments.push({
    id: makeId(),
    userId: bot.id,
    text: reactions[Math.floor(Math.random() * reactions.length)],
    createdAt: Date.now()
  });
}

function renderNotifications() {
  const list = document.getElementById("notificationsList");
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
  const container = document.getElementById("profileContent");
  const user = getCurrentUser();
  if (!container || !user) return;

  const posts = db.posts.filter(post => post.userId === user.id);

  container.innerHTML = `
    <div class="profile-card">
      <div class="profile-top">
        <div class="avatar">${escapeHTML(user.username.charAt(0).toUpperCase())}</div>
        <div>
          <h1>${userLabel(user)}</h1>
          <p class="muted">@${escapeHTML(user.username)}</p>
          <p class="muted tiny">${user.isAdmin ? "Loop administrator demo account" : "Loop member"}</p>
        </div>
      </div>
      <p>${posts.length} posts</p>
    </div>
    <h2>Your Posts</h2>
    <div class="feed">
      ${posts.length ? posts.sort((a, b) => b.createdAt - a.createdAt).map(renderPost).join("") : '<div class="empty-state">You haven't posted anything yet.</div>'}
    </div>
  `;
}

function renderAdmin() {
  const stats = document.getElementById("adminStats");
  const users = document.getElementById("adminUsers");
  const posts = document.getElementById("adminPosts");

  if (!stats || !users || !posts || !isOfficial()) return;

  stats.innerHTML = `
    <div class="stat-card"><strong>${db.users.filter(user => !user.isBot).length}</strong><span class="muted">Accounts</span></div>
    <div class="stat-card"><strong>${db.posts.length}</strong><span class="muted">Posts</span></div>
    <div class="stat-card"><strong>${db.users.filter(user => user.isBot).length}</strong><span class="muted">Bots</span></div>
  `;

  users.innerHTML = db.users.filter(user => !user.isBot).map(user => `
    <div class="admin-card admin-row">
      <div>
        <strong>${userLabel(user)}</strong>
        <div class="muted tiny">${user.isAdmin ? "Admin" : "Member"} ${user.banned ? "• Banned" : ""}</div>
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
    const author = db.users.find(user => user.id === post.userId);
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
  if (!isOfficial()) {
    showToast("Admin access required.");
    return;
  }

  const user = db.users.find(item => item.id === id);

  if (action === "verify-user" && user && user.id !== "loop_official_admin") {
    user.verified = !user.verified;
    showToast(user.verified ? "User verified." : "Verification removed.");
  }

  if (action === "ban-user" && user && user.id !== "loop_official_admin") {
    user.banned = !user.banned;

    if (db.currentUserId === user.id && user.banned) {
      db.currentUserId = null;
    }

    showToast(user.banned ? "User banned in this browser demo." : "User unbanned.");
  }

  if (action === "admin-delete-post") {
    db.posts = db.posts.filter(post => post.id !== id);
    showToast("Post deleted.");
  }

  saveDatabase();
  if (getCurrentUser()) renderAll();
  else logout();
}

/* BOT CHAT */

function getChat(botKey) {
  if (!Array.isArray(db.chats[botKey])) db.chats[botKey] = [];
  return db.chats[botKey];
}

function renderChat() {
  const messages = document.getElementById("chatMessages");
  const header = document.getElementById("chatHeader");
  if (!messages || !header) return;

  const bot = BOT_INFO[selectedBot] || BOT_INFO.byte;
  header.textContent = "Chat with " + bot.name;

  const chat = getChat(selectedBot);

  if (!chat.length) {
    messages.innerHTML = '<div class="empty-state">Start a conversation with ' + escapeHTML(bot.name) + '.</div>';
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

function chooseBot(botKey) {
  if (!BOT_INFO[botKey]) return;

  selectedBot = botKey;
  document.querySelectorAll(".bot-choice").forEach(button => {
    button.classList.toggle("selected", button.dataset.bot === botKey);
  });

  renderChat();
}

function botResponse(text) {
  const user = getCurrentUser();
  const message = text.toLowerCase();
  const official = isOfficial(user);

  if (official) {
    const surprised = [
      "Wait, @loop is talking to me!",
      "Oh! It's @loop!",
      "I didn't expect a message from @loop!",
      "@loop just messaged me. That's unexpected!",
      "Hold on, @loop is here!"
    ];
    return surprised[Math.floor(Math.random() * surprised.length)];
  }

  if (message.includes("hello") || message.includes("hi") || message.includes("hey")) {
    return "Hello! What's up?";
  }

  if (message.includes("how are you")) {
    return "I'm doing fine. How can I help?";
  }

  if (message.includes("loop")) {
    return "You're chatting inside Loop.";
  }

  if (message.includes("?")) {
    return "That's a good question. I'm a demo bot, so my replies are limited.";
  }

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
  const user = getCurrentUser();
  text = String(text || "").trim();

  if (!user || !text) return;

  const chat = getChat(selectedBot);
  chat.push({ id: makeId(), from: "me", text: text.slice(0, 500), createdAt: Date.now() });

  const reply = botResponse(text);
  chat.push({ id: makeId(), from: "bot", text: reply, createdAt: Date.now() + 1 });

  saveDatabase();
  renderChat();
}

/* EVENT HANDLING
   One delegated click handler keeps buttons working even when
   posts and other page content are re-rendered.
*/

document.addEventListener("click", event => {
  const pageLink = event.target.closest("[data-page]");
  if (pageLink) {
    event.preventDefault();
    goTo(pageLink.dataset.page);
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
    case "like":
      toggleLike(id);
      break;

    case "save":
      toggleSave(id);
      break;

    case "delete-post":
    case "admin-delete-post":
      deletePost(id);
      break;

    case "focus-comment": {
      const card = actionButton.closest(".post-card");
      const input = card?.querySelector('input[name="comment"]');
      input?.focus();
      break;
    }

    case "verify-user":
    case "ban-user":
      adminAction(action, id);
      break;
  }
});

document.addEventListener("submit", event => {
  const form = event.target;

  if (form.id === "loginForm") {
    event.preventDefault();
    createAccount(document.getElementById("usernameInput")?.value);
    return;
  }

  if (form.id === "postForm") {
    event.preventDefault();
    const input = document.getElementById("postInput");
    publishPost(input?.value);
    if (input) input.value = "";
    return;
  }

  if (form.id === "chatForm") {
    event.preventDefault();
    const input = document.getElementById("chatInput");
    const value = input?.value || "";
    if (value.trim()) {
      sendBotMessage(value);
      input.value = "";
    }
    return;
  }

  if (form.matches('[data-form="comment"]')) {
    event.preventDefault();
    const input = form.querySelector('input[name="comment"]');
    addComment(form.dataset.id, input?.value);
    return;
  }
});

document.addEventListener("input", event => {
  if (event.target.id === "searchInput") {
    renderExplore();
  }
});

function initializeLoop() {
  loadDatabase();

  const adminButton = document.getElementById("adminLoginBtn");
  if (adminButton) adminButton.addEventListener("click", loginOfficial);

  const logoutButton = document.getElementById("logoutBtn");
  if (logoutButton) logoutButton.addEventListener("click", logout);

  if (getCurrentUser()) {
    enterApp();
  } else {
    document.getElementById("loginScreen")?.classList.remove("hidden");
    document.getElementById("app")?.classList.add("hidden");
  }

  console.log("Loop initialized successfully.");
}

window.addEventListener("error", event => {
  console.error("Loop error:", event.message, event.filename, event.lineno);
  showToast("A script error occurred. Check that all three files were replaced.");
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
