// The ctrlr.co demo: four simulated agent panes driven by the default bindings from
// packages/bindings/src/defaults.ts. Input comes from the on-screen buttons, the keyboard,
// or a real gamepad through the browser's Gamepad API (standard mapping). Nothing here
// talks to a network or runs an agent; every line the panes print is written below.
(() => {
  const SCRIPTS = [
    {
      name: 'Pane 1',
      task: 'api',
      steps: [
        {
          q: 'Edit src/api/users.ts to use the new repository?',
          opts: ['Yes', "Yes, and don't ask again for this file", 'No, change the approach'],
          done: [
            'Edited src/api/users.ts (+14 -9)',
            'Edits allowed for src/api/users.ts',
            'Waiting for your instructions',
          ],
        },
        {
          q: 'Run the type checker?',
          opts: ['Yes', 'No'],
          done: ['tsc --noEmit: 0 errors', 'Skipped'],
        },
      ],
    },
    {
      name: 'Pane 2',
      task: 'ui',
      steps: [
        {
          q: 'Add a dark mode toggle to the layout shell?',
          opts: ['Yes', 'No', 'Show me the diff first'],
          done: [
            'Added ThemeToggle to Layout.vue',
            'Left the layout alone',
            'Layout.vue: +22 -3 shown above',
          ],
        },
        {
          q: 'Remember the choice in local storage?',
          opts: ['Yes', 'No'],
          done: ['Saved under "theme"', 'Kept it per session'],
        },
      ],
    },
    {
      name: 'Pane 3',
      task: 'tests',
      steps: [
        {
          q: 'Run pnpm vitest run?',
          opts: ['Yes', 'Yes, always allow vitest', 'No'],
          done: ['48 passed, 0 failed', '48 passed. vitest allowed from now on', 'Not run'],
        },
        {
          q: 'Write a test for the empty state?',
          opts: ['Yes', 'No', 'Skip this file'],
          done: ['Added users.empty.test.ts', 'Skipped', 'Moved on'],
        },
      ],
    },
    {
      name: 'Pane 4',
      task: 'docs',
      steps: [
        {
          q: 'Draft the CHANGELOG entry for 0.2.0?',
          opts: ['Yes', 'No', 'Only list breaking changes'],
          done: [
            'CHANGELOG.md: 0.2.0 drafted',
            'Left CHANGELOG.md alone',
            'Listed 2 breaking changes',
          ],
        },
        {
          q: 'Update the README install section too?',
          opts: ['Yes', 'No'],
          done: ['README.md updated', 'Skipped'],
        },
      ],
    },
  ];

  const ACTIONS = {
    A: { label: 'pick 1', run: (i) => pick(i, 1) },
    B: { label: 'pick 2', run: (i) => pick(i, 2) },
    X: { label: 'pick 3', run: (i) => pick(i, 3) },
    Y: { label: 'pick 4', run: (i) => pick(i, 4) },
    LB: { label: 'prev pane', run: () => focus((focused + 3) % 4) },
    RB: { label: 'next pane', run: () => focus((focused + 1) % 4) },
    DPAD_UP: { label: 'pane 1', run: () => focus(0) },
    DPAD_RIGHT: { label: 'pane 2', run: () => focus(1) },
    DPAD_DOWN: { label: 'pane 3', run: () => focus(2) },
    DPAD_LEFT: { label: 'pane 4', run: () => focus(3) },
    BACK: { label: 'interrupt', run: (i) => interrupt(i) },
    START: { label: 'restart', run: (i) => restart(i) },
    GUIDE: { label: 'clear all', run: () => panes.forEach((_, i) => clear(i)) },
  };

  const root = document.getElementById('panes');
  const lastAction = document.getElementById('last-action');
  const padName = document.getElementById('pad-name');
  if (!root) return;

  let focused = 0;
  const panes = SCRIPTS.map((s) => ({
    ...s,
    step: 0,
    log: [],
    state: 'waiting',
    timer: 0,
    el: null,
  }));

  // ------------------------------------------------------------------ rendering

  function line(text, cls) {
    return { text, cls };
  }

  function prompt(p) {
    const step = p.steps[p.step];
    if (!step) {
      p.state = 'idle';
      return;
    }
    p.log.push(line(step.q, 'q'));
    step.opts.forEach((o, n) => p.log.push(line(`  ${n + 1}) ${o}`, 'opt')));
    p.state = 'waiting';
  }

  function render(p, i) {
    if (!p.el) {
      p.el = document.createElement('div');
      p.el.className = 'pane';
      p.el.setAttribute('role', 'group');
      const head = document.createElement('div');
      head.className = 'pane-head';
      const title = document.createElement('span');
      const state = document.createElement('span');
      head.append(title, state);
      const out = document.createElement('p');
      out.className = 'out';
      p.el.append(head, out);
      root.append(p.el);
    }
    const [head, out] = p.el.children;
    head.children[0].textContent = `${p.name}: ${p.task}`;
    const labels = {
      waiting: 'waiting for you',
      working: 'working',
      stopped: 'stopped',
      idle: 'idle',
    };
    head.children[1].textContent = labels[p.state];
    head.children[1].className = `state ${p.state}`;
    p.el.classList.toggle('focused', i === focused);
    p.el.setAttribute('aria-label', `${p.name}, ${p.task}${i === focused ? ', focused' : ''}`);
    out.replaceChildren(
      ...p.log.slice(-8).map((l) => {
        const s = document.createElement('span');
        s.className = l.cls;
        s.textContent = `${l.text}\n`;
        return s;
      }),
    );
  }

  function renderAll() {
    panes.forEach(render);
  }

  // -------------------------------------------------------------------- actions

  function pick(i, n) {
    const p = panes[i];
    p.log.push(line(`> ${n}`, 'you'));
    const step = p.steps[p.step];
    if (p.state !== 'waiting' || !step) {
      p.log.push(line('(no question waiting)', ''));
      return;
    }
    if (n > step.opts.length) {
      p.log.push(line(`There is no option ${n}.`, ''));
      return;
    }
    p.state = 'working';
    clearTimeout(p.timer);
    p.timer = setTimeout(() => {
      p.log.push(line(`✓ ${step.done[n - 1]}`, 'done'));
      p.step += 1;
      prompt(p);
      render(p, i);
    }, 650);
  }

  function focus(i) {
    focused = i;
  }

  function interrupt(i) {
    const p = panes[i];
    clearTimeout(p.timer);
    p.log.push(line('^C', 'you'));
    p.state = 'stopped';
  }

  function restart(i) {
    const p = panes[i];
    clearTimeout(p.timer);
    p.step = 0;
    p.log = [line(`$ agent --task ${p.task}`, 'you')];
    prompt(p);
  }

  function clear(i) {
    const p = panes[i];
    p.log = [];
    if (p.state === 'waiting') {
      const step = p.steps[p.step];
      if (step) {
        p.log.push(line(step.q, 'q'));
        step.opts.forEach((o, n) => p.log.push(line(`  ${n + 1}) ${o}`, 'opt')));
      }
    }
  }

  function press(button, source) {
    const a = ACTIONS[button];
    if (!a) return;
    const target = focused;
    a.run(target);
    const where = button === 'GUIDE' ? 'all panes' : panes[focused].name;
    lastAction.textContent = `${button}: ${a.label} → ${where}`;
    renderAll();
    const el = document.querySelector(`[data-button="${button}"]`);
    if (el && source !== 'click') {
      el.classList.add('pressed');
      setTimeout(() => el.classList.remove('pressed'), 160);
    }
  }

  // ---------------------------------------------------------------------- input

  document.querySelectorAll('[data-button]').forEach((el) => {
    el.addEventListener('click', () => press(el.dataset.button, 'click'));
  });

  const KEYS = {
    a: 'A',
    1: 'A',
    b: 'B',
    2: 'B',
    x: 'X',
    3: 'X',
    y: 'Y',
    4: 'Y',
    q: 'LB',
    e: 'RB',
    g: 'GUIDE',
  };
  const ARROWS = {
    ArrowUp: 'DPAD_UP',
    ArrowRight: 'DPAD_RIGHT',
    ArrowDown: 'DPAD_DOWN',
    ArrowLeft: 'DPAD_LEFT',
  };
  const demo = document.getElementById('demo');

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const active = document.activeElement;
    const inDemo = demo.contains(active);
    if (!inDemo && active && active !== document.body) return;
    // Arrow keys scroll the page everywhere else, so they only drive the d-pad from inside the demo.
    const button = KEYS[e.key.toLowerCase()] || (inDemo ? ARROWS[e.key] : undefined);
    if (!button) return;
    e.preventDefault();
    press(button, 'key');
  });

  // Standard Gamepad mapping: https://w3c.github.io/gamepad/#remapping
  const PAD = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    8: 'BACK',
    9: 'START',
    12: 'DPAD_UP',
    13: 'DPAD_DOWN',
    14: 'DPAD_LEFT',
    15: 'DPAD_RIGHT',
    16: 'GUIDE',
  };
  const held = new Set();
  let stick = 0;
  let polling = false;

  function poll() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    if (pads.length === 0) {
      polling = false;
      padName.textContent = 'No controller. Using the buttons below.';
      return;
    }
    const gp = pads[0];
    gp.buttons.forEach((b, n) => {
      const key = `${gp.index}:${n}`;
      if (b.pressed && !held.has(key)) {
        held.add(key);
        if (PAD[n]) press(PAD[n], 'pad');
      }
      if (!b.pressed) held.delete(key);
    });
    const x = gp.axes[0] || 0;
    const dir = x > 0.6 ? 1 : x < -0.6 ? -1 : 0;
    if (dir !== stick) {
      stick = dir;
      if (dir === 1) press('RB', 'pad');
      if (dir === -1) press('LB', 'pad');
    }
    requestAnimationFrame(poll);
  }

  window.addEventListener('gamepadconnected', (e) => {
    padName.textContent = `🎮 ${e.gamepad.id.replace(/\s*\(.*$/, '') || 'Controller'} connected`;
    if (!polling) {
      polling = true;
      requestAnimationFrame(poll);
    }
  });

  // ---------------------------------------------------------------------- start

  panes.forEach((p) => {
    p.log.push(line(`$ agent --task ${p.task}`, 'you'));
    prompt(p);
  });
  renderAll();
})();
