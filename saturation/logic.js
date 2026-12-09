// Saturation by Grieves: the unpack flow, with no DOM, so tests can drive it with fakes.
//
// The session package ships inside this Add On (session/). Unpacking asks LUNA to add it to
// the workspace, then copies it into the user's own sessions and opens the copy, so the
// session stays after this Add On is removed.
//
// UNVERIFIED: add_session_to_ws, open_session_from_disk and duplicate_session are in LUNA's
// engine tree but not in the SDK, and their payloads are not documented. Each step tries the
// likely payloads and checks the result itself, because LUNA can answer null either way
// (fact 71). Confirm against a running LUNA before release (README, "Live check").

const SESSION = {
  packageUid: 'df3f583e97f1494dab2c5b4387f19dcd',
  folder: 'session/Grieves - Saturation - FULL Version.luna',
  copyName: 'Saturation by Grieves',
};

const AddOnLogic = {
  SESSION,

  /** Absolute path of the bundled session package, from this page's file:// URL. */
  packagePath(href) {
    return decodeURIComponent(new URL(SESSION.folder, href).pathname);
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

  /** Try each command and payload in turn until check() sees the result. */
  async attempt(luna, tries, check) {
    for (const [node, name, payload] of tries) {
      try {
        await node.command(name, payload);
      } catch {
        continue;
      }
      const hit = await AddOnLogic.waitFor(check, 4000);
      if (hit) return hit;
    }
    return undefined;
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
    const keys = ['path', 'session_path', 'file_path'];
    let original = await AddOnLogic.rowByUid(luna, uid);
    if (!original) {
      original = await AddOnLogic.attempt(
        luna,
        keys.map((k) => [luna.sessions, 'add_session_to_ws', { [k]: path }]),
        () => AddOnLogic.rowByUid(luna, uid),
      );
    }
    if (!original) {
      // Some builds only open from disk; that also adds the package to the workspace.
      const opened = await AddOnLogic.attempt(
        luna,
        keys.map((k) => [luna.gui, 'open_session_from_disk', { [k]: path }]),
        async () => luna.sessions.current()?.sessionPackageUid?.value === uid || AddOnLogic.rowByUid(luna, uid),
      );
      if (!opened) return 'manual';
    }

    onStep('Copying it to your sessions');
    const made = await AddOnLogic.attempt(
      luna,
      [
        [luna.sessions, 'duplicate_session', { session_package_uid: uid, name: SESSION.copyName }],
        [luna.sessions, 'duplicate_session', { uid, name: SESSION.copyName }],
        [luna.sessions, 'duplicate_session', { session_uid: uid, name: SESSION.copyName }],
      ],
      () => AddOnLogic.copyRow(luna),
    );

    onStep('Opening. Loading every plugin can take a minute');
    if (made) {
      await AddOnLogic.openAndWait(luna, made.uid);
      return 'opened';
    }
    if (luna.sessions.current()?.sessionPackageUid?.value !== uid) await AddOnLogic.openAndWait(luna, uid);
    return 'opened-original';
  },
};

globalThis.AddOnLogic = AddOnLogic;
