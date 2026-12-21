'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  CheckSquare,
  ListTodo,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export interface TodoList {
  id: string;
  name: string;
  created_at: string;
}

export interface TodoItem {
  id: string;
  list_id: string;
  title: string;
  is_done: boolean;
  created_at: string;
}

interface TodoAppProps {
  userId: string;
  userEmail: string;
  initialLists: TodoList[];
  initialItems: TodoItem[];
}

type FilterMode = 'all' | 'open' | 'done';

export default function TodoApp({
  userId,
  userEmail,
  initialLists,
  initialItems,
}: TodoAppProps) {
  const router = useRouter();
  const supabase = createClient();

  const [lists, setLists] = useState<TodoList[]>(initialLists);
  const [items, setItems] = useState<TodoItem[]>(initialItems);
  const [selectedListId, setSelectedListId] = useState<string | null>(
    initialLists[0]?.id ?? null
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // List creation & editing
  const [newListName, setNewListName] = useState('');
  const [listError, setListError] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editingListName, setEditingListName] = useState('');
  const [listToDelete, setListToDelete] = useState<TodoList | null>(null);

  // Item creation & editing
  const [newItemTitle, setNewItemTitle] = useState('');
  const [itemError, setItemError] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItemTitle, setEditingItemTitle] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  // Global status
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedList = useMemo(
    () => lists.find((l) => l.id === selectedListId) ?? null,
    [lists, selectedListId]
  );

  const openCountByList = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (!item.is_done) {
        counts[item.list_id] = (counts[item.list_id] ?? 0) + 1;
      }
    }
    return counts;
  }, [items]);

  const currentListItems = useMemo(() => {
    if (!selectedListId) return [];
    const listItems = items.filter((item) => item.list_id === selectedListId);

    const filtered = listItems.filter((item) => {
      if (filter === 'open') return !item.is_done;
      if (filter === 'done') return item.is_done;
      return true;
    });

    // Sort open tasks first, completed tasks at the bottom
    return [...filtered].sort((a, b) => {
      if (a.is_done !== b.is_done) return a.is_done ? 1 : -1;
      return a.created_at.localeCompare(b.created_at);
    });
  }, [items, selectedListId, filter]);

  const completedInCurrentList = useMemo(
    () =>
      selectedListId
        ? items.filter((i) => i.list_id === selectedListId && i.is_done).length
        : 0,
    [items, selectedListId]
  );

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function handleCreateList(e: FormEvent) {
    e.preventDefault();
    setListError(null);
    setActionError(null);

    const trimmed = newListName.trim();
    if (!trimmed) {
      setListError('List name cannot be empty.');
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase
      .from('lists')
      .insert({ name: trimmed, user_id: userId })
      .select('id, name, created_at')
      .single();

    setSubmitting(false);

    if (error || !data) {
      setActionError(error?.message ?? 'Could not create list.');
      return;
    }

    const created = data as TodoList;
    setLists((prev) => [...prev, created]);
    setSelectedListId(created.id);
    setNewListName('');
    setMobileMenuOpen(false);
  }

  async function handleRenameList(listId: string) {
    setActionError(null);
    const trimmed = editingListName.trim();
    if (!trimmed) {
      setActionError('List name cannot be empty.');
      return;
    }

    const { error } = await supabase
      .from('lists')
      .update({ name: trimmed })
      .eq('id', listId);

    if (error) {
      setActionError(error.message);
      return;
    }

    setLists((prev) =>
      prev.map((l) => (l.id === listId ? { ...l, name: trimmed } : l))
    );
    setEditingListId(null);
    setEditingListName('');
  }

  async function confirmDeleteList() {
    if (!listToDelete) return;
    setActionError(null);

    const deletingId = listToDelete.id;
    const { error } = await supabase.from('lists').delete().eq('id', deletingId);

    if (error) {
      setActionError(error.message);
      setListToDelete(null);
      return;
    }

    const remainingLists = lists.filter((l) => l.id !== deletingId);
    setLists(remainingLists);
    setItems((prev) => prev.filter((item) => item.list_id !== deletingId));

    if (selectedListId === deletingId) {
      setSelectedListId(remainingLists[0]?.id ?? null);
    }
    setListToDelete(null);
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault();
    setItemError(null);
    setActionError(null);

    if (!selectedListId) {
      setItemError('Create or select a list first.');
      return;
    }

    const trimmed = newItemTitle.trim();
    if (!trimmed) {
      setItemError('Task description cannot be empty.');
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase
      .from('items')
      .insert({
        list_id: selectedListId,
        user_id: userId,
        title: trimmed,
        is_done: false,
      })
      .select('id, list_id, title, is_done, created_at')
      .single();

    setSubmitting(false);

    if (error || !data) {
      setActionError(error?.message ?? 'Could not add task.');
      return;
    }

    setItems((prev) => [...prev, data as TodoItem]);
    setNewItemTitle('');
  }

  async function handleToggleItem(item: TodoItem) {
    setActionError(null);
    const nextDone = !item.is_done;

    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_done: nextDone } : i))
    );

    const { error } = await supabase
      .from('items')
      .update({ is_done: nextDone })
      .eq('id', item.id);

    if (error) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_done: item.is_done } : i))
      );
      setActionError(error.message);
    }
  }

  async function handleSaveItemEdit(itemId: string) {
    setActionError(null);
    const trimmed = editingItemTitle.trim();
    if (!trimmed) {
      setActionError('Task description cannot be empty.');
      return;
    }

    const { error } = await supabase
      .from('items')
      .update({ title: trimmed })
      .eq('id', itemId);

    if (error) {
      setActionError(error.message);
      return;
    }

    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, title: trimmed } : i))
    );
    setEditingItemId(null);
    setEditingItemTitle('');
  }

  async function handleDeleteItem(itemId: string) {
    setActionError(null);
    const previous = items;
    setItems((prev) => prev.filter((i) => i.id !== itemId));

    const { error } = await supabase.from('items').delete().eq('id', itemId);
    if (error) {
      setItems(previous);
      setActionError(error.message);
    }
  }

  async function handleClearCompleted() {
    if (!selectedListId) return;
    setActionError(null);

    const { error } = await supabase
      .from('items')
      .delete()
      .eq('list_id', selectedListId)
      .eq('is_done', true);

    if (error) {
      setActionError(error.message);
      return;
    }

    setItems((prev) =>
      prev.filter((i) => !(i.list_id === selectedListId && i.is_done))
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle lists menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <CheckSquare className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-slate-900">
                FormulaX Tasks
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:inline">
              {userEmail}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 py-6 sm:px-6">
        {/* Lists Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } w-full shrink-0 md:block md:w-72`}
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              <ListTodo className="h-4 w-4" />
              Your Lists
            </h2>

            <form onSubmit={handleCreateList} className="mb-3 flex gap-2">
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New list name..."
                aria-label="New list name"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Create list"
                className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            {listError && (
              <p className="mb-3 text-xs text-red-600">{listError}</p>
            )}

            {lists.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                No lists yet. Create your first list above to get started.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {lists.map((list) => {
                  const isActive = list.id === selectedListId;
                  const openCount = openCountByList[list.id] ?? 0;
                  const isEditing = editingListId === list.id;

                  return (
                    <li
                      key={list.id}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition ${
                        isActive
                          ? 'bg-indigo-50 font-semibold text-indigo-700'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-1.5">
                          <input
                            type="text"
                            value={editingListName}
                            onChange={(e) => setEditingListName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameList(list.id);
                              if (e.key === 'Escape') setEditingListId(null);
                            }}
                            autoFocus
                            aria-label="Rename list"
                            className="min-w-0 flex-1 rounded border border-indigo-300 bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameList(list.id)}
                            aria-label="Save list name"
                            className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingListId(null)}
                            aria-label="Cancel rename"
                            className="rounded p-1 text-slate-500 hover:bg-slate-200"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedListId(list.id);
                              setMobileMenuOpen(false);
                            }}
                            className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                          >
                            <span className="truncate">{list.name}</span>
                            <span
                              title={`${openCount} open items`}
                              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                                isActive
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {openCount}
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingListId(list.id);
                                setEditingListName(list.name);
                              }}
                              aria-label={`Rename ${list.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setListToDelete(list)}
                              aria-label={`Delete ${list.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Tasks Workspace */}
        <main className={`${mobileMenuOpen ? 'hidden md:block' : 'block'} min-w-0 flex-1`}>
          {actionError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {actionError}
            </div>
          )}

          {!selectedList ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <ListTodo className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <h2 className="text-lg font-semibold text-slate-800">
                Create your first list
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Add a list on the left (like &ldquo;Work&rdquo; or &ldquo;Personal&rdquo;) to start adding tasks.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              {/* List Header */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    {selectedList.name}
                  </h1>
                  <p className="text-sm text-slate-500">
                    {openCountByList[selectedList.id] ?? 0} open{' '}
                    {(openCountByList[selectedList.id] ?? 0) === 1
                      ? 'task'
                      : 'tasks'}
                  </p>
                </div>

                {/* Filter Tabs + Clear Completed */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                    {(['all', 'open', 'done'] as FilterMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFilter(mode)}
                        className={`rounded-md px-3 py-1.5 capitalize transition ${
                          filter === mode
                            ? 'bg-white text-indigo-700 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  {completedInCurrentList > 0 && (
                    <button
                      type="button"
                      onClick={handleClearCompleted}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      Clear completed ({completedInCurrentList})
                    </button>
                  )}
                </div>
              </div>

              {/* Add Item Form */}
              <form onSubmit={handleAddItem} className="mb-2 flex gap-2">
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder="Add a new task..."
                  aria-label="Add a new task"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  Add Task
                </button>
              </form>

              {itemError && (
                <p className="mb-3 text-xs text-red-600">{itemError}</p>
              )}

              {/* Task Items */}
              <div className="mt-5">
                {currentListItems.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                    {filter === 'all'
                      ? 'No tasks in this list yet. Add your first task above.'
                      : `No ${filter} tasks in this list.`}
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {currentListItems.map((item) => {
                      const isEditing = editingItemId === item.id;

                      return (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <input
                              type="checkbox"
                              checked={item.is_done}
                              onChange={() => handleToggleItem(item)}
                              aria-label={`Mark "${item.title}" as ${
                                item.is_done ? 'not done' : 'done'
                              }`}
                              className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />

                            {isEditing ? (
                              <div className="flex flex-1 items-center gap-2">
                                <input
                                  type="text"
                                  value={editingItemTitle}
                                  onChange={(e) =>
                                    setEditingItemTitle(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter')
                                      handleSaveItemEdit(item.id);
                                    if (e.key === 'Escape')
                                      setEditingItemId(null);
                                  }}
                                  autoFocus
                                  aria-label="Edit task text"
                                  className="min-w-0 flex-1 rounded-lg border border-indigo-300 px-3 py-1 text-sm text-slate-900 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveItemEdit(item.id)}
                                  aria-label="Save task"
                                  className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingItemId(null)}
                                  aria-label="Cancel task edit"
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`min-w-0 flex-1 break-words text-sm ${
                                  item.is_done
                                    ? 'text-slate-400 line-through'
                                    : 'text-slate-800'
                                }`}
                              >
                                {item.title}
                              </span>
                            )}
                          </div>

                          {!isEditing && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItemId(item.id);
                                  setEditingItemTitle(item.title);
                                }}
                                aria-label={`Edit "${item.title}"`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                aria-label={`Delete "${item.title}"`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Delete List Confirmation Modal */}
      {listToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Delete list?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">
                &ldquo;{listToDelete.name}&rdquo;
              </span>
              ? All tasks inside this list will also be permanently deleted.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setListToDelete(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteList}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Delete list
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
