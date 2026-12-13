/**
 * Text of the side documentation ("Learn the concepts"), in English and Arabic.
 * Defines one global object: DOCS_CONTENT = { en: [section], ar: [section] }, section = { id, title, html }.
 * js/help.js builds the contents list from the titles and fills the panel.
 * A <button class="try-btn" data-try="first"> becomes "Try First-fit on slide 9.18".
 * Facts come from the ch9 slides (9.15–9.21) and from DESIGN.md; the slide 9.18 numbers match
 * the expected results the allocator tests check.
 */
const DOCS_CONTENT = {
  en: [
    {
      id: 'problem',
      title: 'The problem',
      html: `
<p>Main memory is one long range of addresses. The operating system keeps the lowest part for itself, and user processes share the rest. In <strong>contiguous allocation</strong>, each process gets one block of consecutive addresses.</p>
<p>Processes arrive and finish at different times, so free memory ends up split into <strong>holes</strong>: free blocks of different sizes scattered between processes. The OS keeps a table of the allocated partitions and of the holes (slide 9.15).</p>
<p class="docs-key">The dynamic storage-allocation problem: how do we satisfy a request of size <em>n</em> from a list of free holes? (slide 9.16)</p>
<p>The choice matters. A poor choice leaves many holes that are each too small to use, even when plenty of memory is free in total.</p>`,
    },
    {
      id: 'algorithms',
      title: 'The four placement algorithms',
      html: `
<p>Each algorithm looks at the holes and picks one. The process takes the start of that hole, and whatever is left over stays behind as a smaller hole.</p>
<div class="docs-table-wrap"><table class="docs-table">
  <thead><tr><th>Algorithm</th><th>Hole it takes</th><th>Search</th><th>Slide 9.18, request 14K</th></tr></thead>
  <tbody>
    <tr><th dir="ltr">First-fit</th><td>The first hole that is big enough, from the start of memory</td><td>Stops at the first fit</td><td>16K hole at 24K, 2K left</td></tr>
    <tr><th dir="ltr">Next-fit</th><td>Like First-fit, but starts where the last allocation ended and wraps around</td><td>Stops at the first fit</td><td>20K hole at 68K, 6K left</td></tr>
    <tr><th dir="ltr">Best-fit</th><td>The smallest hole that is big enough</td><td>Checks every hole, unless holes are kept sorted by size</td><td>16K hole at 24K, 2K left</td></tr>
    <tr><th dir="ltr">Worst-fit</th><td>The largest hole</td><td>Checks every hole</td><td>29K hole at 106K, 15K left</td></tr>
  </tbody>
</table></div>
<h4 dir="ltr">First-fit</h4>
<p>Fast, because it can stop early. Small leftover holes tend to collect near the start of memory, and later searches have to pass over them.</p>
<button type="button" class="try-btn" data-try="first"></button>
<h4 dir="ltr">Next-fit</h4>
<p>Keeps a cursor at the end of the last allocated block, so searches spread across memory instead of always starting at the bottom. In the memory map, the purple arrow is the cursor.</p>
<button type="button" class="try-btn" data-try="next"></button>
<h4 dir="ltr">Best-fit</h4>
<p>Leaves the smallest leftover and saves the big holes for big requests. The leftovers are often too small to use again.</p>
<button type="button" class="try-btn" data-try="best"></button>
<h4 dir="ltr">Worst-fit</h4>
<p>Leaves the largest leftover, hoping it stays useful. In practice it breaks up the big holes that large requests need.</p>
<button type="button" class="try-btn" data-try="worst"></button>
<p class="docs-note">The slides conclude that First-fit and Best-fit are better than Worst-fit in both speed and storage use (slide 9.16).</p>`,
    },
    {
      id: 'freeing',
      title: 'Freeing and merging holes',
      html: `
<p>When a process finishes, its block becomes a hole. If the block just above or just below is also a hole, they are merged into one larger hole: adjacent free partitions are combined (slide 9.15).</p>
<p>Without merging, memory would fill up with small neighbouring holes that could hold a request together but not one by one.</p>
<p class="docs-example"><strong>Example.</strong> In the slide 9.18 example, freeing P2 (10K at 40K) joins the 16K hole above it and the 12K hole below it into one 38K hole at 24K.</p>`,
    },
    {
      id: 'waiting',
      title: 'When no hole is big enough',
      html: `
<p>The slides give two options: reject the process with an error, or place it in a wait queue and check the queue whenever memory is released (slide 9.15). The simulator uses both:</p>
<ul>
  <li>A request larger than all the memory outside the OS can never fit, so it is <strong>rejected</strong>.</li>
  <li>Any other request that does not fit <strong>waits</strong> in the queue and counts as a failed request.</li>
</ul>
<p>The queue is <strong>strict FIFO</strong> (first in, first out). Only the process at the head may enter memory. If it still does not fit, everyone behind it waits too, even a process that would fit. A new request that arrives while others are waiting joins the back of the queue without searching.</p>`,
    },
    {
      id: 'fragmentation',
      title: 'Fragmentation',
      html: `
<h4>External fragmentation</h4>
<p>There is enough free memory in total for a request, but it is not contiguous: it is spread over several holes (slide 9.19).</p>
<p class="docs-formula" dir="ltr">external fragmentation = (free − largest hole) ÷ free × 100%</p>
<p>0% means all free memory is one hole. The higher the number, the more free memory sits in holes that are too small for a large request.</p>
<p class="docs-example"><strong>Example.</strong> The slide 9.18 state has 89K free in 6 holes, and the largest is 29K: (89 − 29) ÷ 89 = 67%. A 30K request has to wait, although 89K is free.</p>
<h4>Internal fragmentation</h4>
<p>A process is given slightly more memory than it asked for, and the extra space inside its block is wasted (slide 9.19). In the simulator this comes from the allocation unit: with a 4K unit, a 13K request takes 16K, so 3K is internal fragmentation.</p>
<h4>The 50-percent rule</h4>
<p>Analysis of First-fit shows that with N allocated blocks, about 0.5 N more blocks are lost to fragmentation, so up to one third of memory may be unusable (slide 9.19). The simulator shows the holes : processes ratio, which you can compare with 0.5 after a long random workload.</p>`,
    },
    {
      id: 'compaction',
      title: 'Compaction',
      html: `
<p>Compaction shuffles memory so that all free memory forms one large block (slide 9.21). The simplest method moves every process toward one end of memory, so all the holes move to the other end. The simulator moves processes down, next to the OS.</p>
<ul>
  <li>It is only possible when relocation is <strong>dynamic</strong>, done at execution time. Moving a process then only needs its base register updated.</li>
  <li>With <strong>static</strong> relocation, done at assembly or load time, compaction cannot be done.</li>
  <li>It can be expensive, because every moved process has to be copied.</li>
</ul>
<p>The other solution to external fragmentation is to let a process use memory that is not contiguous. That is paging, covered later in the chapter.</p>`,
    },
    {
      id: 'differences',
      title: 'How this simulator differs from the slides',
      html: `
<ol class="docs-diff">
  <li><strong>Slide 9.18's "First fit" answer is Next-fit.</strong> The slide places the 14K block in the 20K hole, right after the last allocated block. True First-fit starts at the top of memory and takes the earlier 16K hole. The simulator has both algorithms, so you can see the difference. Next-fit is not one of the three algorithms the slides list.</li>
  <li><strong>Part of the example is ours.</strong> The slide gives only the six hole sizes. The process sizes, the 10K OS and the 135K total are our own choices, so the example adds up.</li>
  <li><strong>External fragmentation is a number.</strong> The slides define it in words. We measure it as a percentage of free memory (see Fragmentation).</li>
  <li><strong>The wait queue is strict FIFO.</strong> The slides only say the OS checks the queue when memory is released. We chose strict FIFO: nobody passes the head. As a side effect, in comparison mode the failed-request count is often the same for every algorithm, so compare external fragmentation instead.</li>
  <li><strong>Internal fragmentation comes from an allocation unit.</strong> The slides say allocated memory may be slightly larger than requested. We model the reason as rounding every request up to a unit you choose.</li>
  <li><strong>The 50-percent rule is a live ratio.</strong> The rule is a long-run result for First-fit; the holes : processes ratio is only a rough live view of it.</li>
  <li><strong>Compaction is instant.</strong> The slides warn that it is expensive. The simulator does not model the cost of copying.</li>
  <li><strong>Ties go to the lowest address.</strong> If Best-fit or Worst-fit finds two holes of the same size, it takes the first one it found.</li>
  <li><strong>Next-fit cursor rules.</strong> After an allocation, the cursor moves to the end of the new block. After compaction, it moves to the end of the last process. If merging creates a hole that contains the cursor, that hole is searched first.</li>
  <li><strong>Only impossible requests are rejected.</strong> A request is rejected only if it is larger than all memory outside the OS. Every other request that does not fit waits.</li>
</ol>`,
    },
    {
      id: 'glossary',
      title: 'Glossary (English ↔ Arabic)',
      html: `
<div class="docs-table-wrap"><table class="docs-table docs-glossary">
  <thead><tr><th>English</th><th>العربية</th></tr></thead>
  <tbody>
    <tr><td dir="ltr">Contiguous allocation</td><td dir="rtl" lang="ar">التخصيص المتجاور</td></tr>
    <tr><td dir="ltr">Hole</td><td dir="rtl" lang="ar">فجوة</td></tr>
    <tr><td dir="ltr">Partition</td><td dir="rtl" lang="ar">قسم من الذاكرة</td></tr>
    <tr><td dir="ltr">Process</td><td dir="rtl" lang="ar">عملية</td></tr>
    <tr><td dir="ltr">First-fit / Next-fit</td><td dir="rtl" lang="ar">الملاءمة الأولى / الملاءمة التالية</td></tr>
    <tr><td dir="ltr">Best-fit / Worst-fit</td><td dir="rtl" lang="ar">الملاءمة الفُضلى / الملاءمة الأسوأ</td></tr>
    <tr><td dir="ltr">External fragmentation</td><td dir="rtl" lang="ar">التجزئة الخارجية</td></tr>
    <tr><td dir="ltr">Internal fragmentation</td><td dir="rtl" lang="ar">التجزئة الداخلية</td></tr>
    <tr><td dir="ltr">Merging holes (coalescing)</td><td dir="rtl" lang="ar">دمج الفجوات</td></tr>
    <tr><td dir="ltr">Compaction</td><td dir="rtl" lang="ar">ضغط الذاكرة</td></tr>
    <tr><td dir="ltr">Wait queue</td><td dir="rtl" lang="ar">طابور الانتظار</td></tr>
    <tr><td dir="ltr">Allocation unit</td><td dir="rtl" lang="ar">وحدة التخصيص</td></tr>
    <tr><td dir="ltr">Relocation / base register</td><td dir="rtl" lang="ar">إعادة التموضع / سجل الأساس</td></tr>
  </tbody>
</table></div>`,
    },
  ],

  ar: [
    {
      id: 'problem',
      title: 'المسألة',
      html: `
<p>الذاكرة الرئيسية نطاق طويل واحد من العناوين. يحتفظ نظام التشغيل بالجزء الأدنى منها لنفسه، وتتقاسم عمليات المستخدم الباقي. في <strong>التخصيص المتجاور</strong> (Contiguous allocation) تحصل كل عملية على كتلة واحدة من عناوين متتالية.</p>
<p>تصل العمليات وتنتهي في أوقات مختلفة، فتتحول الذاكرة الحرة إلى <strong>فجوات</strong> (Holes): كتل حرة بأحجام مختلفة متناثرة بين العمليات. ويحتفظ نظام التشغيل بجدول للأقسام المخصّصة وللفجوات (الشريحة 9.15).</p>
<p class="docs-key">مسألة التخصيص الديناميكي للذاكرة: كيف نلبّي طلبًا بحجم <em>n</em> من قائمة الفجوات الحرة؟ (الشريحة 9.16)</p>
<p>الاختيار مهم: الاختيار السيئ يترك فجوات كثيرة كلٌّ منها أصغر من أن يُستفاد منه، حتى لو كانت الذاكرة الحرة كبيرة في مجموعها.</p>`,
    },
    {
      id: 'algorithms',
      title: 'خوارزميات الوضع الأربع',
      html: `
<p>تفحص كل خوارزمية الفجوات وتختار واحدة منها. تأخذ العملية بداية تلك الفجوة، ويبقى ما تبقّى منها فجوةً أصغر.</p>
<div class="docs-table-wrap"><table class="docs-table">
  <thead><tr><th>الخوارزمية</th><th>الفجوة التي تأخذها</th><th>البحث</th><th>الشريحة 9.18، طلب 14K</th></tr></thead>
  <tbody>
    <tr><th dir="ltr">First-fit</th><td>أول فجوة كبيرة بما يكفي، بدءًا من بداية الذاكرة</td><td>يتوقف عند أول فجوة مناسبة</td><td>الفجوة 16K عند 24K، يتبقى 2K</td></tr>
    <tr><th dir="ltr">Next-fit</th><td>مثل First-fit، لكنها تبدأ من حيث انتهى آخر تخصيص ثم تلتفّ إلى البداية</td><td>يتوقف عند أول فجوة مناسبة</td><td>الفجوة 20K عند 68K، يتبقى 6K</td></tr>
    <tr><th dir="ltr">Best-fit</th><td>أصغر فجوة كبيرة بما يكفي</td><td>يفحص كل الفجوات، إلا إذا كانت مرتّبة حسب الحجم</td><td>الفجوة 16K عند 24K، يتبقى 2K</td></tr>
    <tr><th dir="ltr">Worst-fit</th><td>أكبر فجوة</td><td>يفحص كل الفجوات</td><td>الفجوة 29K عند 106K، يتبقى 15K</td></tr>
  </tbody>
</table></div>
<h4 dir="ltr">First-fit</h4>
<p>سريعة لأنها تستطيع التوقف مبكرًا. تتجمّع الفجوات الصغيرة المتبقية قرب بداية الذاكرة، وعلى عمليات البحث اللاحقة أن تتجاوزها.</p>
<button type="button" class="try-btn" data-try="first"></button>
<h4 dir="ltr">Next-fit</h4>
<p>تحتفظ بمؤشر عند نهاية آخر كتلة خُصّصت، فتتوزع عمليات البحث على الذاكرة بدل أن تبدأ دائمًا من الأسفل. في خريطة الذاكرة، السهم البنفسجي هو المؤشر.</p>
<button type="button" class="try-btn" data-try="next"></button>
<h4 dir="ltr">Best-fit</h4>
<p>تترك أصغر مساحة متبقية وتحفظ الفجوات الكبيرة للطلبات الكبيرة، لكن المساحات المتبقية كثيرًا ما تكون أصغر من أن تُستخدم مجددًا.</p>
<button type="button" class="try-btn" data-try="best"></button>
<h4 dir="ltr">Worst-fit</h4>
<p>تترك أكبر مساحة متبقية على أمل أن تبقى مفيدة، لكنها عمليًا تفتّت الفجوات الكبيرة التي تحتاجها الطلبات الكبيرة.</p>
<button type="button" class="try-btn" data-try="worst"></button>
<p class="docs-note">تخلص الشرائح إلى أن First-fit وBest-fit أفضل من Worst-fit في السرعة وفي استغلال الذاكرة (الشريحة 9.16).</p>`,
    },
    {
      id: 'freeing',
      title: 'التحرير ودمج الفجوات',
      html: `
<p>عندما تنتهي عملية تصبح كتلتها فجوة. وإذا كانت الكتلة التي فوقها أو تحتها مباشرة فجوةً أيضًا، تُدمجان في فجوة واحدة أكبر: الأقسام الحرة المتجاورة تُضمّ معًا (الشريحة 9.15).</p>
<p>لولا الدمج لامتلأت الذاكرة بفجوات صغيرة متجاورة تتسع لطلب ما مجتمعةً، لكن لا تتسع له كل واحدة منها وحدها.</p>
<p class="docs-example"><strong>مثال.</strong> في مثال الشريحة 9.18، تحرير P2 (10K عند 40K) يدمج الفجوة 16K التي فوقها والفجوة 12K التي تحتها في فجوة واحدة بحجم 38K عند 24K.</p>`,
    },
    {
      id: 'waiting',
      title: 'عندما لا توجد فجوة كافية',
      html: `
<p>تذكر الشرائح خيارين: رفض العملية مع رسالة خطأ، أو وضعها في طابور انتظار وفحص الطابور كلما حُرّرت ذاكرة (الشريحة 9.15). يستخدم المحاكي الخيارين معًا:</p>
<ul>
  <li>الطلب الأكبر من كل الذاكرة خارج نظام التشغيل لا يمكن أن يتسع أبدًا، لذا <strong>يُرفض</strong>.</li>
  <li>أي طلب آخر لا يتسع الآن <strong>ينتظر</strong> في الطابور ويُحسب طلبًا متعثّرًا.</li>
</ul>
<p>الطابور <strong>FIFO صارم</strong> (الأول دخولًا هو الأول خروجًا). لا تدخل الذاكرة إلا العملية التي في مقدمة الطابور. فإن بقيت لا تتسع، انتظر كل من خلفها أيضًا، حتى العملية التي كانت ستتسع. والطلب الجديد الذي يصل أثناء وجود منتظرين ينضم إلى آخر الطابور دون بحث.</p>`,
    },
    {
      id: 'fragmentation',
      title: 'التجزئة',
      html: `
<h4>التجزئة الخارجية (External fragmentation)</h4>
<p>توجد ذاكرة حرة تكفي الطلب في مجموعها، لكنها غير متجاورة: موزّعة على عدة فجوات (الشريحة 9.19).</p>
<p class="docs-formula" dir="ltr">external fragmentation = (free − largest hole) ÷ free × 100%</p>
<p>أي: (الذاكرة الحرة − أكبر فجوة) ÷ الذاكرة الحرة. القيمة 0% تعني أن كل الذاكرة الحرة فجوة واحدة، وكلما ارتفعت النسبة زادت الذاكرة الحرة الموجودة في فجوات أصغر من أن تتسع لطلب كبير.</p>
<p class="docs-example"><strong>مثال.</strong> في حالة الشريحة 9.18 توجد 89K حرة في 6 فجوات، أكبرها 29K: ‎(89 − 29) ÷ 89 = 67%‎. طلب بحجم 30K سيضطر إلى الانتظار رغم وجود 89K حرة.</p>
<h4>التجزئة الداخلية (Internal fragmentation)</h4>
<p>تحصل العملية على ذاكرة أكبر قليلًا مما طلبت، فتضيع المساحة الزائدة داخل كتلتها (الشريحة 9.19). في المحاكي تأتي من وحدة التخصيص: مع وحدة 4K يأخذ طلب 13K مساحة 16K، فتكون 3K تجزئة داخلية.</p>
<h4>قاعدة الـ 50% (50-percent rule)</h4>
<p>يُظهر تحليل First-fit أنه مع N كتلة مخصّصة تضيع نحو ‎0.5 N‎ كتلة أخرى بسبب التجزئة، أي قد يصبح ما يصل إلى ثلث الذاكرة غير قابل للاستخدام (الشريحة 9.19). يعرض المحاكي نسبة الفجوات : العمليات، ويمكنك مقارنتها بـ 0.5 بعد عبء عمل عشوائي طويل.</p>`,
    },
    {
      id: 'compaction',
      title: 'ضغط الذاكرة',
      html: `
<p>ضغط الذاكرة (Compaction) يعيد ترتيب محتواها لتصبح كل الذاكرة الحرة كتلة واحدة كبيرة (الشريحة 9.21). أبسط طريقة تنقل كل العمليات نحو أحد طرفي الذاكرة، فتنتقل كل الفجوات إلى الطرف الآخر. ينقل المحاكي العمليات إلى الأسفل بجوار نظام التشغيل.</p>
<ul>
  <li>لا يمكن إلا إذا كانت إعادة التموضع (Relocation) <strong>ديناميكية</strong> تتم وقت التنفيذ؛ عندها يكفي نقل العملية وتحديث سجل الأساس (Base register).</li>
  <li>إذا كانت إعادة التموضع <strong>ثابتة</strong> تتم وقت التجميع أو التحميل، فلا يمكن الضغط.</li>
  <li>قد يكون مكلفًا، لأن كل عملية تُنقل يجب نسخها.</li>
</ul>
<p>الحل الآخر للتجزئة الخارجية هو السماح للعملية باستخدام ذاكرة غير متجاورة، وهذا هو التقسيم إلى صفحات (Paging) الذي يأتي لاحقًا في الفصل.</p>`,
    },
    {
      id: 'differences',
      title: 'ما يختلف فيه المحاكي عن الشرائح',
      html: `
<ol class="docs-diff">
  <li><strong>إجابة «First fit» في الشريحة 9.18 هي في الحقيقة Next-fit.</strong> تضع الشريحة الكتلة 14K في الفجوة 20K، بعد آخر كتلة خُصّصت مباشرة. أما First-fit الحقيقية فتبدأ من أعلى الذاكرة وتأخذ الفجوة 16K التي تسبقها. في المحاكي الخوارزميتان معًا، لترى الفرق بنفسك. وليست Next-fit من الخوارزميات الثلاث التي تذكرها الشرائح.</li>
  <li><strong>جزء من المثال من عندنا.</strong> لا تعطي الشريحة إلا أحجام الفجوات الست. أما أحجام العمليات ونظام التشغيل 10K والإجمالي 135K فاخترناها نحن ليكتمل المثال.</li>
  <li><strong>التجزئة الخارجية رقم.</strong> تعرّفها الشرائح بالكلمات، ونحن نقيسها نسبةً مئوية من الذاكرة الحرة (انظر «التجزئة»).</li>
  <li><strong>طابور الانتظار FIFO صارم.</strong> تقول الشرائح فقط إن نظام التشغيل يفحص الطابور عند تحرير الذاكرة. اخترنا FIFO الصارم: لا أحد يتجاوز المقدمة. ومن آثاره أن عدد الطلبات المتعثّرة في وضع المقارنة كثيرًا ما يتساوى بين الخوارزميات، فقارن التجزئة الخارجية بدلًا منه.</li>
  <li><strong>التجزئة الداخلية تأتي من وحدة التخصيص.</strong> تقول الشرائح إن الذاكرة المخصّصة قد تكون أكبر قليلًا من المطلوب، ونحن نمثّل السبب بتقريب كل طلب إلى الأعلى حسب وحدة تختارها.</li>
  <li><strong>قاعدة الـ 50% نسبة حيّة.</strong> القاعدة نتيجة طويلة المدى لـ First-fit، ونسبة الفجوات : العمليات مجرد نظرة تقريبية حيّة إليها.</li>
  <li><strong>الضغط فوري.</strong> تحذّر الشرائح من أنه مكلف، والمحاكي لا يمثّل كلفة النسخ.</li>
  <li><strong>عند التعادل يُختار العنوان الأدنى.</strong> إذا وجدت Best-fit أو Worst-fit فجوتين بالحجم نفسه، تأخذ أولاهما.</li>
  <li><strong>قواعد مؤشر Next-fit.</strong> بعد كل تخصيص ينتقل المؤشر إلى نهاية الكتلة الجديدة، وبعد الضغط إلى نهاية آخر عملية. وإذا نتج عن الدمج فجوة تحتوي المؤشر، فإنها تُفحص أولًا.</li>
  <li><strong>لا يُرفض إلا المستحيل.</strong> لا يُرفض الطلب إلا إذا كان أكبر من كل الذاكرة خارج نظام التشغيل؛ وكل طلب آخر لا يتسع ينتظر.</li>
</ol>`,
    },
    {
      id: 'glossary',
      title: 'مسرد المصطلحات (English ↔ العربية)',
      html: `
<div class="docs-table-wrap"><table class="docs-table docs-glossary">
  <thead><tr><th>English</th><th>العربية</th></tr></thead>
  <tbody>
    <tr><td dir="ltr">Contiguous allocation</td><td>التخصيص المتجاور</td></tr>
    <tr><td dir="ltr">Hole</td><td>فجوة</td></tr>
    <tr><td dir="ltr">Partition</td><td>قسم من الذاكرة</td></tr>
    <tr><td dir="ltr">Process</td><td>عملية</td></tr>
    <tr><td dir="ltr">First-fit / Next-fit</td><td>الملاءمة الأولى / الملاءمة التالية</td></tr>
    <tr><td dir="ltr">Best-fit / Worst-fit</td><td>الملاءمة الفُضلى / الملاءمة الأسوأ</td></tr>
    <tr><td dir="ltr">External fragmentation</td><td>التجزئة الخارجية</td></tr>
    <tr><td dir="ltr">Internal fragmentation</td><td>التجزئة الداخلية</td></tr>
    <tr><td dir="ltr">Merging holes (coalescing)</td><td>دمج الفجوات</td></tr>
    <tr><td dir="ltr">Compaction</td><td>ضغط الذاكرة</td></tr>
    <tr><td dir="ltr">Wait queue</td><td>طابور الانتظار</td></tr>
    <tr><td dir="ltr">Allocation unit</td><td>وحدة التخصيص</td></tr>
    <tr><td dir="ltr">Relocation / base register</td><td>إعادة التموضع / سجل الأساس</td></tr>
  </tbody>
</table></div>`,
    },
  ],
};
