// The ordinary download link stays available without JavaScript or clipboard access.
const status = document.getElementById('bib-status');
if (navigator.clipboard?.writeText && status) {
  document.querySelectorAll('button[data-bib]').forEach(button => {
    const label = button.querySelector('span');
    if (!label) return;
    button.hidden = false;
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      status.textContent = '';
      try {
        await navigator.clipboard.writeText(button.dataset.bib);
        label.textContent = 'Copied';
        status.textContent = 'BibTeX copied to clipboard.';
      } catch {
        label.textContent = 'Copy failed';
        status.textContent = 'Copy failed. Use the Download .bib link instead.';
      }
      timer = setTimeout(() => { label.textContent = 'Copy BibTeX'; }, 2500);
    });
  });
}
