// ====== 礼物清单许愿墙 · 前端逻辑 ======
const AVATARS = ['🐰','🐱','🐻','🐼','🦊','🐶','🐯','🐸','🐥','🦄','🌸','🍰','🍓','🍑','⭐','🎀','🌈','🍦'];

const LS = {
  token: 'gw_token',
  name: 'gw_name',
  avatar: 'gw_avatar',
  myIds: 'gw_myids',
};

// 当前用户身份
let myToken = localStorage.getItem(LS.token);
if (!myToken) {
  myToken = (crypto.randomUUID ? crypto.randomUUID() : 't' + Date.now() + Math.random());
  localStorage.setItem(LS.token, myToken);
}
let myName = localStorage.getItem(LS.name) || '';
let myAvatar = localStorage.getItem(LS.avatar) || AVATARS[0];
let myIds = JSON.parse(localStorage.getItem(LS.myIds) || '[]');

let wishes = [];
let filter = 'all';

// DOM
const wall = document.getElementById('wall');
const emptyEl = document.getElementById('empty');
const statTotal = document.getElementById('statTotal');
const statClaimed = document.getElementById('statClaimed');
const modalMask = document.getElementById('modalMask');
const avatarGrid = document.getElementById('avatarGrid');
const wishName = document.getElementById('wishName');
const wishContent = document.getElementById('wishContent');
const wishLink = document.getElementById('wishLink');

// ---------- 工具 ----------
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
function timeAgo(ts) {
  const d = Math.floor((Date.now() - ts) / 1000);
  if (d < 60) return '刚刚';
  if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
  if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
  return Math.floor(d / 86400) + ' 天前';
}
function isMyWish(id) { return myIds.includes(id); }

// ---------- 渲染 ----------
function render() {
  const list = wishes.filter((w) => {
    if (filter === 'open') return !w.claimed;
    if (filter === 'claimed') return w.claimed;
    return true;
  });

  wall.innerHTML = list.map((w) => {
    const claimed = w.claimed;
    const mine = isMyWish(w.id);
    const linkHTML = w.link
      ? `<a class="link" href="${escapeHTML(w.link)}" target="_blank" rel="noopener">🔗 看看礼物</a>`
      : '';
    const delHTML = mine
      ? `<button class="btn-del" data-del="${w.id}">删除</button>`
      : '';
    return `
      <article class="card ${claimed ? 'is-claimed' : ''}">
        ${claimed ? '<span class="badge">已认领 🎉</span>' : ''}
        <div class="head">
          <div class="ava">${escapeHTML(w.avatar)}</div>
          <div>
            <div class="who">${escapeHTML(w.name)}</div>
            <div class="time">${timeAgo(w.createdAt)}</div>
          </div>
        </div>
        <div class="content">${escapeHTML(w.content)}</div>
        ${linkHTML ? `<div style="margin-bottom:12px">${linkHTML}</div>` : ''}
        <div class="actions">
          <button class="btn-claim ${claimed ? 'claimed' : ''}" data-claim="${w.id}">
            ${claimed ? '↩️ 取消认领' : '🎁 我要送'}
          </button>
          ${delHTML}
        </div>
      </article>`;
  }).join('');

  emptyEl.hidden = wishes.length !== 0;
  const claimedCount = wishes.filter((w) => w.claimed).length;
  statTotal.textContent = `共 ${wishes.length} 个愿望`;
  statClaimed.textContent = `已认领 ${claimedCount} 个`;
}

// ---------- 数据请求 ----------
async function loadWishes() {
  try {
    const r = await fetch('/api/wishes');
    wishes = await r.json();
  } catch {
    wishes = [];
  }
  render();
}

async function submitWish() {
  const name = wishName.value.trim() || '匿名小仙女';
  const content = wishContent.value.trim();
  const link = wishLink.value.trim();
  if (!content) {
    wishContent.focus();
    wishContent.style.borderColor = '#E98AAE';
    return;
  }
  const btn = document.getElementById('submitWishBtn');
  btn.disabled = true; btn.textContent = '许愿中…';
  try {
    const r = await fetch('/api/wishes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, avatar: myAvatar, content, link: link || null, ownerToken: myToken }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || '失败');
    myName = name;
    localStorage.setItem(LS.name, name);
    localStorage.setItem(LS.avatar, myAvatar);
    if (data.id) {
      myIds.push(data.id);
      localStorage.setItem(LS.myIds, JSON.stringify(myIds));
    }
    await loadWishes();
    closeModal();
    burstConfetti();
  } catch (e) {
    alert(e.message || '许愿失败，请稍后再试');
  } finally {
    btn.disabled = false; btn.textContent = '🎀 许下愿望';
  }
}

async function toggleClaim(id) {
  try {
    const r = await fetch(`/api/wishes/${id}/claim`, { method: 'POST' });
    if (!r.ok) throw new Error();
    await loadWishes();
  } catch {
    alert('操作失败，请稍后再试');
  }
}

async function deleteWish(id) {
  if (!confirm('确定删除这个愿望吗？')) return;
  try {
    const r = await fetch(`/api/wishes/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerToken: myToken }),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(d.error || '删除失败');
    }
    myIds = myIds.filter((x) => x !== id);
    localStorage.setItem(LS.myIds, JSON.stringify(myIds));
    await loadWishes();
  } catch (e) {
    alert(e.message || '删除失败');
  }
}

// ---------- 弹窗 ----------
function openModal() {
  wishName.value = myName;
  buildAvatarGrid();
  modalMask.hidden = false;
}
function closeModal() {
  modalMask.hidden = true;
  wishContent.value = '';
  wishLink.value = '';
}
function buildAvatarGrid() {
  avatarGrid.innerHTML = AVATARS.map((a) =>
    `<button type="button" class="${a === myAvatar ? 'sel' : ''}" data-av="${a}">${a}</button>`
  ).join('');
}

// ---------- 撒花 ----------
function burstConfetti() {
  const box = document.getElementById('confetti');
  const colors = ['#F8D98A', '#F7B98E', '#EFA9C6', '#BFE0C3', '#F2C14E'];
  for (let i = 0; i < 40; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
    c.style.animationDelay = Math.random() * 0.3 + 's';
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}

// ---------- 事件 ----------
document.getElementById('openWishBtn').addEventListener('click', openModal);
document.getElementById('closeWishBtn').addEventListener('click', closeModal);
document.getElementById('submitWishBtn').addEventListener('click', submitWish);
modalMask.addEventListener('click', (e) => { if (e.target === modalMask) closeModal(); });

avatarGrid.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-av]');
  if (!b) return;
  myAvatar = b.dataset.av;
  buildAvatarGrid();
});

wall.addEventListener('click', (e) => {
  const claimBtn = e.target.closest('button[data-claim]');
  const delBtn = e.target.closest('button[data-del]');
  if (claimBtn) toggleClaim(claimBtn.dataset.claim);
  if (delBtn) deleteWish(delBtn.dataset.del);
});

document.getElementById('filters').addEventListener('click', (e) => {
  const p = e.target.closest('.pill');
  if (!p) return;
  filter = p.dataset.filter;
  document.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
  render();
});

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modalMask.hidden) closeModal(); });

// ---------- 启动 ----------
loadWishes();
