// Builds teachers.html, the "For teachers" page, from the Markdown files in Teachers/.
//   node tools/teachers.js           writes teachers.html
//   node tools/teachers.js --check   exits 1 if teachers.html is out of date
// Edit the Markdown, then run this. It handles the Markdown the teacher pack uses:
// headings, paragraphs, lists (nested by two spaces), tables, fenced code, **bold**,
// *italic*, `code`, [links](...) and bare https:// addresses.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const DOCS = [   // file, tab label: the order of the tabs
    ['README.md', 'Guide'],
    ['answer-key.md', 'Answer key'],
    ['worksheet.md', 'Worksheet'],
    ['rubric.md', 'Rubric'],
    ['reference-card.md', 'Reference card'],
    ['python-primer.md', 'Python primer'],
];
const docId = file => file === 'README.md' ? 'guide' : file.replace(/\.md$/, '');

// The game's own highlighter, so code looks as it does in the workshop.
const editor = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'Code/dist/code_editor.js'), 'utf8'), editor);
const highlight = (code, lang) => { editor.__code = code; return vm.runInContext(lang === 'python' || lang === 'py' ? 'CodeEditor.highlightPython(__code)' : 'CodeEditor.highlight(__code)', editor); };

const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^\w\- ]/g, '').trim().replace(/ /g, '-');

/** A link in the pack: another .md file becomes its tab on this page; anything else stays as it is. */
function href(target) {
    const m = target.match(/^([\w-]+)\.md(#.*)?$/);
    if (m) return m[2] || '#' + docId(m[1] + '.md');
    if (/^[\w./-]+$/.test(target) && !target.startsWith('#')) return 'https://github.com/DarwinRiver/Descent/blob/main/Teachers/' + target;
    return target;
}

function inline(text) {
    const codes = [];
    let s = text.replace(/`([^`]+)`/g, (_, c) => { codes.push(`<code>${escape(c)}</code>`); return `\u0000${codes.length - 1}\u0000`; });
    s = escape(s);
    // A link whose text is a file name in the pack shows that document's tab name instead.
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${href(u)}">${(DOCS.find(([f]) => f === t) || [, t])[1]}</a>`);
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]*[^\s<).,;:])/g, (_, pre, u) => `${pre}<a href="${u}">${u.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, '$1<em>$2</em>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}

/** One Markdown file to HTML. `ids` collects heading ids across the page, so each is used once. */
function render(md, ids) {
    const lines = md.replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    const headingId = text => { let id = slug(text), n = 1; while (ids.has(id)) id = `${slug(text)}-${++n}`; ids.add(id); return id; };
    const isBlockStart = l => /^(#{1,6} |```|\|)/.test(l) || /^\s*([-*]|\d+\.) /.test(l);

    // A list starting at line i, with items indented by `indent` spaces.
    function list(indent) {
        const ordered = /^\s*\d+\. /.test(lines[i]);
        const items = [];
        while (i < lines.length) {
            const m = lines[i].match(/^(\s*)([-*]|\d+\.) (.*)$/);
            if (!m || m[1].length !== indent) break;
            let body = [m[3]], children = '', extra = [];
            i++;
            while (i < lines.length) {
                const l = lines[i];
                const sub = l.match(/^(\s*)([-*]|\d+\.) /);
                if (sub && sub[1].length > indent) { children += list(sub[1].length); continue; }
                if (l.trim() === '' && i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1]) && !/^\s*([-*]|\d+\.) /.test(lines[i + 1])) { i++; continue; }
                const fence = l.match(/^(\s{2,})```(\w*)/);
                if (fence) {   // a code block inside the item
                    const code = [], cut = fence[1].length;
                    for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i].slice(cut));
                    i++;
                    extra.push({ html: `<pre class="code-view">${fence[2] ? highlight(code.join('\n'), fence[2]) : escape(code.join('\n'))}</pre>` });
                    continue;
                }
                if (/^\s{2,}\S/.test(l) && !sub) { extra.push(l.trim()); i++; continue; }
                if (l.trim() !== '' && !isBlockStart(l) && !sub && body.length && extra.length === 0 && !/^\s/.test(l)) { body.push(l.trim()); i++; continue; }
                break;
            }
            const more = extra.map(e => typeof e === 'object' ? e.html : /^_+$/.test(e) ? '<span class="write-line"></span>' : `<p>${inline(e)}</p>`).join('');
            items.push(`<li>${extra.length ? `<p>${inline(body.join(' '))}</p>` : inline(body.join(' '))}${more}${children}</li>`);
            if (i < lines.length && lines[i].trim() === '' && i + 1 < lines.length) {
                const next = lines[i + 1].match(/^(\s*)([-*]|\d+\.) /);
                if (next && next[1].length === indent) i++;
            }
        }
        const tag = ordered ? 'ol' : 'ul';
        return `<${tag}>${items.join('')}</${tag}>`;
    }

    while (i < lines.length) {
        const l = lines[i];
        if (l.trim() === '') { i++; continue; }
        let m;
        if ((m = l.match(/^(#{1,6}) (.*)$/))) {
            const level = m[1].length, html = inline(m[2]);
            out.push(level === 1 ? `<h2>${html}</h2>` : `<h${level + 1} id="${headingId(m[2].replace(/`/g, ''))}">${html}</h${level + 1}>`);
            i++;
        } else if ((m = l.match(/^```(\w*)/))) {
            const lang = m[1], code = [];
            for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
            i++;
            out.push(`<pre class="code-view">${lang ? highlight(code.join('\n'), lang) : escape(code.join('\n'))}</pre>`);
        } else if (l.startsWith('|')) {
            const rows = [];
            for (; i < lines.length && lines[i].startsWith('|'); i++) rows.push(lines[i].replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
            const [head, , ...body] = rows;
            out.push(`<div class="table-wrap"><table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        } else if (/^\s*([-*]|\d+\.) /.test(l)) {
            out.push(list(l.match(/^\s*/)[0].length));
        } else {
            const para = [];
            for (; i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i]); i++) para.push(lines[i].trim());
            out.push(`<p>${inline(para.join(' ')).replace(/_{6,}/g, '<span class="write-line short"></span>')}</p>`);
        }
    }
    return out.join('\n');
}

function build() {
    const ids = new Set(DOCS.map(([f]) => docId(f)));
    const sections = DOCS.map(([file, label]) => {
        const html = render(fs.readFileSync(path.join(ROOT, 'Teachers', file), 'utf8'), ids);
        return `    <article class="teacher-doc" id="${docId(file)}" aria-label="${label}">
      <button class="print-doc" type="button" data-doc="${docId(file)}">Print</button>
${html}
    </article>`;
    });
    return `<!DOCTYPE HTML>
<html lang="en">
<head>
  <title>Descent: For teachers</title>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="Descent for teachers: a guide, answer key, worksheet, rubric, reference card and Python primer.">
  <link rel="stylesheet" href="Code/style.css">
</head>
<!-- Made by tools/teachers.js from the files in Teachers/: edit those, then run node tools/teachers.js. -->
<body class="teachers-page">
  <header class="topbar">
    <a class="logo" href="index.html">DESCENT</a>
    <nav>
      <a href="index.html">Workshop</a>
      <a href="tutorials.html">Tutorials</a>
      <a href="bestiary.html">Bestiary</a>
      <a href="reference.html">Reference</a>
      <a href="teachers.html" aria-current="page">For teachers</a>
    </nav>
  </header>

  <main class="page teachers-body">
    <nav class="doc-tabs" aria-label="Teacher pack">
${DOCS.map(([f, label]) => `      <a href="#${docId(f)}" data-doc="${docId(f)}">${label}</a>`).join('\n')}
    </nav>
${sections.join('\n')}
  </main>

  <script>
    // One document at a time: the one the address names (or holds the heading it names).
    (() => {
      const docs = [...document.querySelectorAll('.teacher-doc')];
      const tabs = [...document.querySelectorAll('.doc-tabs a')];
      function show(scroll) {
        const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        const doc = (target && target.closest('.teacher-doc')) || docs[0];
        docs.forEach(d => d.hidden = d !== doc);
        tabs.forEach(t => t.toggleAttribute('aria-current', t.dataset.doc === doc.id));
        if (scroll) (target && target !== doc ? target : document.body).scrollIntoView();
      }
      addEventListener('hashchange', () => show(true));
      show(!!location.hash);
      document.querySelectorAll('.print-doc').forEach(b => b.addEventListener('click', () => print()));
    })();
  </script>
</body>
</html>
`;
}

const html = build();
const file = path.join(ROOT, 'teachers.html');
if (process.argv.includes('--check')) {
    const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === html;
    console.log(same ? 'teachers.html is up to date' : 'teachers.html is out of date: run node tools/teachers.js');
    process.exit(same ? 0 : 1);
}
fs.writeFileSync(file, html);
console.log('wrote teachers.html');
