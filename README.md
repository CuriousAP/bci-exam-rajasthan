# BCI Paper-2 (Computer Science) — Learning Website

A bilingual (English + हिंदी) study site for the RSSB Rajasthan **Basic Computer Instructor** exam, Paper-2.

## How to open
Double-click **`index.html`**; it opens in any modern browser (Chrome, Edge or Firefox). No internet or install is needed, but fonts look best when online.
Your progress (completed topics, quiz scores, mock-test history) is saved in that browser.

## What's inside
- **10 units, 89 topics** covering the full syllabus, each with:
  - 📖 a detailed lesson (English & Hindi) with tables, exam tips, memory tricks and **diagrams**
  - ⚡ **Key Points** for last-minute revision
  - 📝 a **Quiz** (12 MCQs with explanations in most topics); 1074 MCQs in total
- **Study tools:** Daily Practice (10 mixed questions a day, streak counter, weighted toward weak topics), My Mistakes (every wrong answer is saved automatically for revision), Saved Topics (bookmarks), Glossary & Full Forms (499 abbreviations with search and a full-form quiz), an "On this page" contents list in long lessons and a reading progress bar
- **Language switch:** EN / हिं / EN+हिं (side by side)
- **Interactive tools:** number-system converter, logic gates, CPU-scheduling simulator (Gantt chart), page-replacement simulator (FIFO/LRU/Optimal/LFU/Clock, Belady test), disk-scheduling simulator (FCFS/SSTF/SCAN/C-SCAN/LOOK/C-LOOK head-movement chart), stack, circular queue, sorting visualizer, BST traversals, OSI/TCP-IP explorer
- **Mock Test:** random questions balanced across units, a timer, a question palette, mark-for-review, negative marking (−⅓ / −¼ / none), and a unit-wise score with answer review
- **Quick Revision:** every key point on one page (printable)
- **Flash Cards** built from the question bank
- **Search** (press `/`), dark mode, and a mobile-friendly layout

## Folder structure
```
index.html          ← open this
assets/style.css    ← design
assets/app.js       ← app logic (routing, quizzes, mock test, search)
assets/widgets.js   ← interactive tools
data/u01.js … u10.js← unit content (lessons, diagrams, key points, quizzes)
```
To add or edit content, edit the relevant `data/uNN.js` file. Each topic has `en`, `hi`, `visuals`, `keyPoints` and `quiz` fields.
