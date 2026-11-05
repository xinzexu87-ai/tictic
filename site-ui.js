// Shared navigation and availability dialog for both pages.
const dialog = document.querySelector('#detail-dialog');
const title = document.querySelector('#dialog-title');
const content = document.querySelector('#dialog-content');
const menu = document.querySelector('.menu-button');
const navigation = document.querySelector('#navigation');

// Purchase/rental model: supplied Conrad Challenge brief, sections 8 and 12.
// Pro / Pro Max prices were supplied by the team. Checkout and availability are not live.
const purchase = {
  title: 'Bring a better flow home.',
  html: '<p>Choose the Tic Tic that fits your home.</p><div class="purchase-options"><section><h3>Tic Tic Pro — $49.90</h3><p>Two switches, a connected iPhone app, free AI, water-ready reminders, a two-week battery and a 4-liter container.</p></section><section><h3>Tic Tic Pro Max — $69.99</h3><p>All Pro functions, with a screen, a personalized iPhone app, a 31-day battery and a 6-liter container.</p></section></div><p class="dialog-small">Tic Tic is in development. Orders are not open yet. Monthly rental pricing and availability will be announced separately.</p><a class="primary-button" href="pricing/">Compare the plans</a>'
};
const panels = {
  pricing: purchase,
  install: purchase,
  purchase
};
function closeMenu() {
  if (!navigation || !menu) return;
  navigation.classList.remove('is-open');
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-label', 'Open navigation');
}
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-panel]');
  if (trigger && panels[trigger.dataset.panel]) {
    const panel = panels[trigger.dataset.panel];
    title.textContent = panel.title;
    content.innerHTML = panel.html;
    closeMenu();
    if (!dialog.open) dialog.showModal();
  }
  if (event.target.closest('[data-close], .close-button')) dialog.close();
  if (event.target.closest('a[href^="#"]') || !event.target.closest('.glass-nav')) closeMenu();
});
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
menu?.addEventListener('click', () => {
  const open = navigation.classList.toggle('is-open');
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });

