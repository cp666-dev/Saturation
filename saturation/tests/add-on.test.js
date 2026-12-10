// The unpack flow against fakes: the commands it relies on are not in Luna.MockEngine. `npm test`.
import { describe, expect, it } from 'vitest';
import { Luna } from '@uaudio/luna-builder-sdk';

globalThis.Luna = Luna;
await import('../logic.js');
const logic = globalThis.AddOnLogic;
const UID = logic.SESSION.packageUid;

// A fake LUNA whose workspace is a list of rows; `accepts` decides which commands work.
function fakeLuna({ accepts = () => true, rows = [], current } = {}) {
  const calls = [];
  const opened = [];
  const node = {
    async command(name, payload) {
      calls.push([name, payload]);
      if (!accepts(name, payload)) throw new Error('bad request');
      if (name === 'add_session_to_ws') rows.push({ uid: UID, name: 'Grieves - Saturation - FULL Version' });
      if (name === 'duplicate_session') {
        rows.push({ uid: 'copy1', name: payload.name });
        return { session_package_uid: 'copy1', path: '/Music/x.luna' };
      }
      return { uid: UID };
    },
  };
  const luna = {
    workspace: { query: async () => rows },
    sessions: { ...node, current: () => current, open: async (uid) => opened.push(uid) },
    gui: { ...node, addOns: { items: [{ id: 'com.cp.saturation-grieves', icon: { value: '/AO/Sat/icon.png' } }] } },
  };
  return { luna, calls, opened, rows };
}

describe('Saturation by Grieves', () => {
  it('finds the bundled package in the install folder LUNA reports', async () => {
    expect(await logic.packagePath(fakeLuna().luna)).toBe('/AO/Sat/session/Grieves - Saturation - FULL Version.luna');
  });

  it('builds a Windows path from a Windows icon path', async () => {
    const f = fakeLuna();
    f.luna.gui.addOns.items[0].icon.value = 'C:\\ProgramData\\Add Ons\\Sat\\icon.png';
    expect(await logic.packagePath(f.luna)).toBe('C:\\ProgramData\\Add Ons\\Sat\\session\\Grieves - Saturation - FULL Version.luna');
  });

  it('adds, copies and opens the copy', async () => {
    const f = fakeLuna();
    expect(await logic.unpack(f.luna, '/x.luna')).toBe('opened');
    expect(f.opened).toEqual(['copy1']);
    expect(f.calls).toEqual([
      ['add_session_to_ws', { path: '/x.luna' }],
      ['duplicate_session', { session_package_uid: UID, name: 'Saturation by Grieves' }],
    ]);
  });

  it('reopens an earlier copy without adding it again', async () => {
    const f = fakeLuna({ rows: [{ uid: 'copy0', name: 'Saturation by Grieves' }] });
    expect(await logic.unpack(f.luna, '/x.luna')).toBe('opened');
    expect(f.opened).toEqual(['copy0']);
    expect(f.calls).toEqual([]);
  });

  it('saves the open session first when asked', async () => {
    let saved = false;
    const f = fakeLuna({ current: { save: async () => { saved = true; } } });
    await logic.unpack(f.luna, '/x.luna', { saveCurrent: true });
    expect(saved).toBe(true);
  });

  it('falls back to manual steps when LUNA takes nothing', async () => {
    const f = fakeLuna({ accepts: () => false });
    expect(await logic.unpack(f.luna, '/x.luna')).toBe('manual');
  }, 10000);
});
