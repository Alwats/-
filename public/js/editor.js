(function () {
  const textarea = document.querySelector('#contentEditor');
  const toolbar = document.querySelector('.editor-toolbar');
  if (!textarea || !toolbar) return;

  toolbar.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    const before = button.dataset.before || '';
    const after = button.dataset.after || '';
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.slice(start, end) || '请输入内容';

    textarea.value = `${textarea.value.slice(0, start)}${before}${selected}${after}${textarea.value.slice(end)}`;
    textarea.focus();
    textarea.selectionStart = start + before.length;
    textarea.selectionEnd = start + before.length + selected.length;
  });
})();
