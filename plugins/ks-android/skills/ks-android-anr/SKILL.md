---
name: ks-android-anr
description: Audit main-thread blocking and triage ANR traces. Use for ANR risk reviews or ANR reports; not for ordinary crashes or jank.
---

# ANR audit and diagnosis

Pick a route by the user's request. Both follow `ks-debug`'s iron law: no conclusion without evidence.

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
- A one-off wait of tens to ~100 ms, not in a loop or hot path, drops only a few frames: not an ANR finding; at most list as excluded.
- Blocking primitive on main that currently does only in-memory work: LOW; state why it doesn't stall today and what change would make it.

**Step 4: background View mutation — sync barrier leak**

Mutating an attached View off the main thread can throw `CalledFromWrongThreadException`, and also cause ANR: `invalidate()` reaches `scheduleTraversals()` without a thread check; concurrent entry from background and main overwrites the sync barrier token, leaving a barrier that's never removed, starving all main-thread sync messages (fixed in Android 17; 16 and below affected). Creating/configuring not-yet-attached Views in background doesn't trigger it.

- Find: View or Adapter mutations in `Dispatchers.Default`/`IO` coroutines, background Rx schedulers, thread pools, and network, image loading, media, sensor, Binder listeners called back on worker threads.
- Detect: Android 17 `View#registerCalledFromWrongThreadListener` (needs compileSdk 37 and SDK check); on debug builds `adb shell am compat enable ENFORCE_THREAD_CHECKS_ON_VIEW_ROOT_IMPL_APIS <package>`; Robolectric unit tests with `-Drobolectric.enforceViewMethodsCalledOnMainThread=true`.
- Fix the thread at the root scope: launch coroutines on main, wrap only slow I/O/compute in `withContext(Dispatchers.IO/Default)`; for pools/callbacks, do UI reads/writes on main before submitting background work, or have upstream deliver results on main.

**Step 5: ownership and severity**

- Report only issues whose blocking statement or off-thread View mutation is in this file. If an external caller blocks inside a callback defined here, attribute it to that file.
- HIGH: main-thread I/O or long waits on main paths (startup, lifecycle, input), or background mutation of attached Views.
- MEDIUM: main-thread blocking on secondary paths, or bounded stalls of a few hundred ms.
- LOW: latent hazards that do only in-memory work today, or Binder-thread blocking reachable only by external processes.

**Output**: first line is the verdict (`ANR risk: yes (max HIGH)` or `ANR risk: none found in this file`); each finding: line number, executing thread and call chain, why it blocks, severity, fix; last line lists excluded candidates and reasons.

## Route B: diagnose from an ANR trace

**First, three context checks**

1. Is the dumped process (`--- pid N` and `Cmd line:`) the ANR process? `Input dispatching timed out` often lacks a package name; record as unknown, don't give up.
2. Was capture timely? A large gap between ANR time and dump time, or Android 15+ Debug Store showing a just-finished slow `LooperMsg` while main is idle in `nativePollOnce`, means a "late snapshot". The main stack then doesn't reflect the stall: **don't conclude no problem**, and don't misread it as a sync barrier leak.
3. User-perceived? Input-timeout ANRs and any component ANR in a foreground process are user-visible.

**Give exactly one primary verdict**; check in order, stop at first match; put secondary factors under "contributing factors":

1. `APP_DEFECT`: the stuck thread (main; binder thread for ContentProvider ANRs; the handling Handler or `goAsync()` thread for broadcasts) has app-caused blocking: direct I/O or heavy compute, sync waits (`Future.get()`, Latch, sync SDK init, avoidable sync Binder calls), lock waits where the holder runs app code, deadlock, or step 4's sync barrier leak. Counts even if the awaited work is slow because the app itself saturates CPU or GC.
   - Exception: go further only if the lock holder (or GC thread) is starved by external load and **the device is truly saturated**. If CPU has headroom but the app set the holder's priority far below main, that's app-caused priority inversion, still `APP_DEFECT`.
2. `APP_RESOURCE_OVERLOAD`: device CPU, memory or I/O saturated and this app is the main consumer (top CPU share with heavy page faults, GC thrashing, hundreds/thousands of threads).
3. `EXTERNAL_BOTTLENECK` (app is the victim): neither above holds; other processes or the kernel saturate resources; app CPU share is low with no self-blocking. **Propose no app code changes in this case.**

**Common patterns**

- Main in `nativePollOnce` or rendering VSYNC: first rule out all threads cgroup-frozen (external) and late snapshot; `goAsync()` without `finish()`, `JobService` timeout, `SHORT_SERVICE` timeout without `stopSelf()` are "async lifecycle timeout" — conclude only with evidence in the stack or Debug Store.
- Confirm sync barrier leak: a background thread caught mutating a View; or main rendering in `doFrame -> doTraversal` while sync messages starve and the background thread spins. If the background thread already exited, elimination alone isn't enough; need evidence rendering continues.
- Main `Blocked` on a lock: inspect what the holder is doing; the fix depends on its work.
- No `tid=1`: in `(not attached)` find the thread with `sysTid == PID`.
- No Java stack: check kernel wait channels. Main in disk wait with low app CPU → external; main plus many workers in `futex_*` with app burning CPU → app lock contention; app saturating CPU without futex queues → app resource overload.
- ART's `Signal Catcher` thread in `sigtimedwait` is normal; don't report it alone.

## Source

Distilled from [android/skills](https://github.com/android/skills) `performance/anr-audit-and-fix` and its references (Google LLC, Apache-2.0), rewritten.
