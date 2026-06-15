/**
 * Kanban Board — JavaScript
 * Dibuat oleh: lautandigital.id
 * Website: https://lautandigital.id
 */

'use strict';

/* =====================
   State
   ===================== */
let tasks = [];
let editingId = null;
let deletingId = null;
let dragSrcId = null;

const COLUMNS = ['todo', 'inprogress', 'review', 'done'];

const COLUMN_LABELS = {
  todo:       'To Do',
  inprogress: 'In Progress',
  review:     'Review',
  done:       'Done',
};

/* =====================
   Persistence
   ===================== */
function saveTasks() {
  localStorage.setItem('ld_kanban_tasks', JSON.stringify(tasks));
}

function loadTasks() {
  try {
    const raw = localStorage.getItem('ld_kanban_tasks');
    tasks = raw ? JSON.parse(raw) : defaultTasks();
  } catch {
    tasks = defaultTasks();
  }
}

function defaultTasks() {
  return [
    { id: uid(), title: 'Riset kebutuhan pengguna', desc: 'Wawancara dan survei pengguna target.', priority: 'high', due: '', column: 'todo' },
    { id: uid(), title: 'Desain mockup UI', desc: 'Buat wireframe dan prototipe tampilan.', priority: 'medium', due: '', column: 'inprogress' },
    { id: uid(), title: 'Setup environment backend', desc: '', priority: 'low', due: '', column: 'done' },
  ];
}

/* =====================
   Utilities
   ===================== */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(dateStr + 'T00:00:00') < today;
}

function escHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* =====================
   Render
   ===================== */
function render() {
  COLUMNS.forEach(col => {
    const list = document.getElementById('list-' + col);
    const colTasks = tasks.filter(t => t.column === col);

    list.innerHTML = '';
    colTasks.forEach(task => {
      list.appendChild(buildCard(task));
    });

    document.getElementById('count-' + col).textContent = colTasks.length;
  });
}

function buildCard(task) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.id = task.id;
  card.draggable = true;

  const dueFmt   = formatDate(task.due);
  const overdue  = isOverdue(task.due);
  const prioMap  = { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' };

  card.innerHTML = `
    <div class="card-top">
      <p class="card-title">${escHtml(task.title)}</p>
      <div class="card-actions">
        <button class="card-btn edit" data-id="${task.id}" title="Edit">&#9998;</button>
        <button class="card-btn delete" data-id="${task.id}" title="Hapus">&times;</button>
      </div>
    </div>
    ${task.desc ? `<p class="card-desc">${escHtml(task.desc)}</p>` : ''}
    <div class="card-footer">
      <span class="priority-tag ${task.priority}">${prioMap[task.priority]}</span>
      ${dueFmt ? `<span class="due-date ${overdue ? 'overdue' : ''}">&#128197; ${dueFmt}</span>` : ''}
    </div>
  `;

  card.querySelector('.card-btn.edit').addEventListener('click', e => {
    e.stopPropagation();
    openEditModal(task.id);
  });

  card.querySelector('.card-btn.delete').addEventListener('click', e => {
    e.stopPropagation();
    openConfirmDelete(task.id);
  });

  /* Drag events */
  card.addEventListener('dragstart', onDragStart);
  card.addEventListener('dragend',   onDragEnd);

  return card;
}

/* =====================
   Drag & Drop
   ===================== */
function onDragStart(e) {
  dragSrcId = e.currentTarget.dataset.id;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragSrcId);
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.drop-placeholder').forEach(el => el.remove());
  document.querySelectorAll('.card-list').forEach(el => el.classList.remove('drag-active'));
  document.querySelectorAll('.column').forEach(el => el.classList.remove('drag-over'));
}

function setupDropZones() {
  document.querySelectorAll('.card-list').forEach(list => {
    list.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      list.classList.add('drag-active');
      list.closest('.column').classList.add('drag-over');

      /* Show placeholder */
      const existing = list.querySelector('.drop-placeholder');
      if (!existing) {
        const ph = document.createElement('div');
        ph.className = 'drop-placeholder';
        list.appendChild(ph);
      }
    });

    list.addEventListener('dragleave', e => {
      if (!list.contains(e.relatedTarget)) {
        list.classList.remove('drag-active');
        list.closest('.column').classList.remove('drag-over');
        list.querySelectorAll('.drop-placeholder').forEach(el => el.remove());
      }
    });

    list.addEventListener('drop', e => {
      e.preventDefault();
      const targetCol = list.dataset.column;
      const task = tasks.find(t => t.id === dragSrcId);
      if (task) {
        task.column = targetCol;
        saveTasks();
        render();
      }
      list.classList.remove('drag-active');
      list.closest('.column').classList.remove('drag-over');
    });
  });
}

/* =====================
   Modal — Add / Edit
   ===================== */
const modalOverlay = document.getElementById('modalOverlay');
const modalTitle   = document.getElementById('modalTitle');
const taskTitle    = document.getElementById('taskTitle');
const taskDesc     = document.getElementById('taskDesc');
const taskPriority = document.getElementById('taskPriority');
const taskDue      = document.getElementById('taskDue');
const taskColumn   = document.getElementById('taskColumn');

function openAddModal(presetColumn) {
  editingId = null;
  modalTitle.textContent = 'Tambah Tugas';
  taskTitle.value    = '';
  taskDesc.value     = '';
  taskPriority.value = 'medium';
  taskDue.value      = '';
  taskColumn.value   = presetColumn || 'todo';
  taskTitle.classList.remove('error');
  modalOverlay.classList.add('open');
  setTimeout(() => taskTitle.focus(), 60);
}

function openEditModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  modalTitle.textContent = 'Edit Tugas';
  taskTitle.value    = task.title;
  taskDesc.value     = task.desc;
  taskPriority.value = task.priority;
  taskDue.value      = task.due;
  taskColumn.value   = task.column;
  taskTitle.classList.remove('error');
  modalOverlay.classList.add('open');
  setTimeout(() => taskTitle.focus(), 60);
}

function closeModal() {
  modalOverlay.classList.remove('open');
  editingId = null;
}

function saveTask() {
  const title = taskTitle.value.trim();
  if (!title) {
    taskTitle.classList.add('error');
    taskTitle.focus();
    return;
  }
  taskTitle.classList.remove('error');

  if (editingId) {
    const task = tasks.find(t => t.id === editingId);
    if (task) {
      task.title    = title;
      task.desc     = taskDesc.value.trim();
      task.priority = taskPriority.value;
      task.due      = taskDue.value;
      task.column   = taskColumn.value;
    }
  } else {
    tasks.push({
      id:       uid(),
      title,
      desc:     taskDesc.value.trim(),
      priority: taskPriority.value,
      due:      taskDue.value,
      column:   taskColumn.value,
    });
  }

  saveTasks();
  render();
  closeModal();
}

/* =====================
   Confirm Delete Modal
   ===================== */
const confirmOverlay = document.getElementById('confirmOverlay');

function openConfirmDelete(id) {
  deletingId = id;
  confirmOverlay.classList.add('open');
}

function closeConfirm() {
  confirmOverlay.classList.remove('open');
  deletingId = null;
}

function confirmDelete() {
  if (!deletingId) return;
  tasks = tasks.filter(t => t.id !== deletingId);
  saveTasks();
  render();
  closeConfirm();
}

/* =====================
   Event Wiring
   ===================== */
function wireEvents() {
  /* Header button */
  document.getElementById('btnAddTask').addEventListener('click', () => openAddModal());

  /* Modal controls */
  document.getElementById('btnCloseModal').addEventListener('click', closeModal);
  document.getElementById('btnCancel').addEventListener('click', closeModal);
  document.getElementById('btnSaveTask').addEventListener('click', saveTask);

  /* Save on Enter inside title */
  taskTitle.addEventListener('keydown', e => { if (e.key === 'Enter') saveTask(); });

  /* Close modal on overlay click */
  modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

  /* Confirm delete */
  document.getElementById('btnCloseConfirm').addEventListener('click', closeConfirm);
  document.getElementById('btnCancelDelete').addEventListener('click', closeConfirm);
  document.getElementById('btnConfirmDelete').addEventListener('click', confirmDelete);
  confirmOverlay.addEventListener('click', e => { if (e.target === confirmOverlay) closeConfirm(); });

  /* Column add-card buttons */
  document.querySelectorAll('.btn-add-card').forEach(btn => {
    btn.addEventListener('click', () => openAddModal(btn.dataset.column));
  });

  /* ESC key */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeModal();
      closeConfirm();
    }
  });
}

/* =====================
   Init
   ===================== */
function init() {
  loadTasks();
  render();
  setupDropZones();
  wireEvents();
}

document.addEventListener('DOMContentLoaded', init);
