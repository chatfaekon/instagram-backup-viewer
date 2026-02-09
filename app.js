document.getElementById('fileInput').addEventListener('change', handleFileSelect, false);
const dirInput = document.getElementById('dirInput');
if (dirInput) dirInput.addEventListener('change', handleFolderSelect, false);
const navButtons = Array.from(document.querySelectorAll('.nav-btn'));
navButtons.forEach(btn => btn.addEventListener('click', () => switchSection(btn.dataset.target)));
function switchSection(targetId) {
    document.querySelectorAll('.section').forEach(s => s.classList.add('hidden'));
    const t = document.getElementById(targetId);
    if (t) t.classList.remove('hidden');
    navButtons.forEach(b => b.classList.remove('active'));
    const activeBtn = navButtons.find(b => b.dataset.target === targetId);
    if (activeBtn) activeBtn.classList.add('active');
}

function fixTextEncoding(s) {
    if (!s) return s;
    const suspicious = /[ÃÂð]|[\u0080-\u009F]/.test(s);
    if (!suspicious) return s;
    try {
        const bytes = new Uint8Array([...s].map(ch => ch.charCodeAt(0)));
        const decoded = new TextDecoder('utf-8').decode(bytes);
        return decoded || s;
    } catch {
        return s;
    }
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            renderData(data);
        } catch (error) {
            console.error("Erro ao ler JSON:", error);
            alert("Erro ao ler o arquivo JSON. Certifique-se de que é um arquivo válido.");
        }
    };
    reader.readAsText(file);
}

function handleFolderSelect(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const filesMap = {};
    files.forEach(f => {
        const rel = (f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join('/') : f.name).replace(/\\/g, '/').toLowerCase();
        filesMap[rel] = f;
    });
    let postsJson = files.find(f => f.name.toLowerCase() === 'posts_1.json');
    if (!postsJson) {
        postsJson = files.find(f => (f.webkitRelativePath || '').toLowerCase().includes('/media/posts_') && f.name.toLowerCase().endsWith('.json'));
    }
    if (!postsJson) {
        alert('Arquivo posts_1.json não encontrado na pasta selecionada.');
        return;
    }
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            loadAllDataAndRender(filesMap, data);
            switchSection('feed-section');
        } catch (error) {
            console.error('Erro ao ler JSON:', error);
            alert('Erro ao ler o arquivo posts_1.json na pasta selecionada.');
        }
    };
    reader.readAsText(postsJson);
}

function extractPosts(data) {
    let posts = [];
    if (Array.isArray(data)) {
        posts = data;
    } else if (data.media && Array.isArray(data.media)) {
        posts = data.media;
    } else if (data.photos && Array.isArray(data.photos)) {
        posts = data.photos;
    } else {
        for (const key in data) {
            if (Array.isArray(data[key]) && data[key].length > 0) {
                if (data[key][0].uri || data[key][0].creation_timestamp) {
                    posts = data[key];
                    break;
                }
            }
        }
    }
    return posts;
}

function getObjectUrlForUri(uri, filesMap) {
    if (!uri) return '';
    const key = uri.replace(/\\/g, '/').toLowerCase();
    if (filesMap[key]) return URL.createObjectURL(filesMap[key]);
    const alt = key.startsWith('your_instagram_activity/') ? key.replace(/^your_instagram_activity\//, '') : key;
    if (filesMap[alt]) return URL.createObjectURL(filesMap[alt]);
    const matchKey = Object.keys(filesMap).find(k => k.endsWith('/' + key) || k.endsWith('/' + alt));
    if (matchKey) return URL.createObjectURL(filesMap[matchKey]);
    return '';
}

function renderData(data) {
    const postsGrid = document.getElementById('posts-grid');
    const emptyState = document.getElementById('empty-state');
    
    postsGrid.innerHTML = '';
    
    let posts = extractPosts(data);

    if (posts.length === 0) {
        alert("Não foram encontrados posts compatíveis neste arquivo JSON.");
        return;
    }

    emptyState.classList.add('hidden');

    posts.forEach(post => {
        let imageUrl = '';
        let caption = 'Sem legenda';
        let date = '';

        if (post.uri) imageUrl = post.uri;
        else if (post.path) imageUrl = post.path;
        
        if (!imageUrl && post.media && Array.isArray(post.media) && post.media.length > 0) {
            imageUrl = post.media[0].uri;
        }

        if (post.title) caption = post.title;
        else if (post.caption) caption = post.caption;
        if ((!caption || caption === 'Sem legenda') && post.media && Array.isArray(post.media) && post.media[0] && post.media[0].title) {
            caption = post.media[0].title;
        }
        caption = fixTextEncoding(caption);

        if (post.creation_timestamp) {
            const ts = post.creation_timestamp > 10000000000 ? post.creation_timestamp : post.creation_timestamp * 1000;
            date = new Date(ts).toLocaleDateString('pt-BR');
        } else if (post.media && Array.isArray(post.media) && post.media[0] && post.media[0].creation_timestamp) {
            const ts = post.media[0].creation_timestamp > 10000000000 ? post.media[0].creation_timestamp : post.media[0].creation_timestamp * 1000;
            date = new Date(ts).toLocaleDateString('pt-BR');
        }

        const postElement = document.createElement('div');
        postElement.className = 'post-item';
        
        const img = document.createElement('img');
        img.className = 'post-image';
        img.src = imageUrl;
        img.alt = caption;
        
        img.onerror = function() {
            this.style.display = 'none';
            const fallback = document.createElement('div');
            fallback.className = 'post-fallback';
            fallback.innerText = caption || 'Imagem não encontrada';
            fallback.style.cssText = 'width:100%; height:100%; display:flex; align-items:center; justify-content:center; background:#eee; color:#555; padding:10px; text-align:center; font-size:12px;';
            postElement.appendChild(fallback);
        };

        const overlay = document.createElement('div');
        overlay.className = 'post-overlay';
        overlay.innerHTML = `<div class="post-info"><span>${date}</span></div>`;

        postElement.appendChild(img);
        postElement.appendChild(overlay);
        
        postElement.addEventListener('click', () => {
            alert(`Data: ${date}\nLegenda: ${caption}`);
        });

        postsGrid.appendChild(postElement);
    });
}

function renderDataFromFolder(data, filesMap) {
    const postsGrid = document.getElementById('posts-grid');
    const emptyState = document.getElementById('empty-state');
    postsGrid.innerHTML = '';
    const posts = extractPosts(data);
    if (posts.length === 0) {
        alert('Não foram encontrados posts compatíveis neste arquivo na pasta.');
        return;
    }
    emptyState.classList.add('hidden');
    posts.forEach(post => {
        let imageUrl = '';
        let caption = 'Sem legenda';
        let date = '';
        let rawPath = '';
        if (post.uri) { imageUrl = getObjectUrlForUri(post.uri, filesMap); rawPath = post.uri.toLowerCase(); }
        else if (post.path) { imageUrl = getObjectUrlForUri(post.path, filesMap); rawPath = post.path.toLowerCase(); }
        if (!imageUrl && post.media && Array.isArray(post.media) && post.media.length > 0) {
            imageUrl = getObjectUrlForUri(post.media[0].uri, filesMap);
            rawPath = (post.media[0].uri || '').toLowerCase();
        }
        if (post.title) caption = post.title;
        else if (post.caption) caption = post.caption;
        if ((!caption || caption === 'Sem legenda') && post.media && Array.isArray(post.media) && post.media[0] && post.media[0].title) {
            caption = post.media[0].title;
        }
        caption = fixTextEncoding(caption);
        if (post.creation_timestamp) {
            const ts = post.creation_timestamp > 10000000000 ? post.creation_timestamp : post.creation_timestamp * 1000;
            date = new Date(ts).toLocaleDateString('pt-BR');
        } else if (post.media && Array.isArray(post.media) && post.media[0] && post.media[0].creation_timestamp) {
            const ts = post.media[0].creation_timestamp > 10000000000 ? post.media[0].creation_timestamp : post.media[0].creation_timestamp * 1000;
            date = new Date(ts).toLocaleDateString('pt-BR');
        }
        const postElement = document.createElement('div');
        postElement.className = 'post-item';
        const isVideo = rawPath.endsWith('.mp4');
        if (isVideo) {
            const video = document.createElement('video');
            video.className = 'post-video';
            video.src = imageUrl;
            video.controls = true;
            video.muted = true;
            postElement.appendChild(video);
        } else {
            const img = document.createElement('img');
            img.className = 'post-image';
            img.src = imageUrl;
            img.alt = caption;
            img.onerror = function() {
                this.style.display = 'none';
                const fallback = document.createElement('div');
                fallback.className = 'post-fallback';
                fallback.innerText = caption || 'Imagem não encontrada';
                fallback.style.cssText = 'width:100%; height:100%; display:flex; align-items:center; justify-content:center; background:#eee; color:#555; padding:10px; text-align:center; font-size:12px;';
                postElement.appendChild(fallback);
            };
            postElement.appendChild(img);
        }
        const overlay = document.createElement('div');
        overlay.className = 'post-overlay';
        overlay.innerHTML = `<div class="post-info"><span>${date}</span></div>`;
        postElement.appendChild(overlay);
        const commentsWrap = document.createElement('div');
        commentsWrap.className = 'post-caption';
        const related = (window.__commentsByMedia || {})[rawPath] || [];
        if (related.length > 0) {
            const ul = document.createElement('div');
            related.slice(0, 3).forEach(r => {
                const item = document.createElement('div');
                const dt = r.time ? new Date((r.time>10000000000?r.time:r.time*1000)).toLocaleDateString('pt-BR') : '';
                item.textContent = `${r.owner}: ${r.text} (${dt})`;
                ul.appendChild(item);
            });
            commentsWrap.appendChild(ul);
        }
        postElement.appendChild(commentsWrap);
        postElement.addEventListener('click', () => {
            alert(`Data: ${date}\nLegenda: ${caption}`);
        });
        postsGrid.appendChild(postElement);
    });
}

function loadJsonFromMap(relPath, filesMap) {
    const key = relPath.toLowerCase();
    const f = filesMap[key] || Object.keys(filesMap).map(k => ({ k, f: filesMap[k] })).find(o => o.k.endsWith('/' + key))?.f;
    if (!f) return Promise.resolve(null);
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = e => {
            try { resolve(JSON.parse(e.target.result)); } catch { resolve(null); }
        };
        reader.readAsText(f);
    });
}

async function loadAllDataAndRender(filesMap, postsData) {
    renderDataFromFolder(postsData, filesMap);
    const storiesData = await (loadJsonFromMap('your_instagram_activity/media/stories.json', filesMap) || findAndLoad(filesMap, k => k.includes('/media/stories.json')));
    const igtvData = await (loadJsonFromMap('your_instagram_activity/media/igtv_videos.json', filesMap) || findAndLoad(filesMap, k => k.includes('/media/igtv_videos.json')));
    const commentsPosts = await (loadJsonFromMap('your_instagram_activity/comments/post_comments_1.json', filesMap) || findAndLoad(filesMap, k => k.includes('/comments/post_comments')));
    const commentsReels = await (loadJsonFromMap('your_instagram_activity/comments/reels_comments.json', filesMap) || findAndLoad(filesMap, k => k.includes('/comments/reels_comments')));
    const likedPosts = await (loadJsonFromMap('your_instagram_activity/likes/liked_posts.json', filesMap) || findAndLoad(filesMap, k => k.includes('/likes/liked_posts')));
    renderStories(storiesData, filesMap);
    renderIgtv(igtvData, filesMap);
    renderComments(commentsPosts, commentsReels);
    renderLikes(likedPosts);
    renderThreads(filesMap);
}

function findAndLoad(filesMap, predicate) {
    const key = Object.keys(filesMap).find(predicate);
    return key ? loadJsonFromMap(key, filesMap) : Promise.resolve(null);
}

function renderStories(data, filesMap) {
    const grid = document.getElementById('stories-grid');
    grid.innerHTML = '';
    let items = [];
    if (data && Array.isArray(data.ig_stories)) {
        items = data.ig_stories;
    } else {
        items = extractPosts(data || {});
    }
    items.forEach(it => {
        let p = it.uri || (it.media && it.media[0]?.uri) || '';
        const url = getObjectUrlForUri(p, filesMap);
        const raw = (p || '').toLowerCase();
        const isVideo = raw.endsWith('.mp4');
        const el = document.createElement('div');
        el.className = 'post-item';
        if (isVideo) {
            const v = document.createElement('video');
            v.className = 'post-video';
            v.src = url;
            v.controls = true;
            v.muted = true;
            el.appendChild(v);
        } else {
            const img = document.createElement('img');
            img.className = 'post-image';
            img.src = url;
            el.appendChild(img);
        }
        grid.appendChild(el);
    });
}

function renderIgtv(data, filesMap) {
    const grid = document.getElementById('igtv-grid');
    grid.innerHTML = '';
    let sets = [];
    if (data && Array.isArray(data.ig_igtv_media)) {
        sets = data.ig_igtv_media;
    }
    sets.forEach(set => {
        const arr = Array.isArray(set.media) ? set.media : [];
        arr.forEach(m => {
            const url = getObjectUrlForUri(m.uri, filesMap);
            const el = document.createElement('div');
            el.className = 'post-item';
            const v = document.createElement('video');
            v.className = 'post-video';
            v.src = url;
            v.controls = true;
            v.muted = true;
            el.appendChild(v);
            grid.appendChild(el);
        });
    });
}

function renderComments(commentsPosts, commentsReels) {
    window.__commentsByMedia = {};
    const list = document.getElementById('comments-list');
    list.innerHTML = '';
    const items = [];
    if (Array.isArray(commentsPosts)) {
        commentsPosts.forEach(c => {
            const m = c.string_map_data || {};
            const mediaUri = (c.media_list_data && c.media_list_data[0] && c.media_list_data[0].uri) || '';
            const time = m.Time?.timestamp || null;
            const obj = {
                text: fixTextEncoding(m.Comment?.value || ''),
                owner: fixTextEncoding(m['Media Owner']?.value || ''),
                time,
                mediaUri
            };
            items.push({
                text: obj.text,
                owner: obj.owner,
                time: obj.time
            });
            const key = mediaUri || 'unknown';
            if (!window.__commentsByMedia[key]) window.__commentsByMedia[key] = [];
            window.__commentsByMedia[key].push(obj);
        });
    }
    if (commentsReels && Array.isArray(commentsReels.comments_reels_comments)) {
        commentsReels.comments_reels_comments.forEach(c => {
            const m = c.string_map_data || {};
            const obj = {
                text: fixTextEncoding(m.Comment?.value || ''),
                owner: fixTextEncoding(m['Media Owner']?.value || ''),
                time: m.Time?.timestamp || null,
                mediaUri: ''
            };
            items.push(obj);
        });
    }
    items.sort((a,b) => (b.time||0) - (a.time||0));
    items.forEach(it => {
        const div = document.createElement('div');
        div.className = 'list-item';
        const text = document.createElement('div');
        text.textContent = it.text;
        const meta = document.createElement('div');
        meta.className = 'meta';
        const date = it.time ? new Date((it.time>10000000000?it.time:it.time*1000)).toLocaleString('pt-BR') : '';
        meta.textContent = `${it.owner} • ${date}`;
        div.appendChild(text);
        div.appendChild(meta);
        list.appendChild(div);
    });
}

function renderLikes(likedPosts) {
    const list = document.getElementById('likes-list');
    list.innerHTML = '';
    const arr = likedPosts && Array.isArray(likedPosts.likes_media_likes) ? likedPosts.likes_media_likes : [];
    arr.forEach(item => {
        const s = item.string_list_data && item.string_list_data[0];
        if (!s) return;
        const div = document.createElement('div');
        div.className = 'list-item';
        const a = document.createElement('a');
        a.href = s.href;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = fixTextEncoding(`${item.title}`);
        const meta = document.createElement('div');
        meta.className = 'meta';
        const date = s.timestamp ? new Date((s.timestamp>10000000000?s.timestamp:s.timestamp*1000)).toLocaleString('pt-BR') : '';
        meta.textContent = `${date}`;
        div.appendChild(a);
        div.appendChild(meta);
        list.appendChild(div);
    });
}

async function renderThreads(filesMap) {
    const threadsList = document.getElementById('threads-list');
    const threadView = document.getElementById('thread-view');
    threadsList.innerHTML = '';
    threadView.innerHTML = '';
    const keys = Object.keys(filesMap).filter(k => k.startsWith('your_instagram_activity/messages/inbox/') && k.endsWith('/message_1.json'));
    const threads = [];
    for (const k of keys) {
        const data = await loadJsonFromMap(k, filesMap);
        if (!data) continue;
        const title = fixTextEncoding(data.title || (data.participants || []).map(p=>fixTextEncoding(p.name)).join(', '));
        const last = (data.messages || [])[0];
        threads.push({ key: k, title, lastTime: last?.timestamp_ms || 0, data });
    }
    threads.sort((a,b)=>b.lastTime-a.lastTime);
    threads.forEach(t => {
        const item = document.createElement('div');
        item.className = 'thread-item';
        item.textContent = t.title;
        item.addEventListener('click', () => {
            renderThreadView(t.data, threadView);
        });
        threadsList.appendChild(item);
    });
    if (threads[0]) renderThreadView(threads[0].data, threadView);
}

function renderThreadView(data, container) {
    container.innerHTML = '';
    (data.messages || []).slice().reverse().forEach(m => {
        const row = document.createElement('div');
        row.className = 'message-row';
        const sender = document.createElement('div');
        sender.className = 'sender';
        sender.textContent = fixTextEncoding(m.sender_name || '');
        const content = document.createElement('div');
        content.textContent = fixTextEncoding(m.content || '');
        const time = document.createElement('div');
        time.className = 'time';
        if (m.timestamp_ms) time.textContent = new Date(m.timestamp_ms).toLocaleString('pt-BR');
        row.appendChild(sender);
        row.appendChild(content);
        row.appendChild(time);
        container.appendChild(row);
    });
}
