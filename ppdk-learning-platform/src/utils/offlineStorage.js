// OfflineStorage (Module 4: Buffer Offline Sync)
// Keeps finished activities in the browser (IndexedDB) until the server has them.
// Every entry is tagged with its student, because children may share a tablet.

const DB_NAME = "ppdk_offline_storage";
const STORE = "activity_sessions";

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result
        .createObjectStore(STORE, { keyPath: "completionId" })
        .createIndex("studentId", "studentId");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Runs one action on the store and resolves once it is safely saved.
async function runOnStore(mode, action) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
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
