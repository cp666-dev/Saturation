// The unpack flow against fakes: the commands it relies on are not in Luna.MockEngine. `npm test`.
import { describe, expect, it } from 'vitest';
import { Luna } from '@uaudio/luna-builder-sdk';

globalThis.Luna = Luna;
await import('../logic.js');
const logic = globalThis.AddOnLogic;
const TPL = logic.SESSION.templateUid;

// A fake LUNA: `rows` are sessions, `templates` templates; `accepts` decides whether adding works.
function fakeLuna({ accepts = true, rows = [], templates = [], current } = {}) {
  const calls = [];
  const opened = [];
  const luna = {
    workspace: { query: async () => [...rows, ...templates], templates: async () => templates },
    sessions: {
      current: () => current,
      open: async (uid) => opened.push(uid),
      async command(name, payload) {
        calls.push([name, payload]);
        if (!accepts) throw new Error('bad request');
        templates.push({ uid: TPL, name: 'Grieves', path: payload.path });
        return { uid: 'x' };
      },
      async createFromTemplate(opts) {
        calls.push(['createFromTemplate', opts]);
        rows.push({ uid: 'new1', name: opts.name, path: '/Music/new.luna' });
      },
    },
    gui: { addOns: { items: [{ id: 'com.uaudio.saturation-grieves', icon: { value: '/AO/Sat/icon.png' } }] } },
  };
  return { luna, calls, opened };
}

describe('Saturation by Grieves', () => {
  it('finds the bundled template in the install folder LUNA reports', async () => {
    expect(await logic.packagePath(fakeLuna().luna)).toBe('/AO/Sat/session/Grieves - Saturation - FULL Version.lunatemplate');
  });

  it('builds a Windows path from a Windows icon path', async () => {
    const f = fakeLuna();
    f.luna.gui.addOns.items[0].icon.value = 'C:\\ProgramData\\Add Ons\\Sat\\icon.png';
    expect(await logic.packagePath(f.luna)).toBe('C:\\ProgramData\\Add Ons\\Sat\\session\\Grieves - Saturation - FULL Version.lunatemplate');
  });

  it('adds the template, then makes and opens a session from it', async () => {
    const f = fakeLuna();
    expect(await logic.unpack(f.luna, '/t.lunatemplate')).toBe('opened');
    expect(f.calls).toEqual([
      ['add_session_to_ws', { path: '/t.lunatemplate' }],
      ['createFromTemplate', { templatePackageUid: TPL, name: 'Saturation by Grieves' }],
    ]);
  });

  it('skips adding a template LUNA already has', async () => {
    const f = fakeLuna({ templates: [{ uid: TPL, name: 'Saturation by Grieves', path: '/t.lunatemplate' }] });
    await logic.unpack(f.luna, '/t.lunatemplate');
    expect(f.calls.map((c) => c[0])).toEqual(['createFromTemplate']);
  });

  it('reopens an earlier session instead of making another', async () => {
    const f = fakeLuna({ rows: [{ uid: 'old', name: 'Saturation by Grieves', path: '/Music/s.luna' }] });
    expect(await logic.unpack(f.luna, '/t.lunatemplate')).toBe('opened');
    expect(f.opened).toEqual(['old']);
    expect(f.calls).toEqual([]);
  });

  it('saves the open session first when asked', async () => {
    let saved = false;
    const f = fakeLuna({ current: { save: async () => { saved = true; } } });
    await logic.unpack(f.luna, '/t.lunatemplate', { saveCurrent: true });
    expect(saved).toBe(true);
  });

  it('falls back to manual steps when LUNA takes nothing', async () => {
    const f = fakeLuna({ accepts: false });
    expect(await logic.unpack(f.luna, '/t.lunatemplate')).toBe('manual');
  }, 10000);
});
