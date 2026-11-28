"use strict";

const STORAGE_KEY = "loop_1_1_data";
const BOT_IDS = ["byte", "zara", "glitch"];

const BOT_INFO = {
  byte: { name: "Byte", initial: "B" },
  zara: { name: "Zara", initial: "Z" },
  glitch: { name: "Glitch", initial: "G" }
};

const TITLES = {
  home: ["Home", "See what's happening on Loop."],
  explore: ["Explore", "Find posts and accounts."],
  bots: ["Loop Bots", "Chat with automated accounts."],
  saved: ["Saved", "Your bookmarked posts."],
  notifications: ["Notifications", "Your recent activity."],
  profile: ["My Profile", "Your Loop profile."],
  admin: ["Admin Panel", "Manage this local Loop demo."]
};

let db = loadDatabase();
let currentPage = "home";
let selectedBot = null;
let viewingProfile = null;

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function loadDatabase() {
  let saved = null;

  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    console.warn("Loop data could not be read.", error);
  }

  if (!saved || typeof saved !== "object") {
    saved = {
      users: [],
      posts: [],
      notifications: [],
      savedPosts: [],
      chats: {},
      currentUserId: null
    };
  }

  saved.users ||= [];
  saved.posts ||= [];
  saved.notifications ||= [];
  saved.savedPosts ||= [];
  saved.chats ||= {};
  saved.currentUserId ??= null;

  ensureOfficialAccount(saved);
  ensureBots(saved);

  return saved;
}

function ensureOfficialAccount(data) {
  let admin = data.users.find(user => user.username === "loop");

  if (!admin) {
    admin = {
      id: "loop_official_admin",
      username: "loop",
      displayName: "Loop Official",
      verified: true,
      isBot: false,
      isAdmin: true,
      banned: false,
      bio: "The official Loop account.",
      createdAt: Date.now()
    };
    data.users.push(admin);
  } else {
    admin.isAdmin = true;
    admin.verified = true;
    admin.isBot = false;
    admin.banned = false;
  }
}

function ensureBots(data) {
  for (const id of BOT_IDS) {
    let bot = data.users.find(user => user.username === id);

    if (!bot) {
      bot = {
        id: "bot_" + id,
        username: id,
        displayName: BOT_INFO[id].name,
        verified: false,
        isBot: true,
        isAdmin: false,
        banned: false,
        bio: "Automated Loop bot account.",
        createdAt: Date.now()
      };
      data.users.push(bot);
    } else {
      bot.isBot = true;
    }
  }
}

function saveDatabase() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function currentUser() {
  return db.users.find(user => user.id === db.currentUserId) || null;
}

function isAdmin() {
  return currentUser()?.username === "loop";
}

function isOfficialUser(user = currentUser()) {
  return user?.username?.toLowerCase() === "loop";
}

function getUser(id) {
  return db.users.find(user => user.id === id);
}

function safeText(value) {
  return String(value ?? "");
}

function escapeHTML(value) {
  return safeText(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function usernameHTML(user) {
  if (!user) return "@unknown";

  return "@" + escapeHTML(user.username) +
    (user.verified ? ' <span class="verified" title="Verified">✓</span>' : "") +
    (user.isBot ? ' <span class="bot-label">BOT</span>' : "");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

function notify(userId, message) {
  db.notifications.unshift({
    id: makeId(),
    userId,
    message,
    createdAt: Date.now()
  });

  if (db.notifications.length > 100) {
    db.notifications.length = 100;
  }
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function renderAccount() {
  const user = currentUser();

  document.getElementById("sidebarAccount").innerHTML = user
    ? `<strong>${escapeHTML(user.displayName || user.username)}</strong><br>${usernameHTML(user)}`
    : "Not signed in";

  document.getElementById("composerAvatar").textContent =
    user ? (user.displayName || user.username).charAt(0).toUpperCase() : "?";

  document.getElementById("topProfileBtn").textContent =
    user ? user.username.charAt(0).toUpperCase() : "?";

  document.getElementById("adminNav").classList.toggle("hidden", !isAdmin());
}

function showLogin() {
  document.getElementById("loginScreen").classList.remove("hidden");
  document.querySelector(".sidebar").classList.add("hidden");
  document.querySelector(".topbar").classList.add("hidden");
  document.querySelectorAll(".page").forEach(page => page.classList.add("hidden"));
}

function hideLogin() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.querySelector(".sidebar").classList.remove("hidden");
  document.querySelector(".topbar").classList.remove("hidden");
}

function createAccount(username) {
  username = username.trim().replace(/^@/, "").toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    showToast("Use 3–20 letters, numbers, or underscores.");
    return;
  }

  if (["loop", "byte", "zara", "glitch"].includes(username)) {
    showToast("That username is reserved.");
    return;
  }

  let user = db.users.find(item => item.username === username);

  if (!user) {
    user = {
      id: makeId(),
      username,
      displayName: username,
      verified: false,
      isBot: false,
      isAdmin: false,
      banned: false,
      bio: "",
      createdAt: Date.now()
    };
    db.users.push(user);
  }

  if (user.banned) {
    showToast("This local account is banned.");
    return;
  }

  db.currentUserId = user.id;
  saveDatabase();
  hideLogin();
  renderAll();
  showToast("Welcome to Loop, @" + username + "!");
}

function loginOfficial() {
  const admin = db.users.find(user => user.username === "loop");
  db.currentUserId = admin.id;
  saveDatabase();
  hideLogin();
  renderAll();
  showToast("Signed in as the official @loop account.");
}

function logout() {
  db.currentUserId = null;
  saveDatabase();
  showLogin();
}

function goTo(page) {
  if (!TITLES[page]) return;

  if (page === "admin" && !isAdmin()) {
    showToast("Only @loop can access the admin panel.");
    return;
  }

  currentPage = page;
  viewingProfile = null;

  document.querySelectorAll(".page").forEach(section => {
    section.classList.add("hidden");
  });

  const target = document.getElementById(page + "Page");
  if (target) target.classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  document.getElementById("pageTitle").textContent = TITLES[page][0];
  document.getElementById("pageSubtitle").textContent = TITLES[page][1];

  renderPage(page);
}

function renderAll() {
  renderAccount();
  renderFeed();
  renderExplore();
  renderSaved();
  renderNotifications();
  renderProfile();
  renderAdmin();
  goTo(currentPage);
}

function createPost() {
  const input = document.getElementById("postInput");
  const text = input.value.trim();

  if (!text) {
    showToast("Write something first.");
    return;
  }

  if (text.length > 500) {
    showToast("Posts must be 500 characters or less.");
    return;
  }

  const user = currentUser();

  const post = {
    id: makeId(),
    userId: user.id,
    text,
    createdAt: Date.now(),
    likes: [],
    comments: []
  };

  db.posts.unshift(post);
  input.value = "";

  if (isOfficialUser(user)) {
    reactToOfficialPost(post);
  }

  saveDatabase();
  renderAll();
  showToast("Your post is live in this browser!");
}

function reactToOfficialPost(post) {
  const reactions = [
    "WAIT... @loop JUST POSTED!",
    "Hold on, the official @loop account posted something!",
    "NO WAY, an update from @loop!",
    "Wait, is everyone seeing this @loop post?!"
  ];

  for (const botId of BOT_IDS) {
    post.comments.push({
      id: makeId(),
      userId: "bot_" + botId,
      text: reactions[Math.floor(Math.random() * reactions.length)],
      createdAt: Date.now() + Math.floor(Math.random() * 1000),
      botReaction: true
    });
  }
}

function renderPost(post) {
  const user = getUser(post.userId);
  if (!user) return "";

  const liked = post.likes.includes(db.currentUserId);
  const saved = db.savedPosts.includes(post.id);
  const comments = post.comments || [];

  return `
    <article class="card post">
      <div class="post-header">
        <div class="avatar">${escapeHTML((user.displayName || user.username).charAt(0).toUpperCase())}</div>
        <div class="post-user">
          <strong>${escapeHTML(user.displayName || user.username)} ${user.verified ? '<span class="verified">✓</span>' : ''}</strong>
          <small>${usernameHTML(user)} · ${formatTime(post.createdAt)}</small>
        </div>
        <span class="post-time">${user.isBot ? "BOT" : ""}</span>
      </div>
      <div class="post-text">${escapeHTML(post.text)}</div>
      <div class="post-actions">
        <button class="action-btn ${liked ? "selected" : ""}" data-action="like" data-id="${post.id}">♥ ${post.likes.length}</button>
        <button class="action-btn" data-action="comment" data-id="${post.id}">Comment (${comments.length})</button>
        <button class="action-btn ${saved ? "selected" : ""}" data-action="save" data-id="${post.id}">${saved ? "Saved" : "Save"}</button>
        ${isAdmin() ? `<button class="action-btn" data-action="delete" data-id="${post.id}">Delete</button>` : ""}
      </div>
      ${comments.length ? `
        <div class="comments">
          ${comments.slice(-4).map(comment => {
            const commenter = getUser(comment.userId);
            return `<div class="comment-line"><strong>${commenter ? usernameHTML(commenter) : "@unknown"}</strong> ${escapeHTML(comment.text)}</div>`;
          }).join("")}
        </div>` : ""}
    </article>
  `;
}

function renderFeed() {
  const html = db.posts.map(renderPost).join("");
  document.getElementById("feed").innerHTML =
    html || '<div class="card empty-state">Nothing here yet. Make the first post!</div>';
}

function renderExplore() {
  const query = (document.getElementById("searchInput")?.value || "").toLowerCase();
  const posts = db.posts.filter(post => {
    const user = getUser(post.userId);
    return post.text.toLowerCase().includes(query) ||
      user?.username.toLowerCase().includes(query);
  });

  document.getElementById("exploreFeed").innerHTML =
    posts.map(renderPost).join("") ||
    '<div class="card empty-state">No matching posts found.</div>';
}

function renderSaved() {
  const posts = db.savedPosts
    .map(id => db.posts.find(post => post.id === id))
    .filter(Boolean);

  document.getElementById("savedFeed").innerHTML =
    posts.map(renderPost).join("") ||
    '<div class="card empty-state">You have not saved any posts yet.</div>';
}

function toggleLike(postId) {
  const post = db.posts.find(item => item.id === postId);
  if (!post) return;

  const index = post.likes.indexOf(db.currentUserId);

  if (index >= 0) {
    post.likes.splice(index, 1);
  } else {
    post.likes.push(db.currentUserId);
    notify(post.userId, "@" + currentUser().username + " liked your post.");
  }

  saveDatabase();
  renderAll();
}

function toggleSaved(postId) {
  const index = db.savedPosts.indexOf(postId);

  if (index >= 0) {
    db.savedPosts.splice(index, 1);
  } else {
    db.savedPosts.push(postId);
  }

  saveDatabase();
  renderAll();
}

function addComment(postId) {
  const post = db.posts.find(item => item.id === postId);
  if (!post) return;

  const text = prompt("Write your comment:");
  if (!text || !text.trim()) return;

  post.comments.push({
    id: makeId(),
    userId: db.currentUserId,
    text: text.trim().slice(0, 300),
    createdAt: Date.now()
  });

  notify(post.userId, "@" + currentUser().username + " commented on your post.");

  if (isOfficialUser()) {
    addBotPostReaction(post);
  }

  saveDatabase();
  renderAll();
}

function addBotPostReaction(post) {
  const reactions = [
    "WAIT, @loop commented here?!",
    "The official account is in the comments!",
    "NO WAY, @loop noticed this post!"
  ];

  for (const botId of BOT_IDS) {
    if (post.comments.some(comment =>
      comment.userId === "bot_" + botId && comment.officialReaction
    )) continue;

    post.comments.push({
      id: makeId(),
      userId: "bot_" + botId,
      text: reactions[Math.floor(Math.random() * reactions.length)],
      createdAt: Date.now(),
      officialReaction: true
    });
  }
}

function deletePost(postId) {
  if (!isAdmin()) return;

  db.posts = db.posts.filter(post => post.id !== postId);
  db.savedPosts = db.savedPosts.filter(id => id !== postId);
  saveDatabase();
  renderAll();
  showToast("Post deleted.");
}

function renderNotifications() {
  const items = db.notifications.filter(item => item.userId === db.currentUserId);

  document.getElementById("notificationsList").innerHTML =
    items.map(item => `
      <div class="notification-row">
        <span>♧</span>
        <span>${escapeHTML(item.message)}</span>
        <small class="muted">${formatTime(item.createdAt)}</small>
      </div>
    `).join("") || '<p class="empty-state">No notifications yet.</p>';
}

function renderProfile() {
  const user = viewingProfile
    ? getUser(viewingProfile)
    : currentUser();

  if (!user) return;

  const posts = db.posts.filter(post => post.userId === user.id);

  document.getElementById("profileContent").innerHTML = `
    <div class="card">
      <div class="profile-cover"></div>
      <div class="profile-info">
        <div class="avatar">${escapeHTML((user.displayName || user.username).charAt(0).toUpperCase())}</div>
        <h2>${escapeHTML(user.displayName || user.username)} ${user.verified ? '<span class="verified">✓</span>' : ""}</h2>
        <p class="muted">${usernameHTML(user)}</p>
        <p>${escapeHTML(user.bio || "No bio yet.")}</p>
        <p class="muted">${posts.length} posts</p>
        ${user.id === db.currentUserId ? `<button class="secondary-btn" id="editBioBtn">Edit bio</button>` : ""}
      </div>
    </div>
    ${posts.map(renderPost).join("") || '<div class="card empty-state">No posts yet.</div>'}
  `;

  document.getElementById("editBioBtn")?.addEventListener("click", () => {
    const bio = prompt("Write a short bio:", user.bio || "");
    if (bio !== null) {
      user.bio = bio.slice(0, 160);
      saveDatabase();
      renderProfile();
    }
  });
}

function renderAdmin() {
  if (!isAdmin()) return;

  document.getElementById("adminStats").innerHTML = `
    <div class="stat"><strong>${db.users.filter(user => !user.isBot).length}</strong><small>Accounts</small></div>
    <div class="stat"><strong>${db.posts.length}</strong><small>Posts</small></div>
    <div class="stat"><strong>${db.users.filter(user => user.isBot).length}</strong><small>Bots</small></div>
  `;

  document.getElementById("adminUsers").innerHTML = db.users
    .filter(user => !user.isBot)
    .map(user => `
      <div class="admin-row">
        <div class="grow">
          <strong>@${escapeHTML(user.username)}</strong>
          ${user.verified ? '<span class="verified">✓</span>' : ""}
          ${user.banned ? '<small class="muted">BANNED</small>' : ""}
        </div>
        ${user.username !== "loop" ? `
          <button class="action-btn" data-admin-action="verify" data-id="${user.id}">
            ${user.verified ? "Unverify" : "Verify"}
          </button>
          <button class="danger-btn" data-admin-action="ban" data-id="${user.id}">
            ${user.banned ? "Unban" : "Ban"}
          </button>` : '<span class="bot-label">OWNER</span>'}
      </div>
    `).join("");

  document.getElementById("adminPosts").innerHTML = db.posts.slice(0, 20)
    .map(post => {
      const user = getUser(post.userId);
      return `
        <div class="admin-row">
          <span class="grow">${escapeHTML(user ? "@" + user.username : "@unknown")}: ${escapeHTML(post.text.slice(0, 75))}</span>
          <button class="danger-btn" data-admin-action="delete-post" data-id="${post.id}">Delete</button>
        </div>`;
    }).join("") || '<p class="muted">No posts yet.</p>';
}

function adminAction(action, id) {
  if (!isAdmin()) return;

  const user = getUser(id);

  if (action === "verify" && user) {
    user.verified = !user.verified;
    showToast(user.verified ? "Account verified." : "Verification removed.");
  }

  if (action === "ban" && user && user.username !== "loop") {
    user.banned = !user.banned;
    showToast(user.banned ? "Account banned locally." : "Account unbanned.");
  }

  if (action === "delete-post") {
    deletePost(id);
    return;
  }

  saveDatabase();
  renderAll();
}

function getChat(botId) {
  db.chats[botId] ||= [];
  return db.chats[botId];
}

function renderChat() {
  const box = document.getElementById("chatMessages");

  if (!selectedBot) {
    box.innerHTML = '<p class="empty-state">Choose a bot to start chatting.</p>';
    return;
  }

  const chat = getChat(selectedBot);

  box.innerHTML = chat.map(message => `
    <div class="chat-message ${message.sender === "user" ? "mine" : ""} ${message.shocked ? "shocked" : ""}">
      <small>${message.sender === "user" ? escapeHTML(message.username || "You") : BOT_INFO[selectedBot].name + " · BOT"}</small>
      ${escapeHTML(message.text)}
    </div>
  `).join("") || '<p class="empty-state">Say hello to start a conversation.</p>';

  box.scrollTop = box.scrollHeight;
}

function chooseBot(botId) {
  if (!BOT_INFO[botId]) return;

  selectedBot = botId;
  document.getElementById("chatBotName").textContent = BOT_INFO[botId].name;
  document.getElementById("chatBotStatus").textContent = "BOT ACCOUNT · AVAILABLE";
  document.getElementById("chatInput").disabled = false;
  document.getElementById("chatSend").disabled = false;

  document.querySelectorAll(".bot-choice").forEach(button => {
    button.classList.toggle("active", button.dataset.bot === botId);
  });

  renderChat();
  document.getElementById("chatInput").focus();
}

function addChatMessage(botId, message) {
  getChat(botId).push(message);
  saveDatabase();
  if (selectedBot === botId) renderChat();
}

function botResponse(botId, userText) {
  const official = isOfficialUser();

  if (official) {
    const shockedReplies = [
      "WAIT... @loop JUST MESSAGED ME?!",
      "NO WAY. THE OFFICIAL @loop ACCOUNT IS HERE!",
      "WAIT, IS THIS REALLY @loop TALKING TO ME?!",
      "THE OFFICIAL ACCOUNT JUST INTERACTED WITH ME?!",
      "HOLD ON... @loop?! THIS IS UNEXPECTED!"
    ];

    return {
      text: shockedReplies[Math.floor(Math.random() * shockedReplies.length)],
      shocked: true
    };
  }

  const text = userText.toLowerCase();

  if (/\b(hi|hello|hey)\b/.test(text)) {
    return { text: "Hey! How's it going?", shocked: false };
  }

  if (text.includes("how are you")) {
    return { text: "I'm doing well, thanks for asking. How are you?", shocked: false };
  }

  if (text.includes("your name")) {
    return { text: "I'm " + BOT_INFO[botId].name + ", one of the Loop Bots.", shocked: false };
  }

  if (text.includes("loop")) {
    return { text: "Loop has a lot going on. What would you like to talk about?", shocked: false };
  }

  if (text.includes("game") || text.includes("gaming")) {
    return { text: "Nice! What game have you been playing lately?", shocked: false };
  }

  if (text.includes("thank")) {
    return { text: "You're welcome!", shocked: false };
  }

  if (text.includes("?")) {
    return { text: "That's a good question. Can you tell me a little more?", shocked: false };
  }

  const replies = [
    "I see. Tell me more.",
    "That sounds interesting.",
    "Got it. What happened next?",
    "Thanks for telling me!",
    "What do you think about it?",
    "I understand. Anything else?"
  ];

  return {
    text: replies[Math.floor(Math.random() * replies.length)],
    shocked: false
  };
}

function sendBotMessage(event) {
  event.preventDefault();

  if (!selectedBot) {
    showToast("Choose a bot first.");
    return;
  }

  const input = document.getElementById("chatInput");
  const text = input.value.trim();

  if (!text) return;

  const user = currentUser();

  addChatMessage(selectedBot, {
    sender: "user",
    username: "@" + user.username,
    text,
    createdAt: Date.now()
  });

  input.value = "";

  const response = botResponse(selectedBot, text);

  setTimeout(() => {
    addChatMessage(selectedBot, {
      sender: "bot",
      text: response.text,
      shocked: response.shocked,
      createdAt: Date.now()
    });
  }, 650);
}

function handlePostAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "like") toggleLike(id);
  if (action === "save") toggleSaved(id);
  if (action === "comment") addComment(id);
  if (action === "delete" && isAdmin()) deletePost(id);
}

function handleAdminAction(event) {
  const button = event.target.closest("[data-admin-action]");
  if (!button) return;

  adminAction(button.dataset.adminAction, button.dataset.id);
}

function renderPage(page) {
  if (page === "home") renderFeed();
  if (page === "explore") renderExplore();
  if (page === "saved") renderSaved();
  if (page === "notifications") renderNotifications();
  if (page === "profile") renderProfile();
  if (page === "admin") renderAdmin();
  if (page === "bots") renderChat();
}

function init() {
  saveDatabase();

  document.getElementById("createAccountBtn").addEventListener("click", () => {
    createAccount(document.getElementById("usernameInput").value);
  });

  document.getElementById("usernameInput").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      createAccount(document.getElementById("usernameInput").value);
    }
  });

  document.getElementById("adminLoginBtn").addEventListener("click", loginOfficial);
  document.getElementById("logoutBtn").addEventListener("click", logout);
  document.getElementById("publishBtn").addEventListener("click", createPost);

  document.getElementById("topProfileBtn").addEventListener("click", () => {
    viewingProfile = null;
    goTo("profile");
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      viewingProfile = null;
      goTo(button.dataset.page);
    });
  });

  document.getElementById("searchInput").addEventListener("input", renderExplore);

  document.getElementById("feed").addEventListener("click", handlePostAction);
  document.getElementById("exploreFeed").addEventListener("click", handlePostAction);
  document.getElementById("savedFeed").addEventListener("click", handlePostAction);
  document.getElementById("profileContent").addEventListener("click", handlePostAction);

  document.getElementById("adminUsers").addEventListener("click", handleAdminAction);
  document.getElementById("adminPosts").addEventListener("click", handleAdminAction);

  document.querySelectorAll("[data-bot]").forEach(button => {
    button.addEventListener("click", () => chooseBot(button.dataset.bot));
  });

  document.getElementById("chatForm").addEventListener("submit", sendBotMessage);

  if (currentUser() && currentUser().banned) {
    db.currentUserId = null;
    saveDatabase();
  }

  if (!currentUser()) {
    showLogin();
  } else {
    hideLogin();
    renderAll();
  }
}

init();
