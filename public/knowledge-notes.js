(() => {
  'use strict';

  const panel = document.getElementById('knowledge-notes');
  const summary = panel.querySelector('summary');
  const body = panel.querySelector('.knowledge-notes-body');
  const dataUrl = new URL('./knowledge-notes.json', document.currentScript.src);
  let dataRequest;
  let currentPage;

  function loadNotes() {
    dataRequest ??= fetch(dataUrl, { cache: 'no-cache' }).then(response => {
      if (!response.ok) throw new Error('Knowledge notes unavailable');
      return response.json();
    }).catch(error => {
      dataRequest = undefined;
      throw error;
    });
    return dataRequest;
  }

  function findNote(notes, pageId) {
    let key = pageId;
    while (key) {
      if (Object.hasOwn(notes, key)) return notes[key];
      key = key.slice(0, Math.max(0, key.lastIndexOf('/')));
    }
  }

  function paragraph(text) {
    const element = document.createElement('p');
    text.split(/`([^`]+)`/).forEach((part, index) => {
      if (index % 2 === 0) {
        element.append(part);
      } else {
        const code = document.createElement('code');
        code.textContent = part;
        element.append(code);
      }
    });
    return element;
  }

  async function show(pageId) {
    const request = Symbol();
    currentPage = request;
    panel.hidden = true;
    panel.open = false;
    summary.textContent = '';
    body.replaceChildren();
    if (!pageId) return;

    try {
      const { notes, sources } = await loadNotes();
      if (currentPage !== request) return;
      const note = findNote(notes, pageId);
      if (!note) return;

      summary.textContent = `知识补充 · ${note.title}`;
      body.append(...note.paragraphs.map(paragraph));
      const reference = sources[note.source];
      const link = document.createElement('a');
      link.href = reference.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = reference.title;
      const furtherReading = document.createElement('p');
      furtherReading.append('延伸阅读 · ', link);
      body.append(furtherReading);
      panel.hidden = false;
    } catch {
      // The chapter remains readable if its optional supplement is unavailable.
    }
  }

  window.VulkanKnowledgeNotes = { show };
})();
