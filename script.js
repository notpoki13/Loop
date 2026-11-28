
"use strict";

/*
  LOOP 1.0
  GitHub Pages local-only release.
  Data is stored in this browser. It is not a shared backend.
*/

const DB_KEY = "loop_1_0_data";
const CURRENT_KEY = "loop_1_0_current";
const MAX_IMAGE_SIZE = 1_200_000;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const starterUsers = [
  { id: "u_demo1", name: "Loop Creator", username: "loopcreator", bio: "Welcome to Loop. Share your world.", avatar: "", verified: true, following: [], blocked: [] },
  { id: "u_demo2", name: "Pixel Planet", username: "pixelplanet", bio: "Design, creativity and pixels.", avatar: "", verified: false, following: [], blocked: [] },
  { id: "u_demo3", name: "Daily Discoveries", username: "discoverdaily", bio: "Interesting things from around the web.", avatar: "", verified: false, following: [], blocked: [] }
];

function defaultData() {
  return {
    users: starterUsers,
    posts: [
      { id: "p_welcome", userId: "u_demo1", text: "Welcome to Loop 1.0! This is your space to share ideas, photos and moments. Start creating your own loop.", image: "", likes: [], comments: [], savedBy: [], reports: [], createdAt: Date.now() - 50000 },
      { id: "p_pixel", userId: "u_demo2", text: "A fresh start deserves a fresh canvas. What are you creating today?", image: "", likes: [], comments: [], savedBy: [], reports: [], createdAt: Date.now() - 120000 },
      { id: "p_daily", userId: "u_demo3", text: "Small discoveries can make an ordinary day interesting.", image: "", likes: [], comments: [], savedBy: [], reports: [], createdAt: Date.now() - 240000 }
    ],
    notifications: [],
    following: [],
    blocked: []
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return defaultData();
    const data = JSON.parse(raw);
    return {
      users: Array.isArray(data.users) ? data.users : starterUsers,
      posts: Array.isArray(data.posts) ? data.posts : [],
      notifications: Array.isArray(data.notifications) ? data.notifications : [],
      following: Array.isArray(data.following) ? data.following : [],
      blocked: Array.isArray(data.blocked) ? data.blocked : []
    };
  } catch {
    return defaultData();
  }
}

let db = loadData();
let currentUserId = localStorage.getItem(CURRENT_KEY) || "";
let currentPage = "home";
let activeCommentPost = null;
let selectedImage = "";
let profileTab = "posts";
let exploreQuery = "";

function saveData() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    localStorage.setItem(CURRENT_KEY, currentUserId);
  } catch {
    toast("Storage is full. Try removing some older posts or images.");
  }
}

function uid(prefix = "id") {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function getUser(id) {
  return db.users.find(user => user.id === id);
}

function me() {
  return getUser(currentUserId);
}

function avatar(user, sizeClass = "avatar") {
  if (!user) return `<div class="${sizeClass}">?</div>`;
  if (user.avatar) return `<img class="${sizeClass}" src="${user.avatar}" alt="">`;
  return `<div class="${sizeClass}">${escapeHTML((user.name || "?").slice(0, 1).toUpperCase())}</div>`;
}

function badge(user) {
  return user?.verified ? `<span class="verified-badge" title="Demo verification badge">✓</span>` : "";
}

function timeAgo(timestamp) {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";
  if (seconds < 604800) return Math.floor(seconds / 86400) + "d ago";
  return new Date(timestamp).toLocaleDateString();
}

function toast(message) {
  const item = document.createElement("div");
  item.className = "toast";
  item.textContent = message;
  $("#toastContainer").append(item);
  setTimeout(() => item.remove(), 2800);
}

function openModal(id) {
  $("#" + id).classList.add("open");
}

function closeModal(id) {
  $("#" + id).classList.remove("open");
}

function requireProfile() {
  if (me()) return true;
  openModal("authModal");
  return false;
}

function addNotification(userId, message, fromUserId) {
  if (!userId || userId === fromUserId) return;
  db.notifications.unshift({
    id: uid("n"),
    userId,
    fromUserId,
    message,
    createdAt: Date.now(),
    read: false
  });
  db.notifications = db.notifications.slice(0, 100);
}

function followerCount(userId) {
  return db.users.filter(user => (user.following || []).includes(userId)).length;
}

function isFollowing(userId) {
  return !!me()?.following?.includes(userId);
}

function updateShell() {
  const user = me();
  $("#sidebarUser").innerHTML = user
    ? `${avatar(user)}<div><strong>${escapeHTML(user.name)}</strong><small>@${escapeHTML(user.username)}</small></div>`
    : `<div class="avatar">?</div><div><strong>Guest profile</strong><small>Create a local profile</small></div>`;

  $("#topAvatar").textContent = user ? (user.name || "?").slice(0, 1).toUpperCase() : "?";
  if (user?.avatar) {
    $("#topAvatar").style.backgroundImage = `url("${user.avatar}")`;
    $("#topAvatar").style.backgroundSize = "cover";
    $("#topAvatar").textContent = "";
  } else {
    $("#topAvatar").style.backgroundImage = "";
  }

  const unread = db.notifications.filter(n => n.userId === currentUserId && !n.read).length;
  $("#notificationDot").style.display = unread ? "inline-block" : "none";
}

function setPage(page) {
  currentPage = page;
  const titles = {
    home: ["YOUR DAILY FEED", "Home"],
    explore: ["FIND YOUR NEXT LOOP", "Explore"],
    following: ["PEOPLE YOU FOLLOW", "Following"],
    saved: ["YOUR COLLECTION", "Saved posts"],
    notifications: ["WHAT'S HAPPENING", "Notifications"],
    profile: ["YOUR CORNER OF LOOP", "My profile"],
    settings: ["MAKE LOOP YOURS", "Settings"],
    search: ["SEARCH LOOP", "Search results"]
  };

  $("#pageEyebrow").textContent = titles[page]?.[0] || "LOOP";
  $("#pageTitle").textContent = titles[page]?.[1] || "Loop";

  $$(".nav-item[data-page], .mobile-nav button[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  renderPage();
}

function renderPage() {
  updateShell();
  if (currentPage === "home") renderHome();
  else if (currentPage === "explore") renderExplore();
  else if (currentPage === "following") renderFollowing();
  else if (currentPage === "saved") renderSaved();
  else if (currentPage === "notifications") renderNotifications();
  else if (currentPage === "profile") renderProfile();
  else if (currentPage === "settings") renderSettings();
  else if (currentPage === "search") renderSearch(exploreQuery);
  renderSidebarExtras();
}

function renderSidebarExtras() {
  const tags = {};
  db.posts.forEach(post => {
    (post.text.match(/#[a-z0-9_]+/gi) || []).forEach(tag => {
      const name = tag.toLowerCase();
      tags[name] = (tags[name] || 0) + 1;
    });
  });

  const trending = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $("#trendingList").innerHTML = trending.length
    ? trending.map(([tag, count]) => `<div class="trend"><small>Trending topic</small><strong>${escapeHTML(tag)}</strong><small>${count} posts</small></div>`).join("")
    : `<div class="muted" style="font-size:12px">Topics will appear as people post.</div>`;

  const suggestions = db.users.filter(user => user.id !== currentUserId && !isFollowing(user.id) && !me()?.blocked?.includes(user.id)).slice(0, 3);
  $("#suggestedUsers").innerHTML = suggestions.length
    ? suggestions.map(user => `<div class="suggested">${avatar(user)}<div class="suggested-info"><strong>${escapeHTML(user.name)} ${badge(user)}</strong><small>@${escapeHTML(user.username)}</small></div><button class="follow-button" data-follow="${user.id}">Follow</button></div>`).join("")
    : `<div class="muted" style="font-size:12px">You're all caught up.</div>`;
}

function visiblePosts(posts) {
  const blocked = me()?.blocked || [];
  return posts.filter(post => {
    const author = getUser(post.userId);
    return author && !blocked.includes(author.id) && !author.blocked?.includes(currentUserId);
  });
}

function renderPost(post) {
  const author = getUser(post.userId);
  if (!author) return "";
  const user = me();
  const liked = post.likes.includes(currentUserId);
  const saved = post.savedBy.includes(currentUserId);
  const comments = post.comments || [];

  return `
    <article class="post-card" data-post="${post.id}">
      <div class="post-head">
        ${avatar(author)}
        <div class="post-author">
          <strong><button class="text-link" data-view-user="${author.id}">${escapeHTML(author.name)}</button>${badge(author)}</strong>
          <small>@${escapeHTML(author.username)} · ${timeAgo(post.createdAt)}</small>
        </div>
        <button class="post-menu" data-post-menu="${post.id}" aria-label="Post options">···</button>
      </div>
      ${post.text ? `<div class="post-text">${escapeHTML(post.text)}</div>` : ""}
      ${post.image ? `<img class="post-image" src="${post.image}" alt="Post image" loading="lazy">` : ""}
      <div class="post-stats"><span>${post.likes.length} likes</span><span>${comments.length} comments</span></div>
      <div class="post-actions">
        <button class="action-button ${liked ? "liked" : ""}" data-like="${post.id}">${liked ? "♥ Liked" : "♡ Like"}</button>
        <button class="action-button" data-comment="${post.id}">▢ Comment</button>
        <button class="action-button ${saved ? "saved" : ""}" data-save="${post.id}">${saved ? "▣ Saved" : "▢ Save"}</button>
        <button class="action-button" data-share="${post.id}">↗ Share</button>
      </div>
    </article>`;
}

function emptyState(icon, title, description, buttonText = "", buttonAction = "") {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${title}</h3><p>${description}</p>${buttonText ? `<button class="primary-button" ${buttonAction}>${buttonText}</button>` : ""}</div>`;
}

function renderHome() {
  const posts = visiblePosts([...db.posts].sort((a, b) => b.createdAt - a.createdAt));
  $("#pageContent").innerHTML = `
    <div class="feed-tabs">
      <button class="feed-tab active" data-feed="for-you">For you</button>
      <button class="feed-tab" data-feed="latest">Latest</button>
    </div>
    <button class="post-card quick-create" id="quickCreate" style="width:100%;text-align:left;color:var(--muted)">
      ${avatar(me())} <span style="margin-left:10px">What's happening in your loop?</span>
    </button>
    <div id="homePosts">${posts.map(renderPost).join("") || emptyState("⌁", "Your feed is quiet", "Create a post to get your Loop started.", "Create post", 'id="emptyCreate"')}</div>`;
}

function renderExplore() {
  const posts = visiblePosts([...db.posts].sort((a, b) => b.likes.length - a.likes.length));
  $("#pageContent").innerHTML = `
    <div class="side-card" style="margin-bottom:16px">
      <div class="eyebrow">DISCOVER</div>
      <input class="field" id="exploreSearch" placeholder="Search usernames, names or posts..." value="${escapeHTML(exploreQuery)}">
    </div>
    <div id="exploreResults">${posts.map(renderPost).join("") || emptyState("⌕", "Nothing to explore yet", "Posts from this browser will appear here.")}</div>`;
}

function renderFollowing() {
  const followed = me()?.following || [];
  const posts = visiblePosts(db.posts.filter(post => followed.includes(post.userId)).sort((a, b) => b.createdAt - a.createdAt));
  $("#pageContent").innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : emptyState("◎", "Your Following feed is empty", "Follow creators to see their posts here.", "Explore creators", 'data-go-explore');
}

function renderSaved() {
  const posts = visiblePosts(db.posts.filter(post => post.savedBy.includes(currentUserId)).sort((a, b) => b.createdAt - a.createdAt));
  $("#pageContent").innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : emptyState("▣", "Nothing saved yet", "Save posts to keep them here.");
}

function renderNotifications() {
  const notifications = db.notifications.filter(n => n.userId === currentUserId);
  notifications.forEach(n => n.read = true);
  saveData();
  $("#pageContent").innerHTML = notifications.length
    ? `<div class="post-card">${notifications.map(n => {
      const sender = getUser(n.fromUserId);
      return `<div class="notification-item">${avatar(sender)}<div><p><strong>${escapeHTML(sender?.name || "Someone")}</strong> ${escapeHTML(n.message)}</p><small>${timeAgo(n.createdAt)}</small></div></div>`;
    }).join("")}</div>`
    : emptyState("♧", "All quiet here", "Your notifications will appear here.");
}

function renderProfile() {
  const user = me();
  if (!user) {
    $("#pageContent").innerHTML = emptyState("◉", "Create your profile", "Set up a local profile to start using Loop.", "Create profile", 'id="startProfile"');
    return;
  }

  const posts = db.posts.filter(post => post.userId === user.id).sort((a, b) => b.createdAt - a.createdAt);
  const filtered = profileTab === "posts" ? posts : posts.filter(post => post.image);
  $("#pageContent").innerHTML = `
    <div class="profile-cover"></div>
    <div class="profile-panel">
      <div class="profile-top">${avatar(user)}<button class="follow-button" id="editProfileButton">Edit profile</button></div>
      <div class="profile-name">${escapeHTML(user.name)} ${badge(user)}</div>
      <div class="profile-handle">@${escapeHTML(user.username)}</div>
      <div class="profile-bio">${escapeHTML(user.bio || "No bio yet.")}</div>
      <div class="profile-stats"><span><strong>${posts.length}</strong> posts</span><span><strong>${followerCount(user.id)}</strong> followers</span><span><strong>${user.following.length}</strong> following</span></div>
    </div>
    <div class="profile-tabs"><button class="${profileTab === "posts" ? "active" : ""}" data-profile-tab="posts">Posts</button><button class="${profileTab === "media" ? "active" : ""}" data-profile-tab="media">Media</button></div>
    <div>${filtered.map(renderPost).join("") || emptyState("▧", "Nothing here yet", "Your posts will appear here.", "Create a post", 'id="emptyCreate"')}</div>`;
}

function renderSettings() {
  const user = me();
  $("#pageContent").innerHTML = `
    <section class="settings-card">
      <h3>Account</h3><p>Your profile is stored locally in this browser.</p>
      <div class="settings-row"><span>Profile</span><button class="follow-button" id="editProfileButton">Edit profile</button></div>
      <div class="settings-row"><span>Current username</span><strong>@${escapeHTML(user?.username || "guest")}</strong></div>
      <div class="settings-row"><span>Demo verification badge</span><button class="follow-button" id="toggleBadge">${user?.verified ? "Turn off" : "Turn on"}</button></div>
    </section>
    <section class="settings-card">
      <h3>Privacy and safety</h3>
      <p>These controls affect only the local data stored in this browser.</p>
      <div class="settings-row"><span>Blocked profiles</span><strong>${user?.blocked?.length || 0}</strong></div>
      <div class="settings-row"><span>Community guidelines</span><button class="follow-button" id="guidelinesButton">Read rules</button></div>
    </section>
    <section class="settings-card">
      <h3>Storage</h3>
      <p>Loop uses this browser's local storage. Clearing browser data may erase your profile and posts. Export a backup before resetting.</p>
      <div class="settings-row"><span>Download your backup</span><button class="follow-button" id="exportButton">Export JSON</button></div>
      <div class="settings-row"><span>Restore a backup</span><label class="follow-button">Import JSON<input id="importBackup" type="file" accept="application/json" hidden></label></div>
      <div class="settings-row"><span>Reset local Loop data</span><button class="danger-button" id="resetButton">Reset data</button></div>
    </section>
    <section class="settings-card">
      <h3>About Loop 1.0</h3>
      <p>Loop is a GitHub Pages local demo. It does not provide shared accounts, server-side authentication, shared uploads or cross-device feeds.</p>
    </section>
    <button class="danger-button" id="logoutButton">Switch local profile</button>`;
}

function renderSearch(query) {
  const q = query.trim().toLowerCase();
  const users = db.users.filter(user => user.name.toLowerCase().includes(q) || user.username.toLowerCase().includes(q));
  const posts = visiblePosts(db.posts.filter(post => post.text.toLowerCase().includes(q)));
  $("#pageContent").innerHTML = `
    <input class="field" id="searchPageInput" placeholder="Search Loop..." value="${escapeHTML(query)}">
    <h3>People</h3>
    ${users.map(user => `<div class="suggested">${avatar(user)}<div class="suggested-info"><strong>${escapeHTML(user.name)} ${badge(user)}</strong><small>@${escapeHTML(user.username)}</small></div>${user.id !== currentUserId ? `<button class="follow-button" data-follow="${user.id}">${isFollowing(user.id) ? "Following" : "Follow"}</button>` : ""}</div>`).join("") || `<p class="muted">No matching profiles.</p>`}
    <h3 style="margin-top:25px">Posts</h3>
    ${posts.map(renderPost).join("") || `<p class="muted">No matching posts.</p>`}`;
}

function createProfile(name, username) {
  name = name.trim();
  username = username.trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (name.length < 2 || username.length < 3) {
    toast("Use a name and a username with at least 3 characters.");
    return;
  }
  if (db.users.some(user => user.username === username)) {
    toast("That username is already used in this browser.");
    return;
  }
  const user = { id: uid("u"), name, username, bio: "", avatar: "", verified: false, following: [], blocked: [] };
  db.users.push(user);
  currentUserId = user.id;
  saveData();
  closeModal("authModal");
  toast("Your Loop profile is ready!");
  setPage("home");
}

function createPost(text, image) {
  if (!requireProfile()) return;
  if (!text.trim() && !image) return toast("Write something or add an image.");
  const post = {
    id: uid("p"), userId: currentUserId, text: text.trim(), image: image || "",
    likes: [], comments: [], savedBy: [], reports: [], createdAt: Date.now()
  };
  db.posts.unshift(post);
  saveData();
  closeModal("composerModal");
  $("#postForm").reset();
  $("#uploadPreview").innerHTML = "";
  $("#charCount").textContent = "0 / 1000";
  selectedImage = "";
  toast("Your post is live in this browser!");
  setPage("home");
}

function toggleLike(postId) {
  if (!requireProfile()) return;
  const post = db.posts.find(p => p.id === postId);
  if (!post) return;
  const index = post.likes.indexOf(currentUserId);
  if (index >= 0) post.likes.splice(index, 1);
  else {
    post.likes.push(currentUserId);
    addNotification(post.userId, "liked your post.", currentUserId);
  }
  saveData();
  renderPage();
}

function toggleSave(postId) {
  if (!requireProfile()) return;
  const post = db.posts.find(p => p.id === postId);
  if (!post) return;
  const index = post.savedBy.indexOf(currentUserId);
  if (index >= 0) {
    post.savedBy.splice(index, 1);
    toast("Removed from Saved.");
  } else {
    post.savedBy.push(currentUserId);
    toast("Saved to your collection.");
  }
  saveData();
  renderPage();
}

function toggleFollow(userId) {
  if (!requireProfile()) return;
  if (userId === currentUserId) return;
  const user = getUser(userId);
  const meUser = me();
  if (!user || meUser.blocked.includes(userId)) return;
  const index = meUser.following.indexOf(userId);
  if (index >= 0) {
    meUser.following.splice(index, 1);
    toast("Unfollowed @" + user.username);
  } else {
    meUser.following.push(userId);
    addNotification(userId, "started following you.", currentUserId);
    toast("Following @" + user.username);
  }
  saveData();
  renderPage();
}

function showComments(postId) {
  if (!requireProfile()) return;
  activeCommentPost = postId;
  renderComments();
  openModal("commentsModal");
}

function renderComments() {
  const post = db.posts.find(p => p.id === activeCommentPost);
  if (!post) return;
  $("#commentsList").innerHTML = post.comments.length
    ? post.comments.map(comment => {
      const user = getUser(comment.userId);
      return `<div class="comment"><strong>${escapeHTML(user?.name || "Unknown user")} ${badge(user)}</strong><p>${escapeHTML(comment.text)}</p></div>`;
    }).join("")
    : `<p class="muted">No comments yet. Start the conversation.</p>`;
}

function sharePost(postId) {
  const url = location.href.split("#")[0] + "#post-" + encodeURIComponent(postId);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => toast("Post link copied.")).catch(() => toast("This post is stored only in this browser."));
  } else {
    toast("This post is stored only in this browser.");
  }
}

function postOptions(postId) {
  const post = db.posts.find(p => p.id === postId);
  if (!post) return;
  const author = getUser(post.userId);
  if (post.userId === currentUserId) {
    if (confirm("Delete this post from this browser?")) {
      db.posts = db.posts.filter(p => p.id !== postId);
      saveData();
      renderPage();
      toast("Post deleted.");
    }
    return;
  }

  const choice = prompt("Post options:\n1. Report this post\n2. Block this creator\n\nEnter 1 or 2:");
  if (choice === "1") {
    const reason = prompt("Why are you reporting this post? (Optional)");
    post.reports.push({ userId: currentUserId, reason: (reason || "No reason given").slice(0, 200), createdAt: Date.now() });
    saveData();
    toast("Report saved locally. No moderation team receives it.");
  } else if (choice === "2" && author) {
    if (confirm("Block @" + author.username + "? Their posts will be hidden from your feed.")) {
      me().blocked.push(author.id);
      me().following = me().following.filter(id => id !== author.id);
      saveData();
      renderPage();
      toast("Profile blocked in this browser.");
    }
  }
}

function viewUser(userId) {
  const user = getUser(userId);
  if (!user) return;
  if (userId === currentUserId) return setPage("profile");
  const posts = visiblePosts(db.posts.filter(post => post.userId === userId).sort((a, b) => b.createdAt - a.createdAt));
  $("#pageEyebrow").textContent = "CREATOR PROFILE";
  $("#pageTitle").textContent = user.name;
  currentPage = "creator";
  $$(".nav-item[data-page], .mobile-nav button[data-page]").forEach(button => button.classList.remove("active"));
  $("#pageContent").innerHTML = `
    <div class="profile-cover"></div>
    <div class="profile-panel">
      <div class="profile-top">${avatar(user)}<button class="follow-button" data-follow="${user.id}">${isFollowing(user.id) ? "Following" : "Follow"}</button></div>
      <div class="profile-name">${escapeHTML(user.name)} ${badge(user)}</div>
      <div class="profile-handle">@${escapeHTML(user.username)}</div>
      <div class="profile-bio">${escapeHTML(user.bio || "No bio yet.")}</div>
      <div class="profile-stats"><span><strong>${posts.length}</strong> posts</span><span><strong>${followerCount(user.id)}</strong> followers</span><span><strong>${user.following.length}</strong> following</span></div>
    </div>
    ${posts.map(renderPost).join("") || emptyState("▧", "No posts yet", "This creator hasn't posted anything.")}`;
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Choose an image file."));
    if (file.size > 8 * 1024 * 1024) return reject(new Error("Choose an image under 8 MB."));
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL("image/jpeg", 0.78);
        if (result.length > MAX_IMAGE_SIZE) return reject(new Error("That image is too large after processing. Try a smaller one."));
        resolve(result);
      };
      img.onerror = () => reject(new Error("Could not read that image."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Could not load that file."));
    reader.readAsDataURL(file);
  });
}

function editProfile() {
  if (!requireProfile()) return;
  $("#editName").value = me().name;
  $("#editUsername").value = me().username;
  $("#editBio").value = me().bio || "";
  $("#editAvatar").value = "";
  openModal("editModal");
}

function exportBackup() {
  const backup = { format: "loop-local-backup", version: 1, data: db, currentUserId };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "loop-backup.json";
  link.click();
  URL.revokeObjectURL(link.href);
  toast("Backup downloaded.");
}

function importBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const backup = JSON.parse(reader.result);
      if (backup.format !== "loop-local-backup" || !backup.data?.users || !backup.data?.posts) throw new Error();
      if (!confirm("Import this backup? It will replace the current local Loop data.")) return;
      db = backup.data;
      currentUserId = backup.currentUserId || "";
      saveData();
      toast("Backup restored.");
      setPage("home");
    } catch {
      toast("That backup file is not valid.");
    }
  };
  reader.readAsText(file);
}

function resetApp() {
  if (!confirm("This will permanently clear Loop data in this browser. Export a backup first if you need one. Continue?")) return;
  if (!confirm("Are you absolutely sure? This cannot be undone.")) return;
  db = defaultData();
  currentUserId = "";
  saveData();
  toast("Local Loop data reset.");
  setPage("home");
}

// Navigation
document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    event.preventDefault();
    setPage(pageButton.dataset.page);
    return;
  }

  const closeButton = event.target.closest("[data-close]");
  if (closeButton) return closeModal(closeButton.dataset.close);

  const likeButton = event.target.closest("[data-like]");
  if (likeButton) return toggleLike(likeButton.dataset.like);

  const saveButton = event.target.closest("[data-save]");
  if (saveButton) return toggleSave(saveButton.dataset.save);

  const commentButton = event.target.closest("[data-comment]");
  if (commentButton) return showComments(commentButton.dataset.comment);

  const shareButton = event.target.closest("[data-share]");
  if (shareButton) return sharePost(shareButton.dataset.share);

  const menuButton = event.target.closest("[data-post-menu]");
  if (menuButton) return postOptions(menuButton.dataset.postMenu);

  const followButton = event.target.closest("[data-follow]");
  if (followButton) return toggleFollow(followButton.dataset.follow);

  const userButton = event.target.closest("[data-view-user]");
  if (userButton) return viewUser(userButton.dataset.viewUser);

  if (event.target.closest("#openComposer, #mobileCreate, #quickCreate, #emptyCreate")) {
    if (requireProfile()) openModal("composerModal");
    return;
  }

  if (event.target.closest("#startProfile")) return openModal("authModal");
  if (event.target.closest("#editProfileButton")) return editProfile();
  if (event.target.closest("[data-go-explore]")) return setPage("explore");

  const feedTab = event.target.closest("[data-feed]");
  if (feedTab) {
    $$(".feed-tab").forEach(tab => tab.classList.toggle("active", tab === feedTab));
    const posts = [...db.posts].sort((a, b) => b.createdAt - a.createdAt);
    if (feedTab.dataset.feed === "for-you") posts.sort((a, b) => (b.likes.length + b.comments.length) - (a.likes.length + a.comments.length) || b.createdAt - a.createdAt);
    $("#homePosts").innerHTML = visiblePosts(posts).map(renderPost).join("") || emptyState("⌁", "Your feed is quiet", "Create a post to get started.", "Create post", 'id="emptyCreate"');
    return;
  }

  const profileTabButton = event.target.closest("[data-profile-tab]");
  if (profileTabButton) {
    profileTab = profileTabButton.dataset.profileTab;
    renderProfile();
    return;
  }

  if (event.target.closest("#toggleBadge")) {
    if (!requireProfile()) return;
    me().verified = !me().verified;
    saveData();
    toast(me().verified ? "Demo badge enabled. This is not official verification." : "Demo badge disabled.");
    renderPage();
    return;
  }

  if (event.target.closest("#exportButton")) return exportBackup();
  if (event.target.closest("#resetButton")) return resetApp();
  if (event.target.closest("#guidelinesButton")) {
    alert("LOOP COMMUNITY GUIDELINES\n\n1. Treat others with respect.\n2. Do not bully, threaten or harass people.\n3. Do not share private information.\n4. Do not post harmful or illegal content.\n5. Respect other people's work.\n6. Report content that breaks these rules.\n\nThis is a local demo. Reports are not sent to a moderation team.");
    return;
  }
  if (event.target.closest("#logoutButton")) {
    if (confirm("Switch to a different local profile? Your current profile and posts will remain saved in this browser.")) {
      currentUserId = "";
      saveData();
      openModal("authModal");
      updateShell();
    }
    return;
  }
  if (event.target.closest("#topAvatar")) return setPage("profile");
  if (event.target.closest("#aboutButton")) {
    alert("LOOP 1.0\nYour world. Your loop.\n\nA GitHub-hosted local social app demo.\n\nAccounts and posts are stored only in this browser. This is not a shared social network.");
  }
});

// Signup
$("#authForm").addEventListener("submit", event => {
  event.preventDefault();
  createProfile($("#authName").value, $("#authUsername").value);
});

// Composer
$("#postText").addEventListener("input", () => {
  $("#charCount").textContent = $("#postText").value.length + " / 1000";
});

$("#postImage").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    selectedImage = await compressImage(file);
    $("#uploadPreview").innerHTML = `<img src="${selectedImage}" alt="Selected image preview">`;
  } catch (error) {
    selectedImage = "";
    toast(error.message);
    event.target.value = "";
  }
});

$("#postForm").addEventListener("submit", event => {
  event.preventDefault();
  createPost($("#postText").value, selectedImage);
});

// Profile editor
$("#editForm").addEventListener("submit", async event => {
  event.preventDefault();
  const user = me();
  if (!user) return;
  const name = $("#editName").value.trim();
  const username = $("#editUsername").value.trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (name.length < 2 || username.length < 3) return toast("Check your name and username.");
  if (db.users.some(other => other.id !== user.id && other.username === username)) return toast("That username is already taken.");
  user.name = name;
  user.username = username;
  user.bio = $("#editBio").value.trim();
  const file = $("#editAvatar").files[0];
  if (file) {
    try { user.avatar = await compressImage(file); }
    catch (error) { return toast(error.message); }
  }
  saveData();
  closeModal("editModal");
  toast("Profile updated.");
  setPage("profile");
});

// Comments
$("#commentForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!requireProfile()) return;
  const text = $("#commentInput").value.trim();
  if (!text) return;
  const post = db.posts.find(p => p.id === activeCommentPost);
  if (!post) return;
  post.comments.push({ id: uid("c"), userId: currentUserId, text, createdAt: Date.now() });
  addNotification(post.userId, "commented on your post.", currentUserId);
  saveData();
  $("#commentInput").value = "";
  renderComments();
  toast("Comment added.");
});

// Search
function runSearch(value) {
  exploreQuery = value;
  setPage("search");
}
$("#globalSearch").addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target.value.trim()) runSearch(event.target.value);
});
$("#globalSearch").addEventListener("focus", () => {
  if (window.innerWidth < 700) $("#globalSearch").style.display = "block";
});
document.addEventListener("input", event => {
  if (event.target.id === "exploreSearch" || event.target.id === "searchPageInput") {
    const value = event.target.value;
    exploreQuery = value;
    if (currentPage === "explore") {
      const q = value.toLowerCase().trim();
      const posts = visiblePosts(db.posts.filter(post => {
        const user = getUser(post.userId);
        return post.text.toLowerCase().includes(q) || user?.username.includes(q) || user?.name.toLowerCase().includes(q);
      }));
      const users = db.users.filter(user => user.username.includes(q) || user.name.toLowerCase().includes(q));
      $("#exploreResults").innerHTML = `
        ${users.map(user => `<div class="suggested">${avatar(user)}<div class="suggested-info"><strong>${escapeHTML(user.name)} ${badge(user)}</strong><small>@${escapeHTML(user.username)}</small></div>${user.id !== currentUserId ? `<button class="follow-button" data-follow="${user.id}">${isFollowing(user.id) ? "Following" : "Follow"}</button>` : ""}</div>`).join("")}
        ${posts.map(renderPost).join("") || `<p class="muted">No matching posts.</p>`}`;
    } else {
      renderSearch(value);
      const input = $("#searchPageInput");
      input?.focus();
      input?.setSelectionRange(value.length, value.length);
    }
  }
});

// Backup import
document.addEventListener("change", event => {
  if (event.target.id === "importBackup" && event.target.files[0]) importBackup(event.target.files[0]);
});

// Keyboard shortcuts
document.addEventListener("keydown", event => {
  if (event.key === "Escape") $$(".modal-backdrop.open").forEach(modal => closeModal(modal.id));
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    $("#globalSearch").focus();
  }
});

// Close modal when clicking outside
$$(".modal-backdrop").forEach(backdrop => {
  backdrop.addEventListener("click", event => {
    if (event.target === backdrop) closeModal(backdrop.id);
  });
});

// Initial setup
if (!me()) {
  // Visitors can browse the demo before creating a local profile.
  $("#sidebarUser").innerHTML = `<div class="avatar">?</div><div><strong>Guest profile</strong><small>Create a local profile</small></div>`;
}
setPage("home");
