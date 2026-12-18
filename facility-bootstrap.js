import { firebaseConfig, loginDomain } from './firebase-config.js';
import { CareSync, CARE_KEYS, firestoreCareTransport } from './care-sync.js';

const panel = document.querySelector('#facilitySignIn');
const form = document.querySelector('#facilityLoginForm');
const status = document.querySelector('#facilityLoginStatus');
const formStatus = document.querySelector('#facilityFormStatus');
const signOutButton = document.querySelector('#facilitySignOut');
const retryButton = document.querySelector('#facilityRetry');
const syncStatus = document.querySelector('#facilitySyncStatus');

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error('App files could not be loaded.'));
    document.head.append(script);
  });
}

function facilitySetup(raw) {
  const setup = JSON.parse(raw);
  if (typeof setup.name !== 'string' || !setup.name.trim() || setup.name.length > 120 ||
      !Array.isArray(setup.pools) || setup.pools.length < 1 || setup.pools.length > 30) {
    throw new Error('Invalid facility setup.');
  }
  const ids = new Set();
  const name = setup.name.trim();
  const pools = setup.pools.map(pool => {
    if (!/^[a-z0-9-]{1,60}$/.test(pool.id) || ids.has(pool.id) ||
        typeof pool.n !== 'string' || !pool.n.trim() || pool.n.length > 120 ||
        !Number.isFinite(pool.g) || pool.g <= 0 || pool.g > 10000000) {
      throw new Error('Invalid facility pool.');
    }
    ids.add(pool.id);
    return { id: pool.id, n: pool.n.trim().toUpperCase(), g: pool.g, p: 1, facility: name };
  });
  return { name, pools };
}

// Keep the existing short facility usernames, but also accept the exact
// email registered in Firebase Authentication. Access remains scoped by UID.
function facilityLoginEmail(value) {
  const input = value.trim().replaceAll('’', "'");
  if (/^[a-z0-9][a-z0-9+'-]{0,59}$/i.test(input)) return input.toLowerCase() + '@' + loginDomain;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input) && input.length <= 254) return input;
  return null;
}

async function start() {
  if (!firebaseConfig?.apiKey || !firebaseConfig?.projectId ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(loginDomain)) {
    status.textContent = 'Facility sign-in has not been configured yet.';
    return;
  }

  const sdk = 'https://www.gstatic.com/firebasejs/13.2.0/';
  const [{ initializeApp }, authSdk, dbSdk] = await Promise.all([
    import(sdk + 'firebase-app.js'),
    import(sdk + 'firebase-auth.js'),
    import(sdk + 'firebase-firestore.js')
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = authSdk.getAuth(app);
  const db = dbSdk.getFirestore(app);
  let openingUid = null;
  let unsubscribe;
  let lastStatus = '';

  const updateSyncStatus = text => {
    lastStatus = text;
    syncStatus.textContent = text;
  };

  async function leaveFacility() {
    try {
      await authSdk.signOut(auth);
    } catch {
      status.textContent = 'Sign-out failed. Try again.';
      syncStatus.textContent = 'Sign-out failed. Try again.';
    }
  }

  signOutButton.onclick = leaveFacility;
  document.querySelector('#facilityCancelSession').onclick = leaveFacility;
  retryButton.onclick = () => location.reload();
  form.onsubmit = async event => {
    event.preventDefault();
    const email = facilityLoginEmail(form.elements.username.value);
    if (!email) {
      formStatus.textContent = 'Enter the facility username or full email address from your setup.';
      return;
    }
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    formStatus.textContent = 'Signing in…';
    try {
      await authSdk.setPersistence(auth, form.elements.remember.checked ?
        authSdk.browserLocalPersistence : authSdk.browserSessionPersistence);
      await authSdk.signInWithEmailAndPassword(auth, email, form.elements.password.value);
      form.reset();
    } catch (error) {
      formStatus.textContent = error.code === 'auth/network-request-failed' ?
        'Could not connect. Check your connection and try again.' :
        error.code === 'auth/too-many-requests' ?
        'Too many sign-in attempts. Wait a while before trying again.' :
        'Sign-in failed. Check the email or username and password provided for your facility.';
    } finally {
      button.disabled = false;
    }
  };

  authSdk.onAuthStateChanged(auth, async user => {
    if (openingUid && user?.uid !== openingUid) {
      unsubscribe?.();
      window.facilityCare?.stop();
      document.body.classList.remove('facility-open');
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
      location.reload();
      return;
    }
    if (!user) {
      status.textContent = 'Use the username or email and password provided for your facility.';
      form.hidden = false;
      return;
    }
    if (openingUid) return;
    openingUid = user.uid;
    form.hidden = true;
    document.querySelector('#facilityCancelSession').hidden = false;
    status.textContent = 'Loading your facility…';
    try {
      const facility = dbSdk.doc(db, 'facilities', user.uid);
      const profile = await dbSdk.getDocFromServer(facility);
      if (!profile.exists()) {
        status.textContent = 'Signed in, but no facility profile was found. Ask Mark to check the Firestore facility document ID.';
        retryButton.hidden = false;
        return;
      }
      let setup;
      try {
        if (typeof profile.data().setup !== 'string') throw new Error('Setup must be a string.');
        setup = facilitySetup(profile.data().setup);
      } catch {
        status.textContent = 'Signed in, but the facility setup is incomplete or invalid. Ask Mark to check the setup field.';
        retryButton.hidden = false;
        return;
      }
      if (auth.currentUser?.uid !== user.uid) return;
      const prefix = 'waterChemistryFacility:' + firebaseConfig.projectId + ':' + user.uid + ':';
      const poolIds = Object.fromEntries(setup.pools.map(p => [JSON.stringify([p.n, p.g]), p.id]));
      const provisioned = new Map([
        ['standardPoolsV52', JSON.stringify(setup.pools)],
        ['customerSetupV535', JSON.stringify({ facility: setup.name, pools: setup.pools, poolIds })],
        ['pools', '[]']
      ]);
      const care = new CareSync({storage:localStorage,prefix,
        transport:firestoreCareTransport({db,sdk:dbSdk,facility,sessionValid:()=>auth.currentUser?.uid===user.uid}),
        online:()=>navigator.onLine&&auth.currentUser?.uid===user.uid,
        onChange:()=>window.dispatchEvent(new Event('care-sync-change'))});
      window.facilityCare=care;
      window.facilityStorage = {
        getItem: key => Object.hasOwn(CARE_KEYS,key) ? care.getItem(key) : provisioned.has(key) ? provisioned.get(key) : localStorage.getItem(prefix + key),
        setItem: (key, value) => {
          if (Object.hasOwn(CARE_KEYS,key)) throw new Error('Use the confirmed shared-care save path.');
          if (!provisioned.has(key)) localStorage.setItem(prefix + key, value);
        },
        removeItem: key => {
          if (Object.hasOwn(CARE_KEYS,key)) throw new Error('Shared care records cannot be removed through browser storage.');
          if (!provisioned.has(key)) localStorage.removeItem(prefix + key);
        }
      };
      const logs = dbSdk.collection(facility, 'logs');
      let saveInProgress = false;
      let confirmed = false;
      let pending;
      window.facilityLogs = {
        async append(kind, record) {
          if (saveInProgress) return false;
          if (!confirmed || auth.currentUser?.uid !== user.uid || !navigator.onLine) {
            notify('Shared history is offline. Keep this form open and try again when connected.');
            return false;
          }
          const { id, date, ...contents } = record;
          const payload = JSON.stringify(contents);
          if (payload.length > 16000) {
            notify('This entry is too long. Shorten the notes and try again.');
            return false;
          }
          const fingerprint = JSON.stringify([kind, kind === 'history' ? '' : date, payload]);
          const draft = pending?.fingerprint === fingerprint ?
            pending : { id, date, fingerprint };
          pending = draft;
          const ref = dbSdk.doc(logs, draft.id);
          saveInProgress = true;
          signOutButton.disabled = true;
          updateSyncStatus('Saving to shared history…');
          try {
            await dbSdk.runTransaction(db, async tx => {
              const existing = await tx.get(ref);
              if (!existing.exists()) tx.set(ref, {
                kind, date: draft.date, payload, savedAt: dbSdk.serverTimestamp()
              });
            });
            pending = undefined;
            updateSyncStatus('Connected to shared history');
            return auth.currentUser?.uid === user.uid;
          } catch {
            updateSyncStatus('Save could not be confirmed');
            notify('The save could not be confirmed. Retry with the same details to avoid a duplicate.');
            return false;
          } finally {
            saveInProgress = false;
            signOutButton.disabled = false;
          }
        }
      };

      window.waterAppUpdates?.trackLogSaves(window.facilityLogs);
      const scripts = document.querySelector('#facilityAppScripts').textContent.trim().split(/\s+/);
      for (const script of scripts) await loadScript(script);
      if (auth.currentUser?.uid !== user.uid) return;
      care.start();
      window.addEventListener('online',()=>care.start());
      const refreshStatus = () => {
        syncStatus.textContent = navigator.onLine ? lastStatus : 'Offline · new entries cannot be saved';
      };
      window.addEventListener('offline', refreshStatus);
      window.addEventListener('online', refreshStatus);
      unsubscribe = dbSdk.onSnapshot(dbSdk.query(logs, dbSdk.orderBy('savedAt', 'desc')),
        { includeMetadataChanges: true }, snapshot => {
          if (auth.currentUser?.uid !== user.uid) return;
          if (snapshot.metadata.fromCache) {
            confirmed = false;
            updateSyncStatus('Reconnecting · showing last synced history');
            return;
          }
          confirmed = true;
          const records = { history: [], daily: [], weekly: [] };
          for (const entry of snapshot.docs) {
            const { kind, date, payload } = entry.data();
            if (!Object.hasOwn(records, kind) || entry.metadata.hasPendingWrites) continue;
            try {
              const data = JSON.parse(payload);
              if (!data || typeof data.poolId !== 'string' || typeof data.pool !== 'string' ||
                  !Number.isFinite(data.gallons)) continue;
              records[kind].push({ ...data, id: entry.id, date });
            } catch {
              // Ignore malformed records from manual database edits.
            }
          }
          replaceFacilityHistory(records);
          if (!saveInProgress) updateSyncStatus('Connected to shared history');
          document.querySelector('#facilityBannerName').textContent = setup.name;
          panel.hidden = true;
          document.body.classList.add('facility-open');
        }, () => {
          confirmed = false;
          document.body.classList.remove('facility-open');
          document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
          panel.hidden = false;
          status.textContent = 'Could not open shared history. Contact the app administrator or try again.';
          retryButton.hidden = false;
        });
    } catch (error) {
      status.textContent = error?.code === 'permission-denied' ?
        'Signed in, but access to your facility was denied. Ask Mark to check the facility document and permissions.' :
        'Signed in, but could not load your facility. Check your connection and try again, or contact Mark.';
      retryButton.hidden = false;
    }
  });
}

const params = new URLSearchParams(location.search);
const choices = document.querySelector('#modeChoices');
function modeURL(mode) {
  const url = new URL(location.href);
  url.searchParams.delete('local'); url.searchParams.delete('facility');
  if (mode) url.searchParams.set(mode, '1');
  // An explicit exit from standalone must not retain the customer setup
  // fragment: the startup router treats that fragment as a standalone link.
  // This changes navigation only, not any stored customer data or logs.
  if (mode !== 'local') {
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (fragment.has('setup')) {
      fragment.delete('setup');
      url.hash = fragment.toString();
    }
  }
  return url;
}
async function startLocal() {
  window.localMode = true;
  window.facilityStorage = localStorage;
  const keys = {history:'history', daily:'dailyLogs', weekly:'weeklyLogs'};
  const read = () => Object.fromEntries(Object.entries(keys).map(([kind,key]) => [kind,readStore(key)]));
  window.facilityLogs = {async append(kind, record) {
    try {
      if (!Object.hasOwn(keys,kind)) return false;
      const rows = readStore(keys[kind]);
      persist(keys[kind], [record,...rows]);
      replaceFacilityHistory(read());
      return true;
    } catch { return false; }
  }};
  window.waterAppUpdates?.trackLogSaves(window.facilityLogs);
  for (const script of document.querySelector('#facilityAppScripts').textContent.trim().split(/\s+/)) await loadScript(script);
  if (new URLSearchParams(location.hash.slice(1)).has('setup')) applyCustomerSetup();
  replaceFacilityHistory(read());
  document.querySelector('#facilityBannerName').textContent = 'Standalone mode';
  syncStatus.textContent = 'Saved on this browser only';
  signOutButton.textContent = 'Switch mode';
  signOutButton.onclick = () => location.assign(modeURL(''));
  panel.hidden = true;
  document.body.classList.add('facility-open');
}
function launch(fn) {
  choices.hidden = true;
  status.textContent = 'Loading…';
  fn().catch(() => { status.textContent = 'Could not open the app. Check your connection or browser storage and reload.'; retryButton.hidden = false; retryButton.onclick = () => location.reload(); });
}
document.querySelector('#chooseLocal').onclick = () => location.assign(modeURL('local'));
document.querySelector('#chooseFacility').onclick = () => location.assign(modeURL('facility'));
if (params.get('local') === '1' || (!params.has('facility') && new URLSearchParams(location.hash.slice(1)).has('setup'))) launch(startLocal);
else if (params.get('facility') === '1') {
  const back = document.createElement('button'); back.textContent = 'Back to access options'; back.className = 'secondary'; back.onclick = () => location.assign(modeURL('')); panel.querySelector('.card').append(back);
  launch(start);
}
