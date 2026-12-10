// Saturation by Grieves: the unpack flow, with no DOM, so tests can drive it with fakes.
//
// The session package ships inside this Add On (session/). Unpacking asks LUNA to add it to
// the workspace, then copies it into the user's own sessions and opens the copy, so the
// session stays after this Add On is removed.
//
// add_session_to_ws ({ path } -> { uid }) and duplicate_session ({ session_package_uid, name }
// -> { session_package_uid, path }) are in LUNA's engine but not the SDK; both checked live
// against LUNA 3.1 on 2026-12-10. open_session_from_disk takes no path: it only shows LUNA's
// open dialog, so it is not used.

const SESSION = {
  packageUid: 'df3f583e97f1494dab2c5b4387f19dcd',
  folder: 'session/Grieves - Saturation - FULL Version.luna',
  copyName: 'Saturation by Grieves',
  addOnId: 'com.cp.saturation-grieves',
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

  async rowByUid(luna, uid) {
    return (await luna.workspace.query()).find((r) => r.uid === uid && r.online !== false);
  },

  async rowByName(luna, name, notUid) {
    return (await luna.workspace.query()).find((r) => r.name === name && r.uid !== notUid && r.online !== false);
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

  /** The user's copy, if an earlier unpack made one. */
  copyRow(luna) {
    return AddOnLogic.rowByName(luna, SESSION.copyName, SESSION.packageUid);
  },

  /**
   * Open the session. Resolves to 'opened' (the user's own copy is open), 'opened-original'
   * (open, but it could not be copied, so the user must Save As), or 'manual' (LUNA did not
   * take it: show the folder and the manual steps).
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
    const uid = SESSION.packageUid;
    if (!(await AddOnLogic.rowByUid(luna, uid))) {
      await luna.sessions.command('add_session_to_ws', { path }).catch(() => {});
      if (!(await AddOnLogic.waitFor(() => AddOnLogic.rowByUid(luna, uid), 5000))) return 'manual';
    }

    onStep('Copying it to your sessions');
    const made = await luna.sessions
      .command('duplicate_session', { session_package_uid: uid, name: SESSION.copyName })
      .catch(() => undefined);

    onStep('Opening. Loading every plugin can take a minute');
    if (made?.session_package_uid) {
      await AddOnLogic.openAndWait(luna, made.session_package_uid);
      return 'opened';
    }
    await AddOnLogic.openAndWait(luna, uid);
    return 'opened-original';
  },
};

globalThis.AddOnLogic = AddOnLogic;
