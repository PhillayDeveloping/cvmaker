# Meritpärmen

Swedish CV builder. Static site, no build step, no server, no third-party requests. "Meritpärmen" is a working name.

## Commands

- `npm start`: serve on http://localhost:8080 (ES modules need HTTP, not `file://`)
- `npm test`: unit tests (Node 22). They cover `js/model.js`, `js/bank.js`, `js/write.js` and that every theme and font is complete. They do not cover rendering or PDF.

## Layout

- `index.html` + `js/landing.js` + `css/landing.css`: landing page
- `skapa/index.html` + `js/skapa.js` + `css/skapa.css`: the question flow, where visitors start
- `redigera/index.html` + `js/editor.js` + `css/editor.css`: the editor, for changing everything by hand
- `js/app.js` + `css/app.css`: shared by the two above (saving, messages, photo, the Arkiv menu)
- `js/bank.js`: occupations, tasks, skills and schools to pick from. DOM-free.
- `js/write.js`: writes the profile text from the answers. Rules only, no AI. DOM-free.
- `js/model.js`: data model, themes (`TEMPLATES`), colours, fonts, sv/en labels, review checks. Keep it free of DOM code.
- `js/render.js` + `css/cv.css`: builds and paginates A4 pages. Used for preview, thumbnails, print and PDF.
- `js/pdf.js`: reads the rendered pages and draws them with pdf-lib
- `vendor/`, `fonts/`: third-party files, do not edit by hand

## Rules

- All text the visitor sees is Swedish: plain, direct, sentence case. Address the reader as "du". Code comments are in Swedish too.
- What people type stays in their browser (`localStorage`, key `meritparmen.cv`). The landing page promises no account, cookies or tracking, so do not add external requests, analytics or CDNs without changing that text.
- Saved CVs must keep loading. New fields need a default in `emptyCv()` and handling in `normalize()`, which also guards against bad files.
- Both pages edit the same CV. Tasks picked in the questions are stored as `- ` lines in `desc`, so there is no second copy. Answers that are not visible in the CV live in `cv.answers`.
- Never overwrite a profile the visitor has edited (`refreshProfile` compares with `answers.auto`).
- Link to pages with `index.html` in the address, so that branch previews on hosts without directory indexes work.
- Insert user text with `textContent` or `append`, never `innerHTML`.
- In `css/cv.css`, do not use `text-transform`, `letter-spacing`, `opacity`, shadows, gradients or pseudo-elements. The PDF export cannot see them. Solid backgrounds, borders, `border-radius` and images work.
- Colours in `ACCENTS` need at least 4.5:1 contrast against white (tested).

## Common changes

- **New theme:** add it to `TEMPLATES`, write `.cv--<id>` rules in `css/cv.css`, and update the number in the heading in `index.html`.
- **New font:** put latin and latin-ext `woff2` files (400 and 700) plus the licence in `fonts/`, run `python3 tools/make-pdf-fonts.py`, then add it to `css/fonts.css` and `FONTS`.

- **New occupation:** add it to `FIELDS` in `js/bank.js` with at least six tasks. Write tasks as nouns ("Kassaarbete"), because they are also used after "Van vid …" in the profile.

## Before you call a visual change done

Check it in a real browser at desktop and phone width. For themes, also download the PDF, compare it with the preview, and try a CV that spans two pages, one with a photo and one with a very long name.
