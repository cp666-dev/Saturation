// Saturation by Grieves: DOM wiring for the one-button unpack flow in logic.js.

const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);
const status = (text, ok = false) => {
  $('status').textContent = text;
  $('status').classList.toggle('ok', ok);
};
let luna;
let path;

const DONE = {
  opened: 'Opened. Find it any time in your Sessions as Saturation by Grieves.',
};

async function run(saveCurrent) {
  show('confirm', false);
  show('manual', false);
  show('idle', true);
  $('open').disabled = true;
  try {
    const result = await AddOnLogic.unpack(luna, path, { saveCurrent, onStep: (s) => status(`${s}…`) });
    if (result === 'manual') {
      status('');
      show('manual', true);
    } else {
      status(DONE[result], true);
    }
  } catch (e) {
    status(`Something went wrong: ${e.message}`);
    show('manual', true);
  } finally {
    $('open').disabled = !$('agree').checked;
  }
}

$('agree').onchange = () => {
  $('open').disabled = !luna || !$('agree').checked;
};
$('open').onclick = () => {
  if (!$('agree').checked) return;
  const current = luna?.sessions.current();
  if (!current || current.name?.value === AddOnLogic.SESSION.copyName) return run(false);
  $('current-name').textContent = current.name.value ?? 'your session';
  show('idle', false);
  show('confirm', true);
};
$('save-open').onclick = () => run(true);
$('just-open').onclick = () => run(false);
$('cancel').onclick = () => {
  show('confirm', false);
  show('idle', true);
};
$('reveal').onclick = () => luna.gui.revealPath(path);

async function connect() {
  $('open').disabled = true;
  for (;;) {
    try {
      luna = await Luna.connect();
      break;
    } catch (e) {
      status(e instanceof Luna.NotRunning ? 'Waiting for LUNA…' : e.message);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  await luna.sessions.ready();
  path = await AddOnLogic.packagePath(luna);
  status('');
  $('open').disabled = !$('agree').checked;
}

connect();
