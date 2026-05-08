import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'

type TaskPriority = 'high' | 'medium' | 'low'
type TaskStatus = 'todo' | 'done'
type TaskFilter = 'active' | 'done' | 'all'

type Task = {
  id: string
  title: string
  memo: string
  priority: TaskPriority
  estimateMinutes: number
  status: TaskStatus
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

type TaskDraft = {
  title: string
  memo: string
  priority: TaskPriority
  estimateMinutes: number
}

const STORAGE_KEY = 'next-action.tasks.v1'

const defaultDraft: TaskDraft = {
  title: '',
  memo: '',
  priority: 'medium',
  estimateMinutes: 15,
}

const priorityWeight: Record<TaskPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
}

const priorityLabel: Record<TaskPriority, string> = {
  high: '高',
  medium: '中',
  low: '低',
}

const estimateOptions = [5, 10, 15, 25, 45, 60]

function isTask(value: unknown): value is Task {
  if (!value || typeof value !== 'object') {
    return false
  }

  const task = value as Partial<Task>

  return (
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    typeof task.memo === 'string' &&
    ['high', 'medium', 'low'].includes(task.priority ?? '') &&
    typeof task.estimateMinutes === 'number' &&
    ['todo', 'done'].includes(task.status ?? '') &&
    typeof task.createdAt === 'string' &&
    typeof task.updatedAt === 'string' &&
    (typeof task.completedAt === 'string' || task.completedAt === null)
  )
}

function loadTasks(): Task[] {
  try {
    const rawTasks = localStorage.getItem(STORAGE_KEY)

    if (!rawTasks) {
      return []
    }

    const parsedTasks = JSON.parse(rawTasks)

    if (!Array.isArray(parsedTasks)) {
      return []
    }

    return parsedTasks.filter(isTask)
  } catch {
    return []
  }
}

function saveTasks(tasks: Task[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
}

function createTaskId() {
  return `task_${Date.now()}_${crypto.randomUUID()}`
}

function getNextTask(tasks: Task[]) {
  return [...tasks]
    .filter((task) => task.status === 'todo')
    .sort((a, b) => {
      const priorityDiff = priorityWeight[b.priority] - priorityWeight[a.priority]

      if (priorityDiff !== 0) {
        return priorityDiff
      }

      const estimateDiff = a.estimateMinutes - b.estimateMinutes

      if (estimateDiff !== 0) {
        return estimateDiff
      }

      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })[0]
}

function App() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks())
  const [draft, setDraft] = useState<TaskDraft>(defaultDraft)
  const [filter, setFilter] = useState<TaskFilter>('active')
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<TaskDraft>(defaultDraft)

  useEffect(() => {
    saveTasks(tasks)
  }, [tasks])

  const nextTask = useMemo(() => getNextTask(tasks), [tasks])

  const visibleTasks = useMemo(() => {
    if (filter === 'active') {
      return tasks.filter((task) => task.status === 'todo')
    }

    if (filter === 'done') {
      return tasks.filter((task) => task.status === 'done')
    }

    return tasks
  }, [filter, tasks])

  const activeTaskCount = tasks.filter((task) => task.status === 'todo').length
  const doneTaskCount = tasks.filter((task) => task.status === 'done').length

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = draft.title.trim()

    if (!title) {
      return
    }

    const now = new Date().toISOString()
    const task: Task = {
      id: createTaskId(),
      title,
      memo: draft.memo.trim(),
      priority: draft.priority,
      estimateMinutes: draft.estimateMinutes,
      status: 'todo',
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    }

    setTasks((currentTasks) => [task, ...currentTasks])
    setDraft(defaultDraft)
  }

  function toggleTaskStatus(taskId: string) {
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== taskId) {
          return task
        }

        const nextStatus = task.status === 'todo' ? 'done' : 'todo'
        const now = new Date().toISOString()

        return {
          ...task,
          status: nextStatus,
          updatedAt: now,
          completedAt: nextStatus === 'done' ? now : null,
        }
      }),
    )
  }

  function deleteTask(taskId: string) {
    setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId))
  }

  function startEditing(task: Task) {
    setEditingTaskId(task.id)
    setEditingDraft({
      title: task.title,
      memo: task.memo,
      priority: task.priority,
      estimateMinutes: task.estimateMinutes,
    })
  }

  function cancelEditing() {
    setEditingTaskId(null)
    setEditingDraft(defaultDraft)
  }

  function saveEditing(taskId: string) {
    const title = editingDraft.title.trim()

    if (!title) {
      return
    }

    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              title,
              memo: editingDraft.memo.trim(),
              priority: editingDraft.priority,
              estimateMinutes: editingDraft.estimateMinutes,
              updatedAt: new Date().toISOString(),
            }
          : task,
      ),
    )
    cancelEditing()
  }

  return (
    <main className="min-h-screen bg-[#f7f8f3] text-stone-950">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-3 border-b border-stone-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-700">Next Action</p>
            <h1 className="mt-1 text-3xl font-bold tracking-normal sm:text-4xl">
              次何するか
            </h1>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm sm:w-56">
            <div className="rounded-lg border border-stone-200 bg-white px-3 py-2">
              <p className="text-stone-500">未完了</p>
              <p className="text-xl font-semibold">{activeTaskCount}</p>
            </div>
            <div className="rounded-lg border border-stone-200 bg-white px-3 py-2">
              <p className="text-stone-500">完了</p>
              <p className="text-xl font-semibold">{doneTaskCount}</p>
            </div>
          </div>
        </header>

        <section className="grid flex-1 gap-5 py-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
              <p className="text-sm font-semibold text-emerald-800">
                次にやること
              </p>
              {nextTask ? (
                <div className="mt-3 space-y-3">
                  <div>
                    <h2 className="break-words text-2xl font-bold tracking-normal text-emerald-950">
                      {nextTask.title}
                    </h2>
                    {nextTask.memo && (
                      <p className="mt-2 break-words text-sm leading-6 text-emerald-900">
                        {nextTask.memo}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm">
                    <span className="rounded-md bg-white px-2.5 py-1 font-medium text-emerald-950">
                      優先度 {priorityLabel[nextTask.priority]}
                    </span>
                    <span className="rounded-md bg-white px-2.5 py-1 font-medium text-emerald-950">
                      {nextTask.estimateMinutes}分
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaskStatus(nextTask.id)}
                    className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"
                  >
                    完了にする
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-emerald-900">
                  未完了タスクはありません。思いついたものを1つ追加しましょう。
                </p>
              )}
            </section>

            <section className="rounded-lg border border-stone-200 bg-white p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-bold tracking-normal">タスク一覧</h2>
                <div className="grid grid-cols-3 rounded-lg bg-stone-100 p-1 text-sm">
                  {(['active', 'done', 'all'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFilter(value)}
                      className={`min-h-10 rounded-md px-3 font-semibold transition ${
                        filter === value
                          ? 'bg-white text-stone-950 shadow-sm'
                          : 'text-stone-600 hover:text-stone-950'
                      }`}
                    >
                      {value === 'active'
                        ? '未完了'
                        : value === 'done'
                          ? '完了'
                          : 'すべて'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {visibleTasks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-stone-300 bg-stone-50 p-5 text-sm leading-6 text-stone-600">
                    表示するタスクがありません。
                  </div>
                ) : (
                  visibleTasks.map((task) => (
                    <article
                      key={task.id}
                      className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm"
                    >
                      {editingTaskId === task.id ? (
                        <div className="space-y-3">
                          <input
                            value={editingDraft.title}
                            onChange={(event) =>
                              setEditingDraft((currentDraft) => ({
                                ...currentDraft,
                                title: event.target.value,
                              }))
                            }
                            className="min-h-11 w-full rounded-lg border border-stone-300 px-3 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                            aria-label="編集タイトル"
                          />
                          <textarea
                            value={editingDraft.memo}
                            onChange={(event) =>
                              setEditingDraft((currentDraft) => ({
                                ...currentDraft,
                                memo: event.target.value,
                              }))
                            }
                            className="min-h-24 w-full rounded-lg border border-stone-300 px-3 py-2 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                            aria-label="編集メモ"
                          />
                          <TaskControls
                            draft={editingDraft}
                            onChange={setEditingDraft}
                          />
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <button
                              type="button"
                              onClick={() => saveEditing(task.id)}
                              className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                              disabled={!editingDraft.title.trim()}
                            >
                              保存
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditing}
                              className="min-h-11 rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                            >
                              キャンセル
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => toggleTaskStatus(task.id)}
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-sm font-bold ${
                                task.status === 'done'
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : 'border-stone-300 bg-white text-transparent hover:border-emerald-700'
                              }`}
                              aria-label={
                                task.status === 'done'
                                  ? '未完了に戻す'
                                  : '完了にする'
                              }
                            >
                              ✓
                            </button>
                            <div className="min-w-0 flex-1">
                              <h3
                                className={`break-words text-lg font-semibold tracking-normal ${
                                  task.status === 'done'
                                    ? 'text-stone-400 line-through'
                                    : 'text-stone-950'
                                }`}
                              >
                                {task.title}
                              </h3>
                              {task.memo && (
                                <p className="mt-1 break-words text-sm leading-6 text-stone-600">
                                  {task.memo}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 text-xs font-semibold">
                            <span className="rounded-md bg-amber-100 px-2.5 py-1 text-amber-900">
                              優先度 {priorityLabel[task.priority]}
                            </span>
                            <span className="rounded-md bg-sky-100 px-2.5 py-1 text-sky-900">
                              {task.estimateMinutes}分
                            </span>
                            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-stone-700">
                              {task.status === 'done' ? '完了済み' : '未完了'}
                            </span>
                          </div>

                          <div className="flex flex-col gap-2 sm:flex-row">
                            <button
                              type="button"
                              onClick={() => startEditing(task)}
                              className="min-h-10 rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTask(task.id)}
                              className="min-h-10 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              削除
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-5 lg:self-start">
            <form
              onSubmit={addTask}
              className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <h2 className="text-xl font-bold tracking-normal">タスク追加</h2>
              <div className="mt-4 space-y-4">
                <label className="block">
                  <span className="text-sm font-semibold text-stone-700">
                    タイトル
                  </span>
                  <input
                    value={draft.title}
                    onChange={(event) =>
                      setDraft((currentDraft) => ({
                        ...currentDraft,
                        title: event.target.value,
                      }))
                    }
                    placeholder="例: 企画メモを10分だけ書く"
                    className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-stone-700">
                    メモ
                  </span>
                  <textarea
                    value={draft.memo}
                    onChange={(event) =>
                      setDraft((currentDraft) => ({
                        ...currentDraft,
                        memo: event.target.value,
                      }))
                    }
                    placeholder="補足があれば入力"
                    className="mt-1 min-h-24 w-full rounded-lg border border-stone-300 px-3 py-2 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>

                <TaskControls draft={draft} onChange={setDraft} />

                <button
                  type="submit"
                  disabled={!draft.title.trim()}
                  className="min-h-12 w-full rounded-lg bg-stone-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                >
                  追加する
                </button>
              </div>
            </form>
          </aside>
        </section>
      </div>
    </main>
  )
}

function TaskControls({
  draft,
  onChange,
}: {
  draft: TaskDraft
  onChange: (draft: TaskDraft | ((currentDraft: TaskDraft) => TaskDraft)) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
      <label className="block">
        <span className="text-sm font-semibold text-stone-700">優先度</span>
        <select
          value={draft.priority}
          onChange={(event) =>
            onChange((currentDraft) => ({
              ...currentDraft,
              priority: event.target.value as TaskPriority,
            }))
          }
          className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
        >
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>
      </label>

      <label className="block">
        <span className="text-sm font-semibold text-stone-700">見積もり</span>
        <select
          value={draft.estimateMinutes}
          onChange={(event) =>
            onChange((currentDraft) => ({
              ...currentDraft,
              estimateMinutes: Number(event.target.value),
            }))
          }
          className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
        >
          {estimateOptions.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes}分
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export default App
