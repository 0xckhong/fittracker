import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'fitness_tracker_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_data';

let dbPromise: Promise<IDBPDatabase> | null = null;

const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
};

export const storage = {
  async set(key: string, value: any): Promise<void> {
    try {
      const db = await getDB();
      await db.put(STORE_NAME, value, key);
    } catch (error) {
      console.error(`Error saving to IndexedDB (${key}):`, error);
      // Fallback to localStorage for critical small items if IndexedDB fails
      if (JSON.stringify(value).length < 100000) {
        try {
          localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
          console.error('LocalStorage fallback also failed:', e);
        }
      }
    }
  },

  async get<T>(key: string, defaultValue: T): Promise<T> {
    try {
      const db = await getDB();
      const value = await db.get(STORE_NAME, key);
      if (value !== undefined) return value as T;
      
      // Fallback to localStorage
      const localValue = localStorage.getItem(key);
      if (localValue !== null) {
        try {
          return JSON.parse(localValue) as T;
        } catch (e) {
          return defaultValue;
        }
      }
    } catch (error) {
      console.error(`Error reading from IndexedDB (${key}):`, error);
    }
    return defaultValue;
  },

  async remove(key: string): Promise<void> {
    try {
      const db = await getDB();
      await db.delete(STORE_NAME, key);
      localStorage.removeItem(key);
    } catch (error) {
      console.error(`Error removing from IndexedDB (${key}):`, error);
    }
  }
};
