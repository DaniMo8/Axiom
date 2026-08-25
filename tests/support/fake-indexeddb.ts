class FakeRequest extends EventTarget {
    result: unknown;
    error: DOMException | null = null;
    transaction: FakeTransaction | null = null;
    constructor(transaction: FakeTransaction | null, action: () => unknown) {
        super();
        this.transaction = transaction;
        transaction?.begin();
        queueMicrotask(() => {
            try {
                this.result = action();
                this.dispatchEvent(new Event("success"));
            }
            catch (_failure) {
                this.error = new DOMException("fake request failed", "UnknownError");
                this.dispatchEvent(new Event("error"));
            }
            finally {
                transaction?.end();
            }
        });
    }
}
class FakeObjectStore {
    private transaction: FakeTransaction;
    private data: Map<string, unknown>;
    constructor(transaction: FakeTransaction, data: Map<string, unknown>) { this.transaction = transaction; this.data = data; }
    get(key: IDBValidKey): IDBRequest {
        return new FakeRequest(this.transaction, () => structuredClone(this.data.get(JSON.stringify(key)))) as unknown as IDBRequest;
    }
    put(value: unknown, key: IDBValidKey): IDBRequest {
        return new FakeRequest(this.transaction, () => {
            this.data.set(JSON.stringify(key), structuredClone(value));
            return key;
        }) as unknown as IDBRequest;
    }
    delete(key: IDBValidKey): IDBRequest {
        return new FakeRequest(this.transaction, () => { this.data.delete(JSON.stringify(key)); }) as unknown as IDBRequest;
    }
}
class FakeTransaction extends EventTarget {
    pending = 0;
    finished = false;
    timer: ReturnType<typeof setTimeout> | undefined;
    private database: FakeDatabase;
    readonly names: readonly string[];
    constructor(database: FakeDatabase, names: readonly string[]) { super(); this.database = database; this.names = names; this.schedule(); }
    begin() {
        if (this.finished)
            throw new DOMException("inactive", "TransactionInactiveError");
        this.pending += 1;
        if (this.timer)
            clearTimeout(this.timer);
    }
    end() { this.pending -= 1; this.schedule(); }
    schedule() {
        this.timer = setTimeout(() => {
            if (!this.finished && this.pending === 0) {
                this.finished = true;
                this.dispatchEvent(new Event("complete"));
            }
        }, 0);
    }
    objectStore(name: string): IDBObjectStore {
        if (!this.names.includes(name))
            throw new DOMException("scope", "NotFoundError");
        return new FakeObjectStore(this, this.database.records.get(name)!) as unknown as IDBObjectStore;
    }
    abort() {
        if (!this.finished) {
            this.finished = true;
            if (this.timer)
                clearTimeout(this.timer);
            this.dispatchEvent(new Event("abort"));
        }
    }
}
export class FakeDatabase extends EventTarget {
    version = 1;
    closed = false;
    records = new Map<string, Map<string, unknown>>();
    get objectStoreNames(): DOMStringList { return [...this.records.keys()].sort() as unknown as DOMStringList; }
    private rejectStrict: boolean;
    constructor(rejectStrict: boolean) { super(); this.rejectStrict = rejectStrict; }
    createObjectStore(name: string): IDBObjectStore {
        const data = new Map<string, unknown>();
        this.records.set(name, data);
        return data as unknown as IDBObjectStore;
    }
    transaction(names: string | Iterable<string>, _mode?: IDBTransactionMode, options?: IDBTransactionOptions): IDBTransaction {
        if (this.closed)
            throw new DOMException("closed", "InvalidStateError");
        if (this.rejectStrict && options?.durability === "strict")
            throw new TypeError("strict unsupported");
        return new FakeTransaction(this, typeof names === "string" ? [names] : [...names]) as unknown as IDBTransaction;
    }
    close() { this.closed = true; }
}
export class FakeIndexedDbFactory {
    database: FakeDatabase | null = null;
    readonly rejectStrict: boolean;
    constructor(rejectStrict = false) { this.rejectStrict = rejectStrict; }
    open(_name: string, _version?: number): IDBOpenDBRequest {
        const first = this.database === null;
        if (first)
            this.database = new FakeDatabase(this.rejectStrict);
        const request = new EventTarget() as EventTarget & {
            result: FakeDatabase;
            error: DOMException | null;
            transaction: null;
        };
        request.result = this.database!;
        request.error = null;
        request.transaction = null;
        queueMicrotask(() => {
            if (first) {
                const event = new Event("upgradeneeded");
                Object.defineProperty(event, "oldVersion", { value: 0 });
                request.dispatchEvent(event);
            }
            request.dispatchEvent(new Event("success"));
        });
        return request as unknown as IDBOpenDBRequest;
    }
}
