
"use strict";

/* LOOP 1.0 ADMIN EDITION
   Browser-local demonstration. Admin permissions are not secure authentication.
*/

const DB_KEY = "loop_1_0_data";
const CURRENT_KEY = "loop_1_0_current";
const ADMIN_ID = "u_loop_admin";
const MAX_IMAGE_SIZE = 1200000;

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const starterUsers = [
  {
    id: ADMIN_ID,
    name: "Loop",
    username: "loop",
    bio: "Official Loop account. Managing the community.",
    avatar: "",
    verified: true,
    role: "admin",
    banned: false,
    following: [],
    blocked: []
  },
  {
    id: "u_demo2",
    name: "Pixel Planet",
    username: "pixelplanet",
    bio: "Design, creativity and pixels.",
    avatar: "",
    verified: false,
    role: "user",
    banned: false,
    following: [],
    blocked: []
  },
  {
    id: "u_demo3",
    name: "Daily Discoveries",
    username: "discoverdaily",
    bio: "Interesting things from around the web.",
    avatar: "",
    verified: false,
    role: "user",
    banned: false,
    following: [],
    blocked: []
  }
];

function defaultData() {
  return {
    users: starterUsers.map(u => ({...u, following: [], blocked: []})),
    posts: [
      {id:"p_welcome",userId:ADMIN_ID,text:"Welcome to Loop 1.0! This is the official Loop account. Share your ideas, photos and moments.",image:"",likes:[],comments:[],savedBy:[],reports:[],createdAt:Date.now()-50000},
      {id:"p_pixel",userId:"u_demo2",text:"A fresh start deserves a fresh canvas. What are you creating today?",image:"",likes:[],comments:[],savedBy:[],reports:[],createdAt:Date.now()-120000},
      {id:"p_daily",userId:"u_demo3",text:"Small discoveries can make an ordinary day interesting.",image:"",likes:[],comments:[],savedBy:[],reports:[],createdAt:Date.now()-240000}
    ],
    notifications: []
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY));
    if (!saved || !Array.isArray(saved.users) || !Array.isArray(saved.posts)) return defaultData();

    const data = {
      users: saved.users,
      posts: saved.posts,
      notifications: Array.isArray(saved.notifications) ? saved.notifications : []
    };

    // Migrate older Loop data and ensure the official admin profile exists.
    for (const starter of starterUsers) {
      if (!data.users.some(u => u.id === starter.id)) {
        data.users.push({...starter, following: [], blocked: []});
      }
    }

    data.users.forEach(user => {
      user.following ||= [];
      user.blocked ||= [];
      user.role = user.id === ADMIN_ID ? "admin" : "user";
      user.banned = !!user.banned;
      user.verified = !!user.verified;
    });

    data.posts.forEach(post => {
      post.likes ||= [];
      post.comments ||= [];
      post.savedBy ||= [];
      post.reports ||= [];
    });

    return data;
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
    toast("Browser storage is full. Remove some images or posts.");
  }
}

function uid(prefix="id") {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

function escapeHTML(value="") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function getUser(id) { return db.users.find(u => u.id === id); }
function me() { return getUser(currentUserId); }
function isAdmin() { return currentUserId === ADMIN_ID && me()?.role === "admin"; }

function avatar(user, cls="avatar") {
  if (!user) return `<div class="${cls}">?</div>`;
  if (user.avatar) return `<img class="${cls}" src="${user.avatar}" alt="">`;
  return `<div class="${cls}">${escapeHTML((user.name || "?").slice(0,1).toUpperCase())}</div>`;
}

function badge(user) {
  return user?.verified ? `<span class="verified-badge" title="Verified on this local demo">✓</span>` : "";
}

function timeAgo(time) {
  const seconds = Math.max(0, Math.floor((Date.now()-time)/1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return Math.floor(seconds/60)+"m ago";
  if (seconds < 86400) return Math.floor(seconds/3600)+"h ago";
  if (seconds < 604800) return Math.floor(seconds/86400)+"d ago";
  return new Date(time).toLocaleDateString();
}

function toast(message) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  $("#toastContainer").append(el);
  setTimeout(() => el.remove(), 2800);
}

function openModal(id) { $("#"+id).classList.add("open"); }
function closeModal(id) { $("#"+id).classList.remove("open"); }

function requireProfile() {
  if (!me()) { openModal("authModal"); return false; }
  if (me().banned) { showBannedScreen(); return false; }
  return true;
}

function showBannedScreen() {
  currentPage = "banned";
  $("#pageEyebrow").textContent = "ACCOUNT STATUS";
  $("#pageTitle").textContent = "Account suspended";
  $("#pageContent").innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">⊘</div>
      <h3>This account has been banned</h3>
      <p>This local profile cannot create posts or interact with Loop.</p>
      <button class="danger-button" id="switchProfile">Switch profile</button>
    </div>`;
}

function addNotification(userId, message, fromUserId) {
  if (!userId || userId === fromUserId) return;
  db.notifications.unshift({
    id:uid("n"),userId,fromUserId,message,createdAt:Date.now(),read:false
  });
  db.notifications = db.notifications.slice(0,150);
}

function followerCount(id) {
  return db.users.filter(u => (u.following||[]).includes(id)).length;
}

function isFollowing(id) {
  return !!me()?.following?.includes(id);
}

function updateShell() {
  const user = me();
  $("#sidebarUser").innerHTML = user
    ? `${avatar(user)}<div><strong>${escapeHTML(user.name)} ${badge(user)}</strong><small>@${escapeHTML(user.username)}</small></div>`
    : `<div class="avatar">?</div><div><strong>Guest profile</strong><small>Create a local profile</small></div>`;

  $("#topAvatar").textContent = user ? user.name.slice(0,1).toUpperCase() : "?";
  $("#topAvatar").style.backgroundImage = user?.avatar ? `url("${user.avatar}")` : "";
  $("#topAvatar").style.backgroundSize = "cover";
  if (user?.avatar) $("#topAvatar").textContent = "";

  $("#adminNav").hidden = !isAdmin();

  const unread = db.notifications.filter(n => n.userId === currentUserId && !n.read).length;
  $("#notificationDot").style.display = unread ? "inline-block" : "none";
}

const pageTitles = {
  home:["YOUR DAILY FEED","Home"],
  explore:["FIND YOUR NEXT LOOP","Explore"],
  following:["PEOPLE YOU FOLLOW","Following"],
  saved:["YOUR COLLECTION","Saved posts"],
  notifications:["WHAT'S HAPPENING","Notifications"],
  profile:["YOUR CORNER OF LOOP","My profile"],
  settings:["MAKE LOOP YOURS","Settings"],
  admin:["OFFICIAL LOOP CONTROL CENTER","Admin Dashboard"],
  search:["SEARCH LOOP","Search results"]
};

function setPage(page) {
  if (page === "admin" && !isAdmin()) {
    toast("Admin access only.");
    return;
  }
  if (me()?.banned && page !== "settings") {
    showBannedScreen();
    return;
  }
  currentPage = page;
  $("#pageEyebrow").textContent = pageTitles[page]?.[0] || "LOOP";
  $("#pageTitle").textContent = pageTitles[page]?.[1] || "Loop";

  $$(".nav-item[data-page],.mobile-nav button[data-page]").forEach(b => {
    b.classList.toggle("active", b.dataset.page === page);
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
  else if (currentPage === "admin") renderAdmin();
  else if (currentPage === "search") renderSearch(exploreQuery);
  renderSidebarExtras();
}

function renderSidebarExtras() {
  const tags = {};
  db.posts.forEach(p => (p.text.match(/#[a-z0-9_]+/gi)||[]).forEach(t => tags[t.toLowerCase()] = (tags[t.toLowerCase()]||0)+1));
  const trending = Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,3);
  $("#trendingList").innerHTML = trending.length
    ? trending.map(([tag,count])=>`<div class="trend"><small>Trending topic</small><strong>${escapeHTML(tag)}</strong><small>${count} posts</small></div>`).join("")
    : `<div class="muted" style="font-size:12px">Topics will appear as people post.</div>`;

  const suggestions = db.users.filter(u=>u.id!==currentUserId&&!isFollowing(u.id)&&!me()?.blocked?.includes(u.id)&&!u.banned).slice(0,3);
  $("#suggestedUsers").innerHTML = suggestions.length
    ? suggestions.map(u=>`<div class="suggested">${avatar(u)}<div class="suggested-info"><strong>${escapeHTML(u.name)} ${badge(u)}</strong><small>@${escapeHTML(u.username)}</small></div><button class="follow-button" data-follow="${u.id}">Follow</button></div>`).join("")
    : `<div class="muted" style="font-size:12px">You're all caught up.</div>`;
}

function visiblePosts(posts) {
  const blocked = me()?.blocked || [];
  return posts.filter(p => {
    const author = getUser(p.userId);
    return author && !author.banned && !blocked.includes(author.id) && !(author.blocked||[]).includes(currentUserId);
  });
}

function renderPost(post) {
  const author = getUser(post.userId);
  if (!author) return "";
  const liked = post.likes.includes(currentUserId);
  const saved = post.savedBy.includes(currentUserId);
  return `
    <article class="post-card" data-post="${post.id}">
      <div class="post-head">${avatar(author)}
        <div class="post-author">
          <strong><button class="text-link" data-view-user="${author.id}">${escapeHTML(author.name)}</button>${badge(author)}</strong>
          <small>@${escapeHTML(author.username)} · ${timeAgo(post.createdAt)}</small>
        </div>
        <button class="post-menu" data-post-menu="${post.id}">···</button>
      </div>
      ${post.text ? `<div class="post-text">${escapeHTML(post.text)}</div>` : ""}
      ${post.image ? `<img class="post-image" src="${post.image}" alt="Post image" loading="lazy">` : ""}
      <div class="post-stats"><span>${post.likes.length} likes</span><span>${post.comments.length} comments</span></div>
      <div class="post-actions">
        <button class="action-button ${liked?"liked":""}" data-like="${post.id}">${liked?"♥ Liked":"♡ Like"}</button>
        <button class="action-button" data-comment="${post.id}">▢ Comment</button>
        <button class="action-button ${saved?"saved":""}" data-save="${post.id}">${saved?"▣ Saved":"▢ Save"}</button>
        <button class="action-button" data-share="${post.id}">↗ Share</button>
      </div>
    </article>`;
}

function emptyState(icon,title,description,buttonText="",action="") {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${title}</h3><p>${description}</p>${buttonText?`<button class="primary-button" ${action}>${buttonText}</button>`:""}</div>`;
}

function renderHome() {
  const posts = visiblePosts([...db.posts].sort((a,b)=>b.createdAt-a.createdAt));
  $("#pageContent").innerHTML = `
    <div class="feed-tabs"><button class="feed-tab active" data-feed="for-you">For you</button><button class="feed-tab" data-feed="latest">Latest</button></div>
    <button class="post-card quick-create" id="quickCreate" style="width:100%;text-align:left;color:var(--muted)">${avatar(me())}<span style="margin-left:10px">What's happening in your loop?</span></button>
    <div id="homePosts">${posts.map(renderPost).join("")||emptyState("⌁","Your feed is quiet","Create a post to get started.","Create post",'id="emptyCreate"')}</div>`;
}

function renderExplore() {
  $("#pageContent").innerHTML = `
    <div class="side-card"><div class="eyebrow">DISCOVER</div><input class="field" id="exploreSearch" placeholder="Search profiles and posts..." value="${escapeHTML(exploreQuery)}"></div>
    <div id="exploreResults">${visiblePosts([...db.posts].sort((a,b)=>b.likes.length-a.likes.length)).map(renderPost).join("")}</div>`;
}

function renderFollowing() {
  const ids = me()?.following || [];
  const posts = visiblePosts(db.posts.filter(p=>ids.includes(p.userId)).sort((a,b)=>b.createdAt-a.createdAt));
  $("#pageContent").innerHTML = posts.length ? posts.map(renderPost).join("") : emptyState("◎","Your Following feed is empty","Follow creators to see their posts here.","Explore creators","data-go-explore");
}

function renderSaved() {
  const posts = visiblePosts(db.posts.filter(p=>p.savedBy.includes(currentUserId)).sort((a,b)=>b.createdAt-a.createdAt));
  $("#pageContent").innerHTML = posts.length ? posts.map(renderPost).join("") : emptyState("▣","Nothing saved yet","Save posts to keep them here.");
}

function renderNotifications() {
  const list = db.notifications.filter(n=>n.userId===currentUserId);
  list.forEach(n=>n.read=true);
  saveData();
  $("#pageContent").innerHTML = list.length
    ? `<div class="post-card">${list.map(n=>{const sender=getUser(n.fromUserId);return `<div class="notification-item">${avatar(sender)}<div><p><strong>${escapeHTML(sender?.name||"Loop")}</strong> ${escapeHTML(n.message)}</p><small>${timeAgo(n.createdAt)}</small></div></div>`}).join("")}</div>`
    : emptyState("♧","All quiet here","Your notifications will appear here.");
}

function renderProfile() {
  const user = me();
  if (!user) {
    $("#pageContent").innerHTML = emptyState("◉","Create your profile","Set up a local profile to start using Loop.","Create profile",'id="startProfile"');
    return;
  }
  const posts = db.posts.filter(p=>p.userId===user.id).sort((a,b)=>b.createdAt-a.createdAt);
  const filtered = profileTab==="posts" ? posts : posts.filter(p=>p.image);
  $("#pageContent").innerHTML = `
    <div class="profile-cover"></div><div class="profile-panel">
      <div class="profile-top">${avatar(user)}<button class="follow-button" id="editProfileButton">Edit profile</button></div>
      <div class="profile-name">${escapeHTML(user.name)} ${badge(user)}</div><div class="profile-handle">@${escapeHTML(user.username)}</div>
      <div class="profile-bio">${escapeHTML(user.bio||"No bio yet.")}</div>
      <div class="profile-stats"><span><strong>${posts.length}</strong> posts</span><span><strong>${followerCount(user.id)}</strong> followers</span><span><strong>${user.following.length}</strong> following</span></div>
    </div>
    <div class="profile-tabs"><button class="${profileTab==="posts"?"active":""}" data-profile-tab="posts">Posts</button><button class="${profileTab==="media"?"active":""}" data-profile-tab="media">Media</button></div>
    ${filtered.map(renderPost).join("")||emptyState("▧","Nothing here yet","Your posts will appear here.","Create a post",'id="emptyCreate"')}`;
}

function renderSettings() {
  $("#pageContent").innerHTML = `
    <section class="settings-card"><h3>Account</h3><p>Your profile is stored locally in this browser.</p>
      <div class="settings-row"><span>Profile</span><button class="follow-button" id="editProfileButton">Edit profile</button></div>
      <div class="settings-row"><span>Username</span><strong>@${escapeHTML(me()?.username||"guest")}</strong></div>
    </section>
    <section class="settings-card"><h3>Privacy and safety</h3><p>These controls affect this browser only.</p>
      <div class="settings-row"><span>Blocked profiles</span><strong>${me()?.blocked?.length||0}</strong></div>
      <div class="settings-row"><span>Community guidelines</span><button class="follow-button" id="guidelinesButton">Read rules</button></div>
    </section>
    <section class="settings-card"><h3>Local storage</h3><p>Export a backup before resetting. Clearing browser data can erase your profile and posts.</p>
      <div class="settings-row"><span>Download backup</span><button class="follow-button" id="exportButton">Export JSON</button></div>
      <div class="settings-row"><span>Restore backup</span><label class="follow-button">Import JSON<input id="importBackup" type="file" accept="application/json" hidden></label></div>
      <div class="settings-row"><span>Reset Loop data</span><button class="danger-button" id="resetButton">Reset data</button></div>
    </section>
    <section class="settings-card"><h3>About Loop 1.0</h3><p>GitHub Pages local demo. No shared accounts, server authentication or cross-device feeds.</p></section>
    <button class="danger-button" id="logoutButton">Switch local profile</button>`;
}

function renderSearch(query) {
  const q = query.trim().toLowerCase();
  const users = db.users.filter(u=>!u.banned&&(u.name.toLowerCase().includes(q)||u.username.includes(q)));
  const posts = visiblePosts(db.posts.filter(p=>p.text.toLowerCase().includes(q)));
  $("#pageContent").innerHTML = `
    <input class="field" id="searchPageInput" placeholder="Search Loop..." value="${escapeHTML(query)}">
    <h3>People</h3>
    ${users.map(u=>`<div class="suggested">${avatar(u)}<div class="suggested-info"><strong>${escapeHTML(u.name)} ${badge(u)}</strong><small>@${escapeHTML(u.username)}</small></div>${u.id!==currentUserId?`<button class="follow-button" data-follow="${u.id}">${isFollowing(u.id)?"Following":"Follow"}</button>`:""}</div>`).join("")||`<p class="muted">No matching profiles.</p>`}
    <h3 style="margin-top:25px">Posts</h3>${posts.map(renderPost).join("")||`<p class="muted">No matching posts.</p>`}`;
}

/* ADMIN DASHBOARD */

function renderAdmin() {
  if (!isAdmin()) return setPage("home");

  const users = db.users.filter(u=>u.id!==ADMIN_ID);
  const banned = users.filter(u=>u.banned).length;
  const verified = users.filter(u=>u.verified).length;
  const reports = db.posts.flatMap(post=>(post.reports||[]).map(report=>({post,report})));

  $("#pageContent").innerHTML = `
    <div class="admin-hero">
      <div class="admin-label">◆ OFFICIAL ADMINISTRATION</div>
      <h2>Welcome, Loop Admin.</h2>
      <p>Manage local profiles, verification, posts and community reports.</p>
    </div>
    <div class="admin-stats">
      <div class="admin-stat"><strong>${db.users.length}</strong><span>Total profiles</span></div>
      <div class="admin-stat"><strong>${verified}</strong><span>Verified profiles</span></div>
      <div class="admin-stat"><strong>${banned}</strong><span>Banned profiles</span></div>
    </div>

    <section class="admin-card">
      <div class="admin-section-title"><h3>Account management</h3><span class="admin-tag">USERS</span></div>
      <input class="field" id="adminUserSearch" placeholder="Find a username...">
      <div id="adminUsersList">${renderAdminUsers(users)}</div>
    </section>

    <section class="admin-card">
      <div class="admin-section-title"><h3>Reported posts</h3><span class="admin-tag">${reports.length} REPORTS</span></div>
      <div id="adminReportsList">${renderAdminReports(reports)}</div>
    </section>

    <section class="admin-card">
      <div class="admin-section-title"><h3>Post management</h3><span class="admin-tag">${db.posts.length} POSTS</span></div>
      <div id="adminPostsList">${renderAdminPosts()}</div>
    </section>

    <section class="admin-card">
      <h3>Admin information</h3>
      <p>You are signed in as <strong>@loop</strong>. The admin account cannot be banned, deleted or unverified through this dashboard.</p>
      <p>These controls only modify this browser's local data. They do not moderate other visitors' browsers.</p>
    </section>`;
}

function renderAdminUsers(users) {
  if (!users.length) return `<p class="muted">No other profiles yet.</p>`;
  return users.map(u=>`
    <div class="admin-user" data-admin-user-row="${u.id}">
      ${avatar(u)}
      <div class="admin-user-info">
        <strong>${escapeHTML(u.name)} ${badge(u)}</strong>
        <small>@${escapeHTML(u.username)} · ${u.banned?"BANNED":u.role==="admin"?"ADMIN":"USER"}</small>
      </div>
      <div class="admin-actions">
        <button class="follow-button" data-admin-verify="${u.id}">${u.verified?"Unverify":"Verify"}</button>
        <button class="${u.banned?"follow-button":"danger-button"}" data-admin-ban="${u.id}">${u.banned?"Unban":"Ban"}</button>
      </div>
    </div>`).join("");
}

function renderAdminReports(reports) {
  if (!reports.length) return `<p class="muted">No reports have been submitted in this browser.</p>`;
  return reports.map(({post,report})=>`
    <div class="report-row">
      <strong>Post by @${escapeHTML(getUser(post.userId)?.username||"unknown")}</strong>
      <p>Reason: ${escapeHTML(report.reason||"No reason supplied")}</p>
      <p>${escapeHTML(post.text||"Image post")}</p>
      <div class="admin-actions">
        <button class="danger-button" data-admin-delete="${post.id}">Remove post</button>
        <button class="follow-button" data-admin-clear-report="${post.id}">Dismiss reports</button>
      </div>
    </div>`).join("");
}

function renderAdminPosts() {
  if (!db.posts.length) return `<p class="muted">No posts available.</p>`;
  return [...db.posts].sort((a,b)=>b.createdAt-a.createdAt).slice(0,30).map(post=>`
    <div class="admin-user">
      ${avatar(getUser(post.userId))}
      <div class="admin-user-info"><strong>@${escapeHTML(getUser(post.userId)?.username||"unknown")}</strong><small>${escapeHTML((post.text||"Image post").slice(0,90))}</small></div>
      <div class="admin-actions"><button class="danger-button" data-admin-delete="${post.id}">Delete</button></div>
    </div>`).join("");
}

function adminVerify(userId) {
  if (!isAdmin()) return toast("Admin access only.");
  const user = getUser(userId);
  if (!user || user.id===ADMIN_ID) return;
  user.verified = !user.verified;
  addNotification(user.id,user.verified?"was verified by Loop.":"had their verification removed by Loop.",ADMIN_ID);
  saveData();
  toast(user.verified?"Profile verified!":"Verification removed.");
  renderAdmin();
}

function adminBan(userId) {
  if (!isAdmin()) return toast("Admin access only.");
  const user = getUser(userId);
  if (!user || user.id===ADMIN_ID) return;
  const action = user.banned ? "unban" : "ban";
  if (!confirm(`Are you sure you want to ${action} @${user.username}?`)) return;
  user.banned = !user.banned;
  if (user.banned) {
    user.following = [];
    db.posts.filter(p=>p.userId===user.id).forEach(p=>p.hiddenByAdmin=true);
    addNotification(user.id,"your local Loop account has been banned by an administrator.",ADMIN_ID);
  } else {
    db.posts.filter(p=>p.userId===user.id).forEach(p=>p.hiddenByAdmin=false);
    addNotification(user.id,"your local Loop account ban has been lifted.",ADMIN_ID);
  }
  saveData();
  toast(user.banned?"Account banned.":"Account unbanned.");
  renderAdmin();
}

function adminDeletePost(postId) {
  if (!isAdmin()) return toast("Admin access only.");
  const post = db.posts.find(p=>p.id===postId);
  if (!post) return;
  if (!confirm("Permanently remove this post from local Loop data?")) return;
  db.posts = db.posts.filter(p=>p.id!==postId);
  saveData();
  toast("Post removed.");
  renderAdmin();
}

function adminClearReports(postId) {
  if (!isAdmin()) return;
  const post = db.posts.find(p=>p.id===postId);
  if (!post) return;
  post.reports = [];
  saveData();
  toast("Reports dismissed.");
  renderAdmin();
}

/* PROFILE AND CONTENT */

function createProfile(name,username) {
  name = name.trim();
  username = username.trim().replace(/^@/,"").toLowerCase().replace(/[^a-z0-9_]/g,"");
  if (name.length<2 || username.length<3) return toast("Use a name and a username with at least 3 characters.");
  if (username==="loop") return toast("@loop is reserved for the official Loop admin account.");
  if (db.users.some(u=>u.username===username)) return toast("That username is already taken in this browser.");

  const user = {id:uid("u"),name,username,bio:"",avatar:"",verified:false,role:"user",banned:false,following:[],blocked:[]};
  db.users.push(user);
  currentUserId = user.id;
  saveData();
  closeModal("authModal");
  toast("Your Loop profile is ready!");
  setPage("home");
}

function loginAdmin() {
  const admin = getUser(ADMIN_ID);
  if (!admin) return toast("Admin account unavailable.");
  currentUserId = ADMIN_ID;
  saveData();
  closeModal("authModal");
  toast("Welcome to the Loop Admin account.");
  setPage("admin");
}

function createPost(text,image) {
  if (!requireProfile()) return;
  if (!text.trim()&&!image) return toast("Write something or add an image.");
  db.posts.unshift({
    id:uid("p"),userId:currentUserId,text:text.trim(),image:image||"",
    likes:[],comments:[],savedBy:[],reports:[],createdAt:Date.now()
  });
  saveData();
  closeModal("composerModal");
  $("#postForm").reset();
  $("#uploadPreview").innerHTML="";
  $("#charCount").textContent="0 / 1000";
  selectedImage="";
  toast("Your post is live in this browser!");
  setPage("home");
}

function toggleLike(id) {
  if (!requireProfile()) return;
  const post=db.posts.find(p=>p.id===id);
  if (!post) return;
  const index=post.likes.indexOf(currentUserId);
  if (index>=0) post.likes.splice(index,1);
  else {post.likes.push(currentUserId);addNotification(post.userId,"liked your post.",currentUserId);}
  saveData();renderPage();
}

function toggleSave(id) {
  if (!requireProfile()) return;
  const post=db.posts.find(p=>p.id===id);
  if (!post) return;
  const index=post.savedBy.indexOf(currentUserId);
  if (index>=0) {post.savedBy.splice(index,1);toast("Removed from Saved.");}
  else {post.savedBy.push(currentUserId);toast("Saved to your collection.");}
  saveData();renderPage();
}

function toggleFollow(id) {
  if (!requireProfile()||id===currentUserId) return;
  const user=getUser(id), self=me();
  if (!user||user.banned||self.blocked.includes(id)) return;
  const index=self.following.indexOf(id);
  if (index>=0) {self.following.splice(index,1);toast("Unfollowed @"+user.username);}
  else {self.following.push(id);addNotification(id,"started following you.",currentUserId);toast("Following @"+user.username);}
  saveData();renderPage();
}

function showComments(id) {
  if (!requireProfile()) return;
  activeCommentPost=id;
  renderComments();
  openModal("commentsModal");
}

function renderComments() {
  const post=db.posts.find(p=>p.id===activeCommentPost);
  if (!post) return;
  $("#commentsList").innerHTML=post.comments.length
    ? post.comments.map(c=>`<div class="comment"><strong>${escapeHTML(getUser(c.userId)?.name||"Unknown user")}</strong><p>${escapeHTML(c.text)}</p></div>`).join("")
    : `<p class="muted">No comments yet. Start the conversation.</p>`;
}

function sharePost(id) {
  const url=location.href.split("#")[0]+"#post-"+encodeURIComponent(id);
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(()=>toast("Post link copied.")).catch(()=>toast("This post exists only in this browser."));
  else toast("This post exists only in this browser.");
}

function postOptions(id) {
  const post=db.posts.find(p=>p.id===id);
  if (!post) return;
  if (post.userId===currentUserId) {
    if (confirm("Delete your post?")) {
      db.posts=db.posts.filter(p=>p.id!==id);saveData();renderPage();toast("Post deleted.");
    }
    return;
  }
  const choice=prompt("Post options:\n1. Report this post\n2. Block this creator\n\nEnter 1 or 2:");
  if (choice==="1") {
    const reason=prompt("Why are you reporting this post? (Optional)")||"No reason supplied";
    post.reports.push({userId:currentUserId,reason:reason.slice(0,200),createdAt:Date.now()});
    saveData();
    toast("Report saved locally. It is visible to @loop in this browser only.");
  } else if (choice==="2") {
    const author=getUser(post.userId);
    if (author&&confirm("Block @"+author.username+"?")) {
      me().blocked.push(author.id);
      me().following=me().following.filter(id=>id!==author.id);
      saveData();renderPage();toast("Profile blocked in this browser.");
    }
  }
}

function viewUser(id) {
  const user=getUser(id);
  if (!user) return;
  if (id===currentUserId) return setPage("profile");
  const posts=visiblePosts(db.posts.filter(p=>p.userId===id).sort((a,b)=>b.createdAt-a.createdAt));
  currentPage="creator";
  $("#pageEyebrow").textContent="CREATOR PROFILE";
  $("#pageTitle").textContent=user.name;
  $$(".nav-item[data-page],.mobile-nav button[data-page]").forEach(b=>b.classList.remove("active"));
  $("#pageContent").innerHTML=`
    <div class="profile-cover"></div><div class="profile-panel">
      <div class="profile-top">${avatar(user)}<button class="follow-button" data-follow="${user.id}">${isFollowing(user.id)?"Following":"Follow"}</button></div>
      <div class="profile-name">${escapeHTML(user.name)} ${badge(user)}</div><div class="profile-handle">@${escapeHTML(user.username)}</div>
      <div class="profile-bio">${escapeHTML(user.bio||"No bio yet.")}</div>
      <div class="profile-stats"><span><strong>${posts.length}</strong> posts</span><span><strong>${followerCount(user.id)}</strong> followers</span><span><strong>${user.following.length}</strong> following</span></div>
    </div>${posts.map(renderPost).join("")||emptyState("▧","No posts yet","This creator hasn't posted anything.")}`;
}

/* IMAGE HANDLING */

function compressImage(file) {
  return new Promise((resolve,reject)=>{
    if (!file.type.startsWith("image/")) return reject(new Error("Choose an image file."));
    if (file.size>8*1024*1024) return reject(new Error("Choose an image under 8 MB."));
    const reader=new FileReader();
    reader.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        const scale=Math.min(1,1400/Math.max(img.width,img.height));
        const canvas=document.createElement("canvas");
        canvas.width=Math.round(img.width*scale);
        canvas.height=Math.round(img.height*scale);
        canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
        const result=canvas.toDataURL("image/jpeg",0.78);
        if (result.length>MAX_IMAGE_SIZE) return reject(new Error("Image is too large after processing. Try a smaller image."));
        resolve(result);
      };
      img.onerror=()=>reject(new Error("Could not read that image."));
      img.src=reader.result;
    };
    reader.onerror=()=>reject(new Error("Could not load that file."));
    reader.readAsDataURL(file);
  });
}

function editProfile() {
  if (!requireProfile()) return;
  $("#editName").value=me().name;
  $("#editUsername").value=me().username;
  $("#editBio").value=me().bio||"";
  $("#editAvatar").value="";
  openModal("editModal");
}

/* BACKUPS */

function exportBackup() {
  const backup={format:"loop-local-backup",version:1,data:db,currentUserId};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download="loop-backup.json";
  link.click();
  URL.revokeObjectURL(link.href);
  toast("Backup downloaded.");
}

function importBackup(file) {
  const reader=new FileReader();
  reader.onload=()=>{
    try {
      const backup=JSON.parse(reader.result);
      if (backup.format!=="loop-local-backup"||!backup.data?.users||!backup.data?.posts) throw new Error();
      if (!confirm("Import this backup? It will replace current local Loop data.")) return;
      db=backup.data;
      if (!db.users.some(u=>u.id===ADMIN_ID)) db.users.push({...starterUsers[0]});
      const admin=getUser(ADMIN_ID);
      admin.role="admin";admin.username="loop";admin.banned=false;admin.verified=true;
      db.users.forEach(u=>{u.following||=[];u.blocked||=[];u.role=u.id===ADMIN_ID?"admin":"user";});
      currentUserId=backup.currentUserId||"";
      saveData();toast("Backup restored.");setPage("home");
    } catch {toast("That backup file is not valid.");}
  };
  reader.readAsText(file);
}

function resetApp() {
  if (!confirm("This clears Loop data in this browser. Export a backup first if needed. Continue?")) return;
  if (!confirm("Are you absolutely sure? This cannot be undone.")) return;
  db=defaultData();currentUserId="";saveData();toast("Local Loop data reset.");setPage("home");
}

/* CLICK HANDLERS */

document.addEventListener("click",event=>{
  const page=event.target.closest("[data-page]");
  if (page) {event.preventDefault();setPage(page.dataset.page);return;}

  const close=event.target.closest("[data-close]");
  if (close) return closeModal(close.dataset.close);

  const like=event.target.closest("[data-like]");
  if (like) return toggleLike(like.dataset.like);
  const save=event.target.closest("[data-save]");
  if (save) return toggleSave(save.dataset.save);
  const comment=event.target.closest("[data-comment]");
  if (comment) return showComments(comment.dataset.comment);
  const share=event.target.closest("[data-share]");
  if (share) return sharePost(share.dataset.share);
  const menu=event.target.closest("[data-post-menu]");
  if (menu) return postOptions(menu.dataset.postMenu);
  const follow=event.target.closest("[data-follow]");
  if (follow) return toggleFollow(follow.dataset.follow);
  const view=event.target.closest("[data-view-user]");
  if (view) return viewUser(view.dataset.viewUser);

  if (event.target.closest("#openComposer,#mobileCreate,#quickCreate,#emptyCreate")) {
    if (requireProfile()) openModal("composerModal");
    return;
  }
  if (event.target.closest("#startProfile")) return openModal("authModal");
  if (event.target.closest("#adminLoginButton")) return loginAdmin();
  if (event.target.closest("#editProfileButton")) return editProfile();
  if (event.target.closest("[data-go-explore]")) return setPage("explore");

  const feed=event.target.closest("[data-feed]");
  if (feed) {
    $$(".feed-tab").forEach(b=>b.classList.toggle("active",b===feed));
    let posts=[...db.posts].sort((a,b)=>b.createdAt-a.createdAt);
    if (feed.dataset.feed==="for-you") posts.sort((a,b)=>(b.likes.length+b.comments.length)-(a.likes.length+a.comments.length)||b.createdAt-a.createdAt);
    $("#homePosts").innerHTML=visiblePosts(posts).map(renderPost).join("")||emptyState("⌁","Your feed is quiet","Create a post to get started.");
    return;
  }

  const profileTabButton=event.target.closest("[data-profile-tab]");
  if (profileTabButton) {profileTab=profileTabButton.dataset.profileTab;renderProfile();return;}

  const verify=event.target.closest("[data-admin-verify]");
  if (verify) return adminVerify(verify.dataset.adminVerify);
  const ban=event.target.closest("[data-admin-ban]");
  if (ban) return adminBan(ban.dataset.adminBan);
  const remove=event.target.closest("[data-admin-delete]");
  if (remove) return adminDeletePost(remove.dataset.adminDelete);
  const clear=event.target.closest("[data-admin-clear-report]");
  if (clear) return adminClearReports(clear.dataset.adminClearReport);

  if (event.target.closest("#exportButton")) return exportBackup();
  if (event.target.closest("#resetButton")) return resetApp();
  if (event.target.closest("#guidelinesButton")) {
    alert("LOOP COMMUNITY GUIDELINES\n\n1. Treat others with respect.\n2. Do not bully, threaten or harass people.\n3. Do not share private information.\n4. Do not post harmful or illegal content.\n5. Respect other people's work.\n6. Report content that breaks these rules.");
    return;
  }
  if (event.target.closest("#logoutButton")) {
    if (confirm("Switch local profile? Your current profile and posts remain saved.")) {
      currentUserId="";saveData();updateShell();openModal("authModal");
    }
    return;
  }
  if (event.target.closest("#switchProfile")) {
    currentUserId="";saveData();updateShell();openModal("authModal");return;
  }
  if (event.target.closest("#topAvatar")) return setPage("profile");
  if (event.target.closest("#aboutButton")) {
    alert("LOOP 1.0 ADMIN EDITION\nYour world. Your loop.\n\nGitHub Pages local demo. Accounts and content are stored in this browser only.");
  }
});

$("#authForm").addEventListener("submit",event=>{
  event.preventDefault();
  createProfile($("#authName").value,$("#authUsername").value);
});

$("#postText").addEventListener("input",()=>{
  $("#charCount").textContent=$("#postText").value.length+" / 1000";
});

$("#postImage").addEventListener("change",async event=>{
  const file=event.target.files[0];
  if (!file) return;
  try {
    selectedImage=await compressImage(file);
    $("#uploadPreview").innerHTML=`<img src="${selectedImage}" alt="Selected image preview">`;
  } catch(error) {
    selectedImage="";toast(error.message);event.target.value="";
  }
});

$("#postForm").addEventListener("submit",event=>{
  event.preventDefault();
  createPost($("#postText").value,selectedImage);
});

$("#editForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const user=me();
  if (!user) return;
  const name=$("#editName").value.trim();
  const username=$("#editUsername").value.trim().replace(/^@/,"").toLowerCase().replace(/[^a-z0-9_]/g,"");
  if (name.length<2||username.length<3) return toast("Check your name and username.");
  if (user.id===ADMIN_ID&&username!=="loop") return toast("The official admin username cannot be changed.");
  if (username==="loop"&&user.id!==ADMIN_ID) return toast("@loop is reserved for the official account.");
  if (db.users.some(u=>u.id!==user.id&&u.username===username)) return toast("That username is already taken.");
  user.name=name;user.username=username;user.bio=$("#editBio").value.trim();
  const file=$("#editAvatar").files[0];
  if (file) {
    try {user.avatar=await compressImage(file);}
    catch(error) {return toast(error.message);}
  }
  saveData();closeModal("editModal");toast("Profile updated.");setPage("profile");
});

$("#commentForm").addEventListener("submit",event=>{
  event.preventDefault();
  if (!requireProfile()) return;
  const text=$("#commentInput").value.trim();
  if (!text) return;
  const post=db.posts.find(p=>p.id===activeCommentPost);
  if (!post) return;
  post.comments.push({id:uid("c"),userId:currentUserId,text,createdAt:Date.now()});
  addNotification(post.userId,"commented on your post.",currentUserId);
  saveData();$("#commentInput").value="";renderComments();toast("Comment added.");
});

function runSearch(value) {
  exploreQuery=value;
  $("#pageEyebrow").textContent=pageTitles.search[0];
  $("#pageTitle").textContent=pageTitles.search[1];
  currentPage="search";
  renderSearch(value);
  updateShell();
}

$("#globalSearch").addEventListener("keydown",event=>{
  if (event.key==="Enter"&&event.target.value.trim()) runSearch(event.target.value);
});

document.addEventListener("input",event=>{
  if (event.target.id==="exploreSearch") {
    const q=event.target.value.toLowerCase().trim();
    exploreQuery=event.target.value;
    const users=db.users.filter(u=>!u.banned&&(u.username.includes(q)||u.name.toLowerCase().includes(q)));
    const posts=visiblePosts(db.posts.filter(p=>{
      const u=getUser(p.userId);
      return p.text.toLowerCase().includes(q)||u?.username.includes(q)||u?.name.toLowerCase().includes(q);
    }));
    $("#exploreResults").innerHTML=`
      ${users.map(u=>`<div class="suggested">${avatar(u)}<div class="suggested-info"><strong>${escapeHTML(u.name)} ${badge(u)}</strong><small>@${escapeHTML(u.username)}</small></div>${u.id!==currentUserId?`<button class="follow-button" data-follow="${u.id}">${isFollowing(u.id)?"Following":"Follow"}</button>`:""}</div>`).join("")}
      ${posts.map(renderPost).join("")||`<p class="muted">No matching posts.</p>`}`;
  }
  if (event.target.id==="searchPageInput") {
    const value=event.target.value;
    const position=value.length;
    renderSearch(value);
    const input=$("#searchPageInput");
    input?.focus();
    input?.setSelectionRange(position,position);
  }
  if (event.target.id==="adminUserSearch") {
    if (!isAdmin()) return;
    const q=event.target.value.toLowerCase();
    const users=db.users.filter(u=>u.id!==ADMIN_ID&&(u.username.includes(q)||u.name.toLowerCase().includes(q)));
    $("#adminUsersList").innerHTML=renderAdminUsers(users);
  }
});

document.addEventListener("change",event=>{
  if (event.target.id==="importBackup"&&event.target.files[0]) importBackup(event.target.files[0]);
});

document.addEventListener("keydown",event=>{
  if (event.key==="Escape") $$(".modal-backdrop.open").forEach(m=>closeModal(m.id));
  if (event.key==="/"&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();$("#globalSearch").focus();
  }
});

$$(".modal-backdrop").forEach(backdrop=>{
  backdrop.addEventListener("click",event=>{
    if (event.target===backdrop) closeModal(backdrop.id);
  });
});

// Initialize app
if (me()?.banned) showBannedScreen();
else setPage("home");
updateShell();
