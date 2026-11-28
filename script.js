
const KEY = "loop_04_data";
let page = "home";
let authMode = "login";
let currentUser = null;
let selectedVideo = null;
let toastTimer;

let data = JSON.parse(localStorage.getItem(KEY) || "null") || {
  accounts: [],
  posts: [],
  notifications: []
};

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function account(username) {
  return data.accounts.find(a => a.username === username);
}

function me() {
  return account(currentUser);
}

function badge(user) {
  return user?.verified
    ? '<span class="verified-badge" title="Loop verified">✓</span>'
    : "";
}

function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

function setTitle(title, description = "") {
  document.getElementById("pageTitle").innerHTML =
    `<h1>${esc(title)}</h1><p>${esc(description)}</p>`;
}

function updateHeader() {
  const avatar = document.getElementById("headerAvatar");
  avatar.textContent = currentUser ? currentUser[0].toUpperCase() : "?";
}

function openModal(id) {
  document.getElementById(id).classList.add("show");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("show");
}

function requireLogin() {
  if (currentUser) return true;
  openModal("authModal");
  return false;
}

function goHome() {
  page = "home";
  setTitle("For You", "Your corner of the internet.");
  render();
}

function showFollowing() {
  page = "following";
  setTitle("Following", "Posts from creators you follow.");
  render();
}

function showDiscover() {
  page = "discover";
  setTitle("Discover", "Find your next favorite creator.");
  render();
}

function showProfile(username = currentUser) {
  if (!username) return requireLogin();
  page = "profile";
  setTitle("Profile", "Your Loop identity.");
  renderProfile(username);
}

function showNotifications() {
  if (!requireLogin()) return;
  page = "notifications";
  setTitle("Notifications", "Your latest activity.");
  const notifications = data.notifications.filter(n => n.to === currentUser);
  document.getElementById("app").innerHTML = notifications.length
    ? notifications.slice().reverse().map(n =>
      `<div class="notification">${esc(n.message)}<p class="muted">${new Date(n.time).toLocaleString()}</p></div>`
    ).join("")
    : "<p class='muted'>No notifications yet.</p>";
}

function showSettings() {
  page = "settings";
  setTitle("Settings", "Manage your Loop account.");
  document.getElementById("app").innerHTML = `
    <div class="profile-card">
      <h3>Account</h3>
      <p class="muted">Signed in as ${esc(currentUser || "Guest")}</p>
      <button class="secondary" onclick="logout()">Log out</button>
    </div>
    <div class="profile-card">
      <h3>Data</h3>
      <p class="muted">Your posts and accounts are stored in this browser only.</p>
      <button class="secondary" onclick="clearMyData()">Delete my local account</button>
    </div>`;
}

function render() {
  updateHeader();
  const app = document.getElementById("app");

  let posts = [...data.posts].reverse();

  if (page === "following") {
    if (!requireLogin()) return;
    posts = posts.filter(p => me()?.following?.includes(p.username));
  }

  if (page === "discover") {
    app.innerHTML = data.accounts.map(a => `
      <div class="creator-card">
        <div class="profile-header">
          <div class="avatar">${esc(a.username[0].toUpperCase())}</div>
          <div><strong>${esc(a.displayName || a.username)}${badge(a)}</strong>
          <p class="muted">@${esc(a.username)}</p></div>
          <button class="secondary" onclick="openCreator('${esc(a.username)}')">View</button>
        </div>
      </div>`).join("") || "<p class='muted'>No creators yet. Create an account to get started.</p>";
    return;
  }

  if (page === "home" || page === "following") {
    app.innerHTML = posts.map(postCard).join("") ||
      "<p class='muted'>Nothing here yet. Be the first to post!</p>";
  }
}

function postCard(post) {
  const creator = account(post.username);
  const liked = post.likes?.includes(currentUser);
  const bookmarked = post.bookmarks?.includes(currentUser);

  return `
    <article class="post">
      <div class="post-header">
        <button class="avatar" onclick="openCreator('${esc(post.username)}')">
          ${esc(post.username[0].toUpperCase())}
        </button>
        <div>
          <div class="username">
            <span onclick="openCreator('${esc(post.username)}')">${esc(creator?.displayName || post.username)}</span>
            ${badge(creator)}
          </div>
          <small class="muted">@${esc(post.username)} · ${new Date(post.time).toLocaleDateString()}</small>
        </div>
      </div>
      <p class="post-caption">${esc(post.caption)}</p>
      ${post.video ? `<video controls playsinline src="${esc(post.video)}"></video>` : ""}
      <div class="post-actions">
        <button onclick="likePost('${post.id}')">${liked ? "♥" : "♡"} ${post.likes?.length || 0}</button>
        <button onclick="commentPost('${post.id}')">Comment ${post.comments?.length || 0}</button>
        <button onclick="bookmarkPost('${post.id}')">${bookmarked ? "★" : "☆"}</button>
        <button onclick="sharePost('${post.id}')">Share</button>
        ${currentUser === post.username ? `<button onclick="deletePost('${post.id}')">Delete</button>` : `<button onclick="reportPost('${post.id}')">Report</button>`}
      </div>
      ${(post.comments || []).map(c => `<p class="muted"><strong>${esc(c.username)}</strong>: ${esc(c.text)}</p>`).join("")}
    </article>`;
}

function renderProfile(username) {
  const user = account(username);
  const app = document.getElementById("app");

  if (!user) {
    app.innerHTML = "<p class='muted'>Creator not found.</p>";
    return;
  }

  const posts = data.posts.filter(p => p.username === username);
  const isMe = username === currentUser;
  const following = me()?.following || [];
  const followers = data.accounts.filter(a => a.following?.includes(username)).length;

  app.innerHTML = `
    <div class="profile-card">
      <div class="profile-header">
        <div class="avatar profile-avatar">${esc(username[0].toUpperCase())}</div>
        <div>
          <h2>${esc(user.displayName || username)} ${badge(user)}</h2>
          <p class="muted">@${esc(username)}</p>
        </div>
      </div>
      <p>${esc(user.bio || "No bio yet.")}</p>
      <div class="profile-stats">
        <span><strong>${posts.length}</strong> posts</span>
        <span><strong>${followers}</strong> followers</span>
        <span><strong>${user.following?.length || 0}</strong> following</span>
      </div>
      ${isMe ? `
        <button class="secondary" onclick="openEdit()">Edit profile</button>
        <button class="secondary" onclick="toggleVerification()">${user.verified ? "Remove demo badge" : "Enable demo badge"}</button>
      ` : `
        <button class="primary" onclick="toggleFollow('${esc(username)}')">
          ${following.includes(username) ? "Unfollow" : "Follow"}
        </button>
      `}
    </div>
    ${posts.slice().reverse().map(postCard).join("") || "<p class='muted'>No posts yet.</p>"}`;
}

function openCreator(username) {
  page = "profile";
  setTitle("Creator", "Explore this Loop creator.");
  renderProfile(username);
}

function toggleVerification() {
  if (!requireLogin()) return;
  const user = me();
  user.verified = !user.verified;
  save();
  renderProfile(currentUser);
  toast(user.verified ? "Demo verification enabled!" : "Demo verification removed.");
}

function toggleFollow(username) {
  if (!requireLogin()) return;
  if (username === currentUser) return;
  const user = me();
  user.following ||= [];
  const index = user.following.indexOf(username);

  if (index >= 0) {
    user.following.splice(index, 1);
  } else {
    user.following.push(username);
    notify(username, `${currentUser} followed you.`);
  }

  save();
  renderProfile(username);
}

function notify(to, message) {
  data.notifications.push({ to, message, time: Date.now() });
}

function likePost(id) {
  if (!requireLogin()) return;
  const post = data.posts.find(p => p.id === id);
  if (!post) return;
  post.likes ||= [];
  const i = post.likes.indexOf(currentUser);

  if (i >= 0) post.likes.splice(i, 1);
  else {
    post.likes.push(currentUser);
    if (post.username !== currentUser)
      notify(post.username, `${currentUser} liked your post.`);
  }

  save();
  render();
  if (page === "profile") renderProfile(currentUser);
}

function bookmarkPost(id) {
  if (!requireLogin()) return;
  const post = data.posts.find(p => p.id === id);
  post.bookmarks ||= [];
  const i = post.bookmarks.indexOf(currentUser);
  if (i >= 0) post.bookmarks.splice(i, 1);
  else post.bookmarks.push(currentUser);
  save();
  render();
}

function commentPost(id) {
  if (!requireLogin()) return;
  const text = prompt("Write a comment:");
  if (!text?.trim()) return;
  const post = data.posts.find(p => p.id === id);
  post.comments ||= [];
  post.comments.push({ username: currentUser, text: text.trim() });
  if (post.username !== currentUser)
    notify(post.username, `${currentUser} commented on your post.`);
  save();
  render();
  if (page === "profile") renderProfile(currentUser);
}

function deletePost(id) {
  const post = data.posts.find(p => p.id === id);
  if (!post || post.username !== currentUser) return;
  data.posts = data.posts.filter(p => p.id !== id);
  save();
  render();
  if (page === "profile") renderProfile(currentUser);
  toast("Post deleted.");
}

function reportPost(id) {
  if (!requireLogin()) return;
  toast("Report recorded locally for this demo.");
}

function sharePost(id) {
  const url = location.href.split("?")[0] + "?post=" + encodeURIComponent(id);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => toast("Link copied!"))
      .catch(() => prompt("Copy this link:", url));
  } else prompt("Copy this link:", url);
}

function openUpload() {
  if (!requireLogin()) return;
  selectedVideo = null;
  document.getElementById("postCaption").value = "";
  document.getElementById("postVideo").value = "";
  document.getElementById("fileName").textContent = "No video selected";
  openModal("uploadModal");
}

document.getElementById("postVideo").addEventListener("change", e => {
  selectedVideo = e.target.files[0] || null;
  document.getElementById("fileName").textContent =
    selectedVideo ? selectedVideo.name : "No video selected";
});

function createPost() {
  if (!requireLogin()) return;
  const caption = document.getElementById("postCaption").value.trim();
  if (!caption && !selectedVideo) return toast("Add a caption or video.");

  data.posts.push({
    id: crypto.randomUUID(),
    username: currentUser,
    caption,
    video: selectedVideo ? URL.createObjectURL(selectedVideo) : "",
    likes: [],
    comments: [],
    bookmarks: [],
    time: Date.now()
  });

  save();
  closeModal("uploadModal");
  page = "home";
  goHome();
  toast("Your post is live in this browser!");
}

function openEdit() {
  const user = me();
  if (!user) return;
  document.getElementById("editDisplayName").value = user.displayName || "";
  document.getElementById("editBio").value = user.bio || "";
  openModal("editModal");
}

function saveProfile() {
  const user = me();
  if (!user) return;
  user.displayName = document.getElementById("editDisplayName").value.trim();
  user.bio = document.getElementById("editBio").value.trim();
  save();
  closeModal("editModal");
  renderProfile(currentUser);
  toast("Profile updated.");
}

function toggleAuthMode() {
  authMode = authMode === "login" ? "signup" : "login";
  document.getElementById("authTitle").textContent =
    authMode === "login" ? "Welcome to Loop" : "Create your account";
  document.getElementById("authSwitch").textContent =
    authMode === "login" ? "Need an account? Sign up" : "Already have an account? Log in";
}

async function authenticate() {
  const username = document.getElementById("authUsername").value.trim().toLowerCase();
  const password = document.getElementById("authPassword").value;

  if (!/^[a-z0-9_]{3,20}$/.test(username))
    return toast("Username must be 3-20 letters, numbers or underscores.");
  if (password.length < 4) return toast("Password must be at least 4 characters.");

  let user = account(username);

  if (authMode === "signup") {
    if (user) return toast("Username already exists.");
    user = {
      username,
      password,
      displayName: username,
      bio: "",
      verified: false,
      following: []
    };
    data.accounts.push(user);
  } else {
    if (!user || user.password !== password)
      return toast("Incorrect username or password.");
  }

  currentUser = username;
  save();
  closeModal("authModal");
  updateHeader();
  goHome();
  toast("Welcome to Loop!");
}

function logout() {
  currentUser = null;
  page = "home";
  goHome();
  toast("Logged out.");
}

function clearMyData() {
  if (!currentUser || !confirm("Delete your local account and posts?")) return;
  const username = currentUser;
  data.accounts = data.accounts.filter(a => a.username !== username);
  data.posts = data.posts.filter(p => p.username !== username);
  data.accounts.forEach(a => {
    a.following = (a.following || []).filter(n => n !== username);
  });
  currentUser = null;
  save();
  goHome();
  toast("Local account deleted.");
}

function searchContent(value) {
  const query = value.trim().toLowerCase();
  if (!query) return;
  page = "search";
  setTitle("Search", `Results for "${value}"`);
  const foundAccounts = data.accounts.filter(a =>
    a.username.includes(query) || (a.displayName || "").toLowerCase().includes(query)
  );
  const foundPosts = data.posts.filter(p => p.caption.toLowerCase().includes(query));

  document.getElementById("app").innerHTML =
    foundAccounts.map(a => `
      <div class="creator-card">
        <strong>${esc(a.displayName || a.username)}${badge(a)}</strong>
        <p class="muted">@${esc(a.username)}</p>
        <button class="secondary" onclick="openCreator('${esc(a.username)}')">View profile</button>
      </div>`).join("") +
    foundPosts.map(postCard).join("") ||
    "<p class='muted'>No results found.</p>";
}

function init() {
  updateHeader();
  goHome();
}

init();
