# OpenForge — منظومة التنسيق الهندسي لـ OpenCode

[![CI](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml) ![Node >=18](https://img.shields.io/badge/node-%3E%3D18-brightgreen) ![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

**منظومة تشغيل هندسية عالية الكفاءة بدون اعتمادات خارجية، تحافظ على Prompt Prefix Cache، مع درع أمان برمجي ومحرك استمرارية جلسات لـ [OpenCode](https://opencode.ai) (V1 وV2).**

[English Version (README.md)](./README.md) | [الدليل الشامل والسيناريوهات (docs/USAGE.ar.md)](./docs/USAGE.ar.md)

ترتقي **OpenForge** بأداء OpenCode دون هدر توكنز: تنفّذ المهام اليومية في نفس الجلسة المخزّنة مؤقتاً (Cached Session)، وتفرض الحواجز الصارمة على المهام الحرجة (Tier 3)، وتحمي ملفات `.env` وأوامر Git/DB برمجياً قبل التنفيذ.

---

## ماذا تقدّم لك OpenForge؟

- **كفاءة توكنز وثبات Prompt Cache:** المهام البسيطة والمتوسطة (Tier 0/1/2) تُنفَّذ مباشرة في نفس الجلسة دون استدعاء تلقائي لوكلاء فرعيين، مع تثبيت كتلة الذاكرة في `output.system` طوال الجلسة حتى الضغط (`compaction`) وإرسال التنبيهات عبر TUI Toasts (صفر توكنز).
- **موجّه Tier 3 الصارم:** في المهام الحساسة (المصادقة، الصلاحيات RBAC، الجلسات، مخططات وقواعد البيانات، الدفع، والإنتاج الحي) يلتزم بالتخطيط قبل التعديل وبوابة الموافقة وتفضيل «صفر Migration» والمراجعة الأمنية `@reviewer`.
- **درع أمان برمجي عبر الطرفية وأدوات الملفات (`plugins/openforge.js`):** يمنع تسريب `.env` ليس فقط في `bash`/`shell` بل أيضاً في `read`/`view`/`grep`/`glob`/`cat`/`list`، ويحظر التفافات `git push --force` و`+branch` و`rm -r -f` و`printenv` و`DROP TABLE` و`prisma db push --force-reset`.
- **حماية ضد Prompt Injection من المستودعات:** يتخطى الحقن التلقائي لأي ملف `.openforge/` متتبَّع داخل Git ويغلّف الذاكرة المحلية داخل `<project_reference_notes untrusted="true">`.
- **دعم Git Worktrees و`$HOME`:** يلتقط جذر المشروع ديناميكياً ويعزل `.openforge/` في `.git/info/exclude` (بما في ذلك Worktrees عبر `commondir`).
- **مثبّت آمن وتنظيف التكرارات:** يزيل أي كتل `OPENFORGE` مكررة في `AGENTS.md` أثناء `--update` دون المساس بـ `opencode.json` أو ملفاتك.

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

### خيارات المثبّت
| العملية | لينكس / ماك | ويندوز |
| :--- | :--- | :--- |
| معاينة جافة بدون تعديل | `./install.sh --dry-run` | `.\install.ps1 -DryRun` |
| تحديث وتنظيف التكرارات | `./install.sh --update` | `.\install.ps1 -Update` |
| فحص السلامة والحماية حياً | `./install.sh --doctor` | `.\install.ps1 -Doctor` |
| إزالة نظيفة مع حفظ إعداداتك | `./install.sh --uninstall` | `.\install.ps1 -Uninstall` |

---

## الوكلاء والأوامر

تُستدعى الوكلاء الفرعية عند الطلب عبر الأوامر (`/plan`، `/review`، `/fix`) أو في مهام **Tier 3** أو عند تعثّر المحاولة الأولى، مع عزل سياق الوكلاء الفرعيين لتجنب تحميل `HANDOFF.md` أو تكرار استعلامات الجلسة:
- **`@architect`** *(قراءة فقط)* — التخطيط الذري لمهام Tier 3 و`/plan`.
- **`@debugger`** *(قاعدة الضربتين)* — إثبات السبب الجذري (`file:line`) قبل الإصلاح.
- **`@reviewer`** *(قراءة فقط + قائمة أوامر Git المسموحة)* — تدقيق `git diff` عبر `status/diff/show/log` فقط.
- **`@explorer`** *(قراءة فقط سريع)* — خرائط رموز مضغوطة دون حقن ذاكرة.

| الأمر | الوظيفة |
| :--- | :--- |
| `/init-project` | يفحص المشروع ويبني فهرساً مضغوطاً في `.openforge/BRAIN.md` (`<= 2400` حرف) يوفّر استكشافات متكررة. |
| `/fresh` | يحفظ كبسولة `.openforge/HANDOFF.md` (`<= 1600` حرف) ويحدّث `BRAIN.md` للانتقال لجلسة جديدة. |
| `/remember <القاعدة>` | يثبّت قاعدة أو حلاً دائماً في `.openforge/BRAIN.md`. |
| `/plan <المهمة>` | تخطيط معماري مقفول على القراءة عبر `@architect` مع التوقف للموافقة. |
| `/fix <الخطأ>` | تشخيص وإصلاح عبر `@debugger` بقاعدة الضربتين. |
| `/review [مرجع]` | تدقيق أمني ومنطقي عبر `@reviewer` بدون تعديل. |
| `/ship` | إضافة ملفات المهمة فقط ورفعها بأمان بدون `--force` مع مراجعة انتقائية للتعديلات الحساسة. |

---

## جسر الذكاء الاصطناعي الخارجي

شارك ملف [`bridge/PROMPT_ARCHITECT_SPEC.md`](./bridge/PROMPT_ARCHITECT_SPEC.md) مع أي مساعد ذكاء اصطناعي خارجي لتوليد برومبتات متوافقة تماماً مع بنية OpenForge المقتصدة.
