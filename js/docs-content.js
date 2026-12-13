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
<p>Main memory is one long range of addresses. The operating system keeps the lowest addresses for itself (drawn at the top of the memory map), and user processes share the rest. In <strong>contiguous allocation</strong>, each process gets one block of consecutive addresses.</p>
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
<p>Keeps a cursor at the end of the last allocated block, so searches spread across memory instead of always starting at the beginning. In the memory map, the purple arrow is the cursor.</p>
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
  <li>Any other request that does not fit <strong>waits</strong> in the queue, and its search counts as a failed search.</li>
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
<p>Compaction rearranges memory so that all free memory forms one large block (slide 9.21). The simplest method moves every process toward one end of memory, so all the holes move to the other end. The simulator packs processes together next to the OS, at the start of memory.</p>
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
  <li><strong>The wait queue is strict FIFO.</strong> The slides only say the OS checks the queue when memory is released. We chose strict FIFO: nobody passes the head. As a side effect, in comparison mode the failed-search count is often the same for every algorithm, so compare external fragmentation instead.</li>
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
    <tr><td dir="ltr">Request / free</td><td dir="rtl" lang="ar">طلب / تحرير</td></tr>
    <tr><td dir="ltr">Workload</td><td dir="rtl" lang="ar">سيناريو</td></tr>
    <tr><td dir="ltr">Seed</td><td dir="rtl" lang="ar">البذرة</td></tr>
    <tr><td dir="ltr">First-fit / Next-fit</td><td dir="rtl" lang="ar">الملاءمة الأولى / الملاءمة التالية</td></tr>
    <tr><td dir="ltr">Best-fit / Worst-fit</td><td dir="rtl" lang="ar">الملاءمة الفُضلى / الملاءمة الأسوأ</td></tr>
    <tr><td dir="ltr">External fragmentation</td><td dir="rtl" lang="ar">التفتّت الخارجي</td></tr>
    <tr><td dir="ltr">Internal fragmentation</td><td dir="rtl" lang="ar">التفتّت الداخلي</td></tr>
    <tr><td dir="ltr">Merging holes (coalescing)</td><td dir="rtl" lang="ar">دمج الفجوات</td></tr>
    <tr><td dir="ltr">Compaction</td><td dir="rtl" lang="ar">رصّ الذاكرة</td></tr>
    <tr><td dir="ltr">Wait queue</td><td dir="rtl" lang="ar">طابور الانتظار</td></tr>
    <tr><td dir="ltr">Allocation unit</td><td dir="rtl" lang="ar">وحدة التخصيص</td></tr>
    <tr><td dir="ltr">Relocation / base register</td><td dir="rtl" lang="ar">إعادة التموضع / مسجّل الأساس</td></tr>
  </tbody>
</table></div>`,
    },
  ],

  ar: [
    {
      id: 'problem',
      title: 'المسألة',
      html: `
<p>الذاكرة الرئيسية عبارة عن شريط طويل من العناوين. نظام التشغيل ياخذ أول جزء منه لنفسه، والباقي تتقاسمه عمليات المستخدم. في <strong>التخصيص المتجاور</strong> (Contiguous allocation) كل عملية تاخذ قطعة وحدة من عناوين ورا بعض.</p>
<p>العمليات تجي وتخلص في أوقات مختلفة، فالذاكرة الفاضية تتحول لـ<strong>فجوات</strong> (Holes): قطع فاضية بأحجام مختلفة متفرّقة بين العمليات. ونظام التشغيل يحتفظ بجدول فيه الأقسام المحجوزة والفجوات (الشريحة 9.15).</p>
<p class="docs-key">مسألة التخصيص الديناميكي: عندك طلب بحجم <em>n</em> وقائمة فجوات فاضية، أي فجوة تعطيه؟ (الشريحة 9.16)</p>
<p>الاختيار يفرق: الاختيار الغلط يخلّي عندك فجوات كثيرة، كل وحدة منها أصغر من إنها تنفع لشي، حتى لو مجموع الذاكرة الفاضية كبير.</p>`,
    },
    {
      id: 'algorithms',
      title: 'الخوارزميات الأربع',
      html: `
<p>كل خوارزمية تمرّ على الفجوات وتختار وحدة منها. العملية تاخذ بداية الفجوة، واللي يتبقى منها يصير فجوة أصغر.</p>
<div class="docs-table-wrap"><table class="docs-table">
  <thead><tr><th>الخوارزمية</th><th>الفجوة اللي تاخذها</th><th>البحث</th><th>الشريحة 9.18، طلب 14K</th></tr></thead>
  <tbody>
    <tr><th dir="ltr">First-fit</th><td>أول فجوة تكفي، من بداية الذاكرة</td><td>توقف عند أول فجوة تكفي</td><td>الفجوة 16K عند 24K، يتبقى 2K</td></tr>
    <tr><th dir="ltr">Next-fit</th><td>مثل First-fit، بس تبدأ من مكان آخر تخصيص، ولو وصلت للنهاية ترجع للبداية</td><td>توقف عند أول فجوة تكفي</td><td>الفجوة 20K عند 68K، يتبقى 6K</td></tr>
    <tr><th dir="ltr">Best-fit</th><td>أصغر فجوة تكفي</td><td>تمرّ على كل الفجوات، إلا لو كانت مرتّبة بالحجم</td><td>الفجوة 16K عند 24K، يتبقى 2K</td></tr>
    <tr><th dir="ltr">Worst-fit</th><td>أكبر فجوة</td><td>تمرّ على كل الفجوات</td><td>الفجوة 29K عند 106K، يتبقى 15K</td></tr>
  </tbody>
</table></div>
<h4 dir="ltr">First-fit</h4>
<p>سريعة لأنها تقدر توقف بدري. بس الفجوات الصغيرة اللي تتبقى تتجمّع عند بداية الذاكرة، وكل بحث بعدها لازم يمرّ عليها.</p>
<button type="button" class="try-btn" data-try="first"></button>
<h4 dir="ltr">Next-fit</h4>
<p>تحفظ مؤشر عند نهاية آخر قطعة انحجزت، فالبحث يتوزّع على الذاكرة كلها بدل ما يبدأ كل مرة من البداية. في خريطة الذاكرة، المؤشر هو السهم البنفسجي.</p>
<button type="button" class="try-btn" data-try="next"></button>
<h4 dir="ltr">Best-fit</h4>
<p>تخلّي أقل مساحة متبقية وتحفظ الفجوات الكبيرة للطلبات الكبيرة، بس اللي يتبقى غالبًا يكون صغير لدرجة إنه ما ينفع لشي.</p>
<button type="button" class="try-btn" data-try="best"></button>
<h4 dir="ltr">Worst-fit</h4>
<p>تخلّي أكبر مساحة متبقية على أمل إنها تنفع بعدين، بس على أرض الواقع تكسّر الفجوات الكبيرة اللي تحتاجها الطلبات الكبيرة.</p>
<button type="button" class="try-btn" data-try="worst"></button>
<p class="docs-note">خلاصة الشرائح: First-fit وBest-fit أحسن من Worst-fit في السرعة وفي استغلال الذاكرة (الشريحة 9.16).</p>`,
    },
    {
      id: 'freeing',
      title: 'التحرير ودمج الفجوات',
      html: `
<p>لما تخلص عملية، مكانها يصير فجوة. ولو القطعة اللي فوقها أو تحتها على طول فجوة بعد، يندمجون في فجوة وحدة أكبر: الأقسام الفاضية اللي جنب بعض تنضم لبعض (الشريحة 9.15).</p>
<p>لو ما فيه دمج، الذاكرة بتمتلي فجوات صغيرة جنب بعض، مجموعها يكفي الطلب بس ولا وحدة فيها تكفيه لحالها.</p>
<p class="docs-example"><strong>مثال.</strong> في مثال الشريحة 9.18، لو حرّرت P2 (10K عند 40K) تندمج الفجوة 16K اللي فوقها والفجوة 12K اللي تحتها، وتطلع فجوة وحدة حجمها 38K عند 24K.</p>`,
    },
    {
      id: 'waiting',
      title: 'لما ما فيه فجوة تكفي',
      html: `
<p>الشرائح تذكر حلّين: ترفض العملية برسالة خطأ، أو تحطها في طابور انتظار وتشيك على الطابور كل ما تحرّرت ذاكرة (الشريحة 9.15). المحاكي يستخدم الحلّين:</p>
<ul>
  <li>الطلب اللي أكبر من كل الذاكرة اللي برّا نظام التشغيل مستحيل يتسع، فـ<strong>ينرفض</strong>.</li>
  <li>أي طلب ثاني ما يتسع الحين <strong>ينتظر</strong> في الطابور، وينحسب من «الطلبات اللي ما لقت مكان».</li>
</ul>
<p>الطابور <strong>بالدور (FIFO)</strong>: اللي جا أول يدخل أول. ما يدخل الذاكرة إلا اللي في أول الطابور، ولو هو للحين ما يتسع، كل اللي وراه ينتظرون معه، حتى لو فيه وحدة منهم كانت بتتسع. وأي طلب جديد يجي والطابور فيه أحد، يروح آخر الطابور على طول بدون بحث.</p>`,
    },
    {
      id: 'fragmentation',
      title: 'التفتّت',
      html: `
<h4>التفتّت الخارجي (External fragmentation)</h4>
<p>الذاكرة الفاضية مجموعها يكفي الطلب، بس مو متصلة: مقسّمة على كذا فجوة (الشريحة 9.19).</p>
<p class="docs-formula" dir="ltr">external fragmentation = (free − largest hole) ÷ free × 100%</p>
<p>يعني: (الذاكرة الفاضية − أكبر فجوة) ÷ الذاكرة الفاضية. لو النسبة 0% فكل الذاكرة الفاضية فجوة وحدة، وكل ما زادت النسبة زاد الجزء الفاضي اللي في فجوات أصغر من إنها تكفي طلب كبير.</p>
<p class="docs-example"><strong>مثال.</strong> في حالة الشريحة 9.18 فيه 89K فاضية في 6 فجوات، أكبرها 29K: ‎(89 − 29) ÷ 89 = 67%‎. يعني طلب حجمه 30K بيضطر ينتظر، مع إن فيه 89K فاضية.</p>
<h4>التفتّت الداخلي (Internal fragmentation)</h4>
<p>العملية تاخذ ذاكرة أكثر شوي من اللي طلبته، والزيادة تضيع داخل قطعتها (الشريحة 9.19). في المحاكي هذا يجي من وحدة التخصيص: مع وحدة 4K، الطلب 13K ياخذ 16K، فيضيع 3K تفتّت داخلي.</p>
<h4>قاعدة الـ 50% (50-percent rule)</h4>
<p>تحليل First-fit يبيّن إن لو عندك N قطعة محجوزة، يضيع تقريبًا ‎0.5 N‎ قطعة ثانية بسبب التفتّت، يعني ممكن يصير لحد ثلث الذاكرة ما ينفع (الشريحة 9.19). المحاكي يعرض نسبة الفجوات : العمليات، وتقدر تقارنها بـ 0.5 بعد سيناريو عشوائي طويل.</p>`,
    },
    {
      id: 'compaction',
      title: 'رصّ الذاكرة',
      html: `
<p>رصّ الذاكرة (Compaction) يعيد ترتيب محتواها عشان تصير كل الذاكرة الفاضية قطعة وحدة كبيرة (الشريحة 9.21). أبسط طريقة: تنقل كل العمليات لطرف من الذاكرة، فتروح كل الفجوات للطرف الثاني. المحاكي يجمع العمليات جنب نظام التشغيل، عند بداية الذاكرة.</p>
<ul>
  <li>ما ينفع إلا لو إعادة التموضع (Relocation) <strong>ديناميكية</strong> وتصير وقت التشغيل؛ ساعتها يكفي تنقل العملية وتحدّث مسجّل الأساس (Base register).</li>
  <li>لو إعادة التموضع <strong>ثابتة</strong> وتصير وقت الترجمة أو التحميل، فالرصّ ما ينفع.</li>
  <li>ممكن يكون مكلف، لأن كل عملية تنتقل لازم تنتسخ.</li>
</ul>
<p>الحل الثاني للتفتّت الخارجي إنك تسمح للعملية تستخدم ذاكرة مو متصلة، وهذا هو تقسيم الذاكرة لصفحات (Paging) اللي يجي بعدين في الفصل.</p>`,
    },
    {
      id: 'differences',
      title: 'وين يختلف المحاكي عن الشرائح',
      html: `
<ol class="docs-diff">
  <li><strong>جواب «First fit» في الشريحة 9.18 هو في الحقيقة Next-fit.</strong> الشريحة تحط القطعة 14K في الفجوة 20K، اللي بعد آخر قطعة انحجزت على طول. بينما First-fit الحقيقية تبدأ من أول الذاكرة وتاخذ الفجوة 16K اللي قبلها. في المحاكي تلاقي الخوارزميتين، عشان تشوف الفرق بنفسك. وعلى فكرة، Next-fit مو من الخوارزميات الثلاث اللي تذكرها الشرائح.</li>
  <li><strong>جزء من المثال من عندنا.</strong> الشريحة تعطي بس أحجام الفجوات الست. أما أحجام العمليات، ونظام التشغيل 10K، والحجم الكلي 135K، فاخترناها عشان يكتمل المثال.</li>
  <li><strong>التفتّت الخارجي رقم.</strong> الشرائح تعرّفه بالكلام، وإحنا نقيسه كنسبة مئوية من الذاكرة الفاضية (شوف «التفتّت»).</li>
  <li><strong>الطابور بالدور (FIFO) وبدون استثناء.</strong> الشرائح تقول بس إن نظام التشغيل يشيك على الطابور لما تتحرّر ذاكرة. إحنا اخترنا إن ما أحد يتخطّى أول الطابور. ومن نتايج هذا إن عدد الطلبات اللي ما لقت مكان كثير يتساوى بين الخوارزميات في المقارنة، فقارن التفتّت الخارجي بداله.</li>
  <li><strong>التفتّت الداخلي يجي من وحدة التخصيص.</strong> الشرائح تقول إن الذاكرة المحجوزة ممكن تكون أكبر شوي من المطلوب، وإحنا نمثّل السبب بتقريب كل طلب لفوق حسب وحدة تختارها.</li>
  <li><strong>قاعدة الـ 50% تتحدّث أول بأول.</strong> القاعدة نتيجة على المدى الطويل لـ First-fit، ونسبة الفجوات : العمليات مجرد نظرة تقريبية لها وقت التشغيل.</li>
  <li><strong>الرصّ فوري.</strong> الشرائح تنبّه إنه مكلف، والمحاكي ما يحسب تكلفة النسخ.</li>
  <li><strong>عند التعادل ناخذ العنوان الأصغر.</strong> لو Best-fit أو Worst-fit لقت فجوتين بنفس الحجم، تاخذ اللي قبل.</li>
  <li><strong>قواعد مؤشر Next-fit.</strong> بعد كل تخصيص، المؤشر ينتقل لنهاية القطعة الجديدة، وبعد الرصّ لنهاية آخر عملية. ولو الدمج طلّع فجوة فيها المؤشر، تنفحص هي أول.</li>
  <li><strong>ما ينرفض إلا المستحيل.</strong> الطلب ما ينرفض إلا لو كان أكبر من كل الذاكرة اللي برّا نظام التشغيل؛ وأي طلب ثاني ما يتسع ينتظر.</li>
</ol>`,
    },
    {
      id: 'glossary',
      title: 'قاموس المصطلحات (English ↔ العربية)',
      html: `
<div class="docs-table-wrap"><table class="docs-table docs-glossary">
  <thead><tr><th>English</th><th>العربية</th></tr></thead>
  <tbody>
    <tr><td dir="ltr">Contiguous allocation</td><td>التخصيص المتجاور</td></tr>
    <tr><td dir="ltr">Hole</td><td>فجوة</td></tr>
    <tr><td dir="ltr">Partition</td><td>قسم من الذاكرة</td></tr>
    <tr><td dir="ltr">Process</td><td>عملية</td></tr>
    <tr><td dir="ltr">Request / free</td><td>طلب / تحرير</td></tr>
    <tr><td dir="ltr">Workload</td><td>سيناريو (سلسلة طلبات وتحريرات)</td></tr>
    <tr><td dir="ltr">Seed</td><td>البذرة: رقم يحدّد السيناريو العشوائي</td></tr>
    <tr><td dir="ltr">First-fit / Next-fit</td><td>الملاءمة الأولى / الملاءمة التالية</td></tr>
    <tr><td dir="ltr">Best-fit / Worst-fit</td><td>الملاءمة الفُضلى / الملاءمة الأسوأ</td></tr>
    <tr><td dir="ltr">External fragmentation</td><td>التفتّت الخارجي (في بعض الكتب: التجزّؤ أو التشظّي)</td></tr>
    <tr><td dir="ltr">Internal fragmentation</td><td>التفتّت الداخلي</td></tr>
    <tr><td dir="ltr">Merging holes (coalescing)</td><td>دمج الفجوات</td></tr>
    <tr><td dir="ltr">Compaction</td><td>رصّ الذاكرة</td></tr>
    <tr><td dir="ltr">Wait queue</td><td>طابور الانتظار</td></tr>
    <tr><td dir="ltr">Allocation unit</td><td>وحدة التخصيص</td></tr>
    <tr><td dir="ltr">Relocation / base register</td><td>إعادة التموضع / مسجّل الأساس</td></tr>
  </tbody>
</table></div>`,
    },
  ],
};
