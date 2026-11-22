const manualKey = 'object-store.manual-cases.v1';
const picker = document.querySelector('#manual-select');
const note = document.querySelector('#manual-status');
const fields = ['name', 'steps', 'expected', 'observed', 'verdict'];
const field = key => document.querySelector('#manual-' + key);
function readCases() {
  return JSON.parse(localStorage.getItem(manualKey) || '[]');
}
function loadCases(id = '') {
  const cases = readCases();
  picker.replaceChildren(new Option('New case', ''));
  for (const item of cases) picker.add(new Option(item.name + ' · ' + item.verdict, item.id));
  picker.value = id;
  const item = cases.find(item => item.id === id);
  for (const key of fields) field(key).value = item?.[key] ?? (key === 'verdict' ? 'Not run' : '');
  field('observed').required = field('verdict').value !== 'Not run';
}
picker.addEventListener('change', () => { loadCases(picker.value); note.textContent = ''; });
field('verdict').addEventListener('change', () => {
  field('observed').required = field('verdict').value !== 'Not run';
});
document.querySelector('#manual-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const cases = readCases();
    const item = { id: picker.value || crypto.randomUUID() };
    for (const key of fields) item[key] = field(key).value.trim();
    if (!item.name || !item.steps || !item.expected || (item.verdict !== 'Not run' && !item.observed)) {
      note.textContent = 'Enter a name, steps and expected output. Include an observation when recording a verdict.';
      return;
    }
    const index = cases.findIndex(entry => entry.id === item.id);
    if (index < 0) cases.push(item);
    else cases[index] = item;
    localStorage.setItem(manualKey, JSON.stringify(cases));
    loadCases(item.id);
    note.textContent = 'Saved in this browser.';
  } catch { note.textContent = 'Could not save this case in browser storage.'; }
});
try { loadCases(); } catch { note.textContent = 'Saved cases are unavailable in this browser.'; }
