
const STORAGE_KEY = "loop_05_data";

let page = "home";
let currentUser = null;
let authMode = "login";
let selectedVideo = null;
let activeCommentPost = null;
let toastTimer = null;
let searchTimer = null;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.accounts) && Array.isArray(saved.posts)) {
      saved.notifications ||= [];
      return saved;
    }
  } catch (error) {
    console.warn("Could not load Loop data:", error);
  }

  return { accounts: [], posts: [], notifications: [] };
}

let data = loadData();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    toast("Storage is full. Try removing some posts.");
    return false;
  }
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function getAccount(username) {
  return data.accounts.find(user => user.username === username);
}

function getMe() {
  return getAccount(currentUser);
}

function verifiedBadge(user) {
  return user && user.verified
    ? '<span class="verified-badge" title="Loop demo verified">✓</span>'
    : "";
}

function toast(message) {
  const element = document.getElementById("toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("show"), 2500);
}

function setTitle(title, description = "") {
  document.getElementById("pageTitle").innerHTML =
    `<h1>${escapeHTML(title)}</h1><p>${escapeHTML(description)}</p>`;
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
  if (currentUser && getMe()) return true;
  currentUser = null;
  openModal("authModal");
  return false;
}

function goHome() {
  page = "home";
  document.getElementById("searchInput").value = "";
  setTitle("For You", "Your corner of the internet.");
  render();
}

function showFollowing() {
  if (!requireLogin()) return;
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
  if (!username) {
    requireLogin();
    return;
  }

  page = "profile";
  setTitle("Profile", "Your Loop identity.");
  renderProfile(username);
}

function showNotifications() {
  if (!requireLogin()) return;

  page = "notifications";
  setTitle("Notifications", "Your latest activity.");

  const notifications = data.notifications
    .filter(item => item.to === currentUser)
    .slice()
    .reverse();

  document.getElementById("app").innerHTML = notifications.length
    ? notifications.map(item => `
        <div class="notification">
          ${escapeHTML(item.message)}
          <p class="muted">${new Date(item.time).toLocaleString()}</p>
        </div>
      `).join("")
    : '<p class="muted">No notifications yet.</p>';
}

function showSettings() {
  page = "settings";
  setTitle("Settings", "Manage your Loop account.");

  document.getElementById("app").innerHTML = `
    <div class="profile-card">
      <h3>Account</h3>
      <p class="muted">Signed in as ${escapeHTML(currentUser || "Guest")}</p>
      ${currentUser
        ? '<button class="secondary" onclick="logout()">Log out</button>'
        : '<button class="primary" onclick="openAuth()">Log in or sign up</button>'}
    </div>
    <div class="profile-card">
      <h3>Local data</h3>
      <p class="muted">Your demo account and posts are stored in this browser only.</p>
      ${currentUser
        ? '<button class="secondary" onclick="clearMyData()">Delete my local account</button>'
        : ""}
    </div>
  `;
}

function render() {
  updateHeader();
  const app = document.getElementById("app");

  if (page === "discover") {
    const creators = data.accounts.filter(user => user.username !== currentUser);

    app.innerHTML = creators.length
      ? creators.map(user => `
          <div class="creator-card">
            <div class="profile-header">
              <div class="avatar">${escapeHTML(user.username[0].toUpperCase())}</div>
              <div>
                <strong>${escapeHTML(user.displayName || user.username)}${verifiedBadge(user)}</strong>
                <p class="muted">@${escapeHTML(user.username)}</p>
              </div>
            </div>
            <button class="secondary" onclick="openCreator('${escapeHTML(user.username)}')">View</button>
          </div>
        `).join("")
      : '<p class="muted">No creators yet. Create another account to discover creators.</p>';
    return;
  }

  if (page === "following") {
    const following = getMe()?.following || [];
    const posts = data.posts.filter(post => following.includes(post.username));
    app.innerHTML = renderPosts(posts);
    return;
  }

  if (page === "home") {
    app.innerHTML = renderPosts(data.posts);
  }
}

function renderPosts(posts) {
  const ordered = posts.slice().sort((a, b) => b.time - a.time);

  if (!ordered.length) {
    return '<div class="profile-card"><h3>Nothing here yet</h3><p class="muted">Create a post and start your Loop journey.</p><button class="primary" onclick="openUpload()">Create a post</button></div>';
  }

  return ordered.map(postCard).join("");
}

function postCard(post) {
  const creator = getAccount(post.username);
  const likes = post.likes || [];
  const comments = post.comments || [];
  const bookmarks = post.bookmarks || [];

  const liked = currentUser && likes.includes(currentUser);
  const bookmarked = currentUser && bookmarks.includes(currentUser);

  return `
    <article class="post">
      <div class="post-header">
        <button class="avatar" onclick="openCreator('${escapeHTML(post.username)}')">
          ${escapeHTML(post.username[0].toUpperCase())}
        </button>
        <div>
          <div class="username">
            <span onclick="openCreator('${escapeHTML(post.username)}')">
              ${escapeHTML(creator?.displayName || post.username)}
            </span>
            ${verifiedBadge(creator)}
          </div>
          <small class="muted">@${escapeHTML(post.username)} · ${new Date(post.time).toLocaleDateString()}</small>
        </div>
      </div>

      ${post.caption ? `<p class="post-caption">${escapeHTML(post.caption)}</p>` : ""}
      ${post.video ? `<video controls playsinline preload="metadata" src="${escapeHTML(post.video)}"></video>` : ""}

      <div class="post-actions">
        <button onclick="likePost('${post.id}')">${liked ? "♥" : "♡"} ${likes.length}</button>
        <button onclick="openComments('${post.id}')">Comment ${comments.length}</button>
        <button onclick="bookmarkPost('${post.id}')">${bookmarked ? "★ Saved" : "☆ Save"}</button>
        <button onclick="sharePost('${post.id}')">Share</button>
        ${currentUser === post.username
          ? `<button onclick="deletePost('${post.id}')">Delete</button>`
          : `<button onclick="reportPost('${post.id}')">Report</button>`}
      </div>
    </article>
  `;
}

function openCreator(username) {
  page = "profile";
  setTitle("Creator profile", "Explore this Loop creator.");
  renderProfile(username);
}

function renderProfile(username) {
  const user = getAccount(username);
  const app = document.getElementById("app");

  if (!user) {
    app.innerHTML = '<p class="muted">Creator not found.</p>';
    return;
  }

  const posts = data.posts.filter(post => post.username === username);
  const isMe = username === currentUser;
  const following = getMe()?.following || [];
  const followers = data.accounts.filter(a => (a.following || []).includes(username)).length;

  app.innerHTML = `
    <div class="profile-card">
      <div class="profile-header">
        <div class="avatar profile-avatar">${escapeHTML(username[0].toUpperCase())}</div>
        <div>
          <h2>${escapeHTML(user.displayName || username)}${verifiedBadge(user)}</h2>
          <p class="muted">@${escapeHTML(username)}</p>
        </div>
      </div>

      <p>${escapeHTML(user.bio || "No bio yet.")}</p>

      <div class="profile-stats">
        <span><strong>${posts.length}</strong> posts</span>
        <span><strong>${followers}</strong> followers</span>
        <span><strong>${(user.following || []).length}</strong> following</span>
      </div>

      ${isMe
        ? `<button class="secondary" onclick="openEdit()">Edit profile</button>
           <button class="secondary" onclick="toggleVerification()">
             ${user.verified ? "Remove demo badge" : "Enable demo badge"}
           </button>`
        : `<button class="primary" onclick="toggleFollow('${escapeHTML(username)}')">
             ${following.includes(username) ? "Unfollow" : "Follow"}
           </button>`}
    </div>

    ${renderPosts(posts)}
  `;
}

function toggleVerification() {
  if (!requireLogin()) return;

  const user = getMe();
  user.verified = !user.verified;
  save();
  renderProfile(currentUser);
  toast(user.verified ? "Demo badge enabled!" : "Demo badge removed.");
}

function toggleFollow(username) {
  if (!requireLogin()) return;

  const user = getMe();
  if (username === currentUser) return;

  user.following ||= [];
  const index = user.following.indexOf(username);

  if (index >= 0) {
    user.following.splice(index, 1);
    toast("Unfollowed.");
  } else {
    user.following.push(username);
    notify(username, `${currentUser} followed you.`);
    toast("Following!");
  }

  save();
  renderProfile(username);
}

function notify(to, message) {
  data.notifications.push({
    to,
    message,
    time: Date.now()
  });
}

function likePost(id) {
  if (!requireLogin()) return;

  const post = data.posts.find(item => item.id === id);
  if (!post) return;

  post.likes ||= [];
  const index = post.likes.indexOf(currentUser);

  if (index >= 0) {
    post.likes.splice(index, 1);
  } else {
    post.likes.push(currentUser);
    if (post.username !== currentUser) {
      notify(post.username, `${currentUser} liked your post.`);
    }
  }

  save();
  refreshCurrentPage();
}

function bookmarkPost(id) {
  if (!requireLogin()) return;

  const post = data.posts.find(item => item.id === id);
  if (!post) return;

  post.bookmarks ||= [];
  const index = post.bookmarks.indexOf(currentUser);

  if (index >= 0) {
    post.bookmarks.splice(index, 1);
    toast("Removed from saved posts.");
  } else {
    post.bookmarks.push(currentUser);
    toast("Post saved.");
  }

  save();
  refreshCurrentPage();
}

function openComments(id) {
  const post = data.posts.find(item => item.id === id);
  if (!post) return;

  activeCommentPost = id;
  post.comments ||= [];

  document.getElementById("commentsList").innerHTML =
    post.comments.length
      ? post.comments.map(comment => `
          <p><strong>${escapeHTML(comment.username)}</strong>: ${escapeHTML(comment.text)}</p>
        `).join("")
      : '<p class="muted">No comments yet. Start the conversation.</p>';

  document.getElementById("commentInput").value = "";
  openModal("commentsModal");
}

function submitComment() {
  if (!requireLogin()) return;

  const input = document.getElementById("commentInput");
  const text = input.value.trim();
  if (!text) return toast("Write a comment first.");

  const post = data.posts.find(item => item.id === activeCommentPost);
  if (!post) return;

  post.comments ||= [];
  post.comments.push({ username: currentUser, text });

  if (post.username !== currentUser) {
    notify(post.username, `${currentUser} commented on your post.`);
  }

  save();
  openComments(activeCommentPost);
  refreshCurrentPage();
}

function deletePost(id) {
  const post = data.posts.find(item => item.id === id);
  if (!post || post.username !== currentUser) return;

  if (!confirm("Delete this post?")) return;

  data.posts = data.posts.filter(item => item.id !== id);
  save();
  refreshCurrentPage();
  toast("Post deleted.");
}

function reportPost(id) {
  if (!requireLogin()) return;
  toast("Report recorded in this demo only.");
}

async function sharePost(id) {
  const url = location.href.split("?")[0] + "?post=" + encodeURIComponent(id);

  try {
    if (navigator.share) {
      await navigator.share({ title: "Loop post", url });
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      toast("Link copied!");
    } else {
      prompt("Copy this link:", url);
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      prompt("Copy this link:", url);
    }
  }
}

function openUpload() {
  if (!requireLogin()) return;

  selectedVideo = null;
  document.getElementById("postCaption").value = "";
  document.getElementById("postVideo").value = "";
  document.getElementById("fileName").textContent = "No video selected";
  openModal("uploadModal");
}

document.getElementById("postVideo").addEventListener("change", event => {
  selectedVideo = event.target.files?.[0] || null;

  document.getElementById("fileName").textContent =
    selectedVideo ? selectedVideo.name : "No video selected";
});

function createPost() {
  if (!requireLogin()) return;

  const caption = document.getElementById("postCaption").value.trim();

  if (!caption && !selectedVideo) {
    toast("Add a caption or choose a video.");
    return;
  }

  let videoURL = "";

  if (selectedVideo) {
    if (!selectedVideo.type.startsWith("video/")) {
      toast("Please choose a video file.");
      return;
    }

    videoURL = URL.createObjectURL(selectedVideo);
  }

  data.posts.push({
    id: crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2),
    username: currentUser,
    caption,
    video: videoURL,
    likes: [],
    comments: [],
    bookmarks: [],
    time: Date.now()
  });

  save();
  closeModal("uploadModal");
  goHome();
  toast("Post created!");
}

function openEdit() {
  const user = getMe();
  if (!user) return;

  document.getElementById("editDisplayName").value = user.displayName || "";
  document.getElementById("editBio").value = user.bio || "";
  openModal("editModal");
}

function saveProfile() {
  const user = getMe();
  if (!user) return;

  user.displayName =
    document.getElementById("editDisplayName").value.trim().slice(0, 40);

  user.bio =
    document.getElementById("editBio").value.trim().slice(0, 160);

  save();
  closeModal("editModal");
  renderProfile(currentUser);
  toast("Profile updated!");
}

function openAuth() {
  openModal("authModal");
}

function toggleAuthMode() {
  authMode = authMode === "login" ? "signup" : "login";

  document.getElementById("authTitle").textContent =
    authMode === "login" ? "Welcome to Loop" : "Create your account";

  document.getElementById("authSwitch").textContent =
    authMode === "login"
      ? "Need an account? Sign up"
      : "Already have an account? Log in";

  document.getElementById("authPassword").value = "";
}

function authenticate() {
  const username = document.getElementById("authUsername").value
    .trim().toLowerCase();

  const password = document.getElementById("authPassword").value;

  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    toast("Username: 3-20 letters, numbers or underscores.");
    return;
  }

  if (password.length < 4) {
    toast("Password must be at least 4 characters.");
    return;
  }

  let user = getAccount(username);

  if (authMode === "signup") {
    if (user) {
      toast("That username already exists.");
      return;
    }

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
    if (!user || user.password !== password) {
      toast("Incorrect username or password.");
      return;
    }
  }

  currentUser = username;
  save();

  document.getElementById("authPassword").value = "";
  closeModal("authModal");
  goHome();
  toast("Welcome to Loop!");
}

function logout() {
  currentUser = null;
  goHome();
  toast("Logged out.");
}

function clearMyData() {
  if (!currentUser) return;

  if (!confirm("Delete your local account and posts?")) return;

  const username = currentUser;

  data.accounts = data.accounts.filter(user => user.username !== username);
  data.posts = data.posts.filter(post => post.username !== username);
  data.notifications = data.notifications.filter(item => item.to !== username);

  data.accounts.forEach(user => {
    user.following = (user.following || []).filter(name => name !== username);
  });

  currentUser = null;
  save();
  goHome();
  toast("Local account deleted.");
}

function searchContent(value) {
  clearTimeout(searchTimer);

  searchTimer = setTimeout(() => {
    const query = value.trim().toLowerCase();

    if (!query) {
      goHome();
      return;
    }

    page = "search";
    setTitle("Search", `Results for "${value}"`);

    const foundAccounts = data.accounts.filter(user =>
      user.username.includes(query) ||
      (user.displayName || "").toLowerCase().includes(query)
    );

    const foundPosts = data.posts.filter(post =>
      (post.caption || "").toLowerCase().includes(query)
    );

    const accountHTML = foundAccounts.map(user => `
      <div class="creator-card">
        <strong>${escapeHTML(user.displayName || user.username)}${verifiedBadge(user)}</strong>
        <span class="muted">@${escapeHTML(user.username)}</span>
        <button class="secondary" onclick="openCreator('${escapeHTML(user.username)}')">View profile</button>
      </div>
    `).join("");

    const postHTML = renderPosts(foundPosts);

    document.getElementById("app").innerHTML =
      accountHTML + (foundPosts.length ? postHTML : "");

    if (!foundAccounts.length && !foundPosts.length) {
      document.getElementById("app").innerHTML =
        '<p class="muted">No results found.</p>';
    }
  }, 150);
}

function refreshCurrentPage() {
  if (page === "profile") {
    renderProfile(currentUser);
  } else if (page === "notifications") {
    showNotifications();
  } else if (page === "settings") {
    showSettings();
  } else if (page === "search") {
    searchContent(document.getElementById("searchInput").value);
  } else {
    render();
  }
}

function init() {
  updateHeader();
  goHome();
}

init();
