// The ordinary download link stays available without JavaScript or clipboard access.
const status = document.getElementById('bib-status');
if (navigator.clipboard?.writeText && status) {
  document.querySelectorAll('button[data-bib]').forEach(button => {
    button.hidden = false;
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      status.textContent = '';
      try {
        await navigator.clipboard.writeText(button.dataset.bib);
        button.textContent = 'Copied';
        status.textContent = 'BibTeX copied to clipboard.';
      } catch {
        button.textContent = 'Copy failed';
        status.textContent = 'Copy failed. Use the Download .bib link instead.';
      }
      timer = setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2500);
    });
  });
}
