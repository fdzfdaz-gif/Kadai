// Kadai App JavaScript - Local State & UI Controller

// --- STATE MANAGEMENT ---
let tasks = [];
let currentView = 'board'; // 'board' or 'grid'

// Subject defaults
const DEFAULT_SUBJECTS = [
    'プログラミングA',
    'プログラミングB',
    'コンピュータ理工学演習',
    '離散数学',
    'アルゴリズムとデータ構造',
    'オペレーティングシステム',
    'コンピュータアーキテクチャ',
    'データベースシステム',
    '英語I',
    '英語II'
];

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    initEventListeners();
    updateDashboard();
    
    // Start automatic countdown update interval
    setInterval(updateCountdowns, 60000); // every minute
});

// --- LOAD & SAVE ---
function loadTasks() {
    const localData = localStorage.getItem('uofa_kadai_tasks');
    if (localData) {
        try {
            tasks = JSON.parse(localData);
        } catch (e) {
            console.error('Failed to parse tasks from localStorage', e);
            tasks = [];
        }
    } else {
        // Sample data for Aizu University students to start with
        tasks = [
            {
                id: 'sample-1',
                title: 'プログラミング演習 第3回課題',
                subject: 'プログラミングA',
                status: 'todo',
                deadline: getOffsetDateTimeString(1.5), // 1.5 days from now
                color: 'yellow',
                notes: 'MoodleにてC言語ソースファイルを提出すること。\n提出コード：prog_ex3.c\nコンパイルエラーがないことを確認すること。',
                createdAt: new Date(Date.now() - 3600000 * 24).toISOString() // 1 day ago
            },
            {
                id: 'sample-2',
                title: '離散数学レポート課題1',
                subject: '離散数学',
                status: 'progress',
                deadline: getOffsetDateTimeString(3), // 3 days from now
                color: 'pink',
                notes: '集合論の証明問題。学務システム(キャンパス)ではなく、演習時間内に紙で提出。裏面にも名前を書くのを忘れないこと！',
                createdAt: new Date(Date.now() - 3600000 * 12).toISOString() // 12 hours ago
            },
            {
                id: 'sample-3',
                title: '英語I 単語テスト準備',
                subject: '英語I',
                status: 'done',
                deadline: getOffsetDateTimeString(-0.5), // completed (past deadline)
                color: 'green',
                notes: 'Week 5 の単語範囲。満点を目指す。',
                createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
            }
        ];
        saveTasks();
    }
}

function saveTasks() {
    localStorage.setItem('uofa_kadai_tasks', JSON.stringify(tasks));
}

// Helper to generate future ISO date-time string
function getOffsetDateTimeString(daysOffset) {
    const d = new Date();
    d.setTime(d.getTime() + daysOffset * 24 * 60 * 60 * 1000);
    // Align to nearest hour for samples
    d.setMinutes(0);
    d.setSeconds(0);
    
    // Convert to local datetime-local format: YYYY-MM-DDThh:mm
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const date = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${date}T${hours}:${minutes}`;
}

// --- EVENT LISTENERS ---
function initEventListeners() {
    // Navigation items
    document.getElementById('view-board-btn').addEventListener('click', () => switchView('board'));
    document.getElementById('view-grid-btn').addEventListener('click', () => switchView('grid'));
    
    // Add task buttons
    document.getElementById('add-task-btn').addEventListener('click', () => openTaskModal());
    
    // Search and Filter controls
    document.getElementById('search-input').addEventListener('input', updateDashboard);
    document.getElementById('filter-subject').addEventListener('change', updateDashboard);
    document.getElementById('filter-status').addEventListener('change', updateDashboard);
    document.getElementById('sort-by').addEventListener('change', updateDashboard);
    
    // Modal controls
    document.getElementById('modal-close-btn').addEventListener('click', closeTaskModal);
    document.getElementById('modal-cancel-btn').addEventListener('click', closeTaskModal);
    document.getElementById('modal-delete-btn').addEventListener('click', deleteTaskFromModal);
    document.getElementById('task-form').addEventListener('submit', saveTaskFromModal);
    
    // Close modal on background click
    document.getElementById('task-modal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('task-modal')) {
            closeTaskModal();
        }
    });

    // Setup drag and drop for Kanban columns
    const columns = document.querySelectorAll('.column-cards');
    columns.forEach(column => {
        column.addEventListener('dragover', dragOverColumn);
        column.addEventListener('dragleave', dragLeaveColumn);
        column.addEventListener('drop', dropOnColumn);
    });
}

// --- VIEW SWITCHING ---
function switchView(view) {
    currentView = view;
    
    const boardBtn = document.getElementById('view-board-btn');
    const gridBtn = document.getElementById('view-grid-btn');
    const boardView = document.getElementById('board-view');
    const gridView = document.getElementById('grid-view');
    const statusFilterWrapper = document.getElementById('status-filter-wrapper');
    
    if (view === 'board') {
        boardBtn.classList.add('active');
        gridBtn.classList.remove('active');
        boardView.classList.remove('hidden');
        gridView.classList.add('hidden');
        statusFilterWrapper.style.display = 'none'; // Status is already represented by columns
    } else {
        boardBtn.classList.remove('active');
        gridBtn.classList.add('active');
        boardView.classList.add('hidden');
        gridView.classList.remove('hidden');
        statusFilterWrapper.style.display = 'flex'; // Need status filter in grid view
    }
    
    updateDashboard();
}

// --- CORE RENDER LOGIC ---
function updateDashboard() {
    // 1. Process stats
    updateStats();
    
    // 2. Refresh filter dropdown options for subjects
    updateSubjectFilterOptions();
    
    // 3. Filter & Sort Tasks
    const searchVal = document.getElementById('search-input').value.toLowerCase();
    const subjectFilter = document.getElementById('filter-subject').value;
    const statusFilter = document.getElementById('filter-status').value;
    const sortBy = document.getElementById('sort-by').value;
    
    let filteredTasks = tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(searchVal) || 
                              task.subject.toLowerCase().includes(searchVal) ||
                              (task.notes && task.notes.toLowerCase().includes(searchVal));
        const matchesSubject = subjectFilter === 'all' || task.subject === subjectFilter;
        const matchesStatus = currentView === 'board' || statusFilter === 'all' || task.status === statusFilter;
        
        return matchesSearch && matchesSubject && matchesStatus;
    });
    
    // Sorting
    filteredTasks.sort((a, b) => {
        if (sortBy === 'deadline-asc') {
            return new Date(a.deadline) - new Date(b.deadline);
        } else if (sortBy === 'deadline-desc') {
            return new Date(b.deadline) - new Date(a.deadline);
        } else if (sortBy === 'created-desc') {
            return new Date(b.createdAt) - new Date(a.createdAt);
        } else if (sortBy === 'created-asc') {
            return new Date(a.createdAt) - new Date(b.createdAt);
        }
        return 0;
    });
    
    // 4. Render to DOM
    if (currentView === 'board') {
        renderBoard(filteredTasks);
    } else {
        renderGrid(filteredTasks);
    }
    
    // Re-initialize Lucide Icons for dynamically generated elements
    lucide.createIcons();
}

function updateStats() {
    const counts = { todo: 0, progress: 0, done: 0, urgent: 0 };
    const now = new Date();
    
    tasks.forEach(task => {
        if (task.status === 'todo') counts.todo++;
        else if (task.status === 'progress') counts.progress++;
        else if (task.status === 'done') counts.done++;
        
        // Calculate urgency: within 24 hours, not completed
        if (task.status !== 'done') {
            const deadlineTime = new Date(task.deadline).getTime();
            const timeDiff = deadlineTime - now.getTime();
            if (timeDiff > 0 && timeDiff <= (24 * 60 * 60 * 1000)) {
                counts.urgent++;
            }
        }
    });
    
    // Render Stats
    document.getElementById('stat-todo').innerText = counts.todo;
    document.getElementById('stat-progress').innerText = counts.progress;
    document.getElementById('stat-done').innerText = counts.done;
    document.getElementById('stat-urgent').innerText = counts.urgent;
    
    // Column counters
    document.getElementById('count-todo').innerText = counts.todo;
    document.getElementById('count-progress').innerText = counts.progress;
    document.getElementById('count-done').innerText = counts.done;
}

function updateSubjectFilterOptions() {
    const subjectFilterDropdown = document.getElementById('filter-subject');
    const currentSelected = subjectFilterDropdown.value;
    
    // Extract unique subjects
    const uniqueSubjects = new Set(DEFAULT_SUBJECTS);
    tasks.forEach(task => {
        if (task.subject.trim()) {
            uniqueSubjects.add(task.subject.trim());
        }
    });
    
    // Rebuild options list
    subjectFilterDropdown.innerHTML = '<option value="all">すべての講義</option>';
    Array.from(uniqueSubjects).sort().forEach(sub => {
        const option = document.createElement('option');
        option.value = sub;
        option.text = sub;
        if (sub === currentSelected) {
            option.selected = true;
        }
        subjectFilterDropdown.appendChild(option);
    });
}

// Generate unique angle for each card based on its ID so rotation stays fixed on re-render
function getTiltAngle(id) {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const degrees = (hash % 50) / 10 - 2.5; // -2.5deg to +2.5deg
    return `${degrees}deg`;
}

function createCardHTML(task) {
    const tilt = getTiltAngle(task.id);
    const timeBadge = getRemainingTimeBadgeHTML(task.deadline, task.status);
    const deadlineFormatted = formatDeadlineString(task.deadline);
    
    // Escape HTML strings for safety
    const safeTitle = escapeHTML(task.title);
    const safeSubject = escapeHTML(task.subject);
    const safeNotes = task.notes ? escapeHTML(task.notes) : '';
    
    return `
        <div class="sticky-note note-color-${task.color} ${task.status === 'done' ? 'status-done' : ''}" 
             id="card-${task.id}" 
             draggable="true" 
             style="--tilt: ${tilt}"
             ondragstart="dragStartCard(event, '${task.id}')"
             onclick="openTaskModal('${task.id}')"
             ondblclick="toggleCardStatus(event, '${task.id}')"
             title="ダブルクリックで進行状況をトグルします">
             
            <header class="note-header">
                <span class="note-subject" title="${safeSubject}">${safeSubject}</span>
                <div class="note-actions">
                    <button class="btn-note-action" onclick="duplicateTask(event, '${task.id}')" title="課題を複製">
                        <i data-lucide="copy"></i>
                    </button>
                    <button class="btn-note-action" onclick="toggleCardStatus(event, '${task.id}')" title="ステータスを変更">
                        <i data-lucide="check"></i>
                    </button>
                </div>
            </header>
            
            <h3 class="note-title">${safeTitle}</h3>
            ${safeNotes ? `<p class="note-details">${safeNotes}</p>` : ''}
            
            <footer class="note-footer">
                <div class="note-deadline" title="提出期限: ${deadlineFormatted}">
                    <i data-lucide="calendar"></i>
                    <span>${deadlineFormatted}</span>
                </div>
                ${timeBadge}
            </footer>
        </div>
    `;
}

function renderBoard(filteredTasks) {
    const todoCol = document.getElementById('column-todo');
    const progressCol = document.getElementById('column-progress');
    const doneCol = document.getElementById('column-done');
    
    todoCol.innerHTML = '';
    progressCol.innerHTML = '';
    doneCol.innerHTML = '';
    
    filteredTasks.forEach(task => {
        const cardHTML = createCardHTML(task);
        if (task.status === 'todo') {
            todoCol.insertAdjacentHTML('beforeend', cardHTML);
        } else if (task.status === 'progress') {
            progressCol.insertAdjacentHTML('beforeend', cardHTML);
        } else if (task.status === 'done') {
            doneCol.insertAdjacentHTML('beforeend', cardHTML);
        }
    });
    
    // Add empty states if columns are empty
    checkColumnEmptyState(todoCol, '未着手の課題はありません。');
    checkColumnEmptyState(progressCol, '進行中の課題はありません。お疲れ様！');
    checkColumnEmptyState(doneCol, '完了した課題はありません。');
}

function renderGrid(filteredTasks) {
    const grid = document.getElementById('all-cards-grid');
    grid.innerHTML = '';
    
    if (filteredTasks.length === 0) {
        grid.innerHTML = '<div class="empty-state-full">該当する課題はありません。</div>';
        return;
    }
    
    filteredTasks.forEach(task => {
        grid.insertAdjacentHTML('beforeend', createCardHTML(task));
    });
}

function checkColumnEmptyState(columnElement, msg) {
    if (columnElement.children.length === 0) {
        columnElement.innerHTML = `<div class="empty-state">${msg}</div>`;
    }
}

// --- DEADLINE TIME UTILITIES ---
function formatDeadlineString(deadlineStr) {
    const d = new Date(deadlineStr);
    const month = d.getMonth() + 1;
    const date = d.getDate();
    const day = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${month}/${date}(${day}) ${hours}:${minutes}`;
}

function getRemainingTimeBadgeHTML(deadlineStr, status) {
    if (status === 'done') {
        return `<span class="remaining-badge badge-completed"><i data-lucide="check"></i>完了</span>`;
    }
    
    const now = new Date().getTime();
    const deadline = new Date(deadlineStr).getTime();
    const diff = deadline - now;
    
    if (diff < 0) {
        return `<span class="remaining-badge badge-expired"><i data-lucide="alert-triangle"></i>期限切れ</span>`;
    }
    
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (minutes <= 60) {
        return `<span class="remaining-badge badge-urgent"><i data-lucide="clock"></i>あと ${minutes} 分</span>`;
    } else if (hours <= 24) {
        return `<span class="remaining-badge badge-urgent"><i data-lucide="clock"></i>あと ${hours} 時間</span>`;
    } else if (days < 2) {
        return `<span class="remaining-badge badge-warning"><i data-lucide="alert-circle"></i>明日締切</span>`;
    } else {
        return `<span class="remaining-badge badge-normal"><i data-lucide="clock"></i>あと ${days} 日</span>`;
    }
}

function updateCountdowns() {
    // Repopulates/calculates countdown badges without full layout rebuild
    tasks.forEach(task => {
        const badgeEl = document.querySelector(`#card-${task.id} .remaining-badge`);
        if (badgeEl) {
            const nextHTML = getRemainingTimeBadgeHTML(task.deadline, task.status);
            badgeEl.outerHTML = nextHTML;
        }
    });
    // Refresh icons since badges are re-rendered
    lucide.createIcons();
    updateStats();
}

// --- INTERACTIVE ACTIONS (DRAG & DROP / DOUBLE CLICK) ---
function dragStartCard(e, id) {
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
    // Add ghost preview styling or just scale
    setTimeout(() => {
        const el = document.getElementById(`card-${id}`);
        if (el) el.style.opacity = '0.5';
    }, 0);
}

// Add global card end callback to handle resetting opacity
document.addEventListener('dragend', (e) => {
    if (e.target.classList.contains('sticky-note')) {
        e.target.style.opacity = '1';
    }
});

function dragOverColumn(e) {
    e.preventDefault();
    const colCards = e.currentTarget;
    colCards.classList.add('drag-over');
}

function dragLeaveColumn(e) {
    const colCards = e.currentTarget;
    colCards.classList.remove('drag-over');
}

function dropOnColumn(e) {
    e.preventDefault();
    const colCards = e.currentTarget;
    colCards.classList.remove('drag-over');
    
    const id = e.dataTransfer.getData('text/plain');
    const newStatus = colCards.parentElement.getAttribute('data-status');
    
    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex !== -1 && tasks[taskIndex].status !== newStatus) {
        tasks[taskIndex].status = newStatus;
        saveTasks();
        updateDashboard();
    }
}

function toggleCardStatus(e, id) {
    e.stopPropagation(); // Avoid triggering card edit modal
    
    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex !== -1) {
        const transitions = {
            'todo': 'progress',
            'progress': 'done',
            'done': 'todo'
        };
        tasks[taskIndex].status = transitions[tasks[taskIndex].status] || 'todo';
        saveTasks();
        updateDashboard();
    }
}

function duplicateTask(e, id) {
    e.stopPropagation(); // Avoid opening modal
    
    const origTask = tasks.find(t => t.id === id);
    if (origTask) {
        const copy = {
            ...origTask,
            id: 'task-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            title: origTask.title + ' (コピー)',
            createdAt: new Date().toISOString()
        };
        tasks.push(copy);
        saveTasks();
        updateDashboard();
    }
}

// --- MODAL DIALOG MANAGEMENT ---
function openTaskModal(id = null) {
    const modal = document.getElementById('task-modal');
    const form = document.getElementById('task-form');
    const deleteBtn = document.getElementById('modal-delete-btn');
    const titleText = document.getElementById('modal-title-text');
    
    form.reset();
    
    if (id) {
        // Edit Mode
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        
        document.getElementById('task-id').value = task.id;
        document.getElementById('task-title').value = task.title;
        document.getElementById('task-subject').value = task.subject;
        document.getElementById('task-status-select').value = task.status;
        document.getElementById('task-deadline').value = task.deadline;
        document.getElementById('task-notes').value = task.notes || '';
        
        // Select color radio
        const colorRadio = form.querySelector(`input[name="task-color"][value="${task.color}"]`);
        if (colorRadio) colorRadio.checked = true;
        
        titleText.innerText = '課題を編集';
        deleteBtn.classList.remove('hidden');
    } else {
        // Create Mode
        document.getElementById('task-id').value = '';
        
        // Set default deadline to tomorrow 23:59
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(23, 59, 0, 0);
        
        const year = tomorrow.getFullYear();
        const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
        const date = String(tomorrow.getDate()).padStart(2, '0');
        const hours = String(tomorrow.getHours()).padStart(2, '0');
        const minutes = String(tomorrow.getMinutes()).padStart(2, '0');
        document.getElementById('task-deadline').value = `${year}-${month}-${date}T${hours}:${minutes}`;
        
        titleText.innerText = '新しい課題';
        deleteBtn.classList.add('hidden');
    }
    
    modal.classList.remove('hidden');
}

function closeTaskModal() {
    document.getElementById('task-modal').classList.add('hidden');
}

function saveTaskFromModal(e) {
    e.preventDefault();
    
    const id = document.getElementById('task-id').value;
    const title = document.getElementById('task-title').value.trim();
    const subject = document.getElementById('task-subject').value.trim();
    const status = document.getElementById('task-status-select').value;
    const deadline = document.getElementById('task-deadline').value;
    const color = document.querySelector('input[name="task-color"]:checked').value;
    const notes = document.getElementById('task-notes').value.trim();
    
    if (!title || !subject || !deadline) {
        alert('必須項目(*)を入力してください。');
        return;
    }
    
    if (id) {
        // Update existing
        const index = tasks.findIndex(t => t.id === id);
        if (index !== -1) {
            tasks[index] = {
                ...tasks[index],
                title,
                subject,
                status,
                deadline,
                color,
                notes
            };
        }
    } else {
        // Add new
        const newTask = {
            id: 'task-' + Date.now(),
            title,
            subject,
            status,
            deadline,
            color,
            notes,
            createdAt: new Date().toISOString()
        };
        tasks.push(newTask);
    }
    
    saveTasks();
    closeTaskModal();
    updateDashboard();
}

function deleteTaskFromModal() {
    const id = document.getElementById('task-id').value;
    if (id && confirm('この課題を削除してもよろしいですか？')) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        closeTaskModal();
        updateDashboard();
    }
}

// --- UTILITY ---
function escapeHTML(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
