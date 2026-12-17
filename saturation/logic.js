// Saturation by Grieves: the unpack flow, with no DOM, so tests can drive it with fakes.
//
// A session template (.lunatemplate, smaller than a whole session) ships inside this Add On
// (session/). Unpacking adds it to LUNA's templates (add_session_to_ws { path }, not in the SDK,
// checked live on 2026-12-10), then makes a session from it in the user's own sessions folder
// and opens it, so the session stays after this Add On is removed.

const SESSION = {
  templateUid: '46c9e73df4df4c6e983d7163d9d60e16',
  folder: 'session/Grieves - Saturation - FULL Version.lunatemplate',
  copyName: 'Saturation by Grieves',
  addOnId: 'com.uaudio.saturation-grieves',
};

const AddOnLogic = {
  SESSION,

  /**
   * Absolute path of the bundled session package. Pages are served from ua-content://, so the
   * page URL says nothing about the disk: LUNA's record of this Add On gives its icon's path,
   * which sits in the install folder.
   */
  async packagePath(luna) {
    let dir = '/Library/Application Support/Universal Audio/LUNA/Add Ons/Saturation by Grieves';
    let sep = '/';
    try {
      await luna.gui.addOns.load?.();
      const icon = luna.gui.addOns.items.find((a) => a.id === SESSION.addOnId)?.icon?.value;
      // Windows reports C:\...\icon.png: cut at either separator and keep the one it uses.
      const cut = Math.max(icon?.lastIndexOf('/') ?? -1, icon?.lastIndexOf('\\') ?? -1);
      if (cut > 0) {
        dir = icon.slice(0, cut);
        sep = icon[cut];
      }
    } catch {}
    return `${dir}${sep}${SESSION.folder.split('/').join(sep)}`;
  },

  /** Poll fn until it returns something truthy, or give up with undefined. */
  async waitFor(fn, ms = 8000, every = 250) {
    const until = Date.now() + ms;
    for (;;) {
      const v = await fn().catch(() => undefined);
      if (v || Date.now() > until) return v || undefined;
      await new Promise((r) => setTimeout(r, every));
    }
  },

  /** The user's session made by an earlier unpack (templates are left out). */
  async copyRow(luna) {
    return (await luna.workspace.query()).find(
      (r) => r.name === SESSION.copyName && r.online !== false && !/\.lunatemplate$/i.test(r.path ?? ''),
    );
  },

  async template(luna) {
    return (await luna.workspace.templates()).find((t) => t.uid === SESSION.templateUid);
  },

  /**
   * Open a package and wait for it. A session this size takes LUNA longer to load than the
   * SDK's request timeout, so a timeout is not a failure: keep watching the current session.
   */
  async openAndWait(luna, uid, ms = 300000) {
    const isOpen = async () => luna.sessions.current()?.sessionPackageUid?.value === uid;
    try {
      await luna.sessions.open(uid, ms);
    } catch (e) {
      if (!(await AddOnLogic.waitFor(isOpen, ms, 1000))) throw e;
    }
    await AddOnLogic.showTimeline(luna);
  },

  /**
   * LUNA loads the session but leaves the main window on its home page, and can return to it
   * just after a switch. Switch to the timeline until it stays there for a couple of seconds.
   */
  async showTimeline(luna, ms = 30000) {
    const main = luna.gui.main;
    if (!luna.gui.setPage || !main) return;
    await main.watch?.();
    const until = Date.now() + ms;
    let steady = 0;
    while (Date.now() < until && steady < 6) {
      if (main.page?.value === 'timeline') steady++;
      else {
        steady = 0;
        await luna.gui.setPage('timeline').catch(() => {});
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  },

  /**
   * Open the session: 'opened', or 'manual' when LUNA did not take the template (show the
   * folder and the manual steps).
   */
  async unpack(luna, path, { saveCurrent = false, onStep = () => {} } = {}) {
    const current = luna.sessions.current();
    if (current && saveCurrent) {
      onStep('Saving your session');
      await current.save();
    }

    const copy = await AddOnLogic.copyRow(luna);
    if (copy) {
      onStep('Opening. Loading every plugin can take a minute');
      await AddOnLogic.openAndWait(luna, copy.uid);
      return 'opened';
    }

    onStep('Adding the session to LUNA');
    if (!(await AddOnLogic.template(luna))) {
      await luna.sessions.command('add_session_to_ws', { path }).catch(() => {});
      if (!(await AddOnLogic.waitFor(() => AddOnLogic.template(luna), 5000))) return 'manual';
    }

    // Makes the session in the user's sessions folder and opens it. A session this size can
    // outlast the request timeout, so a timeout is not a failure: watch for it to open.
    onStep('Opening. Loading every plugin can take a minute');
    const isOpen = async () => luna.sessions.current()?.name?.value === SESSION.copyName;
    try {
      await luna.sessions.createFromTemplate({ templatePackageUid: SESSION.templateUid, name: SESSION.copyName });
    } catch (e) {
      if (!(await AddOnLogic.waitFor(isOpen, 300000, 1000))) throw e;
    }
    await AddOnLogic.showTimeline(luna);
    return 'opened';
  },
};

globalThis.AddOnLogic = AddOnLogic;
