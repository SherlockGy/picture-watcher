// App State
const state = {
    dirHandle: null,
    imageFiles: [], // Array of FileSystemFileHandle
    currentIndex: 0,
    viewMode: 1, // 1, 2, 4
    supportedExts: ['ipg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg']
};

// DOM Elements
const els = {
    openBtn: document.getElementById('open-btn'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    modeBtns: document.querySelectorAll('.mode-btn'),
    grid: document.getElementById('image-grid'),
    fileList: document.getElementById('file-list'),
    currentPath: document.getElementById('current-path'),
    sidebar: document.getElementById('sidebar')
};

// Initialization
function init() {
    setupEventListeners();
    updateGridClass();
}

function setupEventListeners() {
    // Open Directory
    els.openBtn.addEventListener('click', async () => {
        try {
            const dirHandle = await window.showDirectoryPicker();
            await loadDirectory(dirHandle);
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error('Error selecting directory:', err);
                alert('无法打开目录，请重试或检查浏览器兼容性。');
            }
        }
    });

    // View Mode Toggles
    els.modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const mode = parseInt(btn.dataset.mode);
            setMode(mode);
        });
    });

    // Navigation
    els.prevBtn.addEventListener('click', () => navigate(-1));
    els.nextBtn.addEventListener('click', () => navigate(1));

    // Keyboard Navigation
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') navigate(-1);
        if (e.key === 'ArrowRight') navigate(1);
    });
}

// Core Functions
async function loadDirectory(dirHandle) {
    state.dirHandle = dirHandle;
    state.imageFiles = [];
    state.currentIndex = 0;
    els.currentPath.textContent = dirHandle.name;

    // Iterate through directory
    for await (const entry of dirHandle.values()) {
        if (entry.kind === 'file') {
            const ext = entry.name.split('.').pop().toLowerCase();
            if (state.supportedExts.includes(ext)) {
                state.imageFiles.push(entry);
            }
        }
    }

    // Sort files by name naturally
    state.imageFiles.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    renderSidebar();
    renderGrid();
}

function renderSidebar() {
    els.fileList.innerHTML = '';
    
    if (state.imageFiles.length === 0) {
        els.fileList.innerHTML = '<li class="empty-state">目录中无图片</li>';
        return;
    }

    const fragment = document.createDocumentFragment();
    state.imageFiles.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'file-item';
        li.textContent = file.name;
        li.dataset.index = index;
        li.addEventListener('click', () => {
            state.currentIndex = index;
            renderGrid();
        });
        fragment.appendChild(li);
    });
    els.fileList.appendChild(fragment);
}

function updateSidebarActiveState() {
    const items = els.fileList.querySelectorAll('.file-item');
    items.forEach(item => item.classList.remove('active'));
    
    // Highlight all visible items in the current view
    // E.g., if mode=2, highlight current and next
    for (let i = 0; i < state.viewMode; i++) {
        const idx = state.currentIndex + i;
        if (idx < state.imageFiles.length) {
            const item = items[idx];
            if (item) item.classList.add('active');
            
            // Scroll sidebar to the first active item
            if (i === 0 && item) {
                ensureVisibleInList(item);
            }
        }
    }
}

function ensureVisibleInList(element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function setMode(mode) {
    state.viewMode = mode;
    
    // Update active button state
    els.modeBtns.forEach(btn => {
        if (parseInt(btn.dataset.mode) === mode) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    updateGridClass();
    renderGrid();
}

function updateGridClass() {
    els.grid.className = `grid-${state.viewMode}`;
}

function navigate(direction) {
    if (state.imageFiles.length === 0) return;

    // Calculate new index
    // We increment by 1 usually, or maybe page by viewMode? 
    // Let's increment by 1 for smoother granular control, OR by viewMode for "paging".
    // Most viewers paginate by view count. Let's try paging.
    // User request didn't specify, but "Prev/Next" usually implies paging in grid views.
    // However, scrolling 1 by 1 is also common. Let's do 1 by 1 for now as it's more flexible.
    // Wait, if I have 4 images, and I click next, do I want to see [2,3,4,5] or [5,6,7,8]?
    // Let's stick to simple 1-step navigation for better control, unless user asks otherwise.
    
    const newIndex = state.currentIndex + direction;
    
    // Bounds check
    if (newIndex >= 0 && newIndex < state.imageFiles.length) {
        state.currentIndex = newIndex;
        renderGrid();
    }
}

async function renderGrid() {
    els.grid.innerHTML = '';
    
    if (state.imageFiles.length === 0) {
        els.grid.innerHTML = '<div class="placeholder-message">无图片显示</div>';
        return;
    }

    // Determine which images to show
    const filesToShow = [];
    for (let i = 0; i < state.viewMode; i++) {
        const idx = state.currentIndex + i;
        if (idx < state.imageFiles.length) {
            filesToShow.push(state.imageFiles[idx]);
        }
    }

    // Render cards
    // Use Promise.all to load them in parallel
    const cardPromises = filesToShow.map(async (fileHandle) => {
        const file = await fileHandle.getFile();
        const url = URL.createObjectURL(file);
        
        const card = document.createElement('div');
        card.className = 'image-card';
        card.innerHTML = `
            <img src="${url}" alt="${fileHandle.name}">
            <div class="filename">${fileHandle.name}</div>
        `;
        
        // Revoke URL when image loads to free memory? 
        // In a real app we need careful memory management. 
        // For simplicity here, we rely on GC or cleanup when card is removed.
        // Better: card.querySelector('img').onload = () => URL.revokeObjectURL(url);
        // But if we navigate back, we need to reload. Let's keep it simple for now.
        
        return card;
    });

    const cards = await Promise.all(cardPromises);
    cards.forEach(card => els.grid.appendChild(card));

    updateSidebarActiveState();
}

// Start
init();
