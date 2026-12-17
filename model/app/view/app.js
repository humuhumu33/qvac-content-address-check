// Asks the model and shows its answer. No rule is decided here.
const { invoke } = globalThis.prism;
const { h } = globalThis.ui;

const cases = [
  ['Path only, one bit flipped, the record has the right hash', '000001000'],
  ['Path only, right file', '000001100'],
  ['Path only, the record has no hash', '000000000'],
  ['By hash address, right file', '010011100'],
  ['By hash address, other bytes', '010001100'],
  ['The app names two different hashes', '011011100'],
  ['Right hash, shared download, wrong record', '101011000'],
  ['By hash address, changed file in the cache', '210000000'],
];
const body = document.getElementById('cases');
for (const [situation, request] of cases) {
  const answer = h('td', {}, '…');
  body.append(h('tr', {}, h('td', {}, situation), h('td', {}, request), answer));
  invoke(request).then((text) => { answer.textContent = text; }, (error) => { answer.textContent = error.message; });
}

const form = document.getElementById('own');
const ask = async () => {
  const request = form.querySelector('select').value + [...form.querySelectorAll('input')].map((box) => (box.checked ? '1' : '0')).join('');
  document.getElementById('request').textContent = 'Request ' + request;
  document.getElementById('answer').textContent = await invoke(request).catch((error) => error.message);
};
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', ask);
ask();
