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
      'header.intro': 'Contiguous memory allocation with First-fit, Next-fit, Best-fit and Worst-fit (Operating System Concepts, ch. 9, slides 9.14–9.21). Request and free processes, watch each search step by step, and compare the four algorithms on the same workload.',
      'tab.single': 'Simulator',
      'tab.compare': 'Compare algorithms',
      'tabs.aria': 'Mode',
      'toolbar.guide': 'Quick guide',
      'toolbar.docs': 'Learn the concepts',
      'toolbar.langOther': 'العربية',
      'toolbar.langAria': 'Switch the page to Arabic',
      'toolbar.themeDark': '☾ Dark mode',
      'toolbar.themeLight': '☀ Light mode',

      'p1.title': '1. Memory',
      'lbl.total': 'Total (K)',
      'lbl.os': 'OS (K)',
      'lbl.unit': 'Unit (K)',
      'hint.unit': 'Unit > 1 rounds every request up, which creates internal fragmentation.',
      'btn.reset': 'Reset memory',
      'btn.example': 'Load slide 9.18 example',

      'p2.title': '2. Request a process',
      'lbl.pid': 'Process ID',
      'lbl.size': 'Size (K)',
      'lbl.alg': 'Algorithm',
      'lbl.step': 'Step mode (walk through the search)',
      'btn.request': 'Request',

      'p3.title': '3. Free / compact',
      'lbl.process': 'Process',
      'hint.click': 'Or click a process in the memory map.',
      'btn.free': 'Free',
      'btn.compact': 'Compact',

      'p4.title': '4. Random workload',
      'lbl.seed': 'Seed',
      'lbl.ops': 'Ops',
      'lbl.max': 'Max (K)',
      'hint.random': 'Resets memory, then replays random requests and frees with the selected algorithm.',
      'btn.random': 'Run random workload',

      'map.title': 'Memory map',
      'legend.os': 'OS',
      'legend.process': 'Process',
      'legend.hole': 'Hole',
      'legend.inspected': 'Too small',
      'legend.candidate': 'Fits',
      'legend.leader': 'Best so far',
      'legend.chosen': 'Chosen',

      'step.panelTitle': 'Search step-through',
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
      'lbl.maxSize': 'Max size (K)',
      'btn.cmpRun': 'Run comparison',
      'btn.cmpFirst': '⏮ Start',
      'btn.cmpPrev': '◀ Prev',
      'btn.cmpNext': 'Next ▶',
      'btn.cmpLast': 'End ⏭',
      'cmp.play': '▶ Play',
      'cmp.pause': '⏸ Pause',
      'cmp.press': 'Press "Run comparison".',
      'cmp.resultsHtml': 'Final results <small>(best value in each column is highlighted)</small>',
      'th.alg': 'Algorithm',
      'th.ext': 'External frag.',
      'th.failed': 'Failed requests',
      'th.largest': 'Largest hole',
      'th.holes': 'Holes',
      'th.waiting': 'Still waiting',
      'cmp.start': 'Start: empty memory. {n} operations to replay.',
      'cmp.opLabel': 'Operation {i} of {n}: {op}',
      'cmp.opRequest': '{pid} requests {size}K',
      'cmp.opFree': '{pid} is freed',
      'cmp.ready': 'Ready',
      'cmp.mini': 'Ext. frag {ext}% · largest hole {largest}K · waiting {waiting}',

      'alg.hint.first': 'Scans from the start of memory and takes the first hole that is big enough.',
      'alg.hint.next': 'Like First-fit, but starts scanning where the last allocation ended (the cursor) and wraps around.',
      'alg.hint.best': 'Scans every hole and takes the smallest one that is big enough (smallest leftover).',
      'alg.hint.worst': 'Scans every hole and takes the largest one (largest leftover).',

      // main.js
      'free.none': '(no processes)',
      'free.option': '{pid} ({size}K at {start}K)',
      'err.total': 'Total memory must be a whole number above 0.',
      'err.os': 'OS size must be a whole number from 0 up to less than total memory.',
      'err.unit': 'Allocation unit must be a whole number of at least 1.',
      'err.pid': 'Type a process ID first.',
      'err.size': 'Size must be a whole number above 0.',
      'err.seed': 'Seed must be a whole number of at least 1.',
      'err.count': 'Number of operations must be from 1 to 500.',
      'err.max': 'Max size must be a whole number of at least 1.',
      'err.noFree': 'There is no process to free.',
      'err.freeOS': 'The OS cannot be freed.',
      'err.notInMemory': '{pid} is not in memory.',
      'log.reset': 'Memory reset: {total}K total, OS {os}K, allocation unit {unit}K. One {hole}K hole.',
      'log.example': 'Loaded the slide 9.18 example: holes of 8K, 16K, 12K, 20K, 4K and 29K. The last allocated block is P2, so the Next-fit cursor is at 50K. Request 14K with each algorithm and compare where it goes.',
      'rej.dupQueue': '{pid} is already waiting in the queue. Use a new process ID.',
      'rej.dupMemory': '{pid} is already in memory. Use a new process ID.',
      'rej.tooLarge': '{pid} ({size}K) can never fit: only {avail}K of memory exists outside the OS. Rejected, not queued.',
      'rej.other': '{pid} was rejected ({reason}).',
      'step.titleFor': '{alg} search for {pid}',
      'log.placed': '{pid} ({size}K{rounded}) placed in the {hole}K hole at {at}K using {alg}: {rest}',
      'log.roundedUp': ', rounded up to {n}K',
      'log.leftover': '{n}K left as a smaller hole.',
      'log.exactFit': 'exact fit, no hole left.',
      'log.noHole': 'No hole is big enough for {pid} ({needed}K); the largest is {largest}K. {pid} waits in the queue.',
      'log.noHoleFrag': ' There is {free}K free in total, but it is split into {holes} holes: that is external fragmentation. Compaction would fix it.',
      'log.joinQueue': '{pid} ({size}K) joins the back of the queue behind {head}',
      'log.joinQueueFits': ', even though a hole is big enough. Strict FIFO: nobody passes {head} ({headSize}K), which still does not fit.',
      'log.admitted': '{pid} admitted from the queue into {start}K ({size}K) using {alg}.',
      'log.headBlocked': '{pid} ({size}K) is at the head of the queue and still does not fit (largest hole {largest}K)',
      'log.behindOne': ', so the 1 process behind it waits too (strict FIFO).',
      'log.behindMany': ', so the {n} processes behind it wait too (strict FIFO).',
      'log.freed': '{pid} freed ({size}K at {start}K). ',
      'log.merged': 'It merged with the neighbouring hole(s) into one {size}K hole at {start}K.',
      'log.becomesHole': 'It becomes a {size}K hole.',
      'log.compactNone': 'Nothing to move: memory is already compact.',
      'log.compactOne': 'Compaction moved 1 process: {list}. All free memory is now one {hole}K hole',
      'log.compactMany': 'Compaction moved {n} processes: {list}. All free memory is now one {hole}K hole',
      'log.compactCursor': ', and the Next-fit cursor is reset to {cursor}K.',
      'run.placed': '{pid} requests {size}K → placed at {at}K.',
      'run.placedShort': '{pid} placed at {at}K',
      'run.queued': '{pid} requests {size}K → has to wait in the queue.',
      'run.queuedShort': '{pid} has to wait',
      'run.rejected': '{pid} requests {size}K → rejected (it can never fit).',
      'run.rejectedShort': '{pid} rejected',
      'run.freed': '{pid} is freed.',
      'run.freedAdmitted': '{pid} is freed, then {list} admitted from the queue.',
      'run.freedShort': '{pid} freed',
      'run.freedAdmittedShort': '{pid} freed; admitted {list}',
      'run.freeMissing': 'Free {pid}: not in memory ({why}), so nothing changes.',
      'run.whyWaiting': 'it is still waiting in the queue',
      'run.whyRejected': 'it was rejected',
      'run.freeMissingShort': '{pid} not in memory',
      'log.randomStart': 'Random workload: seed {seed}, {count} operations, sizes 1–{max}K, replayed with {alg} on empty memory.',
      'log.randomDone': 'Done. External fragmentation {ext}%, {failed} failed request(s), {waiting} still waiting.',

      // ui.js
      'block.hole': 'Hole',
      'block.used': ' ({n}K used)',
      'block.clickTitle': 'Click to select {pid} for freeing',
      'map.aria': 'Memory map, {total}K total',
      'cursor.label': '◀ cursor {n}K',
      'cursor.title': 'Next-fit starts its next search here',
      'trace.head': 'Step {i} of {n}: hole at {start}K ({size}K) ',
      'trace.tooSmall': 'is too small for {need}K. Skip it.',
      'trace.firstFits': 'is big enough. {alg} stops at the first hole that fits, so it is chosen.',
      'trace.bestLeads': 'fits, and it is the smallest fitting hole so far.',
      'trace.worstLeads': 'fits, and it is the largest hole so far.',
      'trace.bestBehind': 'fits, but it is bigger than the best so far ({n}K).',
      'trace.worstBehind': 'fits, but it is smaller than the largest so far ({n}K).',
      'trace.keepLooking': ' Keep looking.',
      'trace.noneFits': ' No hole is big enough, so {pid} must wait in the queue.',
      'trace.picked': ' All holes checked: {alg} picks the {size}K hole at {at}K ({left}K left over).',
      'trace.intro': '{alg} for {pid}, {need}. ',
      'trace.needRounded': '{size}K (rounded up to {n}K)',
      'trace.cursorStart': 'The search starts at the cursor ({cursor}K) and wraps around. ',
      'trace.clickNext': 'Click "Next step" to look at the first hole.',
      'holes.empty': 'No holes: memory is full.',
      'queue.empty': 'Nobody is waiting.',
      'queue.head': 'HEAD: ',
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
      'stats.failed': 'Failed requests',
      'stats.failedNote': 'Requests that found no big-enough hole and had to wait.',
      'stats.waiting': 'Waiting',

      // help.js: guided tour and side documentation
      'tour.aria': 'Quick guide',
      'tour.next': 'Next',
      'tour.back': 'Back',
      'tour.done': 'Finish',
      'tour.close': 'Close the guide',
      'tour.counter': '{i} / {n}',
      'tour.0.title': 'Welcome',
      'tour.0.body': 'This tool shows how an operating system places processes into free holes of memory, and how the four placement algorithms differ. This 1-minute guide shows where everything is.',
      'tour.1.title': '1. Set up memory',
      'tour.1.body': 'Choose the total memory, the part used by the OS, and the allocation unit, then press "Reset memory". "Load slide 9.18 example" sets up the exact example from the course slides.',
      'tour.2.title': '2. Request a process',
      'tour.2.body': 'Give the process an ID and a size, pick an algorithm, and press "Request". With Step mode on, you walk through the search one hole at a time before the result is applied.',
      'tour.3.title': '3. Read the memory map',
      'tour.3.body': 'Memory is drawn top to bottom, to scale: grey is the OS, coloured blocks are processes, dashed blocks are holes. During a search, amber means too small, blue means it fits, dashed green is the best so far, and solid green is the chosen hole. The purple arrow is the Next-fit cursor. Click a process to select it.',
      'tour.4.title': '4. Follow what happened',
      'tour.4.body': 'The step-through panel appears here during a search. Below it: live statistics (including external and internal fragmentation), the list of holes, the wait queue, and an event log that explains every action in a full sentence.',
      'tour.5.title': '5. Free and compact',
      'tour.5.body': 'Free a process to turn it into a hole; neighbouring holes merge. Compact moves every process down next to the OS so all free memory becomes one hole. Waiting processes are admitted in strict first-in, first-out order.',
      'tour.6.title': '6. Random workload',
      'tour.6.body': 'Replays many random requests and frees with the selected algorithm. The same seed always gives the same workload, so results can be repeated.',
      'tour.7.title': '7. Compare the algorithms',
      'tour.7.body': 'This tab runs one workload under all four algorithms side by side, step by step, and ends with a results table. The default seed, 27, shows clear differences; 38 does too.',
      'tour.8.title': '8. Learn the concepts',
      'tour.8.body': 'Open this side panel any time for the theory: the problem, how each algorithm works, fragmentation, compaction, and where this simulator differs from the slides. From the same bar you can switch between light and dark mode, change the language, and reopen this guide.',
      'tour.9.title': 'Try it now',
      'tour.9.body': 'Press "Load slide 9.18 example", then request 14K once with each algorithm. First-fit and Best-fit take the 16K hole, Next-fit takes 20K and Worst-fit takes 29K.',

      'docs.title': 'Learn the concepts',
      'docs.close': 'Close',
      'docs.contents': 'Contents',
      'docs.try': 'Try {alg} on slide 9.18',
    },

    ar: {
      'doc.title': 'محاكي التخصيص الديناميكي للذاكرة',
      'header.intro': 'تخصيص الذاكرة المتجاورة باستخدام First-fit وNext-fit وBest-fit وWorst-fit (كتاب Operating System Concepts، الفصل 9، الشرائح من 9.14 إلى 9.21). اطلب عمليات وحرّرها، وتابع كل بحث خطوة بخطوة، وقارن الخوارزميات الأربع على عبء العمل نفسه.',
      'tab.single': 'المحاكي',
      'tab.compare': 'مقارنة الخوارزميات',
      'tabs.aria': 'الوضع',
      'toolbar.guide': 'دليل البدء',
      'toolbar.docs': 'شرح المفاهيم',
      'toolbar.langOther': 'English',
      'toolbar.langAria': 'Switch the page to English',
      'toolbar.themeDark': '☾ الوضع الداكن',
      'toolbar.themeLight': '☀ الوضع الفاتح',

      'p1.title': '1. الذاكرة',
      'lbl.total': 'الإجمالي (K)',
      'lbl.os': 'نظام التشغيل (K)',
      'lbl.unit': 'وحدة التخصيص (K)',
      'hint.unit': 'إذا كانت الوحدة أكبر من 1 يُقرَّب كل طلب إلى الأعلى، فتنشأ تجزئة داخلية.',
      'btn.reset': 'إعادة ضبط الذاكرة',
      'btn.example': 'تحميل مثال الشريحة 9.18',

      'p2.title': '2. طلب عملية',
      'lbl.pid': 'معرّف العملية',
      'lbl.size': 'الحجم (K)',
      'lbl.alg': 'الخوارزمية',
      'lbl.step': 'وضع الخطوات (تتبّع البحث خطوة بخطوة)',
      'btn.request': 'اطلب',

      'p3.title': '3. التحرير / الضغط',
      'lbl.process': 'العملية',
      'hint.click': 'أو انقر على عملية في خريطة الذاكرة.',
      'btn.free': 'تحرير',
      'btn.compact': 'ضغط الذاكرة',

      'p4.title': '4. عبء عمل عشوائي',
      'lbl.seed': 'البذرة',
      'lbl.ops': 'الإجراءات',
      'lbl.max': 'الحد الأقصى (K)',
      'hint.random': 'يعيد ضبط الذاكرة، ثم ينفّذ طلبات وعمليات تحرير عشوائية بالخوارزمية المختارة.',
      'btn.random': 'تشغيل عبء عمل عشوائي',

      'map.title': 'خريطة الذاكرة',
      'legend.os': 'نظام التشغيل',
      'legend.process': 'عملية',
      'legend.hole': 'فجوة',
      'legend.inspected': 'أصغر من المطلوب',
      'legend.candidate': 'مناسبة',
      'legend.leader': 'الأفضل حتى الآن',
      'legend.chosen': 'المختارة',

      'step.panelTitle': 'تتبّع البحث',
      'btn.next': 'الخطوة التالية',
      'btn.skip': 'انتقل إلى النتيجة',
      'btn.apply': 'تطبيق النتيجة',
      'stats.title': 'الإحصاءات',
      'holes.title': 'الفجوات',
      'th.start': 'البداية',
      'th.size': 'الحجم',
      'th.end': 'النهاية',
      'queue.titleHtml': 'طابور الانتظار <small>(FIFO صارم)</small>',
      'log.title': 'سجل الأحداث',

      'cmp.title': 'عبء العمل نفسه، أربع خوارزميات',
      'cmp.hint': 'يستخدم حجم الذاكرة وحجم نظام التشغيل ووحدة التخصيص من تبويب المحاكي. تحصل كل خوارزمية على القائمة نفسها تمامًا من الطلبات وعمليات التحرير.',
      'lbl.maxSize': 'أقصى حجم (K)',
      'btn.cmpRun': 'تشغيل المقارنة',
      'btn.cmpFirst': '⏭ البداية',
      'btn.cmpPrev': '▶ السابق',
      'btn.cmpNext': 'التالي ◀',
      'btn.cmpLast': 'النهاية ⏮',
      'cmp.play': '▶ تشغيل',
      'cmp.pause': '⏸ إيقاف مؤقت',
      'cmp.press': 'اضغط «تشغيل المقارنة».',
      'cmp.resultsHtml': 'النتائج النهائية <small>(أفضل قيمة في كل عمود مظلّلة)</small>',
      'th.alg': 'الخوارزمية',
      'th.ext': 'التجزئة الخارجية',
      'th.failed': 'الطلبات المتعثّرة',
      'th.largest': 'أكبر فجوة',
      'th.holes': 'الفجوات',
      'th.waiting': 'ما زالت تنتظر',
      'cmp.start': 'البداية: ذاكرة فارغة. عدد الإجراءات المطلوب تنفيذها: {n}.',
      'cmp.opLabel': 'الإجراء {i} من {n}: {op}',
      'cmp.opRequest': '{pid} تطلب {size}K',
      'cmp.opFree': 'تحرير {pid}',
      'cmp.ready': 'جاهز',
      'cmp.mini': 'التجزئة الخارجية {ext}% · أكبر فجوة {largest}K · في الانتظار {waiting}',

      'alg.hint.first': 'تبحث من بداية الذاكرة وتأخذ أول فجوة كبيرة بما يكفي.',
      'alg.hint.next': 'مثل First-fit، لكنها تبدأ البحث من حيث انتهى آخر تخصيص (المؤشر) ثم تلتفّ إلى البداية.',
      'alg.hint.best': 'تفحص كل الفجوات وتأخذ أصغر فجوة كبيرة بما يكفي (أصغر مساحة متبقية).',
      'alg.hint.worst': 'تفحص كل الفجوات وتأخذ أكبرها (أكبر مساحة متبقية).',

      'free.none': '(لا توجد عمليات)',
      'free.option': '{pid} ({size}K عند {start}K)',
      'err.total': 'يجب أن يكون إجمالي الذاكرة عددًا صحيحًا أكبر من 0.',
      'err.os': 'يجب أن يكون حجم نظام التشغيل عددًا صحيحًا من 0 وأقل من إجمالي الذاكرة.',
      'err.unit': 'يجب أن تكون وحدة التخصيص عددًا صحيحًا لا يقل عن 1.',
      'err.pid': 'اكتب معرّف العملية أولًا.',
      'err.size': 'يجب أن يكون الحجم عددًا صحيحًا أكبر من 0.',
      'err.seed': 'يجب أن تكون البذرة عددًا صحيحًا لا يقل عن 1.',
      'err.count': 'يجب أن يكون عدد الإجراءات من 1 إلى 500.',
      'err.max': 'يجب أن يكون أقصى حجم عددًا صحيحًا لا يقل عن 1.',
      'err.noFree': 'لا توجد عملية لتحريرها.',
      'err.freeOS': 'لا يمكن تحرير نظام التشغيل.',
      'err.notInMemory': '{pid} ليست في الذاكرة.',
      'log.reset': 'أُعيد ضبط الذاكرة: الإجمالي {total}K، نظام التشغيل {os}K، وحدة التخصيص {unit}K. فجوة واحدة بحجم {hole}K.',
      'log.example': 'تم تحميل مثال الشريحة 9.18: فجوات بأحجام 8K و16K و12K و20K و4K و29K. آخر كتلة خُصّصت هي P2، لذا يقع مؤشر Next-fit عند 50K. اطلب 14K بكل خوارزمية وقارن أين توضع.',
      'rej.dupQueue': '{pid} تنتظر في الطابور بالفعل. استخدم معرّف عملية جديدًا.',
      'rej.dupMemory': '{pid} موجودة في الذاكرة بالفعل. استخدم معرّف عملية جديدًا.',
      'rej.tooLarge': 'لا يمكن أن تتسع {pid} ({size}K) أبدًا: المتاح خارج نظام التشغيل {avail}K فقط. رُفضت ولم تُضَف إلى الطابور.',
      'rej.other': 'رُفضت {pid} ({reason}).',
      'step.titleFor': 'بحث {alg} عن مكان لـ {pid}',
      'log.placed': 'وُضعت {pid} ({size}K{rounded}) في الفجوة {hole}K عند {at}K باستخدام {alg}: {rest}',
      'log.roundedUp': '، مقرّبة إلى {n}K',
      'log.leftover': 'بقيت {n}K فجوةً أصغر.',
      'log.exactFit': 'ملاءمة تامة، لم تبقَ فجوة.',
      'log.noHole': 'لا توجد فجوة كبيرة بما يكفي لـ {pid} ({needed}K)؛ أكبر فجوة {largest}K. تنتظر {pid} في الطابور.',
      'log.noHoleFrag': ' المساحة الحرة الكلية {free}K، لكنها موزّعة على {holes} فجوات: هذه هي التجزئة الخارجية، وضغط الذاكرة يحلّها.',
      'log.joinQueue': 'تنضم {pid} ({size}K) إلى آخر الطابور خلف {head}',
      'log.joinQueueFits': '، مع وجود فجوة كبيرة بما يكفي. FIFO صارم: لا تتجاوز أي عملية {head} ({headSize}K)، وهي ما زالت لا تتسع.',
      'log.admitted': 'دخلت {pid} من الطابور إلى {start}K ({size}K) باستخدام {alg}.',
      'log.headBlocked': '{pid} ({size}K) في مقدمة الطابور وما زالت لا تتسع (أكبر فجوة {largest}K)',
      'log.behindOne': '، لذا تنتظر العملية التي خلفها أيضًا (FIFO صارم).',
      'log.behindMany': '، لذا تنتظر العمليات التي خلفها أيضًا، وعددها {n} (FIFO صارم).',
      'log.freed': 'حُرّرت {pid} ({size}K عند {start}K). ',
      'log.merged': 'اندمجت مع الفجوات المجاورة في فجوة واحدة بحجم {size}K عند {start}K.',
      'log.becomesHole': 'أصبحت فجوة بحجم {size}K.',
      'log.compactNone': 'لا يوجد ما يُنقل: الذاكرة مضغوطة بالفعل.',
      'log.compactOne': 'نقل الضغط عملية واحدة: {list}. أصبحت كل الذاكرة الحرة فجوة واحدة بحجم {hole}K',
      'log.compactMany': 'نقل الضغط عمليات عددها {n}: {list}. أصبحت كل الذاكرة الحرة فجوة واحدة بحجم {hole}K',
      'log.compactCursor': '، وأُعيد مؤشر Next-fit إلى {cursor}K.',
      'run.placed': '{pid} تطلب {size}K ← وُضعت عند {at}K.',
      'run.placedShort': 'وُضعت {pid} عند {at}K',
      'run.queued': '{pid} تطلب {size}K ← يجب أن تنتظر في الطابور.',
      'run.queuedShort': 'تنتظر {pid}',
      'run.rejected': '{pid} تطلب {size}K ← رُفضت (لا يمكن أن تتسع أبدًا).',
      'run.rejectedShort': 'رُفضت {pid}',
      'run.freed': 'حُرّرت {pid}.',
      'run.freedAdmitted': 'حُرّرت {pid}، ثم دخلت {list} من الطابور.',
      'run.freedShort': 'حُرّرت {pid}',
      'run.freedAdmittedShort': 'حُرّرت {pid}؛ دخلت {list}',
      'run.freeMissing': 'تحرير {pid}: ليست في الذاكرة ({why})، لذا لا يتغير شيء.',
      'run.whyWaiting': 'ما زالت تنتظر في الطابور',
      'run.whyRejected': 'رُفضت سابقًا',
      'run.freeMissingShort': '{pid} ليست في الذاكرة',
      'log.randomStart': 'عبء عمل عشوائي: البذرة {seed}، عدد الإجراءات {count}، الأحجام من 1 إلى {max}K، نُفّذ بـ {alg} على ذاكرة فارغة.',
      'log.randomDone': 'انتهى. التجزئة الخارجية {ext}%، الطلبات المتعثّرة {failed}، ما زالت تنتظر {waiting}.',

      'block.hole': 'فجوة',
      'block.used': ' ({n}K مستخدمة)',
      'block.clickTitle': 'انقر لاختيار {pid} لتحريرها',
      'map.aria': 'خريطة الذاكرة، الإجمالي {total}K',
      'cursor.label': '▶ المؤشر {n}K',
      'cursor.title': 'من هنا يبدأ Next-fit بحثه التالي',
      'trace.head': 'الخطوة {i} من {n}: الفجوة عند {start}K ({size}K) ',
      'trace.tooSmall': 'أصغر من {need}K، فتُتخطّى.',
      'trace.firstFits': 'كبيرة بما يكفي. تتوقف {alg} عند أول فجوة مناسبة، لذا اختيرت.',
      'trace.bestLeads': 'مناسبة، وهي أصغر فجوة مناسبة حتى الآن.',
      'trace.worstLeads': 'مناسبة، وهي أكبر فجوة حتى الآن.',
      'trace.bestBehind': 'مناسبة، لكنها أكبر من الأفضل حتى الآن ({n}K).',
      'trace.worstBehind': 'مناسبة، لكنها أصغر من الأكبر حتى الآن ({n}K).',
      'trace.keepLooking': ' تابع البحث.',
      'trace.noneFits': ' لا توجد فجوة كبيرة بما يكفي، لذا يجب أن تنتظر {pid} في الطابور.',
      'trace.picked': ' فُحصت كل الفجوات: تختار {alg} الفجوة {size}K عند {at}K (يتبقى {left}K).',
      'trace.intro': '{alg} لـ {pid}، {need}. ',
      'trace.needRounded': '{size}K (مقرّبة إلى {n}K)',
      'trace.cursorStart': 'يبدأ البحث من المؤشر ({cursor}K) ثم يلتفّ إلى بداية الذاكرة. ',
      'trace.clickNext': 'انقر «الخطوة التالية» لفحص أول فجوة.',
      'holes.empty': 'لا توجد فجوات: الذاكرة ممتلئة.',
      'queue.empty': 'لا توجد عمليات تنتظر.',
      'queue.head': 'المقدمة: ',
      'queue.item': '{head}{pid} تحتاج {size}K',
      'stats.used': 'المستخدم / الحر',
      'stats.largest': 'أكبر فجوة',
      'stats.largestNote': 'أكبر طلب يمكن وضعه الآن.',
      'stats.ext': 'التجزئة الخارجية',
      'stats.extNote': 'نسبة الذاكرة الحرة التي تقع خارج أكبر فجوة، فلا يمكن استخدامها لطلب كبير واحد.',
      'stats.int': 'التجزئة الداخلية',
      'stats.intNote': 'مساحة أُعطيت للعمليات ولم تُستخدم (بسبب التقريب إلى وحدة التخصيص).',
      'stats.ratio': 'الفجوات : العمليات',
      'stats.ratioNote': 'قاعدة الـ 50%: بعد طلبات كثيرة، توقّع نحو فجوة واحدة لكل عمليتين (≈ 0.5).',
      'stats.failed': 'الطلبات المتعثّرة',
      'stats.failedNote': 'طلبات لم تجد فجوة كبيرة بما يكفي فاضطرت إلى الانتظار.',
      'stats.waiting': 'في الانتظار',

      'tour.aria': 'دليل البدء',
      'tour.next': 'التالي',
      'tour.back': 'السابق',
      'tour.done': 'إنهاء',
      'tour.close': 'إغلاق الدليل',
      'tour.counter': '{i} من {n}',
      'tour.0.title': 'أهلًا بك',
      'tour.0.body': 'تُظهر هذه الأداة كيف يضع نظام التشغيل العمليات في الفجوات الحرة من الذاكرة، وكيف تختلف خوارزميات التخصيص الأربع. يعرّفك هذا الدليل القصير (دقيقة واحدة) بمكان كل شيء.',
      'tour.1.title': '1. إعداد الذاكرة',
      'tour.1.body': 'اختر إجمالي الذاكرة والجزء الذي يشغله نظام التشغيل ووحدة التخصيص، ثم اضغط «إعادة ضبط الذاكرة». أما «تحميل مثال الشريحة 9.18» فيجهّز المثال نفسه الموجود في شرائح المقرر.',
      'tour.2.title': '2. طلب عملية',
      'tour.2.body': 'أعطِ العملية معرّفًا وحجمًا، واختر خوارزمية، ثم اضغط «اطلب». عند تفعيل وضع الخطوات تتابع البحث فجوةً فجوة قبل تطبيق النتيجة.',
      'tour.3.title': '3. قراءة خريطة الذاكرة',
      'tour.3.body': 'تُرسم الذاكرة من الأعلى إلى الأسفل بمقياس حقيقي: الرمادي لنظام التشغيل، والكتل الملوّنة للعمليات، والكتل المتقطّعة للفجوات. أثناء البحث: الكهرماني يعني أصغر من المطلوب، والأزرق مناسبة، والأخضر المتقطّع الأفضل حتى الآن، والأخضر المصمت الفجوة المختارة. والسهم البنفسجي هو مؤشر Next-fit. انقر على عملية لاختيارها.',
      'tour.4.title': '4. تابِع ما حدث',
      'tour.4.body': 'تظهر لوحة تتبّع البحث هنا أثناء البحث. وتحتها: إحصاءات حيّة (منها التجزئة الخارجية والداخلية)، وقائمة الفجوات، وطابور الانتظار، وسجل أحداث يشرح كل خطوة بجملة كاملة.',
      'tour.5.title': '5. التحرير والضغط',
      'tour.5.body': 'حرّر عملية لتصبح فجوة؛ وتندمج الفجوات المتجاورة. يدفع «ضغط الذاكرة» كل العمليات إلى الأسفل بجوار نظام التشغيل، فتصبح كل الذاكرة الحرة فجوة واحدة. وتدخل العمليات المنتظرة بترتيب FIFO صارم (الأول دخولًا هو الأول خروجًا).',
      'tour.6.title': '6. عبء عمل عشوائي',
      'tour.6.body': 'ينفّذ طلبات وعمليات تحرير عشوائية كثيرة بالخوارزمية المختارة. البذرة نفسها تعطي دائمًا عبء العمل نفسه، فيمكن تكرار النتائج.',
      'tour.7.title': '7. مقارنة الخوارزميات',
      'tour.7.body': 'يشغّل هذا التبويب عبء عمل واحدًا على الخوارزميات الأربع جنبًا إلى جنب، خطوة بخطوة، وينتهي بجدول نتائج. البذرة الافتراضية 27 تُظهر فروقًا واضحة، وكذلك 38.',
      'tour.8.title': '8. شرح المفاهيم',
      'tour.8.body': 'افتح هذه اللوحة الجانبية متى شئت لقراءة النظرية: المسألة، وطريقة عمل كل خوارزمية، والتجزئة، والضغط، وما يختلف فيه المحاكي عن الشرائح. ومن الشريط نفسه يمكنك التبديل بين الوضع الفاتح والداكن، وتغيير اللغة، وإعادة فتح هذا الدليل.',
      'tour.9.title': 'جرّبها الآن',
      'tour.9.body': 'اضغط «تحميل مثال الشريحة 9.18»، ثم اطلب 14K مرة بكل خوارزمية. تأخذ First-fit وBest-fit الفجوة 16K، وتأخذ Next-fit الفجوة 20K، وتأخذ Worst-fit الفجوة 29K.',

      'docs.title': 'شرح المفاهيم',
      'docs.close': 'إغلاق',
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
