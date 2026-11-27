# OpenForge — منظومة التنسيق الهندسي لـ OpenCode

[![CI](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml) ![Node >=18](https://img.shields.io/badge/node-%3E%3D18-brightgreen) ![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

**منظومة تشغيل وتنسيق وكلاء هندسية بدون أي اعتمادات خارجية، مع درع أمان برمجي ومحرك ذكي لاستمرارية الجلسات لـ [OpenCode](https://opencode.ai) (متوافقة مع V1 وV2).**

[English Version (README.md)](./README.md) | [الدليل الشامل والسيناريوهات (docs/USAGE.ar.md)](./docs/USAGE.ar.md)

تحوّل **OpenForge** أداة OpenCode عالمياً على جهازك إلى فريق هندسي منضبط يعمل تلقائياً مع أي مشروع وأي تقنية (TypeScript/Next.js/NestJS، Flutter/Dart، Python/Django، Go، Rust، Docker) دون الحاجة لإعادة كتابة برومبتات طويلة في كل جلسة.

---

## ماذا تقدّم لك OpenForge تلقائياً؟

- **توجيه تعقيد ذكي تلقائي:** يفرّق بين التعديل السريع (ينفّذه مباشرة) والمهمة المتوسطة أو الحرجة (يشغّل التخطيط عبر `@architect` ويتوقف لموافقتك ثم ينفّذ ويتحقق ويختم بمراجعة `@reviewer`).
- **محرك استمرارية الجلسات الذكي (`/fresh`):** يراقب عمر الجلسة، وعدد مرات الضغط، واستهلاك السياق، وتكرار الأخطاء، وينبّهك في الوقت المناسب لحفظ الذاكرة في `.openforge/BRAIN.md` و`HANDOFF.md` (معزولة تماماً عن Git عبر `.git/info/exclude`)، ثم يستعيدها تلقائياً في الجلسة الجديدة بمجرد كتابة «أكمل».
- **درع أمان برمجي فعلي (`plugins/openforge.js`):** يمنع تنفيذ الأوامر الكارثية قبل تشغيلها (`git push --force`، `git reset --hard`، `docker compose down -v`، قراءة أسرار `.env`، ومسح قواعد البيانات).
- **حماية المجلد الرئيسي والتقاط جذر المشروع تلقائياً:** حتى لو شغّلت OpenCode من `~`، يكتشف جذر المشروع الهدف من المسار ويحمّل ذاكرته دون تلويث مجلدك الرئيسي.
- **تثبيت آمن غير مدمّر:** لا يمس مفاتيح الـ API أو `opencode.json` أو إضافاتك الأخرى، وينشئ نسخة احتياطية لأي ملفات قديمة، ويختم بفاحص سلامة حي (`doctor`).

---

## التثبيت السريع

**المتطلبات:** Node.js بإصدار `18` فأعلى مع OpenCode (V1 أو V2).

### لينكس / ماك
~~~bash
git clone https://github.com/Ali-Alqawas/openforge.git
cd openforge
./install.sh
~~~

### ويندوز (PowerShell)
~~~powershell
git clone https://github.com/Ali-Alqawas/openforge.git
cd openforge
.\install.ps1
~~~
*(إذا منع PowerShell تشغيل السكربتات المحلية، استخدم: `powershell -ExecutionPolicy Bypass -File .\install.ps1`)*

### خيارات المثبّت
| العملية | لينكس / ماك | ويندوز |
| :--- | :--- | :--- |
| معاينة جافة بدون تعديل أي ملف | `./install.sh --dry-run` | `.\install.ps1 -DryRun` |
| تحديث التثبيت | `./install.sh --update` | `.\install.ps1 -Update` |
| فحص السلامة واختبار درع الأمان حياً | `./install.sh --doctor` | `.\install.ps1 -Doctor` |
| إزالة نظيفة مع الحفاظ على إعداداتك | `./install.sh --uninstall` | `.\install.ps1 -Uninstall` |

---

## الوكلاء المدمجون

- **`@architect`** *(قراءة فقط مغلقة برمجياً)* — يفحص البنية وقواعد البيانات والمخاطر ويبني خطة تنفيذ دقيقة قبل أي تعديل.
- **`@debugger`** *(قاعدة الضربتين)* — يثبت السبب الجذري بالأدلة (`file:line`) قبل التعديل ويتوقف بوضوح بعد محاولتين إن لم يُحل الخطأ.
- **`@reviewer`** *(قراءة فقط)* — يراجع `git diff` أمنياً ومنطقياً ويتأكد من عدم تسريب الأسرار أو لمس ملفات خارج النطاق.
- **`@explorer`** *(قراءة فقط سريع)* — يبحث في المشاريع الكبيرة بأقل استهلاك للتوكنز.

---

## الأوامر الفورية

| الأمر | الوظيفة |
| :--- | :--- |
| `/fresh` | يحفظ تقدم الجلسة في `.openforge/HANDOFF.md` والقرارات الدائمة في `.openforge/BRAIN.md` للانتقال لجلسة جديدة سريعة. |
| `/remember <القاعدة>` | يثبّت قراراً معمارياً أو حلّ خطأ في ذاكرة المشروع الدائمة. |
| `/init-project` | يفحص أي مشروع تلقائياً ويبني له خريطة وتقنيات وأوامر تحقق في `.openforge/BRAIN.md`. |
| `/plan <المهمة>` | يخطط عبر `@architect` ويحفظ الخطة في `.openforge/PLAN.md` ويتوقف للموافقة. |
| `/fix <الخطأ>` | يشغّل `@debugger` وفق قاعدة الضربتين. |
| `/review` | يشغّل مراجعة `@reviewer` على التعديلات الحالية دون تعديل أي ملف. |
| `/ship` | يضيف ملفات المهمة فقط إلى Git ويرفعها بأمان بدون `--force` ويختم بتدقيق `@reviewer`. |

---

## جسر الذكاء الاصطناعي الخارجي

لإعطاء أي ذكاء اصطناعي خارجي (Gemini / Claude / ChatGPT) فهماً كاملاً لمنظومة **OpenForge** ليصيغ لك برومبتات متوافقة معها، أرفق له ملف [`bridge/PROMPT_ARCHITECT_SPEC.md`](./bridge/PROMPT_ARCHITECT_SPEC.md) ثم اكتب فكرتك في سطرين.
