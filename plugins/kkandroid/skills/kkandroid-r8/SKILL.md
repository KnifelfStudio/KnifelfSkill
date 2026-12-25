---
name: kkandroid-r8
description: Review R8 / ProGuard keep rules and release optimization. Use to shrink app size, clean up broad keep rules, or fix crashes that only happen in release builds.
---

# R8 config review and release-only crashes

Read-only: report, don't edit project files (edit only after user agrees; then `kkverify` runs a release build and checks key features).

## 1. Build config fully enabled?

Check app module `build.gradle(.kts)` and `gradle.properties`:

- **AGP 9.3+**: `optimization { enable = true }` in release enables code shrinking, resource shrinking and `proguard-android-optimize.txt` at once. If present, don't report those three missing or suggest the old form.
- **AGP < 9.3**: release needs `isMinifyEnabled = true`, `isShrinkResources = true`, and `getDefaultProguardFile("proguard-android-optimize.txt")` (not the non-optimize one, which AGP 9 no longer supports). May suggest upgrading to 9.3 for the new DSL.
- **R8 full mode**: default since AGP 8.0; `gradle.properties` must not contain `android.enableR8.fullMode=false`; before 8.0 set it true explicitly.
- **Optimized resource shrinking**: AGP 8.12/8.13 need `android.r8.optimizedResourceShrinking=true`; default from 9.0.
- **AGP 9 and constructors**: `android.r8.strictFullModeForKeepRules` is on by default, so `-keep class A` alone no longer keeps A's no-arg constructor. Classes created by reflection need `-keep class A { <init>(); }`.

## 2. Common redundant or harmful rules

| Rule | Problem | Fix |
|------|------|------|
| `-dontshrink`, `-dontobfuscate`, `-dontoptimize` | Disables optimization globally | Delete; if needed, narrow rules for specific classes |
| Negated rules like `-keep class !com.example.** { *; }` | Matches every class outside one package = disables all | Delete |
| Keeping Activity, Service, View, Fragment subclasses | AAPT2 already generates rules for manifest components and XML-referenced classes; AndroidX ships its reflection rules | Delete. Only reflectively accessed classes need rules |
| `-keep class androidx.**`, `kotlin.**`, `kotlinx.**` | Libraries ship consumer rules; handwritten ones are broader | Delete |
| Keeping whole model packages (`-keep class com.x.models.** { *; }`) | Blocks unused code/method removal and obfuscation | Gson 2.11+ ships rules keeping `@SerializedName` fields: annotate fields, upgrade to 2.11+, delete; keep one narrow rule for classes without a no-arg constructor |
| Keeping Gson `TypeAdapter`, `TypeToken`, `internal` package | Library covers it; blocks removing unused adapters | Delete |
| Keeping Retrofit or interfaces using it | Retrofit 2.10+ ships rules (2.9 already covers interface annotations) | Delete |

General test: rule for a library → check whether that library version already ships consumer rules. Rule for own code → "is this class accessed via reflection, JNI or serialization?" If not, no rule needed.

## 3. Quantitative analysis

To score each rule's size impact, use the official r8-analyzer skill: on AGP 9.3+ `./gradlew :app:analyzeReleaseR8Config` generates a report, then that skill's scripts convert/analyze it (needs Python and protobuf 6.33.4+). KnifelfSkill doesn't copy the scripts; install the official skill when needed (see `kkandroid`).

## 4. Crashes only in release builds

1. **Confirm R8 is the cause**: with the user's OK, turn off the section 1 settings temporarily and reproduce on a release build. Still crashes: not R8, back to `kkdebug`. Restore the settings afterwards.
2. **Retrace the stack**: `retrace <module>/build/outputs/mapping/<variant>/mapping.txt stack.txt` (in the SDK's `cmdline-tools/<version>/bin/`). Use the `mapping.txt` of the build that crashed; every build overwrites it.
3. **Match the symptom**:
   - `ClassNotFoundException`, `NoClassDefFoundError`, `NoSuchMethod*`, `NoSuchField*`: something reached by reflection, JNI or a string name was removed or renamed. Find the lookup (`Class.forName`, `::class`, native code).
   - Parsed fields null or JSON keys wrong, no exception, or `Abstract classes can't be instantiated`: serialized classes or fields were renamed or removed. The fix depends on the JSON library, next table.
   - Resource missing: its name is built at runtime (`getIdentifier`) and resource shrinking dropped it. List it under `tools:keep` in a keep file such as `res/raw/keep_<package>.xml`.

   | JSON library in use | Survives R8 on its own | Needs work |
   |------|------|------|
   | Gson 2.11+ | fields with `@SerializedName` in classes R8 can see are used | annotate every serialized field; or keep the model classes. Before 2.11 the library ships no such rules: copy them from Gson's troubleshooting guide |
   | Moshi with codegen (`@JsonClass(generateAdapter = true)`) | yes | enums: `@JsonClass(generateAdapter = false)` |
   | Moshi with `KotlinJsonAdapterFactory` | no | keep rules for the model classes, or switch them to codegen |
   | kotlinx.serialization | yes | classes whose companion object has a custom name: the rule in its README |
   | Another one | unknown | read that version's docs and the rules inside its artifact (`META-INF/proguard`, `META-INF/com.android.tools`) |

4. **Prove it**: `configuration.txt` next to `mapping.txt` shows every merged rule.
5. **Fix narrowly**: `@Keep` or a rule for that exact class and member. Never keep a whole package or turn R8 off. Rebuild release and rerun the crashing flow.

## Report format

Groups: "Config issues", "Removable rules", "Narrowable rules". Each item: file and verbatim rule, why redundant/too broad, suggested fix, prerequisites (e.g. upgrade a library first). Omit empty groups. No boilerplate about R8 benefits.

## Source

Distilled from [android/skills](https://github.com/android/skills) `performance/r8-analyzer` and its references (Google LLC, Apache-2.0), rewritten; section 4 added from the Android developer docs and each JSON library's own docs.
