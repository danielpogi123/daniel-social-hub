import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const $ = (id) => document.getElementById(id);
const authView = $("authView"), appView = $("appView"), toastEl = $("toast");
let supabase = null, currentUser = null, currentProfile = null, isSignUp = false;

function showToast(message, error = false) {
  toastEl.textContent = message; toastEl.classList.remove("hidden", "error");
  if (error) toastEl.classList.add("error");
  window.clearTimeout(showToast.timer); showToast.timer = window.setTimeout(() => toastEl.classList.add("hidden"), 3600);
}
function setStatus(id, message, error = false) {
  const el = $(id); el.textContent = message; el.classList.toggle("error", error);
}
function escapeText(value) { return String(value ?? ""); }
function initials(name) { return escapeText(name).trim().split(/\s+/).slice(0,2).map(x => x[0] || "").join("").toUpperCase() || "D"; }
function makeAvatar(name) { const el = document.createElement("div"); el.className = "avatar"; el.textContent = initials(name); return el; }
function make(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; }
function timeAgo(dateString) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(dateString).getTime()) / 1000));
  if (seconds < 60) return "just now"; if (seconds < 3600) return `${Math.floor(seconds/60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds/3600)}h ago`; return new Date(dateString).toLocaleDateString();
}
function configReady() {
  return SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("PASTE_") && SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_") && !SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");
}
function switchAuthMode() {
  isSignUp = !isSignUp;
  $("authTitle").textContent = isSignUp ? "Create your account" : "Welcome back";
  $("authSub").textContent = isSignUp ? "Join Daniel Social Hub and meet the community." : "Sign in to your Daniel Social Hub account.";
  $("displayNameField").classList.toggle("hidden", !isSignUp);
  $("authSubmit").textContent = isSignUp ? "Create account" : "Sign in";
  $("modePrompt").textContent = isSignUp ? "Already have an account?" : "New here?";
  $("modeToggle").textContent = isSignUp ? "Sign in" : "Create an account";
  $("password").autocomplete = isSignUp ? "new-password" : "current-password";
  setStatus("authStatus", "");
}
function showSignedOut() { currentUser = null; currentProfile = null; appView.classList.add("hidden"); authView.classList.remove("hidden"); $("signOutBtn").classList.add("hidden"); $("headerUser").textContent = "Welcome"; }
function showSignedIn() { authView.classList.add("hidden"); appView.classList.remove("hidden"); $("signOutBtn").classList.remove("hidden"); $("headerUser").textContent = currentProfile?.display_name || currentUser.email || "Signed in"; }
async function loadMyProfile() {
  const { data, error } = await supabase.from("profiles").select("id,username,display_name,bio,avatar_url,created_at").eq("id", currentUser.id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Profile not found yet. Please sign out and sign in again.");
  currentProfile = data; showSignedIn();
  $("profileDisplayName").value = data.display_name || ""; $("profileBio").value = data.bio || ""; $("profileUsername").textContent = "@" + data.username;
}
async function startSession(session) {
  currentUser = session.user;
  try { await loadMyProfile(); await loadFeed(); await updateProfileStats(); }
  catch (err) { showToast(err.message || "Could not load your profile.", true); }
}
async function loadFeed() {
  const list = $("feedList"); list.replaceChildren(make("div", "empty", "Loading posts…"));
  const { data: posts, error } = await supabase.from("posts").select("id,user_id,content,created_at").order("created_at", {ascending:false}).limit(50);
  if (error) { list.replaceChildren(make("div", "empty", error.message)); return; }
  if (!posts?.length) { list.replaceChildren(make("div", "card empty", "No posts yet. Be the first to share something!")); return; }
  const ids = [...new Set(posts.map(p => p.user_id))];
  const { data: profiles } = await supabase.from("profiles").select("id,username,display_name").in("id", ids);
  const byId = new Map((profiles || []).map(p => [p.id, p]));
  list.replaceChildren();
  for (const post of posts) {
    const profile = byId.get(post.user_id) || {display_name:"Member", username:"member"};
    const card = make("article", "card"); const header = make("div", "posthead"); header.append(makeAvatar(profile.display_name));
    const info = make("div"); info.append(make("div", "name", profile.display_name), make("div", "handle", `@${profile.username} · ${timeAgo(post.created_at)}`)); header.append(info);
    const content = make("p", "posttext", post.content);
    const actions = make("div", "post-actions"); actions.append(make("span", "muted", "Daniel Social Hub"));
    if (post.user_id === currentUser.id) { const del = make("button", "btn danger small", "Delete"); del.type="button"; del.addEventListener("click", () => deletePost(post.id)); actions.append(del); }
    card.append(header, content, actions); list.append(card);
  }
}
async function deletePost(id) {
  if (!window.confirm("Delete this post?")) return;
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) showToast(error.message, true); else { showToast("Post deleted."); await loadFeed(); await updateProfileStats(); }
}
async function updateProfileStats() {
  const [{count:postCount}, {count:followingCount}] = await Promise.all([
    supabase.from("posts").select("id", {count:"exact", head:true}).eq("user_id", currentUser.id),
    supabase.from("follows").select("following_id", {count:"exact", head:true}).eq("follower_id", currentUser.id)
  ]);
  $("myPostCount").textContent = postCount ?? 0; $("myFollowingCount").textContent = followingCount ?? 0;
}
async function searchPeople(query) {
  const results = $("searchResults"); results.replaceChildren();
  const q = query.trim(); if (!q) { results.append(make("div", "card empty", "Enter a name or username to search.")); return; }
  const safe = q.replace(/[,%()]/g, " ").trim();
  const { data, error } = await supabase.from("profiles").select("id,username,display_name,bio").or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`).limit(25);
  if (error) { results.append(make("div", "card empty", error.message)); return; }
  const people = (data || []).filter(p => p.id !== currentUser.id);
  if (!people.length) { results.append(make("div", "card empty", "No matching people found.")); return; }
  const { data: follows } = await supabase.from("follows").select("following_id").eq("follower_id", currentUser.id);
  const following = new Set((follows || []).map(f => f.following_id));
  for (const person of people) {
    const card = make("div", "card row"); const left = make("div", "person"); left.append(makeAvatar(person.display_name));
    const info = make("div", "person-info"); info.append(make("div", "name", person.display_name), make("div", "handle", `@${person.username}`));
    if (person.bio) info.append(make("div", "muted", person.bio)); left.append(info);
    const btn = make("button", following.has(person.id) ? "btn secondary small" : "btn small", following.has(person.id) ? "Following" : "Follow");
    btn.type="button"; btn.addEventListener("click", async () => toggleFollow(person.id, btn)); card.append(left, btn); results.append(card);
  }
}
async function toggleFollow(targetId, button) {
  const { data: existing, error: readError } = await supabase.from("follows").select("follower_id,following_id").eq("follower_id", currentUser.id).eq("following_id", targetId).maybeSingle();
  if (readError) { showToast(readError.message, true); return; }
  let error;
  if (existing) { ({error} = await supabase.from("follows").delete().eq("follower_id", currentUser.id).eq("following_id", targetId)); }
  else { ({error} = await supabase.from("follows").insert({follower_id:currentUser.id, following_id:targetId})); }
  if (error) { showToast(error.message, true); return; }
  showToast(existing ? "Unfollowed." : "Following!");
  button.textContent = existing ? "Follow" : "Following"; button.classList.toggle("secondary", !existing); await updateProfileStats();
}
function showPage(page) {
  for (const p of ["feed", "search", "profile"]) $(p+"Page").classList.toggle("hidden", p !== page);
  document.querySelectorAll(".navbtn").forEach(btn => btn.classList.toggle("active", btn.dataset.page === page));
  if (page === "profile") updateProfileStats();
}

$("modeToggle").addEventListener("click", switchAuthMode);
$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault(); setStatus("authStatus", "Working…");
  const email = $("email").value.trim(), password = $("password").value, displayName = $("displayName").value.trim();
  try {
    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({email, password, options:{data:{display_name:displayName || "New User"}}});
      if (error) throw error;
      if (!data.session) setStatus("authStatus", "Account created. Check your email to confirm your address, then sign in.");
      else { await startSession(data.session); showToast("Welcome to Daniel Social Hub!"); }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({email, password}); if (error) throw error;
      await startSession(data.session); showToast("Signed in successfully.");
    }
  } catch (err) { setStatus("authStatus", err.message || "Something went wrong.", true); }
});
$("signOutBtn").addEventListener("click", async () => { const {error} = await supabase.auth.signOut(); if (error) showToast(error.message, true); else { showSignedOut(); showToast("Signed out."); } });
$("postForm").addEventListener("submit", async (event) => {
  event.preventDefault(); const content = $("postContent").value.trim(); if (!content) return;
  const button = event.submitter; button.disabled = true; button.textContent = "Publishing…";
  const {error} = await supabase.from("posts").insert({user_id:currentUser.id, content});
  button.disabled = false; button.textContent = "Publish post";
  if (error) showToast(error.message, true); else { $("postContent").value=""; showToast("Your post is live!"); await loadFeed(); await updateProfileStats(); }
});
$("searchForm").addEventListener("submit", (event) => { event.preventDefault(); searchPeople($("searchInput").value); });
$("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault(); const display_name = $("profileDisplayName").value.trim(), bio = $("profileBio").value.trim();
  if (!display_name) { setStatus("profileStatus", "Please enter a display name.", true); return; }
  const {error} = await supabase.from("profiles").update({display_name,bio}).eq("id",currentUser.id);
  if (error) setStatus("profileStatus", error.message, true); else { currentProfile.display_name = display_name; currentProfile.bio = bio; $("headerUser").textContent = display_name; setStatus("profileStatus", "Profile saved successfully."); }
});
document.querySelectorAll(".navbtn").forEach(btn => btn.addEventListener("click", () => showPage(btn.dataset.page)));

if (!configReady()) {
  setStatus("authStatus", "Setup needed: add your Supabase Project URL and Publishable key in supabase-config.js.", true);
  $("authSubmit").disabled = true;
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const { data: {session} } = await supabase.auth.getSession();
  if (session) await startSession(session); else showSignedOut();
  supabase.auth.onAuthStateChange((_event, session) => { if (session && !currentUser) startSession(session); else if (!session) showSignedOut(); });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(() => {});
}
