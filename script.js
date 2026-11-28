
"use strict";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const STORAGE_KEY = "loop_1_0_fixed";
const ADMIN_NAME = "loop";

let db;
let currentUserId = null;
let activePage = "home";
let activeCommentPost = null;
let selectedImage = "";
let toastTimer = null;

function id(prefix) {
  return prefix + "_" + Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("show"), 2500);
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch (error) {
    console.error("Loop storage error:", error);
    toast("Storage is full. Try removing some photos.");
    return false;
  }
}

function defaultDatabase() {
  const admin = {
    id: "loop_official_admin",
    username: "loop",
    displayName: "Loop",
    bio: "The official Loop account.",
    verified: true,
    banned: false,
    following: [],
    createdAt: Date.now()
  };

  const welcome = {
    id: "loop_welcome",
    username: "welcome",
    displayName: "Welcome to Loop",
    bio: "Your world. Your loop.",
    verified: true,
    banned: false,
    following: [],
    createdAt: Date.now()
  };

  return {
    users: [admin, welcome],
    posts: [{
      id: "welcome_post",
      userId: welcome.id,
      text: "Welcome to Loop! This is your new social space.",
      image: "",
      likes: [],
      comments: [],
      reports: [],
      createdAt: Date.now()
    }],
    saved: [],
    notifications: []
  };
}

function load() {
  let stored = null;

  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    console.warn("Could not read saved Loop data:", error);
  }

  if (
    !stored ||
    !Array.isArray(stored.users) ||
    !Array.isArray(stored.posts)
  ) {
    db = defaultDatabase();
  } else {
    db = stored;
  }

  db.saved = Array.isArray(db.saved) ? db.saved : [];
  db.notifications = Array.isArray(db.notifications)
    ? db.notifications : [];

  db.users = db.users.filter(user =>
    user && typeof user.username === "string" && user.id
  );

  db.posts = db.posts.filter(post =>
    post && post.id && post.userId
  );

  db.users.forEach(user => {
    user.following = Array.isArray(user.following) ? user.following : [];
    user.bio = user.bio || "";
    user.verified = Boolean(user.verified);
    user.banned = Boolean(user.banned);
  });

  db.posts.forEach(post => {
    post.likes = Array.isArray(post.likes) ? post.likes : [];
    post.comments = Array.isArray(post.comments) ? post.comments : [];
    post.reports = Array.isArray(post.reports) ? post.reports : [];
    post.text = post.text || "";
    post.image = post.image || "";
  });

  let admin = db.users.find(user =>
    user.username.toLowerCase() === ADMIN_NAME
  );

  if (!admin) {
    admin = defaultDatabase().users[0];
    db.users.push(admin);
  }

  admin.username = ADMIN_NAME;
  admin.verified = true;
  admin.banned = false;

  save();
}

function currentUser() {
  return db.users.find(user => user.id === currentUserId) || null;
}

function isAdmin() {
  return currentUser()?.username?.toLowerCase() === ADMIN_NAME;
}

function getUser(userId) {
  return db.users.find(user => user.id === userId) || null;
}

function requireAccount() {
  const user = currentUser();

  if (!user) {
    openModal("authModal");
    toast("Please sign in first.");
    return false;
  }

  if (user.banned) {
    toast("This account is banned.");
    return false;
  }

  return true;
}

function openModal(name) {
  $("#" + name).classList.add("open");
}

function closeModal(name) {
  $("#" + name).classList.remove("open");
}

$$("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.dataset.close);
  });
});

function updateAccountButtons() {
  const user = currentUser();
  const label = user ? "@" + user.username : "Sign in";

  $("#accountButton").textContent = label;
  $("#topAccountButton").textContent = label;
  $("#adminNav").hidden = !isAdmin();
}

function goTo(page) {
  const target = $("#page-" + page);

  if (!target) return;

  if (page === "admin" && !isAdmin()) {
    toast("Admin access required.");
    return;
  }

  if (page === "profile" && !currentUser()) {
    openModal("authModal");
    return;
  }

  activePage = page;

  $$(".page").forEach(section => {
    section.hidden = section.id !== "page-" + page;
  });

  renderPage(page);
  window.scrollTo(0, 0);
}

$$("[data-page]").forEach(button => {
  button.addEventListener("click", event => {
    event.preventDefault();
    goTo(button.dataset.page);
  });
});

function renderPage(page) {
  if (page === "home") renderFeed($("#homeFeed"), db.posts);
  if (page === "explore") renderFeed($("#exploreFeed"), db.posts);

  if (page === "following") {
    const following = currentUser()?.following || [];
    renderFeed(
      $("#followingFeed"),
      db.posts.filter(post => following.includes(post.userId))
    );
  }

  if (page === "saved") {
    renderFeed(
      $("#savedFeed"),
      db.posts.filter(post =>
        db.saved.some(item =>
          item.userId === currentUserId && item.postId === post.id
        )
      )
    );
  }

  if (page === "notifications") renderNotifications();
  if (page === "profile") renderProfile();
  if (page === "admin") renderAdmin();
}

function visiblePosts(posts) {
  return [...posts]
    .filter(post => {
      const author = getUser(post.userId);
      return author && !author.banned;
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

function renderFeed(container, posts) {
  if (!container) return;

  const list = visiblePosts(posts);

  if (!list.length) {
    container.innerHTML = '<p class="muted">Nothing here yet.</p>';
    return;
  }

  container.innerHTML = list.map(post => {
    const author = getUser(post.userId);
    const liked = post.likes.includes(currentUserId);
    const saved = db.saved.some(item =>
      item.userId === currentUserId && item.postId === post.id
    );

    const canDelete = isAdmin() || post.userId === currentUserId;

    return `
      <article class="post">
        <div class="post-header">
          <div class="avatar">${escapeHTML((author.displayName || "?")[0])}</div>
          <div>
            <div class="post-author">
              ${escapeHTML(author.displayName)}
              ${author.verified ? '<span class="verified-badge">✓</span>' : ""}
            </div>
            <div class="post-time">
              @${escapeHTML(author.username)} ·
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
          ${currentUserId && post.userId !== currentUserId
            ? `<button data-action="report" data-id="${post.id}">Report</button>`
            : ""}
          ${canDelete
            ? `<button class="danger" data-action="delete" data-id="${post.id}">Delete</button>`
            : ""}
        </div>
      </article>
    `;
  }).join("");
}

function refreshPage() {
  renderPage(activePage);
  updateAccountButtons();
}

function addNotification(userId, message) {
  db.notifications.push({
    id: id("notification"),
    userId,
    text: message,
    createdAt: Date.now()
  });
}

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const postId = button.dataset.id;
  const post = db.posts.find(item => item.id === postId);

  if (!post) return;

  if (action === "like") {
    if (!requireAccount()) return;

    if (post.likes.includes(currentUserId)) {
      post.likes = post.likes.filter(userId => userId !== currentUserId);
    } else {
      post.likes.push(currentUserId);
      if (post.userId !== currentUserId) {
        addNotification(post.userId, "Someone liked your post.");
      }
    }

    save();
    refreshPage();
  }

  if (action === "save") {
    if (!requireAccount()) return;

    const index = db.saved.findIndex(item =>
      item.userId === currentUserId && item.postId === postId
    );

    if (index >= 0) {
      db.saved.splice(index, 1);
      toast("Removed from saved.");
    } else {
      db.saved.push({ userId: currentUserId, postId });
      toast("Post saved.");
    }

    save();
    refreshPage();
  }

  if (action === "comment") {
    if (!requireAccount()) return;
    activeCommentPost = postId;
    renderComments();
    openModal("commentsModal");
  }

  if (action === "share") {
    const text = "Check out this post on Loop: " + post.text;

    try {
      if (navigator.share) {
        await navigator.share({ title: "Loop", text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        toast("Post text copied.");
      } else {
        toast("Sharing isn't available here.");
      }
    } catch (error) {
      if (error.name !== "AbortError") toast("Could not share this post.");
    }
  }

  if (action === "report") {
    if (!requireAccount()) return;

    if (post.reports.includes(currentUserId)) {
      toast("You already reported this post.");
      return;
    }

    post.reports.push(currentUserId);
    save();
    toast("Report submitted in this browser.");
  }

  if (action === "delete") {
    if (!isAdmin() && post.userId !== currentUserId) {
      toast("You cannot delete this post.");
      return;
    }

    if (!confirm("Delete this post?")) return;

    db.posts = db.posts.filter(item => item.id !== postId);
    db.saved = db.saved.filter(item => item.postId !== postId);
    save();
    refreshPage();
    toast("Post deleted.");
  }
});

$("#publishButton").addEventListener("click", () => {
  if (!requireAccount()) return;

  const text = $("#postText").value.trim();

  if (!text && !selectedImage) {
    toast("Write something or select a photo.");
    return;
  }

  const post = {
    id: id("post"),
    userId: currentUserId,
    text,
    image: selectedImage,
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now()
  };

  db.posts.push(post);

  if (!save()) {
    db.posts.pop();
    return;
  }

  $("#postText").value = "";
  $("#postImage").value = "";
  $("#imageName").textContent = "";
  selectedImage = "";

  goTo("home");
  toast("Post created.");
});

$("#postImage").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    toast("Please select an image.");
    event.target.value = "";
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    toast("Please choose an image smaller than 2 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    selectedImage = reader.result;
    $("#imageName").textContent = "Selected: " + file.name;
  };

  reader.onerror = () => toast("Could not read that image.");
  reader.readAsDataURL(file);
});

function renderComments() {
  const post = db.posts.find(item => item.id === activeCommentPost);
  if (!post) return;

  $("#commentList").innerHTML = post.comments.map(comment => {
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
  if (!requireAccount()) return;

  const text = $("#commentInput").value.trim();
  const post = db.posts.find(item => item.id === activeCommentPost);

  if (!text || !post) return;

  post.comments.push({
    id: id("comment"),
    userId: currentUserId,
    text,
    createdAt: Date.now()
  });

  if (post.userId !== currentUserId) {
    addNotification(post.userId, "Someone commented on your post.");
  }

  save();
  $("#commentInput").value = "";
  renderComments();
  toast("Comment added.");
});

function renderNotifications() {
  const items = db.notifications
    .filter(item => item.userId === currentUserId)
    .sort((a, b) => b.createdAt - a.createdAt);

  $("#notificationList").innerHTML = items.length
    ? items.map(item => `
      <div class="panel">
        ${escapeHTML(item.text)}
        <p class="small muted">${new Date(item.createdAt).toLocaleString()}</p>
      </div>
    `).join("")
    : '<p class="muted">No notifications yet.</p>';
}

function renderProfile() {
  const user = currentUser();
  if (!user) return;

  const posts = db.posts.filter(post => post.userId === user.id);

  $("#profileContent").innerHTML = `
    <div class="profile-card">
      <div class="avatar">${escapeHTML((user.displayName || "?")[0])}</div>
      <h1>${escapeHTML(user.displayName)}
        ${user.verified ? '<span class="verified-badge">✓</span>' : ""}
      </h1>
      <p class="muted">@${escapeHTML(user.username)}</p>
      <p>${escapeHTML(user.bio)}</p>
      <p>${posts.length} posts · ${user.following.length} following</p>
      <button id="profileEditButton">Edit profile</button>
    </div>
    <div id="ownFeed"></div>
  `;

  $("#profileEditButton").addEventListener("click", showEdit);
  renderFeed($("#ownFeed"), posts);
}

function showEdit() {
  if (!requireAccount()) return;

  $("#editDisplay").value = currentUser().displayName;
  $("#editBio").value = currentUser().bio || "";
  openModal("editModal");
}

$("#settingsEdit").addEventListener("click", showEdit);

$("#saveProfile").addEventListener("click", () => {
  if (!requireAccount()) return;

  const display = $("#editDisplay").value.trim();

  if (!display) {
    toast("Display name cannot be empty.");
    return;
  }

  currentUser().displayName = display;
  currentUser().bio = $("#editBio").value.trim();

  save();
  closeModal("editModal");
  updateAccountButtons();
  refreshPage();
  toast("Profile updated.");
});

function renderAdmin() {
  if (!isAdmin()) {
    goTo("home");
    return;
  }

  $("#userCount").textContent = db.users.length;
  $("#postCount").textContent = db.posts.length;
  $("#reportCount").textContent = db.posts.filter(post =>
    post.reports.length > 0
  ).length;

  $("#adminUsers").innerHTML = db.users.map(user => {
    const protectedAccount = user.username.toLowerCase() === ADMIN_NAME;

    return `
      <div class="admin-user">
        <strong>${escapeHTML(user.displayName)}</strong>
        <span class="muted">@${escapeHTML(user.username)}</span>
        ${user.verified ? '<span class="verified-badge">✓</span>' : ""}
        <p class="small muted">${user.banned ? "Banned" : "Active"}</p>
        <div class="admin-user-actions">
          <button data-admin-action="verify" data-id="${user.id}"
            ${protectedAccount ? "disabled" : ""}>
            ${user.verified ? "Remove verification" : "Verify"}
          </button>
          <button class="danger" data-admin-action="ban" data-id="${user.id}"
            ${protectedAccount ? "disabled" : ""}>
            ${user.banned ? "Unban" : "Ban"}
          </button>
        </div>
      </div>
    `;
  }).join("");

  const reports = db.posts.filter(post => post.reports.length > 0);

  $("#adminReports").innerHTML = reports.length
    ? reports.map(post => `
      <div class="report-item">
        <p>${escapeHTML(post.text || "Image post")}</p>
        <p class="muted small">${post.reports.length} report(s)</p>
        <div class="admin-user-actions">
          <button class="danger" data-admin-action="delete" data-id="${post.id}">
            Delete post
          </button>
          <button data-admin-action="dismiss" data-id="${post.id}">
            Dismiss reports
          </button>
        </div>
      </div>
    `).join("")
    : '<p class="muted">No reported posts.</p>';
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-admin-action]");
  if (!button) return;

  if (!isAdmin()) {
    toast("Admin access required.");
    return;
  }

  const action = button.dataset.adminAction;
  const targetId = button.dataset.id;
  const user = getUser(targetId);

  if (action === "verify" || action === "ban") {
    if (!user || user.username.toLowerCase() === ADMIN_NAME) return;

    if (action === "verify") {
      user.verified = !user.verified;
      toast(user.verified ? "User verified." : "Verification removed.");
    }

    if (action === "ban") {
      user.banned = !user.banned;
      toast(user.banned ? "User banned." : "User unbanned.");
    }

    save();
    renderAdmin();
    return;
  }

  const post = db.posts.find(item => item.id === targetId);

  if (action === "delete" && post) {
    db.posts = db.posts.filter(item => item.id !== targetId);
    db.saved = db.saved.filter(item => item.postId !== targetId);
    save();
    renderAdmin();
    toast("Reported post deleted.");
  }

  if (action === "dismiss" && post) {
    post.reports = [];
    save();
    renderAdmin();
    toast("Reports dismissed.");
  }
});

function createAccount() {
  let username = $("#usernameInput").value.trim()
    .replace(/^@/, "").toLowerCase();

  let displayName = $("#displayInput").value.trim();

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    toast("Username must be 3-20 characters: letters, numbers, underscores.");
    return;
  }

  if (username === ADMIN_NAME) {
    toast("Use the official admin access button for @loop.");
    return;
  }

  let existing = db.users.find(user =>
    user.username.toLowerCase() === username
  );

  if (existing) {
    if (existing.banned) {
      toast("This account is banned.");
      return;
    }

    currentUserId = existing.id;
    closeModal("authModal");
    updateAccountButtons();
    goTo("home");
    toast("Switched to @" + username + ".");
    return;
  }

  const user = {
    id: id("user"),
    username,
    displayName: displayName || username,
    bio: "",
    verified: false,
    banned: false,
    following: [],
    createdAt: Date.now()
  };

  db.users.push(user);
  currentUserId = user.id;

  save();
  closeModal("authModal");
  updateAccountButtons();
  goTo("home");
  toast("Welcome to Loop!");
}

$("#createAccount").addEventListener("click", createAccount);

$("#adminLogin").addEventListener("click", () => {
  const admin = db.users.find(user =>
    user.username.toLowerCase() === ADMIN_NAME
  );

  if (!admin) {
    toast("Admin account could not be found.");
    return;
  }

  admin.verified = true;
  admin.banned = false;
  currentUserId = admin.id;

  save();
  closeModal("authModal");
  updateAccountButtons();
  goTo("admin");
  toast("Welcome to the Admin Dashboard.");
});

function openAccount() {
  if (currentUser()) {
    goTo("profile");
  } else {
    openModal("authModal");
  }
}

$("#accountButton").addEventListener("click", openAccount);
$("#topAccountButton").addEventListener("click", openAccount);

$("#settingsSwitch").addEventListener("click", () => {
  currentUserId = null;
  updateAccountButtons();
  openModal("authModal");
});

$("#logoutButton").addEventListener("click", () => {
  currentUserId = null;
  updateAccountButtons();
  goTo("home");
  toast("Logged out.");
});

$("#searchInput").addEventListener("input", event => {
  const query = event.target.value.trim().toLowerCase();

  const results = db.posts.filter(post => {
    const author = getUser(post.userId);

    return (
      post.text.toLowerCase().includes(query) ||
      author?.username.toLowerCase().includes(query) ||
      author?.displayName.toLowerCase().includes(query)
    );
  });

  if (query) {
    $$(".page").forEach(page => page.hidden = true);
    $("#page-explore").hidden = false;
    activePage = "explore";
    renderFeed($("#exploreFeed"), results);
  } else {
    goTo("home");
  }
});

$("#exportButton").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "loop-backup.json";
  link.click();

  URL.revokeObjectURL(url);
});

$("#importInput").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);

      if (
        !imported ||
        !Array.isArray(imported.users) ||
        !Array.isArray(imported.posts)
      ) {
        throw new Error("Invalid backup");
      }

      if (!confirm("Replace your current Loop data with this backup?")) {
        event.target.value = "";
        return;
      }

      db = imported;
      currentUserId = null;
      load();
      updateAccountButtons();
      goTo("home");
      toast("Backup imported.");
    } catch (error) {
      console.error(error);
      toast("That backup file is invalid.");
    }

    event.target.value = "";
  };

  reader.onerror = () => toast("Could not read backup file.");
  reader.readAsText(file);
});

function initialize() {
  load();
  updateAccountButtons();
  goTo("home");
}

initialize();
(() => {
  const bots = {
    byte: {
      name: "Byte",
      replies: [
        "Hey! What's up?",
        "Interesting. Tell me more.",
        "I see what you mean.",
        "That's pretty cool!",
        "What are you working on?"
      ]
    },
    zara: {
      name: "Zara",
      replies: [
        "Hey! How's it going?",
        "Really? That's interesting!",
        "I didn't know that!",
        "What happened next?",
        "That's cool!"
      ]
    },
    glitch: {
      name: "Glitch",
      replies: [
        "Hey!",
        "What's happening?",
        "Interesting!",
        "Tell me more about that.",
        "Nice!"
      ]
    }
  };

  const STORAGE = "loop_bot_chats_11";
  let selectedBot = null;

  let conversations;
  try {
    conversations = JSON.parse(localStorage.getItem(STORAGE)) || {};
  } catch {
    conversations = {};
  }

  const panel = document.getElementById("loopBotsPanel");
  const messages = document.getElementById("loopBotMessages");
  const input = document.getElementById("loopBotInput");

  if (!panel || !messages || !input) return;

  function save() {
    localStorage.setItem(STORAGE, JSON.stringify(conversations));
  }

  function isLoopAccount() {
    try {
      const db = JSON.parse(localStorage.getItem("loop_1_0_fixed"));
      const currentId = db?.currentUserId;
      const user = db?.users?.find(u => u.id === currentId);
      return user?.username?.toLowerCase() === "loop";
    } catch {
      return false;
    }
  }

  function addMessage(botId, sender, message, shocked = false) {
    conversations[botId] ||= [];
    conversations[botId].push({
      sender,
      message,
      shocked,
      time: Date.now()
    });
    save();
    renderMessages();
  }

  function renderMessages() {
    if (!selectedBot) return;

    const chat = conversations[selectedBot] || [];
    messages.replaceChildren();

    if (!chat.length) {
      const empty = document.createElement("p");
      empty.className = "bot-empty";
      empty.textContent = "Say hello to start a conversation.";
      messages.appendChild(empty);
      return;
    }

    chat.forEach(item => {
      const bubble = document.createElement("div");
      bubble.className =
        "loop-bot-message" +
        (item.sender === "user" ? " user" : "") +
        (item.shocked ? " shocked" : "");

      const name = document.createElement("strong");
      name.textContent = item.sender === "user"
        ? (isLoopAccount() ? "@loop" : "You")
        : bots[selectedBot].name + " · BOT";

      const content = document.createElement("div");
      content.textContent = item.message;

      bubble.append(name, content);
      messages.appendChild(bubble);
    });

    messages.scrollTop = messages.scrollHeight;
  }

  function botReply(botId, userMessage) {
    const text = userMessage.toLowerCase();
    const official = isLoopAccount();

    let reply;

    if (official) {
      const reactions = [
        "WAIT... @loop JUST MESSAGED ME?!",
        "NO WAY. THE OFFICIAL @loop ACCOUNT!",
        "HOLD ON, IS THIS REALLY @loop?!",
        "WAIT WHAT?! @loop IS ACTUALLY HERE!",
        "I'M TALKING TO THE OFFICIAL ACCOUNT?!"
      ];
      reply = reactions[Math.floor(Math.random() * reactions.length)];
    } else if (text.includes("hello") || text.includes("hi")) {
      reply = "Hey! How are you?";
    } else if (text.includes("how are you")) {
      reply = "I'm doing well! How about you?";
    } else if (text.includes("loop")) {
      reply = "Oh, Loop! What's happening there?";
    } else {
      const options = bots[botId].replies;
      reply = options[Math.floor(Math.random() * options.length)];
    }

    setTimeout(() => addMessage(botId, "bot", reply, official), 650);
  }

  document.getElementById("loopBotsButton").onclick = () => {
    panel.classList.remove("hidden");
  };

  document.getElementById("loopBotsClose").onclick = () => {
    panel.classList.add("hidden");
  };

  document.querySelectorAll("[data-bot]").forEach(button => {
    button.addEventListener("click", () => {
      selectedBot = button.dataset.bot;
      renderMessages();
      input.focus();
    });
  });

  document.getElementById("loopBotForm").addEventListener("submit", event => {
    event.preventDefault();

    if (!selectedBot) {
      messages.textContent = "Choose a bot first.";
      return;
    }

    const message = input.value.trim();
    if (!message) return;

    addMessage(selectedBot, "user", message);
    input.value = "";
    botReply(selectedBot, message);
  });
})();
