// Save text (CSV) as a file from the browser, no server needed.
export function downloadText(filename, text, type = 'text/csv') {
  // BOM so Excel opens UTF-8 names correctly
  const blob = new Blob(['\ufeff', text], { type: `${type};charset=utf-8` });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
