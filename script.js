
const feed = document.getElementById("videoFeed");

let videos = [
  {
    id: 1,
    name: "PixelPal",
    handle: "@pixelpal",
    caption: "Welcome to Loop! #FirstVideo",
    likes: 120,
    liked: false,
    following: true,
    bookmarked: false,
    src: null,
    comments: []
  },
  {
    id: 2,
    name: "NeighborFan",
    handle: "@neighborfan",
    caption: "The neighbor heard ONE sound. RUN! #HelloNeighbor",
    likes: 845,
    liked: false,
    following: false,
    bookmarked: false,
    src: null,
    comments: []
  }
];

let currentPage = "For You";
let currentFeed = "For You";
let searchQuery = "";

const uploadModal = document.getElementById("uploadModal");

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(window.toastTimer);

  window.toastTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 2000);
}

function renderFeed() {
  feed.innerHTML = "";

  if (currentPage === "Inbox") {
    feed.innerHTML = `
      <div class="empty-state">
        <h2>Inbox</h2>
        <p>Messages are coming soon.</p>
      </div>`;
    return;
  }

  if (currentPage === "Profile") {
    feed.innerHTML = `
      <div class="empty-state">
        <h2>Your Profile</h2>
        <p>Your videos and creator information will appear here.</p>
      </div>`;
    return;
  }

  let filteredVideos = videos.filter(video => {
    const matchesSearch =
      (video.name + " " + video.caption)
        .toLowerCase()
        .includes(searchQuery);

    const matchesFollowing =
      currentFeed !== "Following" || video.following;

    const matchesBookmarks =
      currentPage !== "Bookmarks" || video.bookmarked;

    return matchesSearch && matchesFollowing && matchesBookmarks;
  });

  if (currentPage === "Discover") {
    // Discover shows all matching videos.
  }

  if (filteredVideos.length === 0) {
    feed.innerHTML = `
      <div class="empty-state">
        <h2>No videos found</h2>
        <p>Try another search or explore the feed.</p>
      </div>`;
    return;
  }

  filteredVideos.forEach(video => {
    const post = document.createElement("article");
    post.className = "post";

    const media = video.src
      ? `<video src="${video.src}" controls playsinline loop></video>`
      : `<div class="video-placeholder">
          <div class="play">▶</div>
          <h2>LOOP VIDEO</h2>
          <p>Your next favorite video could be here.</p>
        </div>`;

    post.innerHTML = `
      <div class="post-header">
        <div class="avatar">${escapeHTML(video.name[0].toUpperCase())}</div>
        <div>
          <div class="creator-name">${escapeHTML(video.name)}</div>
          <div class="creator-handle">${escapeHTML(video.handle)}</div>
        </div>
      </div>

      <div class="video-container">
        ${media}
      </div>

      <div class="caption">
        ${escapeHTML(video.caption)}
      </div>

      <div class="post-actions">
        <button class="action-button ${video.liked ? "liked" : ""}"
          data-action="like" data-id="${video.id}">
          ${video.liked ? "♥" : "♡"} ${video.likes}
        </button>

        <button class="action-button"
          data-action="comment" data-id="${video.id}">
          ♧ ${video.comments.length} Comments
        </button>

        <button class="action-button"
          data-action="bookmark" data-id="${video.id}">
          ${video.bookmarked ? "★ Saved" : "☆ Save"}
        </button>

        <button class="action-button"
          data-action="share" data-id="${video.id}">
          ↗ Share
        </button>
      </div>

      <div class="comments-section" id="comments-${video.id}">
        <div class="comments-list">
          ${video.comments.map(comment =>
            `<p>${escapeHTML(comment)}</p>`
          ).join("")}
        </div>

        <form class="comment-form" data-id="${video.id}">
          <input name="comment" maxlength="180"
            placeholder="Write a comment..." required>
          <button type="submit">Post</button>
        </form>
      </div>
    `;

    feed.appendChild(post);
  });
}

// LIKE, BOOKMARK AND SHARE

feed.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const video = videos.find(
    item => item.id === Number(button.dataset.id)
  );

  if (!video) return;

  const action = button.dataset.action;

  if (action === "like") {
    video.liked = !video.liked;
    video.likes += video.liked ? 1 : -1;
    renderFeed();
  }

  if (action === "bookmark") {
    video.bookmarked = !video.bookmarked;
    renderFeed();
    showToast(video.bookmarked ? "Video saved!" : "Video unsaved");
  }

  if (action === "comment") {
    document.getElementById(`comments-${video.id}`)
      .querySelector("input").focus();
  }

  if (action === "share") {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Loop Video",
          text: video.caption,
          url: location.href
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          showToast("Sharing unavailable");
        }
      }
    } else {
      showToast("Share this page with your friends!");
    }
  }
});

// COMMENTS

feed.addEventListener("submit", event => {
  if (!event.target.matches(".comment-form")) return;

  event.preventDefault();

  const id = Number(event.target.dataset.id);
  const video = videos.find(item => item.id === id);
  const input = event.target.elements.comment;
  const comment = input.value.trim();

  if (!comment || !video) return;

  video.comments.push(comment);
  renderFeed();

  showToast("Comment posted!");
});

// PAGE NAVIGATION

function changePage(page) {
  currentPage = page;

  document.getElementById("pageTitle").textContent = page;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  renderFeed();
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    changePage(button.dataset.page);
  });
});

// FEED TABS

document.querySelectorAll("[data-feed]").forEach(button => {
  button.addEventListener("click", () => {
    currentFeed = button.dataset.feed;

    document.querySelectorAll("[data-feed]").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    renderFeed();
  });
});

// SEARCH

document.getElementById("searchInput")
  .addEventListener("input", event => {
    searchQuery = event.target.value.toLowerCase().trim();
    renderFeed();
  });

// UPLOAD MODAL

function openUpload() {
  uploadModal.classList.add("open");
}

function closeUpload() {
  uploadModal.classList.remove("open");
}

document.getElementById("openUpload")
  .addEventListener("click", openUpload);

document.getElementById("mobileUpload")
  .addEventListener("click", openUpload);

document.getElementById("closeUpload")
  .addEventListener("click", closeUpload);

// PUBLISH VIDEO

document.getElementById("publishVideo")
  .addEventListener("click", () => {

    const file = document.getElementById("videoFile").files[0];

    const caption =
      document.getElementById("videoCaption").value.trim();

    const name =
      document.getElementById("creatorName").value.trim() || "You";

    if (!file) {
      showToast("Please choose a video!");
      return;
    }

    if (!file.type.startsWith("video/")) {
      showToast("Please choose a valid video file.");
      return;
    }

    const url = URL.createObjectURL(file);

    videos.unshift({
      id: Date.now(),
      name,
      handle: "@" + name.toLowerCase().replace(/\s+/g, ""),
      caption: caption || "My new Loop video!",
      likes: 0,
      liked: false,
      following: true,
      bookmarked: false,
      src: url,
      comments: []
    });

    document.getElementById("videoFile").value = "";
    document.getElementById("videoCaption").value = "";

    closeUpload();
    changePage("For You");

    showToast("Your video is published!");
  });

// START APP

renderFeed();
