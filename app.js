// ==========================================
// 1. STATE & LOCALSTORAGE FUNCTIONS
// ==========================================
const STORAGE_KEY = "kanban_tasks_v1";

const loadTasks = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Failed to load tasks from LocalStorage:", error);
    return [];
  }
};

const saveTasks = (taskList) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(taskList));
};

let tasks = loadTasks();
let searchQuery = "";
let priorityFilter = "All";
let draggedTaskId = null;
let editingTaskId = null;

// ==========================================
// 2. DOM ELEMENTS
// ==========================================
const taskForm = document.getElementById("task-form");
const taskTitleInput = document.getElementById("task-title");
const taskPriorityInput = document.getElementById("task-priority");
const searchInput = document.getElementById("search-input");
const filterPrioritySelect = document.getElementById("filter-priority");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const clearAllBtn = document.getElementById("clear-all-btn");

const editPanel = document.getElementById("edit-panel");
const editForm = document.getElementById("edit-form");
const editTaskTitleInput = document.getElementById("edit-task-title");
const editTaskPrioritySelect = document.getElementById("edit-task-priority");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

const columnLists = {
  todo: document.getElementById("list-todo"),
  "in-progress": document.getElementById("list-in-progress"),
  completed: document.getElementById("list-completed"),
};

const columnCounts = {
  todo: document.getElementById("count-todo"),
  "in-progress": document.getElementById("count-in-progress"),
  completed: document.getElementById("count-completed"),
};

// ==========================================
// 3. TASK CRUD & FILTER HELPERS
// ==========================================
const addTask = (title, priority) => {
  const newTask = {
    id: String(Date.now()),
    title: title.trim(),
    priority,
    status: "todo",
  };
  tasks = [newTask, ...tasks];
  saveTasks(tasks);
  renderBoard();
};

const updateTask = (id, updates) => {
  tasks = tasks.map((task) => (task.id === id ? { ...task, ...updates } : task));
  saveTasks(tasks);
  renderBoard();
};

const deleteTask = (id) => {
  if (editingTaskId === id) {
    closeEditPanel();
  }
  tasks = tasks.filter((task) => task.id !== id);
  saveTasks(tasks);
  renderBoard();
};

const openEditPanel = (task) => {
  editingTaskId = task.id;
  editTaskTitleInput.value = task.title;
  editTaskPrioritySelect.value = task.priority;
  editPanel.classList.remove("hidden");
  editTaskTitleInput.focus();
};

const closeEditPanel = () => {
  editingTaskId = null;
  editForm.reset();
  editPanel.classList.add("hidden");
};

const getVisibleTasks = () => {
  const query = searchQuery.toLowerCase().trim();
  return tasks.filter((task) => {
    const matchesSearch = !query || task.title.toLowerCase().includes(query);
    const matchesPriority =
      priorityFilter === "All" || task.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });
};

// ==========================================
// 4. CARD & BOARD RENDERING
// ==========================================
const createTaskCard = (task) => {
  const card = document.createElement("div");
  card.className = "task-card";
  card.draggable = true;
  card.dataset.id = task.id;

  const header = document.createElement("div");
  header.className = "task-card-header";

  const titleEl = document.createElement("p");
  titleEl.className = "task-title";
  titleEl.textContent = task.title;

  const badge = document.createElement("span");
  badge.className = `priority-badge priority-${task.priority}`;
  badge.textContent = task.priority;

  header.append(titleEl, badge);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const statusSelect = document.createElement("select");
  statusSelect.className = "status-select";
  statusSelect.setAttribute("aria-label", "Move task to column");

  [
    { value: "todo", label: "To Do" },
    { value: "in-progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
  ].forEach(({ value, label }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = task.status === value;
    statusSelect.appendChild(option);
  });

  statusSelect.addEventListener("change", (event) => {
    updateTask(task.id, { status: event.target.value });
  });

  const buttonGroup = document.createElement("div");
  buttonGroup.className = "action-buttons";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "btn-small";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => openEditPanel(task));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn-small btn-delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => deleteTask(task.id));

  buttonGroup.append(editBtn, deleteBtn);
  actions.append(statusSelect, buttonGroup);
  card.append(header, actions);

  card.addEventListener("dragstart", (event) => {
    draggedTaskId = task.id;
    card.classList.add("dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", task.id);
  });

  card.addEventListener("dragend", () => {
    draggedTaskId = null;
    card.classList.remove("dragging");
  });

  return card;
};

const renderBoard = () => {
  const visibleTasks = getVisibleTasks();
  const hasActiveFilter =
    Boolean(searchQuery.trim()) || priorityFilter !== "All";

  Object.entries(columnLists).forEach(([status, listEl]) => {
    listEl.innerHTML = "";
    const columnTasks = visibleTasks.filter((task) => task.status === status);
    columnCounts[status].textContent = columnTasks.length;

    if (columnTasks.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-message";
      empty.textContent = hasActiveFilter
        ? "No matching tasks here"
        : "No tasks here";
      listEl.appendChild(empty);
      return;
    }

    columnTasks.forEach((task) => {
      listEl.appendChild(createTaskCard(task));
    });
  });
};

// ==========================================
// 5. DRAG AND DROP COLUMNS & EVENT LISTENERS
// ==========================================
const setupDragAndDrop = () => {
  Object.values(columnLists).forEach((listEl) => {
    listEl.addEventListener("dragover", (event) => {
      event.preventDefault();
      listEl.classList.add("drag-over");
    });

    listEl.addEventListener("dragleave", () => {
      listEl.classList.remove("drag-over");
    });

    listEl.addEventListener("drop", (event) => {
      event.preventDefault();
      listEl.classList.remove("drag-over");
      const id = event.dataTransfer.getData("text/plain") || draggedTaskId;
      const newStatus = listEl.dataset.status;
      if (id && newStatus) {
        updateTask(id, { status: newStatus });
      }
    });
  });
};

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskTitleInput.value.trim();
  if (!title) return;

  addTask(title, taskPriorityInput.value);
  taskTitleInput.value = "";
  taskPriorityInput.value = "Medium";
  taskTitleInput.focus();
});

editForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!editingTaskId) return;

  const updatedTitle = editTaskTitleInput.value.trim();
  if (!updatedTitle) return;

  updateTask(editingTaskId, {
    title: updatedTitle,
    priority: editTaskPrioritySelect.value,
  });
  closeEditPanel();
});

cancelEditBtn.addEventListener("click", closeEditPanel);

searchInput.addEventListener("input", (event) => {
  searchQuery = event.target.value;
  renderBoard();
});

filterPrioritySelect.addEventListener("change", (event) => {
  priorityFilter = event.target.value;
  renderBoard();
});

resetFiltersBtn.addEventListener("click", () => {
  searchQuery = "";
  priorityFilter = "All";
  searchInput.value = "";
  filterPrioritySelect.value = "All";
  renderBoard();
});

clearAllBtn.addEventListener("click", () => {
  if (tasks.length === 0) return;
  if (confirm("Delete all tasks from the board?")) {
    closeEditPanel();
    tasks = [];
    saveTasks(tasks);
    renderBoard();
  }
});

// ==========================================
// 6. INITIALIZE
// ==========================================
setupDragAndDrop();
renderBoard();