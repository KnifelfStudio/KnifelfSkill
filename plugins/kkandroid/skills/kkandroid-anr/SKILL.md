---
name: kkandroid-anr
description: Audit main-thread blocking and triage ANR traces. Use for ANR risk reviews or ANR reports; not for ordinary crashes or jank.
---

# ANR audit and diagnosis

Pick a route by the user's request. Both follow `kkdebug`'s iron law: no conclusion without evidence.

## Route A: static audit of ANR risk in code

A candidate is a finding only if it passes steps 2, 3 and 5 (step 4 has its own proof).

**Step 1: list candidates**

- Blocking primitives and locks: `runBlocking`, blocking Futures, Latches, `synchronized` waits, `Thread.sleep`, RxJava `blocking*`, locks contended with background threads.
- Sync I/O or heavy compute: network, disk, file, DB (`SharedPreferences.Editor.commit()`, `ContentResolver.query`, non-suspend DAO calls), bitmap decoding, large JSON/XML parsing, `MediaPlayer.prepare()`, unbounded loops.
- Sync IPC or slow component lifecycle: cross-process Binder or ContentProvider calls; heavy work in lifecycle callbacks of `Application`, `Activity`, `Service`, `BroadcastReceiver`, `ContentProvider`.
- Modifying window-attached Views from a background thread (step 4).

**Step 2: prove which thread runs it (mandatory)**

- Check enclosing scope: `lifecycleScope`, `viewModelScope` default to main; check Rx schedulers, Executors, Handlers; ContentProvider query runs on a Binder thread cross-process, on the caller's thread in-process.
- If the thread depends on the caller, trace 1–2 caller levels up and write the verified call chain.
- For listeners/callbacks, confirm who dispatches them on which thread.
- If you can't prove main thread (or a Binder thread being synchronously waited on), mark "thread unconfirmed" and exclude.

**Step 3: prove it really blocks**

- Reads of already-initialized in-memory data return immediately: `StateFlow.value`, `first()` on `StateFlow` or `SharedFlow` with `replay >= 1`, `blockingFirst()` on initialized `BehaviorSubject`/`BehaviorRelay`. Check how the source is initialized before judging.
- Suspending ≠ blocking: suspend functions, `delay`, coroutine `Mutex`/`Semaphore` don't hold a thread.
- `runBlocking` blocks only its calling thread; on a background thread it doesn't stall main unless main waits on that thread.
- A one-off wait of tens to ~100 ms, not in a loop or hot path, is far below the 5 s input timeout and drops only a few frames: not an ANR finding; at most list as excluded.
- Blocking primitive on main that currently does only in-memory work: LOW; state why it doesn't stall today and what change would make it.

**Step 4: background View mutation — sync barrier leak**

Mutating an attached View off the main thread can throw `CalledFromWrongThreadException`, and also cause ANR: `invalidate()` reaches `scheduleTraversals()` without a thread check; concurrent entry from background and main overwrites the sync barrier token, leaving a barrier that's never removed, starving all main-thread sync messages (fixed in Android 17; 16 and below affected). Creating/configuring not-yet-attached Views in background doesn't trigger it.

- Find: View or Adapter mutations in `Dispatchers.Default`/`IO` coroutines, background Rx schedulers, thread pools, and network, image loading, media, sensor, Binder listeners called back on worker threads.
- Detect: Android 17 `View#registerCalledFromWrongThreadListener` (needs compileSdk 37 and SDK check); on debug builds `adb shell am compat enable ENFORCE_THREAD_CHECKS_ON_VIEW_ROOT_IMPL_APIS <package>`; Robolectric 4.17+ (first in 4.17-beta-1) unit tests with `-Drobolectric.enforceViewMethodsCalledOnMainThread=true`; older versions ignore it.
- Fix the thread at the root scope: launch coroutines on main, wrap only slow I/O/compute in `withContext(Dispatchers.IO/Default)`; for pools/callbacks, do UI reads/writes on main before submitting background work, or have upstream deliver results on main.

**Step 5: ownership and severity**

- Report only issues whose blocking statement or off-thread View mutation is in this file. If an external caller blocks inside a callback defined here, attribute it to that file.
- HIGH: main-thread I/O or long waits on main paths (startup, lifecycle, input), or background mutation of attached Views.
- MEDIUM: main-thread blocking on secondary paths, or bounded stalls of a few hundred ms.
- LOW: latent hazards that do only in-memory work today, or Binder-thread blocking reachable only by external processes.

**Output**: first line is the verdict (`ANR risk: yes (max HIGH)` or `ANR risk: none found in this file`); each finding: line number, executing thread and call chain, why it blocks, severity, fix; last line lists excluded candidates and reasons.

## Route B: diagnose from an ANR trace

System timeouts to compare with (AOSP defaults; vendors may change them): input 5 s; foreground broadcast 10 s and background broadcast 60 s, both extended up to double on Android 14+ when the process is short of CPU; service start 20 s foreground, 200 s background.

**Work through it in this order**

1. **ANR type and thread.** Confirm the dump (`--- pid N`, `Cmd line:`) is the ANR process. Input, `onReceive()`, service callbacks and `onStartJob()`/`onStopJob()`: main thread. Receiver that called `goAsync()`: also the worker threads, since the clock runs until `PendingResult.finish()`. Provider called from another process: its binder threads.
2. **Thread blocked or busy.** Name the cause from the stack: blocking I/O, slow or many binder calls, heavy compute, a sync wait, or a lock. For a lock, find the holder in the dump; the slow code to fix is there.
3. **Main idle in `nativePollOnce`.** The stack doesn't show the stall. Android's guidance gives four reasons; look for evidence of each:
   - Late dump: the thread recovered before the stacks were taken. If the trace has a Debug Store section, look for a looper message over 2 s that just finished.
   - Wrong thread: a deadlocked or slow worker, binder or `goAsync()` thread, or a missing `finish()`.
   - Leaked sync barrier (step 4 of route A): a background thread changing an attached View.
   - System load: the process wasn't scheduled.

   Idle-main **input** ANRs without such evidence need no action. Don't ignore them for **broadcast** and **service** ANRs.
4. **No stack frames.** The dump timed out or the process died first. Not actionable alone: use other reports of the same ANR or a Perfetto trace.
5. **System load.** Check in a Perfetto trace whether main was running, runnable or waiting. Not scheduled because of other processes: don't propose app changes.

**Output**: the ANR type and thread, the cause with its stack lines, the fix. Evidence missing: say which cause is still possible and what to collect next; don't pick one.

## Source

Distilled from [android/skills](https://github.com/android/skills) `performance/anr-audit-and-fix` and its references (Google LLC, Apache-2.0), rewritten. Route B follows Android's "Diagnose and fix ANRs" page.
