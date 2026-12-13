/**
 * Every piece of text the page shows, in English and Arabic, plus a tiny lookup function.
 * Defines one global object: I18N.
 *
 *   I18N.t('log.reset', { total: 135 })  -> the string for the current language, with {total} filled in
 *   I18N.setLang('ar')                   -> switches language, flips the page to right-to-left, tells listeners
 *
 * Static text in index.html is marked with data-i18n="key" (plain text) or data-i18n-html="key"
 * (text that contains <small>). Dynamic text in main.js and ui.js calls I18N.t().
 * Algorithm names (First-fit, ...) and sizes (14K) stay in English in both languages,
 * because the course slides use them.
 */
const I18N = (() => {
  const STRINGS = {
    en: {
      'doc.title': 'Dynamic Storage-Allocation Simulator',
      'header.intro': 'See how an operating system hands out memory to processes with First-fit, Next-fit, Best-fit and Worst-fit (Operating System Concepts, ch. 9, slides 9.14–9.21). Request and free processes, watch each search step by step, and compare the four algorithms on the same workload.',
      'tab.single': 'Simulator',
      'tab.compare': 'Compare algorithms',
      'tabs.aria': 'Page sections',
      'toolbar.guide': 'Quick guide',
      'toolbar.docs': 'Learn the concepts',
      'toolbar.langOther': 'العربية',
      'toolbar.langAria': 'Switch the page to Arabic',
      'toolbar.themeDark': '☾ Dark mode',
      'toolbar.themeLight': '☀ Light mode',
      'list.sep': ', ',

      'p1.title': '1. Memory',
      'lbl.total': 'Memory size (K)',
      'lbl.os': 'OS size (K)',
      'lbl.unit': 'Allocation unit (K)',
      'hint.unit': 'With a unit above 1, every request is rounded up to a multiple of it. The extra space is internal fragmentation.',
      'btn.reset': 'Reset memory',
      'btn.example': 'Load the slide 9.18 example',

      'p2.title': '2. Request a process',
      'lbl.pid': 'Process ID',
      'lbl.size': 'Size (K)',
      'lbl.alg': 'Algorithm',
      'lbl.step': 'Step mode (walk through the search)',
      'btn.request': 'Request',

      'p3.title': '3. Free and compact',
      'lbl.process': 'Process',
      'hint.click': 'Or click a process in the memory map.',
      'btn.free': 'Free',
      'btn.compact': 'Compact memory',

      'p4.title': '4. Random workload',
      'lbl.seed': 'Seed',
      'lbl.ops': 'Operations',
      'lbl.max': 'Largest request (K)',
      'hint.random': 'Resets memory, then runs random requests and frees with the selected algorithm. The same seed always gives the same run.',
      'btn.random': 'Run random workload',

      'map.title': 'Memory map',
      'legend.os': 'OS',
      'legend.process': 'Process',
      'legend.hole': 'Hole',
      'legend.inspected': 'Too small',
      'legend.candidate': 'Fits',
      'legend.leader': 'Best so far',
      'legend.chosen': 'Chosen',

      'step.panelTitle': 'Search, step by step',
      'btn.next': 'Next step',
      'btn.skip': 'Skip to result',
      'btn.apply': 'Apply result',
      'stats.title': 'Statistics',
      'holes.title': 'Holes',
      'th.start': 'Start',
      'th.size': 'Size',
      'th.end': 'End',
      'queue.titleHtml': 'Wait queue <small>(strict FIFO)</small>',
      'log.title': 'Event log',

      'cmp.title': 'Same workload, four algorithms',
      'cmp.hint': 'Uses the memory size, OS size and unit from the Simulator tab. Every algorithm gets exactly the same list of requests and frees.',
      'lbl.maxSize': 'Largest request (K)',
      'btn.cmpRun': 'Run comparison',
      'btn.cmpFirst': '⏮ Start',
      'btn.cmpPrev': '◀ Back',
      'btn.cmpNext': 'Next ▶',
      'btn.cmpLast': 'End ⏭',
      'cmp.play': '▶ Play',
      'cmp.pause': '⏸ Pause',
      'cmp.press': 'Press "Run comparison" to start.',
      'cmp.resultsHtml': 'Final results <small>(best value in each column is highlighted)</small>',
      'th.alg': 'Algorithm',
      'th.ext': 'External fragmentation',
      'th.failed': 'Failed searches',
      'th.largest': 'Largest hole',
      'th.holes': 'Holes',
      'th.waiting': 'Still waiting',
      'cmp.start': 'Start: empty memory. {n} operations to replay.',
      'cmp.opLabel': 'Operation {i} of {n}: {op}',
      'cmp.opRequest': '{pid} requests {size}K',
      'cmp.opFree': '{pid} is freed',
      'cmp.ready': 'Ready',
      'cmp.mini': '{ext}% external fragmentation · largest hole {largest}K · {waiting} waiting',

      'alg.hint.first': 'Scans from the start of memory and takes the first hole that is big enough.',
      'alg.hint.next': 'Like First-fit, but starts where the last allocation ended (the cursor) and wraps around to the start of memory.',
      'alg.hint.best': 'Scans every hole and takes the smallest one that is big enough (smallest leftover).',
      'alg.hint.worst': 'Scans every hole and takes the largest one (largest leftover).',

      // main.js
      'free.none': '(no processes)',
      'free.option': '{pid} ({size}K at {start}K)',
      'err.total': 'Memory size must be a whole number above 0.',
      'err.os': 'OS size must be a whole number, at least 0 and smaller than the memory size.',
      'err.unit': 'Allocation unit must be a whole number of at least 1.',
      'err.pid': 'Type a process ID first.',
      'err.size': 'Size must be a whole number above 0.',
      'err.seed': 'Seed must be a whole number of at least 1.',
      'err.count': 'Operations must be a whole number from 1 to 500.',
      'err.max': 'Largest request must be a whole number of at least 1.',
      'err.noFree': 'There is no process to free.',
      'err.freeOS': 'The OS cannot be freed.',
      'err.notInMemory': '{pid} is not in memory.',
      'log.reset': 'Memory reset: {total}K in total, OS {os}K, allocation unit {unit}K. Free memory is one {hole}K hole.',
      'log.example': 'Loaded the slide 9.18 example: holes of 8K, 16K, 12K, 20K, 4K and 29K. The last block allocated was P2, so the Next-fit cursor is at 50K. Now request 14K with each algorithm and see where it lands.',
      'rej.dupQueue': '{pid} is already waiting in the queue. Use a new process ID.',
      'rej.dupMemory': '{pid} is already in memory. Use a new process ID.',
      'rej.tooLarge': '{pid} ({size}K) can never fit: only {avail}K of memory exists outside the OS. It is rejected instead of queued.',
      'rej.other': '{pid} was rejected ({reason}).',
      'step.titleFor': '{alg}: finding space for {pid}',
      'log.placed': '{alg} placed {pid} ({size}K{rounded}) in the {hole}K hole at {at}K. {rest}',
      'log.roundedUp': ', rounded up to {n}K',
      'log.leftover': '{n}K is left over as a smaller hole.',
      'log.exactFit': 'It fits exactly, so no hole is left.',
      'log.noHole': 'No hole is big enough for {pid} ({needed}K); the largest is {largest}K, so {pid} waits in the queue.',
      'log.noHoleFrag': ' There is {free}K free in total, but it is split across {holes} holes: that is external fragmentation. Compacting memory would fix it.',
      'log.joinQueue': '{pid} ({size}K) joins the back of the queue behind {head}',
      'log.joinQueueFits': ', even though a hole is big enough. Strict FIFO: nobody jumps ahead of {head} ({headSize}K), which still does not fit.',
      'log.admitted': '{pid} ({size}K) leaves the queue and is placed at {start}K using {alg}.',
      'log.headBlocked': '{pid} ({size}K) is at the head of the queue and still does not fit (largest hole {largest}K)',
      'log.behindOne': ', so the process behind it waits too (strict FIFO).',
      'log.behindMany': ', so the {n} processes behind it wait too (strict FIFO).',
      'log.freed': '{pid} is freed ({size}K at {start}K). ',
      'log.merged': 'It merges with the free space around it into one {size}K hole at {start}K.',
      'log.becomesHole': 'It is now a {size}K hole.',
      'log.compactNone': 'Nothing to move: memory is already compact.',
      'log.compactOne': 'Compaction moved one process: {list}. All free memory is now one {hole}K hole',
      'log.compactMany': 'Compaction moved {n} processes: {list}. All free memory is now one {hole}K hole',
      'log.compactCursor': ', and the Next-fit cursor moves to {cursor}K.',
      'run.placed': '{pid} requests {size}K → placed at {at}K.',
      'run.placedShort': '{pid} placed at {at}K',
      'run.queued': '{pid} requests {size}K → has to wait in the queue.',
      'run.queuedShort': '{pid} waits',
      'run.rejected': '{pid} requests {size}K → rejected (it can never fit).',
      'run.rejectedShort': '{pid} rejected',
      'run.freed': '{pid} is freed.',
      'run.freedAdmitted': '{pid} is freed, then {list} admitted from the queue.',
      'run.freedShort': '{pid} freed',
      'run.freedAdmittedShort': '{pid} freed; admitted {list}',
      'run.freeMissing': 'Free {pid}: it is not in memory ({why}), so nothing changes.',
      'run.whyWaiting': 'still waiting in the queue',
      'run.whyRejected': 'rejected earlier',
      'run.freeMissingShort': '{pid} not in memory',
      'log.randomStart': 'Random workload: seed {seed}, {count} operations, sizes 1–{max}K, run with {alg} on empty memory.',
      'log.randomDone': 'Done. External fragmentation {ext}%, failed searches {failed}, still waiting {waiting}.',

      // ui.js
      'block.hole': 'Hole',
      'block.used': ' ({n}K used)',
      'block.clickTitle': 'Click to select {pid}, then free it',
      'map.aria': 'Memory map, {total}K total',
      'cursor.label': '◀ cursor {n}K',
      'cursor.title': 'Next-fit starts its next search here',
      'trace.head': 'Step {i} of {n}: hole at {start}K ({size}K) ',
      'trace.tooSmall': 'is too small for {need}K, so it is skipped.',
      'trace.firstFits': 'is big enough. {alg} stops at the first hole that fits, so this one is chosen.',
      'trace.bestLeads': 'fits, and it is the smallest fitting hole so far.',
      'trace.worstLeads': 'fits, and it is the largest hole so far.',
      'trace.bestBehind': 'fits, but it is bigger than the best so far ({n}K).',
      'trace.worstBehind': 'fits, but it is smaller than the largest so far ({n}K).',
      'trace.keepLooking': ' The search goes on.',
      'trace.noneFits': ' No hole is big enough, so {pid} must wait in the queue.',
      'trace.picked': ' All holes checked: {alg} picks the {size}K hole at {at}K ({left}K left over).',
      'trace.intro': '{alg} is looking for space for {pid}: {need}. ',
      'trace.needRounded': '{size}K (rounded up to {n}K)',
      'trace.cursorStart': 'The search starts at the cursor ({cursor}K) and wraps around to the start of memory. ',
      'trace.clickNext': 'Click "Next step" to look at the first hole.',
      'holes.empty': 'No holes: memory is full.',
      'queue.empty': 'Nobody is waiting.',
      'queue.head': 'Next in line: ',
      'queue.item': '{head}{pid} needs {size}K',
      'stats.used': 'Used / free',
      'stats.largest': 'Largest hole',
      'stats.largestNote': 'The biggest request that can be placed right now.',
      'stats.ext': 'External fragmentation',
      'stats.extNote': "Share of free memory that is not in the largest hole, so it can't be used for one big request.",
      'stats.int': 'Internal fragmentation',
      'stats.intNote': 'Space given to processes but not used (from rounding up to the allocation unit).',
      'stats.ratio': 'Holes : processes',
      'stats.ratioNote': '50-percent rule: after many requests, expect about 1 hole for every 2 processes (≈ 0.5).',
      'stats.failed': 'Failed searches',
      'stats.failedNote': 'Requests whose search found no big-enough hole, so they had to wait.',
      'stats.waiting': 'Waiting',

      // help.js: guided tour and side documentation
      'tour.aria': 'Quick guide',
      'tour.next': 'Next',
      'tour.back': 'Back',
      'tour.done': 'Finish',
      'tour.close': 'Close the guide',
      'tour.counter': '{i} / {n}',
      'tour.0.title': 'Welcome',
      'tour.0.body': 'This tool shows how an operating system places processes into free holes in memory, and how the four placement algorithms differ. This one-minute tour shows you around.',
      'tour.1.title': '1. Set up memory',
      'tour.1.body': 'Choose the memory size, how much of it the OS uses, and the allocation unit, then press "Reset memory". Or press "Load the slide 9.18 example" to start from the exact example in the course slides.',
      'tour.2.title': '2. Request a process',
      'tour.2.body': 'Give the process an ID and a size, pick an algorithm, and press "Request". Turn on Step mode to watch the search one hole at a time before the result is applied.',
      'tour.3.title': '3. Read the memory map',
      'tour.3.body': 'Memory is drawn top to bottom, to scale: grey is the OS, coloured blocks are processes, dashed blocks are holes. During a search, orange means too small, blue means it fits, dashed green is the best so far, and solid green is the chosen hole. The purple arrow is the Next-fit cursor. Click a process to select it.',
      'tour.4.title': '4. Follow what happened',
      'tour.4.body': 'The step-through panel appears here during a search. Below it: live statistics (including external and internal fragmentation), the list of holes, the wait queue, and an event log that explains every action in a full sentence.',
      'tour.5.title': '5. Free and compact',
      'tour.5.body': 'Free a process and its space becomes a hole; holes next to each other merge. "Compact memory" packs every process together next to the OS, so all free memory becomes one hole. Waiting processes get in strictly in arrival order (first in, first out).',
      'tour.6.title': '6. Random workload',
      'tour.6.body': 'Runs many random requests and frees with the selected algorithm. The same seed always gives the same workload, so you can repeat a result.',
      'tour.7.title': '7. Compare the algorithms',
      'tour.7.body': 'This tab runs one workload under all four algorithms side by side, step by step, and ends with a results table. The default seed, 27, shows clear differences; 38 does too.',
      'tour.8.title': '8. Learn the concepts',
      'tour.8.body': 'Open this side panel any time for the theory: the problem, how each algorithm works, fragmentation, compaction, and where this simulator differs from the slides. From the same bar you can switch between light and dark mode, change the language, and reopen this guide.',
      'tour.9.title': 'Try it now',
      'tour.9.body': 'Press "Load the slide 9.18 example", then request 14K once with each algorithm. First-fit and Best-fit take the 16K hole, Next-fit takes 20K and Worst-fit takes 29K.',

      'docs.title': 'Learn the concepts',
      'docs.close': 'Close',
      'docs.contents': 'Contents',
      'docs.try': 'Try {alg} on slide 9.18',
    },

    ar: {
      'doc.title': 'محاكي التخصيص الديناميكي للذاكرة',
      'header.intro': 'شوف كيف يوزّع نظام التشغيل الذاكرة على العمليات بأربع خوارزميات: First-fit وNext-fit وBest-fit وWorst-fit (كتاب Operating System Concepts، الفصل 9، الشرائح من 9.14 إلى 9.21). اطلب عمليات وحرّرها، وتابع البحث خطوة خطوة، وقارن الخوارزميات الأربع على نفس السيناريو.',
      'tab.single': 'المحاكي',
      'tab.compare': 'قارن الخوارزميات',
      'tabs.aria': 'أقسام الصفحة',
      'toolbar.guide': 'جولة سريعة',
      'toolbar.docs': 'شرح المفاهيم',
      'toolbar.langOther': 'English',
      'toolbar.langAria': 'حوّل الصفحة للإنجليزية',
      'toolbar.themeDark': '☾ الوضع الداكن',
      'toolbar.themeLight': '☀ الوضع الفاتح',
      'list.sep': '، ',

      'p1.title': '1. الذاكرة',
      'lbl.total': 'حجم الذاكرة (K)',
      'lbl.os': 'حجم نظام التشغيل (K)',
      'lbl.unit': 'وحدة التخصيص (K)',
      'hint.unit': 'لو الوحدة أكبر من 1، كل طلب يتقرّب لفوق لأقرب مضاعف لها، والزيادة تضيع كتفتّت داخلي.',
      'btn.reset': 'صفّر الذاكرة',
      'btn.example': 'حمّل مثال الشريحة 9.18',

      'p2.title': '2. اطلب مكان لعملية',
      'lbl.pid': 'اسم العملية',
      'lbl.size': 'الحجم (K)',
      'lbl.alg': 'الخوارزمية',
      'lbl.step': 'وضع الخطوات (تابع البحث خطوة خطوة)',
      'btn.request': 'اطلب',

      'p3.title': '3. التحرير والرصّ',
      'lbl.process': 'العملية',
      'hint.click': 'أو اضغط على العملية في خريطة الذاكرة.',
      'btn.free': 'حرّر',
      'btn.compact': 'رُصّ الذاكرة',

      'p4.title': '4. سيناريو عشوائي',
      'lbl.seed': 'البذرة (Seed)',
      'lbl.ops': 'عدد الخطوات',
      'lbl.max': 'أكبر حجم (K)',
      'hint.random': 'يصفّر الذاكرة، وبعدين ينفّذ طلبات وتحريرات عشوائية بالخوارزمية اللي اخترتها.',
      'btn.random': 'شغّل سيناريو عشوائي',

      'map.title': 'خريطة الذاكرة',
      'legend.os': 'نظام التشغيل',
      'legend.process': 'عملية',
      'legend.hole': 'فجوة',
      'legend.inspected': 'صغيرة ما تكفي',
      'legend.candidate': 'تكفي',
      'legend.leader': 'الأفضل لحد الآن',
      'legend.chosen': 'المختارة',

      'step.panelTitle': 'تتبّع البحث',
      'btn.next': 'الخطوة الجاية',
      'btn.skip': 'اقفز للنتيجة',
      'btn.apply': 'طبّق النتيجة',
      'stats.title': 'الإحصائيات',
      'holes.title': 'الفجوات',
      'th.start': 'البداية',
      'th.size': 'الحجم',
      'th.end': 'النهاية',
      'queue.titleHtml': 'طابور الانتظار <small>(بالدور، FIFO)</small>',
      'log.title': 'سجل الأحداث',

      'cmp.title': 'نفس السيناريو، أربع خوارزميات',
      'cmp.hint': 'ياخذ حجم الذاكرة ونظام التشغيل ووحدة التخصيص من تبويب المحاكي. كل خوارزمية تاخذ نفس قائمة الطلبات والتحريرات بالضبط.',
      'lbl.maxSize': 'أكبر حجم (K)',
      'btn.cmpRun': 'شغّل المقارنة',
      'btn.cmpFirst': '⏭ البداية',
      'btn.cmpPrev': '▶ السابق',
      'btn.cmpNext': 'التالي ◀',
      'btn.cmpLast': 'النهاية ⏮',
      'cmp.play': '▶ تشغيل',
      'cmp.pause': '⏸ إيقاف مؤقت',
      'cmp.press': 'اضغط «شغّل المقارنة».',
      'cmp.resultsHtml': 'النتيجة النهائية <small>(أفضل قيمة في كل عمود ملوّنة)</small>',
      'th.alg': 'الخوارزمية',
      'th.ext': 'التفتّت الخارجي',
      'th.failed': 'طلبات ما لقت مكان',
      'th.largest': 'أكبر فجوة',
      'th.holes': 'الفجوات',
      'th.waiting': 'للحين تنتظر',
      'cmp.start': 'البداية: الذاكرة فاضية. عدد الخطوات: {n}.',
      'cmp.opLabel': 'الخطوة {i} من {n}: {op}',
      'cmp.opRequest': '{pid} تطلب {size}K',
      'cmp.opFree': 'تحرير {pid}',
      'cmp.ready': 'جاهز',
      'cmp.mini': 'التفتّت الخارجي {ext}% · أكبر فجوة {largest}K · تنتظر {waiting}',

      'alg.hint.first': 'تدوّر من بداية الذاكرة وتاخذ أول فجوة تكفي.',
      'alg.hint.next': 'مثل First-fit، بس تبدأ من المكان اللي وقف عنده آخر تخصيص (المؤشر)، ولو وصلت للنهاية ترجع للبداية.',
      'alg.hint.best': 'تمرّ على كل الفجوات وتاخذ أصغر وحدة تكفي (يتبقى أقل شي).',
      'alg.hint.worst': 'تمرّ على كل الفجوات وتاخذ أكبرها (يتبقى أكثر شي).',

      'free.none': '(ما فيه عمليات)',
      'free.option': '{pid} ({size}K عند {start}K)',
      'err.total': 'حجم الذاكرة لازم يكون رقم صحيح أكبر من 0.',
      'err.os': 'حجم نظام التشغيل لازم يكون رقم صحيح من 0 وأصغر من حجم الذاكرة.',
      'err.unit': 'وحدة التخصيص لازم تكون رقم صحيح، 1 أو أكثر.',
      'err.pid': 'اكتب اسم العملية أول.',
      'err.size': 'الحجم لازم يكون رقم صحيح أكبر من 0.',
      'err.seed': 'البذرة لازم تكون رقم صحيح، 1 أو أكثر.',
      'err.count': 'عدد الخطوات لازم يكون من 1 إلى 500.',
      'err.max': 'أكبر حجم لازم يكون رقم صحيح، 1 أو أكثر.',
      'err.noFree': 'ما فيه عملية تحرّرها.',
      'err.freeOS': 'ما تقدر تحرّر نظام التشغيل.',
      'err.notInMemory': '{pid} مو موجودة في الذاكرة.',
      'log.reset': 'صفّرنا الذاكرة: الحجم {total}K، نظام التشغيل {os}K، وحدة التخصيص {unit}K. الذاكرة الحين فجوة وحدة حجمها {hole}K.',
      'log.example': 'حمّلنا مثال الشريحة 9.18: فجوات بأحجام 8K و16K و12K و20K و4K و29K. آخر قطعة انحجزت هي P2، عشان كذا مؤشر Next-fit عند 50K. اطلب 14K بكل خوارزمية وشوف وين تنحط.',
      'rej.dupQueue': '{pid} أصلًا تنتظر في الطابور. استخدم اسم ثاني.',
      'rej.dupMemory': '{pid} أصلًا موجودة في الذاكرة. استخدم اسم ثاني.',
      'rej.tooLarge': '{pid} ({size}K) مستحيل تتسع: كل المساحة اللي برّا نظام التشغيل {avail}K بس. انرفضت وما دخلت الطابور.',
      'rej.other': 'انرفضت {pid} ({reason}).',
      'step.titleFor': '{alg} تدوّر مكان لـ {pid}',
      'log.placed': '{alg} حطّت {pid} ({size}K{rounded}) في الفجوة {hole}K عند {at}K: {rest}',
      'log.roundedUp': '، بعد التقريب {n}K',
      'log.leftover': 'تبقّت فجوة أصغر حجمها {n}K.',
      'log.exactFit': 'جات على المقاس بالضبط، وما تبقّى شي.',
      'log.noHole': 'ما فيه فجوة تكفي {pid} ({needed}K)؛ أكبر فجوة {largest}K. {pid} بتنتظر في الطابور.',
      'log.noHoleFrag': ' مجموع الذاكرة الفاضية {free}K، بس هي مقسّمة على فجوات عددها {holes}: هذا هو التفتّت الخارجي، ورصّ الذاكرة يحلّه.',
      'log.joinQueue': '{pid} ({size}K) راحت آخر الطابور ورا {head}',
      'log.joinQueueFits': '، مع إن فيه فجوة تكفيها. الطابور بالدور (FIFO): ما أحد يتخطّى {head} ({headSize}K)، وهي للحين ما لقت مكان.',
      'log.admitted': '{pid} طلعت من الطابور ودخلت عند {start}K ({size}K) بـ {alg}.',
      'log.headBlocked': '{pid} ({size}K) أول الطابور وللحين ما لقت مكان (أكبر فجوة {largest}K)',
      'log.behindOne': '، فالعملية اللي وراها تنتظر معها (الطابور بالدور).',
      'log.behindMany': '، فالعمليات اللي وراها تنتظر معها، وعددها {n} (الطابور بالدور).',
      'log.freed': 'تحرّرت {pid} ({size}K عند {start}K). ',
      'log.merged': 'اندمجت مع الفجوات اللي جنبها، وصارت فجوة وحدة حجمها {size}K عند {start}K.',
      'log.becomesHole': 'صار مكانها فجوة حجمها {size}K.',
      'log.compactNone': 'ما فيه شي ينتقل: الذاكرة مرصوصة أصلًا.',
      'log.compactOne': 'الرصّ نقل عملية وحدة: {list}. كل الذاكرة الفاضية صارت فجوة وحدة حجمها {hole}K',
      'log.compactMany': 'الرصّ نقل عمليات عددها {n}: {list}. كل الذاكرة الفاضية صارت فجوة وحدة حجمها {hole}K',
      'log.compactCursor': '، ومؤشر Next-fit رجع إلى {cursor}K.',
      'run.placed': '{pid} تطلب {size}K ← انحطّت عند {at}K.',
      'run.placedShort': '{pid} انحطّت عند {at}K',
      'run.queued': '{pid} تطلب {size}K ← لازم تنتظر في الطابور.',
      'run.queuedShort': '{pid} تنتظر',
      'run.rejected': '{pid} تطلب {size}K ← انرفضت (مستحيل تتسع).',
      'run.rejectedShort': '{pid} انرفضت',
      'run.freed': 'تحرّرت {pid}.',
      'run.freedAdmitted': 'تحرّرت {pid}، وبعدها دخلت {list} من الطابور.',
      'run.freedShort': 'تحرّرت {pid}',
      'run.freedAdmittedShort': 'تحرّرت {pid}؛ دخلت {list}',
      'run.freeMissing': 'تحرير {pid}: مو موجودة في الذاكرة ({why})، فما تغيّر شي.',
      'run.whyWaiting': 'للحين تنتظر في الطابور',
      'run.whyRejected': 'انرفضت قبل',
      'run.freeMissingShort': '{pid} مو في الذاكرة',
      'log.randomStart': 'سيناريو عشوائي: البذرة {seed}، عدد الخطوات {count}، الأحجام من 1 إلى {max}K، بخوارزمية {alg} على ذاكرة فاضية.',
      'log.randomDone': 'خلص. التفتّت الخارجي {ext}%، طلبات ما لقت مكان {failed}، وللحين تنتظر {waiting}.',

      'block.hole': 'فجوة',
      'block.used': ' (مستخدم منها {n}K)',
      'block.clickTitle': 'اضغط عشان تختار {pid} وتحرّرها',
      'map.aria': 'خريطة الذاكرة، الحجم {total}K',
      'cursor.label': '▶ المؤشر {n}K',
      'cursor.title': 'من هنا تبدأ Next-fit بحثها الجاي',
      'trace.head': 'الخطوة {i} من {n}: الفجوة عند {start}K ({size}K) ',
      'trace.tooSmall': 'ما تكفي {need}K، فتتخطّاها.',
      'trace.firstFits': 'تكفي. {alg} توقف عند أول فجوة تكفي، فاختارتها.',
      'trace.bestLeads': 'تكفي، وهي أصغر فجوة تكفي لحد الآن.',
      'trace.worstLeads': 'تكفي، وهي أكبر فجوة لحد الآن.',
      'trace.bestBehind': 'تكفي، بس أكبر من الأفضل لحد الآن ({n}K).',
      'trace.worstBehind': 'تكفي، بس أصغر من الأكبر لحد الآن ({n}K).',
      'trace.keepLooking': ' وتكمّل البحث.',
      'trace.noneFits': ' ما فيه فجوة تكفي، فلازم {pid} تنتظر في الطابور.',
      'trace.picked': ' خلّصت كل الفجوات: {alg} تختار الفجوة {size}K عند {at}K (يتبقى {left}K).',
      'trace.intro': '{alg} تدوّر مكان لـ {pid} بحجم {need}. ',
      'trace.needRounded': '{size}K (بعد التقريب {n}K)',
      'trace.cursorStart': 'البحث يبدأ من المؤشر ({cursor}K)، ولو وصل للنهاية يرجع لبداية الذاكرة. ',
      'trace.clickNext': 'اضغط «الخطوة الجاية» عشان نفحص أول فجوة.',
      'holes.empty': 'ما فيه فجوات: الذاكرة مليانة.',
      'queue.empty': 'ما أحد ينتظر.',
      'queue.head': 'أول الطابور: ',
      'queue.item': '{head}{pid} تحتاج {size}K',
      'stats.used': 'المستخدم / الفاضي',
      'stats.largest': 'أكبر فجوة',
      'stats.largestNote': 'أكبر طلب ممكن يدخل الحين.',
      'stats.ext': 'التفتّت الخارجي',
      'stats.extNote': 'نسبة الذاكرة الفاضية اللي برّا أكبر فجوة، يعني ما تنفع لطلب كبير واحد.',
      'stats.int': 'التفتّت الداخلي',
      'stats.intNote': 'مساحة انعطت للعمليات وما استخدمتها (بسبب التقريب لوحدة التخصيص).',
      'stats.ratio': 'الفجوات : العمليات',
      'stats.ratioNote': 'قاعدة الـ 50%: بعد طلبات كثيرة، توقّع تقريبًا فجوة وحدة لكل عمليتين (≈ 0.5).',
      'stats.failed': 'طلبات ما لقت مكان',
      'stats.failedNote': 'طلبات ما لقت فجوة تكفيها، فاضطرت تنتظر.',
      'stats.waiting': 'تنتظر',

      'tour.aria': 'جولة سريعة',
      'tour.next': 'التالي',
      'tour.back': 'السابق',
      'tour.done': 'تمام',
      'tour.close': 'سكّر الجولة',
      'tour.counter': '{i} من {n}',
      'tour.0.title': 'أهلًا فيك',
      'tour.0.body': 'هذي الأداة توريك كيف نظام التشغيل يحط العمليات في الفجوات الفاضية من الذاكرة، وكيف تختلف خوارزميات التخصيص الأربع. هالجولة القصيرة (دقيقة وحدة) بتعرّفك وين كل شي.',
      'tour.1.title': '1. جهّز الذاكرة',
      'tour.1.body': 'اختر حجم الذاكرة، وكم ياخذ منها نظام التشغيل، ووحدة التخصيص، وبعدين اضغط «صفّر الذاكرة». أو اضغط «حمّل مثال الشريحة 9.18» عشان تبدأ بنفس مثال المقرر.',
      'tour.2.title': '2. اطلب مكان لعملية',
      'tour.2.body': 'اكتب اسم العملية وحجمها، واختر الخوارزمية، واضغط «اطلب». لو شغّلت وضع الخطوات، بتشوف البحث فجوة فجوة قبل ما تتطبّق النتيجة.',
      'tour.3.title': '3. اقرأ خريطة الذاكرة',
      'tour.3.body': 'الذاكرة مرسومة من فوق لتحت وبمقاسها الحقيقي: الرمادي نظام التشغيل، والملوّن عمليات، والمتقطّع فجوات. وقت البحث: البرتقالي يعني صغيرة ما تكفي، والأزرق تكفي، والأخضر المتقطّع الأفضل لحد الآن، والأخضر الكامل الفجوة اللي انختارت. والسهم البنفسجي هو مؤشر Next-fit. اضغط على أي عملية عشان تختارها.',
      'tour.4.title': '4. تابع اللي صار',
      'tour.4.body': 'لوحة تتبّع البحث تطلع هنا وقت البحث. وتحتها: إحصائيات تتحدّث أول بأول (منها التفتّت الخارجي والداخلي)، وقائمة الفجوات، وطابور الانتظار، وسجل أحداث يشرح كل خطوة بجملة كاملة.',
      'tour.5.title': '5. التحرير والرصّ',
      'tour.5.body': 'حرّر عملية ويصير مكانها فجوة، والفجوات اللي جنب بعض تندمج. «رُصّ الذاكرة» يجمع كل العمليات جنب نظام التشغيل، فتصير كل الذاكرة الفاضية فجوة وحدة. والعمليات اللي تنتظر تدخل بالدور (FIFO: اللي جا أول يدخل أول).',
      'tour.6.title': '6. سيناريو عشوائي',
      'tour.6.body': 'ينفّذ طلبات وتحريرات عشوائية كثيرة بالخوارزمية اللي اخترتها. نفس البذرة تعطيك دايم نفس السيناريو، فتقدر تعيد التجربة وتطلع لك نفس النتيجة.',
      'tour.7.title': '7. قارن الخوارزميات',
      'tour.7.body': 'هذا التبويب يشغّل نفس السيناريو على الخوارزميات الأربع جنب بعض، خطوة خطوة، وفي الأخير يطلع لك جدول بالنتائج. البذرة الافتراضية 27 تبيّن فروق واضحة، وكذلك 38.',
      'tour.8.title': '8. شرح المفاهيم',
      'tour.8.body': 'افتح هذي اللوحة الجانبية متى ما حبيت عشان تقرأ النظري: المسألة، وكيف تشتغل كل خوارزمية، والتفتّت، والرصّ، ووين يختلف المحاكي عن الشرائح. ومن نفس الشريط تقدر تبدّل بين الوضع الفاتح والداكن، وتغيّر اللغة، وترجع لهذي الجولة.',
      'tour.9.title': 'جرّبها الحين',
      'tour.9.body': 'اضغط «حمّل مثال الشريحة 9.18»، وبعدين اطلب 14K مرة بكل خوارزمية. First-fit وBest-fit بتاخذ الفجوة 16K، وNext-fit بتاخذ 20K، وWorst-fit بتاخذ 29K.',

      'docs.title': 'شرح المفاهيم',
      'docs.close': 'سكّر',
      'docs.contents': 'المحتويات',
      'docs.try': 'جرّب {alg} على مثال الشريحة 9.18',
    },
  };

  const SUPPORTED = ['en', 'ar'];
  const STORAGE_KEY = 'dsa-sim-lang';
  const listeners = [];
  let lang = 'en';

  /** Reads the saved language. localStorage can throw on some file:// pages, so failures fall back to English. */
  function savedLang() {
    try {
      const value = window.localStorage.getItem(STORAGE_KEY);
      return SUPPORTED.indexOf(value) !== -1 ? value : null;
    } catch (e) {
      return null;
    }
  }

  /** Remembers the language for the next visit (ignored if storage is blocked). */
  function saveLang(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      // Storage blocked: the choice simply isn't remembered.
    }
  }

  /**
   * Returns the text for `key` in the current language with {name} placeholders filled from params.
   * Falls back to English, then to the key itself, so a missing translation is visible but harmless.
   */
  function t(key, params) {
    let text = STRINGS[lang][key];
    if (text === undefined) text = STRINGS.en[key];
    if (text === undefined) return key;
    if (params) {
      text = text.replace(/\{(\w+)\}/g, (match, name) => (params[name] !== undefined ? String(params[name]) : match));
    }
    return text;
  }

  /** Fills every element marked with data-i18n, data-i18n-html, data-i18n-title or data-i18n-aria. */
  function applyStatic(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    scope.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml); // only our own strings above, never user input
    });
    scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
    });
    scope.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.dataset.i18nAria));
    });
  }

  /** Sets lang/dir on <html>, the tab title, and all static text. */
  function applyDocument() {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('doc.title');
    applyStatic(document);
  }

  /** Switches language, saves the choice and tells every listener (main.js redraws its dynamic text). */
  function setLang(value) {
    if (SUPPORTED.indexOf(value) === -1 || value === lang) return;
    lang = value;
    saveLang(value);
    applyDocument();
    listeners.forEach((fn) => fn(lang));
  }

  /** Registers a function to call after the language changes. */
  function onChange(fn) {
    listeners.push(fn);
  }

  /** Applies the saved language (or English) once, when the page loads. */
  function init() {
    lang = savedLang() || 'en';
    applyDocument();
  }

  return {
    t: t,
    init: init,
    setLang: setLang,
    getLang: () => lang,
    onChange: onChange,
    applyStatic: applyStatic,
  };
})();
