// OfflineStorage (Module 4: Buffer Offline Sync)
// Keeps finished activities in the browser (IndexedDB) until the server has them.
// Every entry is tagged with its student, because children may share a tablet.

const DB_NAME = "ppdk_offline_storage";
const STORE = "activity_sessions";

// START - PART ZULAIKHA (MODULE 3: OFFLINE REWARD STORAGE)
const REWARD_STORE = "pending_rewards";
const DB_VERSION = 2;
// END - PART ZULAIKHA (MODULE 3: OFFLINE REWARD STORAGE)

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        const progressStore = db.createObjectStore(STORE, {
          keyPath: "completionId",
        });
        progressStore.createIndex("studentId", "studentId");
      }

      // START - PART ZULAIKHA (MODULE 3: OFFLINE REWARD STORAGE)
      if (!db.objectStoreNames.contains(REWARD_STORE)) {
        const rewardStore = db.createObjectStore(REWARD_STORE, {
          keyPath: "completionId",
        });
        rewardStore.createIndex("studentId", "studentId");
      }
      // END - PART ZULAIKHA (MODULE 3: OFFLINE REWARD STORAGE)
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Runs one action on the store and resolves once it is safely saved.
async function runOnStore(mode, action, storeName = STORE) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function savePendingSession(studentId, session) {
  return runOnStore("readwrite", (store) =>
    store.put({ ...session, studentId, isSynced: false })
  );
}

export function getPendingSessions(studentId) {
  return runOnStore("readonly", (store) => store.index("studentId").getAll(studentId));
}

export function removePendingSessions(completionIds) {
  return runOnStore("readwrite", (store) => {
    completionIds.forEach((id) => store.delete(id));
  });
}

// Run the flush now (app load) and whenever the connection returns.
export function startOfflineSync(flush) {
  window.addEventListener("online", flush);
  flush();
}

// START - PART ZULAIKHA (MODULE 3: OFFLINE REWARD STORAGE)

// Save a reward locally until the backend confirms it.
export function savePendingReward(studentId, reward) {
  return runOnStore(
    "readwrite",
    (store) =>
      store.put({
        ...reward,
        studentId,
        isSynced: false,
      }),
    REWARD_STORE
  );
}

// Retrieve pending rewards belonging to the logged-in student.
export function getPendingRewards(studentId) {
  return runOnStore(
    "readonly",
    (store) => store.index("studentId").getAll(studentId),
    REWARD_STORE
  );
}

// Remove rewards after successful synchronization.
export function removePendingRewards(completionIds) {
  return runOnStore(
    "readwrite",
    (store) => {
      completionIds.forEach((id) => store.delete(id));
    },
    REWARD_STORE
  );
}

// END - PART ZULAIKHA (MODULE 3: OFFLINE REWARD STORAGE)
