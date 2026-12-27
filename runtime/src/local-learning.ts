export interface LocalExperienceRecord {
  fen: string;
  moveUci: string;
  modelVersion: string;
  thinkTimeMs: number;
  createdAt: number;
}

export class LocalExperienceStore {
  private readonly databaseName: string;
  private database: Promise<IDBDatabase> | null = null;

  constructor(databaseName = "neuralchess-local") {
    this.databaseName = databaseName;
  }

  /** Records are never written unless the user explicitly enabled local learning. */
  async record(record: LocalExperienceRecord, enabled: boolean): Promise<boolean> {
    if (!enabled) return false;
    if (!record.fen || !record.moveUci || !record.modelVersion) {
      throw new TypeError("Experience record is missing required fields.");
    }
    const db = await this.open();
    await this.transaction(db, "readwrite", (store) => store.add({
      ...record,
      createdAt: record.createdAt || Date.now()
    }));
    return true;
  }

  async list(limit = 500): Promise<LocalExperienceRecord[]> {
    const db = await this.open();
    const records = await this.transaction<LocalExperienceRecord[]>(db, "readonly", (store) =>
      store.getAll(undefined, Math.max(1, Math.min(5000, limit)))
    );
    return records.sort((a, b) => b.createdAt - a.createdAt);
  }

  async clear(): Promise<void> {
    const db = await this.open();
    await this.transaction(db, "readwrite", (store) => store.clear());
  }

  async close(): Promise<void> {
    if (!this.database) return;
    const db = await this.database;
    db.close();
    this.database = null;
  }

  private open(): Promise<IDBDatabase> {
    if (this.database) return this.database;
    this.database = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("experiences")) {
          const store = db.createObjectStore("experiences", { keyPath: "id", autoIncrement: true });
          store.createIndex("createdAt", "createdAt");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Unable to open local experience database."));
    });
    return this.database;
  }

  private transaction<T = IDBValidKey>(
    db: IDBDatabase,
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("experiences", mode);
      const request = operation(transaction.objectStore("experiences"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Local experience operation failed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Local experience transaction aborted."));
    });
  }
}
