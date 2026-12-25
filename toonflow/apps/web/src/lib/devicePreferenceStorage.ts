/**
 * EVIDEO-V2-M5-ACCEPTANCE-DEFECT-CLOSURE（D-02）：设备级界面状态存储适配层。
 *
 * 背景：Windows 桌面的页面来源是 `http://127.0.0.1:<随机端口>`，每次启动端口不同，
 * 浏览器按 origin 隔离的 localStorage 无法跨进程读取，导览状态与首页文件夹记忆因此每次重启丢失。
 *
 * 这里不改数据模型，只把「存在哪里」换成既有的设备级持久化：
 * 服务端 settings.json 的 settings.stores 桶（与项目列表、文档布局等界面状态同一机制），
 * 同一台设备 / 同一个数据目录下跨进程稳定，作用域仍是设备级，不上传、不跨设备同步。
 *
 * 兼容策略：设备级存储里没有该键时，才读取同一次运行（同一 origin）遗留的旧 localStorage 值，
 * 原样写入设备级存储后返回；已有设备级值不会被覆盖，旧值也不会被删除。
 *
 * 本模块不依赖 Vue / axios / DOM，可在 verification 中直接验证。
 */

export type PreferenceStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

/** 浏览器 localStorage；不可用（非浏览器 / 被禁用）时返回 null。 */
export function browserLocalStorage(): PreferenceStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * 组合「设备级存储 + 旧 localStorage」：
 * - 读：设备级优先；设备级没有时才读旧值，并把旧值迁移到设备级（不删除旧值）。
 * - 写 / 删：只作用于设备级存储。
 * 设备级存储在 multi-tenant 网页端被禁用时（publicWeb）由调用方传 null，此时退回旧行为。
 */
export function createDevicePreferenceStorage(device: PreferenceStorage | null, legacy: PreferenceStorage | null): PreferenceStorage | null {
  if (!device) return legacy;
  return {
    getItem(key: string) {
      try {
        const stored = device.getItem(key);
        if (stored !== null) return stored;
      } catch {
        return null;
      }
      if (!legacy) return null;
      let previous: string | null = null;
      try {
        previous = legacy.getItem(key);
      } catch {
        return null;
      }
      if (previous === null) return null;
      try {
        device.setItem(key, previous);
      } catch {
        // 迁移失败不影响本次读取：旧值仍按原样返回。
      }
      return previous;
    },
    setItem(key: string, value: string) {
      device.setItem(key, value);
    },
    removeItem(key: string) {
      device.removeItem(key);
    },
  };
}

let registered: PreferenceStorage | null = null;

/**
 * 把「键 → 值」的对象桶（设备级 settings.stores）适配成字符串存储。
 *
 * 值按原样存成字符串（不经过 JSON 二次编码）：导览状态本来就是 JSON 文本，
 * 首页文件夹记忆是普通路径字符串，两者读回来都与写入时完全一致。
 * 桶里已有的非字符串值（其它界面状态）按 JSON 文本读出，不会被改写。
 */
export function createStoreBucketStorage(
  read: () => Record<string, unknown>,
  write: (next: Record<string, unknown>) => void,
): PreferenceStorage {
  return {
    getItem(key: string) {
      const stores = read();
      if (!Object.hasOwn(stores, key)) return null;
      const value = stores[key];
      return typeof value === "string" ? value : JSON.stringify(value);
    },
    setItem(key: string, value: string) {
      write({ ...read(), [key]: value });
    },
    removeItem(key: string) {
      const stores = read();
      if (!Object.hasOwn(stores, key)) return;
      const next = { ...stores };
      delete next[key];
      write(next);
    },
  };
}

/** 启动时由 bootstrap 注册设备级存储（服务端 settings.stores）；传 null 取消注册。 */
export function registerDevicePreferenceStorage(storage: PreferenceStorage | null) {
  registered = storage;
}

/**
 * 当前默认的界面状态存储：已注册的设备级存储优先，否则退回旧的 localStorage。
 * 导览状态与首页文件夹记忆都用它，因此两者跨进程重启后仍然可读。
 */
export function defaultPreferenceStorage(): PreferenceStorage | null {
  return registered ?? browserLocalStorage();
}

/** 仅供验证：读取当前注册的设备级存储（未注册时为 null）。 */
export function registeredDevicePreferenceStorage() {
  return registered;
}
